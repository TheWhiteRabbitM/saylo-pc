# SayLo for PC

The Windows companion of SayLo for Android. It links to the SayLo app on your phone with a QR code and shows its chats on the computer.

SayLo is an independent project. It is not affiliated with, or endorsed by, Parity Technologies or the official Polkadot app.

## What it does

- Links to a phone by QR code (on the phone: Settings, Connected devices, Scan QR code). The recovery phrase stays on the phone.
- Chats, message requests, replies, reactions, edits, search by username, voice and video calls.
- Sends photos: choose a file, paste one or drop it on the chat. The first time the phone asks for your permission. Place and date are removed from the photo.
- Copies photos, voice messages and files from the phone when both devices are connected.
- Follows SayLo's disappearing messages. View-once messages and groups are read on the phone.
- English, Italian, Spanish, French and German.

## What it does not do

- No servers of its own, analytics, crash reports or automatic updates.
- It sends photos and GIFs, one at a time, but no voice messages or other files. Your own phone shows a photo sent from the computer only as a blurred preview.
- It does not wake a contact's phone with a push notification.
- Calls have no relay server, so two strict networks may fail to connect.

## Data on the computer

Linking gives this computer the key that reads and sends the account's chats. The keys are encrypted with the Windows account through Electron `safeStorage`. The message history is stored unencrypted in the app's data folder. Unlinking or uninstalling removes both.

## Network

The configuration of the Polkadot mainnet chains is bundled in `.trinity/` and `src/domains/network`. The app reads the People and Asset Hub chains and exchanges messages through the statement store of public nodes. Calls and phone sync use public STUN servers to find a direct route.

## Build

Node.js 24 and npm 10 or later.

```bash
npm ci
npm test
npm run build
npm run dist   # installer and portable exe in release/dist
```

`npm start` runs the development app.

## License

GPL-3.0, see [LICENSE](./LICENSE). SayLo for PC is a modified version (December 2026) of [polkadot-desktop-community](https://github.com/paritytech/polkadot-desktop-community) by Parity Technologies, based on commit `f3c44c9e8757f3ec39b7bf1da9ec1d9b4f7e6d73`. The main changes: everything but chat was removed, the configuration is bundled, and SayLo's message formats and branding were added. The software comes without any warranty.
