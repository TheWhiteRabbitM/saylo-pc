/**
 * SCALE codecs for the device-sync wire format. Byte-for-byte parity with
 * Android (`SyncScale.kt`, `LocalMessageScale.kt`). Mismatched encoding here
 * silently corrupts sync. Variant ordinals are pinned below.
 *   SyncMessage  { Update=0, Ack=1 }
 *   SyncEntity   { Devices=0, ChatsAdded=1, ChatsRemoved=2, Messages=3, ChatsBlocked=4, IncomingRequestsAdded=5,
 *                  IncomingRequestsStatusUpdated=6, OutgoingRequestsAdded=7, OutgoingRequestsStatusUpdated=8,
 *                  CoinsHandedOff=9, CoinageMessagesStatusUpdated=10, ContactDevicesChanged=11, ChatsSeenStateUpdated=12 }
 *   ChatId       { Contact=0 }
 *   DeviceStatus { ACTIVE=0 }
 *   LocalStatus  { Outgoing(OutgoingStatus)=0, Incoming(IncomingStatus)=1 }
 *   OutgoingStatus { NEW=0, SENT=1, DELIVERED=2 }
 *   IncomingStatus { NEW=0, SEEN=1 }
 */

import { ChatMessage as ChatMessageStatementCodec } from '@novasamatech/host-chat/codec/message';
import { AccountId } from '@polkadot-api/substrate-bindings';
import { Bytes, Enum, Option, Struct, Vector, _void, bool, compact, i16, str, u32, u64 } from 'scale-ts';

/* eslint-disable-next-line boundaries/dependencies -- a direct sub-path import keeps the chat domain's runtime out of
   the codecs; same workaround as collector.ts */
import { VersionedRequestContent } from '@/domains/chat/p2p/requests/schemas';

// The chat-wire `ChatMessage` codec comes straight from the SDK (it carries
// the 3-variant iOSVoIP Platform), so device-sync envelopes decode identically to the
// live channels without the chat domain in between.

const AccountIdCodec = Bytes(32);
const EncrPublicKeyCodec = Bytes(32); // X25519 public key (CHAT-RFC-0004)

const ss58Codec = AccountId();

// SCALE-encode an SS58 address string to its 32-byte account id.
export function encodeAccountIdSs58(ss58: string): Uint8Array {
  return ss58Codec.enc(ss58);
}

export { ChatMessageStatementCodec };

export const ChatIdCodec = Enum({
  Contact: AccountIdCodec, // 0
});

const DeviceStatusCodec = Enum({
  ACTIVE: _void, // 0
});

const OutgoingStatusCodec = Enum({
  NEW: _void, // 0
  SENT: _void, // 1
  DELIVERED: _void, // 2
});

const IncomingStatusCodec = Enum({
  NEW: _void, // 0
  SEEN: _void, // 1
});

export const LocalStatusCodec = Enum({
  Outgoing: OutgoingStatusCodec, // 0
  Incoming: IncomingStatusCodec, // 1
});

const LocalDeviceCodec = Struct({
  statementAccountId: AccountIdCodec,
  encryptionPublicKey: EncrPublicKeyCodec,
  status: DeviceStatusCodec,
  lastUpdate: u64,
});

export const LocalMessageCodec = Struct({
  remote: ChatMessageStatementCodec,
  peerId: AccountIdCodec,
  status: LocalStatusCodec,
  order: u64,
});

const ChatBlockStateCodec = Struct({ chatId: ChatIdCodec, blocked: bool });

const IncomingRequestStatusCodec = Enum({
  PENDING: _void, // 0
  ACCEPTED: _void, // 1
  DECLINED: _void, // 2
});

const OutgoingRequestStatusCodec = Enum({
  PENDING: _void, // 0
  ACCEPTED: _void, // 1
  CANCELLED: _void, // 2
});

const IncomingRequestCodec = Struct({
  requestId: str,
  peerId: AccountIdCodec,
  timestamp: u64,
  status: IncomingRequestStatusCodec,
  content: Option(VersionedRequestContent),
  order: u64,
});

const OutgoingRequestCodec = Struct({
  requestId: str,
  peerId: AccountIdCodec,
  timestamp: u64,
  status: OutgoingRequestStatusCodec,
  content: VersionedRequestContent,
  order: u64,
});

// This app holds no coins. The two coinage entities are decoded because an entity it could not read would lose the
// whole update, messages included.
const HandedOffCoinCodec = Struct({ installationId: Bytes(32), derivationIndex: u64, exponent: i16 });

const CoinageMessageStatusCodec = Struct({
  chatId: ChatIdCodec,
  messageId: str,
  status: Enum({
    None: _void, // 0
    Claimed: Option(compact), // 1
    Failed: _void, // 2
    Reclaimed: compact, // 3
  }),
});

const ContactDeviceCodec = Struct({
  chatId: ChatIdCodec,
  statementAccountId: AccountIdCodec,
  encryptionPublicKey: EncrPublicKeyCodec,
  status: Enum({
    ACTIVE: _void, // 0
    INACTIVE: _void, // 1
  }),
  statusSentAt: u64,
});

const SeenPositionCodec = Struct({ messageId: str, timestamp: u64 });

const ChatSeenStateCodec = Struct({
  chatId: ChatIdCodec,
  peerSeen: Option(SeenPositionCodec),
  sentSeen: Option(SeenPositionCodec),
});

export const SyncEntityCodec = Enum({
  Devices: Vector(LocalDeviceCodec), // 0
  ChatsAdded: Vector(ChatIdCodec), // 1
  ChatsRemoved: Vector(ChatIdCodec), // 2
  Messages: Vector(LocalMessageCodec), // 3
  ChatsBlocked: Vector(ChatBlockStateCodec), // 4
  IncomingRequestsAdded: Vector(IncomingRequestCodec), // 5
  IncomingRequestsStatusUpdated: Vector(Struct({ requestId: str, status: IncomingRequestStatusCodec })), // 6
  OutgoingRequestsAdded: Vector(OutgoingRequestCodec), // 7
  OutgoingRequestsStatusUpdated: Vector(Struct({ requestId: str, status: OutgoingRequestStatusCodec })), // 8
  CoinsHandedOff: Vector(HandedOffCoinCodec), // 9
  CoinageMessagesStatusUpdated: Vector(CoinageMessageStatusCodec), // 10
  ContactDevicesChanged: Vector(ContactDeviceCodec), // 11
  ChatsSeenStateUpdated: Vector(ChatSeenStateCodec), // 12
});

const SyncUpdateCodec = Struct({
  id: u32,
  entities: Vector(SyncEntityCodec),
  timePoint: u64,
});

const SyncUpdateAckCodec = Struct({
  id: u32,
});

export const SyncMessageCodec = Enum({
  Update: SyncUpdateCodec, // 0
  Ack: SyncUpdateAckCodec, // 1
});

// ── Files between own devices ("device-sync-file") ──────────────────────

const FileReferenceCodec = Enum({
  MessageAttachment: Struct({ messageId: str, identifier: Bytes() }), // 0
});

const FileUnavailableReasonCodec = Enum({
  NOT_STORED: _void, // 0
  DOWNLOADING: _void, // 1
});

export const SyncFileMessageCodec = Enum({
  FilesRequest: Struct({ requestId: u32, files: Vector(Struct({ file: FileReferenceCodec, offset: u64 })) }), // 0
  Header: Struct({ requestId: u32, fileIndex: u32, totalSize: u64, fileHash: Bytes(32) }), // 1
  Chunk: Struct({ requestId: u32, fileIndex: u32, offset: u64, data: Bytes() }), // 2
  Unavailable: Struct({ requestId: u32, fileIndex: u32, reason: FileUnavailableReasonCodec }), // 3
  CancelFilesRequest: u32, // 4
  Completed: u32, // 5
  AvailabilityRequest: Struct({ requestId: u32, files: Vector(FileReferenceCodec) }), // 6
  AvailabilityResponse: Struct({
    requestId: u32,
    availability: Vector(Enum({ Available: u64, Unavailable: FileUnavailableReasonCodec })),
  }), // 7
});
