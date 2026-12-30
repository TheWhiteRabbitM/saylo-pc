import { type HexString } from '@/shared/types';

/**
 * An account's public record in the Asset Hub name registry (`DotnsGateway.AccountNames`), the source SayLo for Android
 * reads too.
 *
 * `chatKey` is the account's X25519 chat key. It is `null` when the record carries a key type this app cannot encrypt to.
 */
export type ConsumerIdentity = {
  accountId: string;
  username: string;
  chatKey: HexString | null;
};

/** One searchable name. An account with a short and a full name has two. */
export type DirectoryEntry = {
  accountId: string;
  label: string;
};
