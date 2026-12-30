// Enforced by a Substrate RPC node, per connection.
export const RPC_FOLLOW_LIMIT = 4;

// The chain layer waits for a refollow after pause and resume. Without a bound a stuck refollow would hold the
// connection's lock forever and block every later request to the same chain.
export const CHAIN_REQUEST_TIMEOUT_MS = 30_000;
