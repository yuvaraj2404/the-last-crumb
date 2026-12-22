# The Last Crumb

A rat heist for 1 to 8 friends, on laptops and phones, in the browser. Design: [BUILD_PROMPT.md](BUILD_PROMPT.md).

## Play

```bash
npm install
npm run dev
```

Open http://localhost:8787. Friends on the same Wi-Fi open `http://<this computer's address>:8787` (the address is printed when it starts).

## Change things

| What | Where |
|---|---|
| Speeds, timers, bot levels, power-ups, physics, room layout | `shared/config.js` |
| Rules | `src/game.js`, bots in `src/bots.js` |
| Online rooms | `src/worker.js` (Cloudflare Worker, one Durable Object per room) |
| Picture, sound, controls | `client/` |
| Tests | `npm test` |

The hotel's light is baked. After moving furniture or walls in `shared/config.js`, run `npm run assets` (needs Blender; the first run downloads about 170 MB into `raw/`).

## Mac and Windows app

`app/` is a small window around the live game. Put the game's address in `app/game-url.json`, then:

```bash
cd app
npm install
npm run build
```

## Credits

Models and materials from [Poly Haven](https://polyhaven.com) (CC0). Gus from the [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox) (MIT). Full list in [public/credits.txt](public/credits.txt).
