# Velvet explainers

Short 2D explainers and launch films, built in code with [Remotion](https://www.remotion.dev) (React and TypeScript).

**[Watch the 40-second showreel](https://cdn.jsdelivr.net/gh/yuvaraj2404/the-last-crumb@explainers/film/showreel.mp4)**

## Why one missing egg doubled the price

[![Why one missing egg doubled the price](film/eggs.jpg)](https://cdn.jsdelivr.net/gh/yuvaraj2404/the-last-crumb@explainers/film/eggs.mp4)

**[Watch the film](https://cdn.jsdelivr.net/gh/yuvaraj2404/the-last-crumb@explainers/film/eggs.mp4)** (67 seconds, 1080p, with voice and captions)

The same film exists [upright for phones](https://cdn.jsdelivr.net/gh/yuvaraj2404/the-last-crumb@explainers/film/eggs-upright.mp4). It is not cropped: the same scenes are placed again for the tall frame.

In March 2025 the average price of a dozen eggs in the US was $6.23, twice as much as a year before. Production was down by 8.3 percent, which is one egg in every dozen. The film explains inelastic demand with twelve shoppers, eleven eggs and a slice of toast, and then rolls an egg along the real price curve.

- Prices: average price of a dozen Grade A large eggs, Bureau of Labor Statistics, [series APU0000708111](https://fred.stlouisfed.org/series/APU0000708111) on FRED. All 71 months are in `src/eggs/data.ts`. No figure was published for October 2025, so the line is dotted there
- Production: USDA Economic Research Service, [Livestock, Dairy, and Poultry Outlook, May 2025](https://esmis.nal.usda.gov/sites/default/release-files/g445cd121/rv044q92s/ww72d829c/LDP-M-371.pdf)
- The twelve shoppers are a simplified model, not data

## Why do robots drive into glass walls?

[![Why do robots drive into glass walls?](film/poster.jpg)](https://cdn.jsdelivr.net/gh/yuvaraj2404/the-last-crumb@explainers/film/glass-walls.mp4)

**[Watch the film](https://cdn.jsdelivr.net/gh/yuvaraj2404/the-last-crumb@explainers/film/glass-walls.mp4)** (54 seconds, 1080p, with voice and captions)

A floor robot measures distance with lidar: it times the echo of a laser pulse. Clear glass lets the pulse through, so the echo comes from the wall behind it, and the robot's map shows open floor. The film ends with what a technician does about it: check the map, keep the gap, test on site.

The topic and the advice come from the Service Robot Co. article [Glass Wall Office Lobbies: Mapping a Floor Robot Safely](https://servicerobotco.com/blog/glass-wall-office-lobbies-mapping-a-floor-robot-safely). This is a sample. It was not ordered or approved by the company.

## Tuppence, a launch film

[![Tuppence, a launch film for an invented invoice app](film/tuppence.jpg)](https://cdn.jsdelivr.net/gh/yuvaraj2404/the-last-crumb@explainers/film/tuppence.mp4)

**[Watch the film](https://cdn.jsdelivr.net/gh/yuvaraj2404/the-last-crumb@explainers/film/tuppence.mp4)** (26 seconds, 1080p, 60 frames a second)

Tuppence is an invented app that sends polite invoice reminders. The film shows how a software launch video can work without a single screenshot: the product screen is rebuilt in code, so it stays sharp, can tilt and zoom, and changes when the product changes. The code is in `src/launch/`.

## Also here: why an F1 car could drive upside down

**[Watch the film](https://cdn.jsdelivr.net/gh/yuvaraj2404/the-last-crumb@explainers/film/f1-upside-down.mp4)** (58 seconds). There is also a [28-second upright version](https://cdn.jsdelivr.net/gh/yuvaraj2404/the-last-crumb@explainers/film/f1-upright.mp4). Downforce explained with air flow, pressure and the square law. Also drawn entirely in code, with an earlier set of tools that is not in this folder.

## Also here: one greeting film for every shop

**[Watch the film](https://cdn.jsdelivr.net/gh/yuvaraj2404/the-last-crumb@explainers/film/shop-greeting.mp4)** (22 seconds, upright). A shop opens its shutter at midnight and the street comes to celebrate. The name on the board, the colour, the goods and the language are settings, so the same scene becomes a new film for every shop. The shops in it are invented.

## How it is put together

| File | Job |
| --- | --- |
| `src/theme.ts` | Every colour, the font and the frame size. Change this file and the whole film follows |
| `src/data/glass-words.json` | When each spoken word starts and ends |
| `src/script.ts` | Lets a scene say "do this on the word *glass*" |
| `src/motion.ts` | Small easing helpers. They all take seconds, so scenes read like a script |
| `src/room.ts` | The lobby, and a real ray cast. The map in the film is calculated, not drawn |
| `src/parts/` | Reusable pieces: the robot from the side and from above, labels, captions |
| `src/film/` | The scenes of the glass wall film |
| `src/launch/` | The launch film: its look, its small parts and its scenes |
| `src/eggs/` | The egg film: `data.ts` holds the prices, `look.tsx` the drawings, `Eggs.tsx` the scenes |

Two details worth a look:

- **The map is honest.** `cast()` in `src/room.ts` sends 300 rays through the room and ignores the glass, exactly like the sensor. The grey "shadows" behind the desk and the pillar come out of that calculation.
- **The story uses it.** You watch the robot draw a complete-looking map first. Only then does the glass wall appear that was there all along.

## Run it

```
npm install
npm run dev            # preview in the browser
npm run render         # writes out/glass-walls.mp4
npm run render:launch  # writes out/tuppence.mp4
npm run render:eggs    # writes out/eggs.mp4
```

## Sources and licences

- Fonts: Manrope, Bricolage Grotesque, Inter and Barlow, SIL Open Font License 1.1
- Voice: computer-generated with Kokoro-82M, Apache 2.0
- Music and effects: written for this film. Soundfont FluidR3 GM (MIT), interface sounds by Kenney (CC0)
- The showreel also shows a reel cut from free Pexels clips, and my browser game The Last Crumb
- Remotion is free for individuals and small companies. See its licence before you use it in a larger one
- Written with AI-assisted tools, and checked against the article above

The code is here to read. Please ask before you reuse it.

Velvet Frames, velvetframe110@gmail.com
