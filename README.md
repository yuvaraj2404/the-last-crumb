# The Last Crumb: files for the game sites

Everything needed to put the solo version on a game site. The source is on the branch `claude/solo-portal`. The texts for the forms are in `LISTING.md`.

| File | What it is |
| --- | --- |
| `last-crumb.zip` | The game. `index.html` is at the top level. 27.8 MB, first download 7.3 MB |
| `cover-landscape-1920x1080.jpg` | Wide cover |
| `cover-square-800x800.jpg` | Square cover |
| `cover-portrait-800x1200.jpg` | Tall cover for CrazyGames |
| `cover-tall-1080x1920.jpg` | Tall cover for Playgama |
| `preview-wide.mp4`, `preview-tall.mp4` | 16 seconds, silent, for CrazyGames |
| `trailer-wide.mp4`, `trailer-tall.mp4` | The same scenes with music and Gus |

## CrazyGames

- Upload the contents of `last-crumb.zip` as an HTML5 game. No setting has to be changed: the game notices by itself that it is on CrazyGames.
- Covers: landscape, portrait 800x1200 and square. Videos: `preview-wide.mp4` and `preview-tall.mp4`.
- It uses midgame ads between nights, rewarded ads, the site's own saves, its mute switch and its gameplay signals.

## Y8

- The Y8 developer portal gives the game an App ID and a Game ID. They have to go into `playgama-bridge-config.json` before the upload, under `"platforms": { "y8": { "appId": "...", "gameId": "..." } }`. Then make the zip again.
- Games created on Y8 before 1 January 2027 do not carry the 12-month commitment.

## Playgama

- Ask their support first whether they pay individuals in India. Their FAQ decides that case by case.
- Covers: 800x800, 1080x1920 and 1920x1080. Video: `trailer-wide.mp4`.

## What has not been tested

The game ran in Chromium with a software renderer. It has not been tried on real phones, in Safari, with real ads, or on the sites themselves.
