/**
 * The invisible key-value block SayLo appends to a message text.
 * `e` seconds until the message disappears (`0` switches the chat timer off), `o` view once,
 * `d` deletion mark carried by an edit, `f` file name, `n` nickname, `s` sent with SayLo.
 */
export type SayLoMeta = { e?: string; o?: string; d?: string; f?: string; n?: string; s?: string };
