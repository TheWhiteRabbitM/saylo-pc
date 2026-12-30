SayLo for PC 0.1.0: the first public test version.

Your [SayLo](https://github.com/TheWhiteRabbitM/saylo) chats on a Windows computer. FOSS, under the GPL, with no server of ours.

**What's in it**
- Link it to your phone with a QR code. The recovery phrase stays on the phone
- One-to-one chats, message requests, replies, reactions, edits and search by username
- Photos and GIFs: choose one, paste it or drop it on the chat. Place and date are taken out first
- Voice and video calls
- English, Italian, Spanish, French and German

**You need [SayLo 0.1.0-beta.11](https://github.com/TheWhiteRabbitM/saylo/releases) or newer on your phone.** There, open Settings, Connected devices, and scan the QR code on the computer. The first time, keep SayLo open on both until your chats appear.

**Good to know**
- Groups, hidden chats and view-once messages stay on the phone.
- You can send photos and GIFs one at a time, but not voice messages or other files.
- The first photo makes the phone ask for permission. It calls the computer "saylo-desktop.dot".
- Your own phone shows a photo sent from the computer only as a blurred preview. Your contact gets the real one.
- Calls have no relay server, so between two strict networks they may not connect.
- The message history on the computer isn't encrypted. Use it on a computer that only you use. Unlinking or uninstalling deletes it.
- It doesn't update by itself. The installer isn't signed with a paid certificate, so Windows shows a warning the first time.

I linked it to my own phone, and chatting and sending a photo worked. The rest passed automatic tests. Nobody outside the project has audited the code.

**Which file?** Setup installs it. Portable runs without installing.

**Check your download.** Compare it with `SHA256SUMS.txt`. It's for 64-bit Windows 10 and 11.

SayLo is an independent project. It isn't made or endorsed by Parity or the Polkadot Community Foundation.
