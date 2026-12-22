# The Last Crumb: build prompt

Build an original browser party game for 1-8 friends on a mix of laptops and phones. One link, no install, no accounts.

## Fantasy
The Crumb family of rats has lived in the walls of the Grand Marigold Hotel for 100 years. Tonight is the biggest wedding of the year, and Gus the exterminator seals the walls at sunrise. The Crumbs want one last heist: steal the entire wedding cake.

## Core loop (5 minute round)
1. **Blend.** 16 ordinary rats wander the hotel. A player rat that walks looks identical to them, for Gus. Rats see each other's hats and names; Gus never receives that data.
2. **Steal.** Three to five pieces of loot (more for bigger families) sit in random spots. Heavy loot needs 2-3 rats. Dragging or running gives you away.
3. **Rescue.** Gus's broom sends a player rat to the cage. Friends open it by standing next to it for 3 seconds. If he hits an ordinary rat he slips for 3 seconds.
4. **Power up.** A golden crumb, or getting loot home, gives a random power-up: Zoomies, Wind-up Rat, Butter Trap, Flour Cloud, Mighty Cheese. One held at a time. Gus never sees crumbs.
5. **Twist.** From the second round on: Blackout, Rat Convention, Crumb Party or Fresh Wax. Gus has a whistle that freezes ordinary rats, so whoever moves is a player.
6. **Cake.** Bring it all home and the cake trolley unlocks. Gallop with it for two seconds and it topples.

Rats win when the cake reaches a rat hole. There are two, in opposite corners, so Gus cannot guard both. Gus wins when every rat is caged or the sun rises. The Gus role rotates; a bot plays him for groups of 1-2 or when the host asks.
With nobody left to help, one or two rats wriggle out by themselves after 6 seconds: one rat has three lives, two share four. Three or more lose as soon as all are caged.

## Look and feel
Realistic. The Grand Marigold at night: scanned furniture and materials, bounced light baked in Blender, a real rat with fur, a real man with a broom. Everything is seen at rat height, so furniture towers over you. City lights behind the windows turn to sunrise as the clock runs down. Gus plays in first person.

## Physics
Shared by everyone (server): loot has mass and friction, swings around the paws that hold it, bounces off walls and slides on when dropped. Push it from behind or pull it along. The bust and the cake are too tall to go under tables. The cake is a tower on a spring: walking is safe, galloping shakes it at its own rhythm until it falls. The broom sends rats flying. Rats are quick on their feet, Gus is heavy.
Only for show (each screen): apples, goblets, bottles and croissants that get knocked about.

## Controls
| | Laptop | Phone |
|---|---|---|
| Move | WASD / arrows | left thumb stick |
| Look | move the mouse, no click or drag | drag right side |
| Run (rats) | Shift | hold RUN |
| Action: grab, drop, tunnel / swing | E, Space or click | big button |
| Squeak | Q | small button |
| Use power-up | F or right click | power button |

## Architecture
- `shared/config.js`: tuning and layout. `shared/collide.js`: 2D collision. Used by server and client.
- `src/game.js`: the rules, a pure class with no network or timers, so tests can run whole rounds.
- `src/bots.js`: ordinary rats and bot Gus.
- `src/worker.js`: Cloudflare Worker plus one Durable Object per room code, WebSocket JSON.
- `client/`: Three.js renderer, input, HUD, sound.
- Each client moves its own character and the server checks speed and walls. The server owns everything else (loot, cage, tunnels, hits). Other characters are drawn 120 ms in the past, interpolated.
- Rooms you cannot see are skipped. Phones: capped pixel ratio, no bloom, lighter rats, thinner fur. Slow machines lose fur, then resolution, then bloom.

## Done means
Rules tests pass; several real browser clients can join one room, play a full round, win and lose; laptop and phone layouts both playable; no console errors.

## Later additions
- **Dropouts:** a player who loses connection keeps their place for 20 seconds; a bot covers for an absent Gus.
- **Pause menu:** Esc or the menu button: look speed, resume, leave the room.
- **Look:** AgX film colours, reflections that follow each room's walls, fine grain on surfaces up close, dust in the air, light through the windows, soft smoke. Phones load smaller pictures from `public/models/phone/`.
- **Polished floors:** computers mirror the live room in the glossy floors; the mirror is the first thing dropped on a slow machine, and phones skip it. Fresh Wax makes every polished floor shinier.
- **Impact:** the camera shakes when the broom lands, the cake falls or Gus steps close to a rat (off with the system's reduced motion setting). In a Blackout rats can see the beam of Gus's torch.
