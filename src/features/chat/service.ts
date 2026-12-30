import { type ChatMessage, type ChatSession, type P2PChatRequest, type ReactionAggregate, p2pService } from '@/domains/chat';

type RoomPane =
  | { kind: 'draft' }
  | { kind: 'outgoing'; request: P2PChatRequest }
  | { kind: 'incoming'; request: P2PChatRequest }
  | { kind: 'session'; session: ChatSession }
  | { kind: 'cancelled'; request: P2PChatRequest }
  | { kind: 'empty' };

type MessageSegment = { type: 'text'; text: string } | { type: 'external'; text: string; href: string };

// Polkadot SS58 addresses are base58-encoded 32-byte payloads — typical
// printed length is 47-49 chars, and substrate (prefix 42) addresses all
// start with `5`. This is good enough to detect a "name" that's really just
// the accountId and format it as `5H1e…0bMm` instead of showing the full
// 48-char string in the chat list / header.
const SS58_LIKE_RE = /^[1-9A-HJ-NP-Za-km-z]{46,49}$/;

function isSs58Like(value: string): boolean {
  return SS58_LIKE_RE.test(value);
}

function formatPeerName(name: string | undefined | null, accountId?: string): string {
  const raw = name && name.trim().length > 0 ? name : (accountId ?? '');
  if (!raw) return '';
  if (!isSs58Like(raw)) return raw;
  return `${raw.slice(0, 6)}…${raw.slice(-4)}`;
}

type AttachmentKind = 'image' | 'video' | 'audio' | 'file';

const AUTOMATIC_DOWNLOAD_MAX_BYTES = 10 * 1024 * 1024;

function attachmentKind(mimeType: string): AttachmentKind {
  // An SVG can carry scripts, so it is only ever saved.
  if (mimeType.startsWith('image/') && !mimeType.includes('svg')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';

  return mimeType.startsWith('audio/') ? 'audio' : 'file';
}

function isDownloadedAutomatically({ mimeType, fileSize }: { mimeType: string; fileSize: number }): boolean {
  const kind = attachmentKind(mimeType);

  return (kind === 'image' || kind === 'audio') && fileSize <= AUTOMATIC_DOWNLOAD_MAX_BYTES;
}

function defaultFileName(mimeType: string): string {
  const extension = /^[a-z]+\/([a-z0-9]{1,8})$/.exec(mimeType)?.[1];

  return extension ? `SayLo.${extension}` : 'SayLo';
}

// Newest-first, comma-joined requester names for the incoming-requests inbox subtitle.
function formatRequesterNames(pendingRequests: P2PChatRequest[]): string {
  return [...pendingRequests]
    .sort((a, b) => b.timestamp - a.timestamp)
    .map(request => formatPeerName(request.peerUsername, request.peerId))
    .join(', ');
}

/**
 * A session whose peer has a pending in/out request renders as a request row, not a
 * session row — so drop those sessions before they reach the chat list.
 */
function excludePendingSessions(
  sessions: ChatSession[],
  outgoingRequests: P2PChatRequest[],
  pendingRequests: P2PChatRequest[],
): ChatSession[] {
  const pendingPeerIds = new Set([...outgoingRequests, ...pendingRequests].map(request => request.peerId));

  return sessions.filter(session => !pendingPeerIds.has(session.sessionId));
}

function findCancelledRequest(requests: P2PChatRequest[], peerId: string | null): P2PChatRequest | null {
  if (peerId === null) return null;

  let newest: P2PChatRequest | null = null;
  for (const request of requests) {
    if (
      p2pService.isCancelledIncomingRequest(request) &&
      request.peerId === peerId &&
      (newest === null || request.timestamp > newest.timestamp)
    ) {
      newest = request;
    }
  }

  return newest;
}

// A session outranks a cancelled tombstone so a later accepted chat is never hidden by it.
function chooseRoomPane(selection: {
  hasDraft: boolean;
  outgoing: P2PChatRequest | null;
  incoming: P2PChatRequest | null;
  session: ChatSession | null;
  cancelled: P2PChatRequest | null;
}): RoomPane {
  if (selection.hasDraft) return { kind: 'draft' };
  if (selection.outgoing) return { kind: 'outgoing', request: selection.outgoing };
  if (selection.incoming) return { kind: 'incoming', request: selection.incoming };
  if (selection.session) return { kind: 'session', session: selection.session };
  if (selection.cancelled) return { kind: 'cancelled', request: selection.cancelled };

  return { kind: 'empty' };
}

function capitalize(text: string, locale: string): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

function formatTime(timestamp: number, locale: string): string {
  return new Date(timestamp).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false });
}

/** `Today`, `Yesterday` or the full date, in the user's language. `now` is injected for deterministic tests. */
function formatDay(timestamp: number, locale: string, now: number = Date.now()): string {
  const date = new Date(timestamp);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const relativeDay = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

  if (date.toDateString() === new Date(now).toDateString()) return capitalize(relativeDay.format(0, 'day'), locale);
  if (date.toDateString() === yesterday.toDateString()) return capitalize(relativeDay.format(-1, 'day'), locale);

  return date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
}

function formatLastMessageDate(timestamp: number, locale: string, now: number = Date.now()): string {
  const isToday = new Date(timestamp).toDateString() === new Date(now).toDateString();

  return isToday ? formatTime(timestamp, locale) : formatDay(timestamp, locale, now);
}

/**
 * Relative "time since last activity" for chat-list rows (rooms and request items),
 * so the whole list reads on one clock: under a minute → `now`, then minutes, then
 * hours while still today; yesterday or earlier falls back to a compact date.
 */
function formatChatListTime(timestamp: number, locale: string, now: number = Date.now()): string {
  const date = new Date(timestamp);
  const nowDate = new Date(now);

  if (date.toDateString() === nowDate.toDateString()) {
    const minutes = Math.floor((now - timestamp) / 60_000);
    if (minutes < 1) return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(0, 'second');

    const [value, unit] = minutes < 60 ? [minutes, 'minute'] : [Math.floor(minutes / 60), 'hour'];

    return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'narrow' }).format(value);
  }

  const sameYear = date.getFullYear() === nowDate.getFullYear();

  return date.toLocaleDateString(
    locale,
    sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' },
  );
}

/** A disappearing-messages timer in its largest whole unit: `30 seconds`, `1 day`. */
function formatTimer(seconds: number, locale: string): string {
  const units = [
    { unit: 'week', size: 604_800 },
    { unit: 'day', size: 86_400 },
    { unit: 'hour', size: 3_600 },
    { unit: 'minute', size: 60 },
  ];
  const match = units.find(({ size }) => seconds % size === 0) ?? { unit: 'second', size: 1 };

  return new Intl.NumberFormat(locale, { style: 'unit', unit: match.unit, unitDisplay: 'long' }).format(seconds / match.size);
}

// `M:SS` for sub-hour calls; `H:MM:SS` past an hour. Matches Figma copy.
function formatCallDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  return `${minutes}:${pad(seconds)}`;
}

// Punctuation that wraps a link in prose — `(see coff3r.paseo).` — and is never part of it.
const LEADING_WRAPPERS = new Set(['(', '[', '{', '"', "'", '«']);
const TRAILING_WRAPPERS = new Set(['.', ',', ';', ':', '!', '?', ')', ']', '}', '"', "'", '»']);

function classifyLink(core: string): MessageSegment | null {
  // https only: main's window-open handler hands nothing else to the system browser.
  try {
    const url = new URL(core);
    return url.protocol === 'https:' ? { type: 'external', text: core, href: url.href } : null;
  } catch {
    return null;
  }
}

function appendText(segments: MessageSegment[], text: string) {
  if (!text) return;
  const last = segments.at(-1);
  if (last?.type === 'text') {
    last.text += text;
  } else {
    segments.push({ type: 'text', text });
  }
}

/**
 * Splits message text into plain text and links. Whitespace is kept verbatim, so
 * joining every segment's `text` reproduces the input.
 */
function toMessageSegments(text: string): MessageSegment[] {
  const segments: MessageSegment[] = [];

  for (const token of text.split(/(\s+)/)) {
    let start = 0;
    let end = token.length;
    while (start < end && LEADING_WRAPPERS.has(token.charAt(start))) start++;
    while (end > start && TRAILING_WRAPPERS.has(token.charAt(end - 1))) end--;

    const core = token.slice(start, end);
    const link = core ? classifyLink(core) : null;
    if (!link) {
      appendText(segments, token);
      continue;
    }

    appendText(segments, token.slice(0, start));
    segments.push(link);
    appendText(segments, token.slice(end));
  }

  return segments;
}

// Stable identity for a reaction across re-aggregation, so it's never double-counted as unread.
// Newline join is collision-safe: ids, emoji, and names are all single-line.
function reactionKey(messageId: string, emoji: string, reactorName: string): string {
  return `${messageId}\n${emoji}\n${reactorName}`;
}

function messageIdOfReactionKey(key: string): string {
  return key.slice(0, key.indexOf('\n'));
}

// Own-device reactions are deliberately kept (not filtered by `isMe`): in multi-device a reaction made
// elsewhere is still news, and it only becomes "unread" once its message is off screen.
function reactionKeysOnOwnMessages(messages: ChatMessage[], reactions: Map<string, ReactionAggregate[]>): Set<string> {
  const keys = new Set<string>();
  for (const message of messages) {
    if (message.status.direction !== 'outgoing') continue;
    const aggregates = reactions.get(message.messageId);
    if (!aggregates) continue;
    for (const aggregate of aggregates) {
      for (const reactor of aggregate.reactors) {
        keys.add(reactionKey(message.messageId, aggregate.emoji, reactor.name));
      }
    }
  }
  return keys;
}

export const chatService = {
  attachmentKind,
  isDownloadedAutomatically,
  defaultFileName,
  formatPeerName,
  formatRequesterNames,
  excludePendingSessions,
  findCancelledRequest,
  chooseRoomPane,
  formatTime,
  formatDay,
  formatTimer,
  formatLastMessageDate,
  formatChatListTime,
  formatCallDuration,
  toMessageSegments,
  reactionKeysOnOwnMessages,
  messageIdOfReactionKey,
};
