<img src="brand/logo.png" alt="The Last Crumb" width="560">

# The Last Crumb

A rat heist for 1 to 8 friends, on laptops and phones, in the browser. Six places to rob, five games to play in each. Design: [BUILD_PROMPT.md](BUILD_PROMPT.md).

## Play

**In the browser, on any phone or computer:** https://last-crumb.grandmarigold.workers.dev

One of you opens a room and sends the invite link or the four-letter code. Friends can join from anywhere; you do not need the same Wi-Fi. Use a call to talk.

**As an app:** the app and the link share the same rooms.

| Device | Get it |
|---|---|
| Mac with Apple chip | [The-Last-Crumb-mac-arm64.dmg](https://github.com/yuvaraj2404/the-last-crumb/releases/latest/download/The-Last-Crumb-mac-arm64.dmg) |
| Windows | [The-Last-Crumb-win-x64.exe](https://github.com/yuvaraj2404/the-last-crumb/releases/latest/download/The-Last-Crumb-win-x64.exe) |
| Android 7 or newer | [The-Last-Crumb-android.apk](https://github.com/yuvaraj2404/the-last-crumb/releases/latest/download/The-Last-Crumb-android.apk) |
| iPhone and iPad | Open the link in Safari, tap Share, then Add to Home Screen |

These apps do not come from a store and are not signed with a paid certificate, so your device warns you the first time. If you would rather not allow it, play in the browser: it is the same game.

- **Mac:** drag the app to Applications and open it. When it is blocked, go to System Settings, Privacy & Security, and choose Open Anyway.
- **Windows:** if SmartScreen appears, choose More info, then Run anyway.
- **Android:** open the APK and allow your browser to install apps when asked. It needs Chrome.

## Ring Gus

A friend can help without playing: by ringing Gus, from a page or, once a Twilio number is connected, from any telephone. Gus walks to the phone in the hotel and stops hunting while he talks, so somebody should keep him talking. Try it at `/call` on your own copy. How it works: [docs/CALL.md](docs/CALL.md). Three-minute tour: [docs/JUDGES.md](docs/JUDGES.md).

## Run it yourself

```bash
npm install
npm run dev
```

Open http://localhost:8787. To publish your own copy on Cloudflare, run `npx wrangler deploy`.

## Change things

| What | Where |
|---|---|
| Speeds, timers, bot levels, power-ups, physics | `shared/config.js` |
| Maps: walls, furniture, loot, lamps, fog | `shared/maps.js`, their looks in `tools/blender/` |
| Rules | `src/game.js`, the five games in `src/modes.js`, bots in `src/bots.js` and `src/ratbot.js` |
| The telephone: limits, moods, voices | `shared/call.js`, its rules in `src/call/rules.js`, his lines in `src/call/lines.js` |
| Online rooms | `src/worker.js` (Cloudflare Worker, one Durable Object per room) |
| Picture, sound, controls | `client/` |
| Tests | `npm test`; `node tools/simulate.mjs` plays whole rounds and shows how often the rats win |

The light in every map is baked. After moving furniture or walls in `shared/maps.js`, run `npm run assets -- castle` (or another map; without a name it rebuilds everything). It needs Blender, and the first run downloads about 550 MB into `raw/`.

## Mac, Windows and Android apps

`app/` is a small window around the live game. Put the game's address in `app/game-url.json`, then:

```bash
cd app
npm install
npm run build
```

`android/` does the same on Android: `gradle assembleRelease` with your own `android/signing/release.keystore` and `signing.properties`. The key's fingerprint goes in `android/assetlinks.json`.

## Credits

Models and materials from [Poly Haven](https://polyhaven.com) (CC0). Gus from the [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox) (MIT). Full list in [public/credits.txt](public/credits.txt).

## Licence

Copyright (C) 2026 yuvaraj2404

The game's own code and design are free software under the [GNU Affero General Public License, version 3](LICENSE). You may use, change and share them. If you publish a changed version, also on a website, you must publish its source code under the same licence.

Models, fonts and libraries made by others keep their own licences, listed in [public/credits.txt](public/credits.txt).
