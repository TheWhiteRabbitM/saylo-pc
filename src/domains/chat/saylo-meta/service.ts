/**
 * Pure rules for what SayLo for Android adds to ordinary chat messages: the invisible metadata
 * block, disappearing and view-once messages, deletions, file names, photo links and group
 * envelopes. The block must stay byte-compatible with `SayLoMessageMeta.kt`.
 */

import { type ChatMessage, type MessageContent, type RichTextContent } from '../session/types';

import {
  GROUP_ENVELOPE_MARKER,
  MAX_FILE_NAME_LENGTH,
  MAX_TIMER_SECONDS,
  META_DELIMITER,
  META_MAX_BYTES,
  META_SYMBOLS,
  PHOTO_LINK_BASE,
} from './constants';
import { type SayLoMeta } from './types';

const SYMBOLS_PER_BYTE = 4;

// The tag keeps `!isDeletion(content)` from ruling out ordinary edits.
type DeletionContent = Extract<MessageContent, { type: 'edit' }> & { readonly __deletion?: never };

function blockRange(text: string): { start: number; end: number } | null {
  const end = text.lastIndexOf(META_DELIMITER);
  if (end <= 0) return null;
  const start = text.lastIndexOf(META_DELIMITER, end - 1);

  return start < 0 ? null : { start, end };
}

function encode(meta: Record<string, string>): string {
  let block = META_DELIMITER;
  for (const byte of new TextEncoder().encode(JSON.stringify(meta))) {
    for (const shift of [6, 4, 2, 0]) block += META_SYMBOLS.charAt((byte >> shift) & 0b11);
  }

  return block + META_DELIMITER;
}

/** The block carried by `text`, or `null` when there is none or it is malformed. */
function extract(text: string): SayLoMeta | null {
  const range = blockRange(text);
  if (!range) return null;

  const symbols = text.slice(range.start + 1, range.end);
  if (symbols.length % SYMBOLS_PER_BYTE !== 0 || symbols.length / SYMBOLS_PER_BYTE > META_MAX_BYTES) return null;

  const bytes = new Uint8Array(symbols.length / SYMBOLS_PER_BYTE);
  for (let i = 0; i < symbols.length; i++) {
    const symbol = META_SYMBOLS.indexOf(symbols.charAt(i));
    if (symbol < 0) return null;
    const index = Math.floor(i / SYMBOLS_PER_BYTE);
    bytes[index] = ((bytes[index] ?? 0) << 2) | symbol;
  }

  try {
    const parsed: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;

    const meta: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) meta[key] = String(value);

    return meta;
  } catch {
    return null;
  }
}

function strip(text: string): string {
  const range = blockRange(text);

  return range ? text.slice(0, range.start) + text.slice(range.end + 1) : text;
}

function append(text: string, meta: Record<string, string>): string {
  return Object.keys(meta).length === 0 ? text : strip(text) + encode(meta);
}

function isGroupEnvelope(text: string | undefined): boolean {
  return text?.includes(GROUP_ENVELOPE_MARKER) ?? false;
}

function toVisibleText(text: string): string {
  const stripped = strip(text);
  if (!stripped.includes(PHOTO_LINK_BASE)) return stripped;

  return stripped
    .split('\n')
    .filter(line => !line.startsWith(PHOTO_LINK_BASE))
    .join('\n');
}

/** The text a content travels with, metadata block included. */
function carrierText(content: MessageContent): string | undefined {
  switch (content.type) {
    case 'text':
    case 'richText':
      return content.text;
    case 'reply':
      return carrierText(content.content);
    case 'edit':
      return content.newContent.text;
    default:
      return undefined;
  }
}

function metaOf(content: MessageContent): SayLoMeta {
  const text = carrierText(content);

  return (text !== undefined && extract(text)) || {};
}

/**
 * What a message says about the disappearing timer: a lifetime in seconds, `0` for "switched
 * off", or `null` when it says nothing. An edit only repeats the time its target has left.
 */
function timerOf(content: MessageContent): number | null {
  if (content.type === 'edit') return null;
  const raw = metaOf(content).e;
  if (raw === undefined || !/^\d+$/.test(raw)) return null;
  const seconds = Number(raw);

  return seconds <= MAX_TIMER_SECONDS ? seconds : null;
}

function isDeletion(content: MessageContent): content is DeletionContent {
  return content.type === 'edit' && metaOf(content).d !== undefined;
}

/** Only what a person wrote can be deleted by its author; calls and system rows cannot. */
function isDeletable(content: MessageContent): boolean {
  return content.type === 'text' || content.type === 'richText' || content.type === 'reply';
}

function withLifetime(content: MessageContent, seconds: number): MessageContent {
  const meta = { e: String(seconds) };
  switch (content.type) {
    case 'text':
      return { ...content, text: append(content.text, meta) };
    case 'richText':
      return { ...content, text: append(content.text ?? '', meta) };
    case 'reply':
      return { ...content, content: withLifetime(content.content, seconds) };
    case 'edit':
      return { ...content, newContent: { ...content.newContent, text: append(content.newContent.text ?? '', meta) } };
    default:
      return content;
  }
}

/** Only shown, never used as a path. Without the direction-changing characters a name cannot disguise its extension. */
function toFileName(raw: string | undefined): string | undefined {
  const name = raw
    ?.replace(/[\p{Cc}\p{Cf}/\\]/gu, '')
    .trim()
    .slice(0, MAX_FILE_NAME_LENGTH);

  return name === '' ? undefined : name;
}

function toVisibleRichText(content: RichTextContent): RichTextContent {
  const text = content.text === undefined ? undefined : toVisibleText(content.text);
  const fileName = toFileName(content.text === undefined ? undefined : extract(content.text)?.f);

  return { ...content, text: text === '' ? undefined : text, ...(fileName !== undefined && { fileName }) };
}

function toVisibleContent(content: MessageContent): MessageContent {
  if (content.type !== 'edit' && metaOf(content).o !== undefined) return { type: 'viewOnce' };

  switch (content.type) {
    case 'text':
      return { ...content, text: toVisibleText(content.text) };
    case 'richText':
      return toVisibleRichText(content);
    case 'reply':
      return { ...content, content: toVisibleContent(content.content) };
    case 'edit':
      return { ...content, newContent: toVisibleRichText(content.newContent) };
    default:
      return content;
  }
}

/**
 * The stored rows as a person may see them. Rows keep the text exactly as it travelled, because
 * device sync hands it on to the user's phone, so every reader must go through here.
 */
function toVisibleMessages(messages: ChatMessage[], now: number): ChatMessage[] {
  const hidden = new Set<string>();
  const viewOnce = new Set<string>();
  for (const { messageId, content, expiresAt } of messages) {
    if (isGroupEnvelope(carrierText(content)) || isDeletion(content) || (expiresAt !== undefined && expiresAt <= now)) {
      hidden.add(messageId);
    } else if (content.type !== 'edit' && metaOf(content).o !== undefined) {
      viewOnce.add(messageId);
    }
  }

  const visible: ChatMessage[] = [];
  for (const message of messages) {
    const { content } = message;
    if (hidden.has(message.messageId)) continue;
    const isAboutHidden =
      (content.type === 'reacted' || content.type === 'reactionRemoved' || content.type === 'edit') &&
      hidden.has(content.messageId);
    if (isAboutHidden || (content.type === 'edit' && viewOnce.has(content.messageId))) continue;
    visible.push({ ...message, content: toVisibleContent(content) });
  }

  return visible;
}

/** A chat request's first message as it may be shown, or `undefined` when it must not be. */
function toVisibleWelcome(text: string | undefined): string | undefined {
  if (text === undefined || isGroupEnvelope(text) || extract(text)?.o !== undefined) return undefined;

  return toVisibleText(text) || undefined;
}

export const sayloMetaService = {
  append,
  extract,
  strip,
  isGroupEnvelope,
  timerOf,
  isDeletion,
  isDeletable,
  withLifetime,
  toVisibleMessages,
  toVisibleWelcome,
};
