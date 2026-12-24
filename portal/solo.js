// Plays a round right here in the page: the same rules as in a room, without a server.
import { Game } from '../src/game.js';
import { TICK } from '../shared/config.js';
import { optionsFor } from './nights.js';

const ME = 'me';

/**
 * Starts a night. onMessage(m) gets what a server would have sent.
 * onLast(why) is asked when the night is about to be lost: return true to hold everything until second() or giveUp() is called.
 */
export function startNight(night, { name, hat, ease = 0, power = null }, onMessage, onLast) {
  let running = true, frame = 0, last = performance.now(), spare = 0, inbox = [], lost = null;
  // Answers arrive after the current picture is done, as they would from a server.
  const game = new Game((id, m) => {
    if (id !== ME) return;
    if (!inbox.length) queueMicrotask(deliver);
    inbox.push(m);
  });
  const deliver = () => {
    const now = inbox;
    inbox = [];
    for (const m of now) if (!closed) onMessage(m.t === 'round' ? { ...m, card: { title: night.name, text: night.text } } : m);
  };
  let closed = false;
  const end = game.end.bind(game);
  game.end = (winner, why, ...more) => {
    if (winner === 'gus' && !lost && onLast?.(why)) return void ((lost = why), (running = false));
    end(winner, why, ...more);
  };
  const step = (now) => {
    if (closed) return;
    frame = requestAnimationFrame(step);
    const dt = Math.min(0.1, (now - last) / 1000); // as in client/play.js: a slow device slows down everybody alike
    last = now;
    if (!running) return void (spare = 0);
    for (spare += dt; spare >= TICK && running && !closed; spare -= TICK) game.tick(TICK);
  };

  game.join(ME, name, hat);
  Object.assign(game.options, optionsFor(night, ease));
  game.message(ME, { t: 'start' });
  const me = game.players.get(ME);
  if (power) game.givePower(me, power);
  frame = requestAnimationFrame(step);

  return {
    game,
    send: (m) => running && !closed && game.message(ME, m),
    pause(on) {
      running = !on && !(lost && lost !== 'used');
      last = performance.now();
    },
    /** One more life after the last catch, or a little more night. */
    second() {
      if (lost === 'sunrise') (game.left += 45), (game.night += 45);
      else {
        game.catches--;
        me.cagedFor = 99; // the cage opens at once
        game.gus.stun = Math.max(game.gus.stun, 3);
      }
      lost = 'used';
      running = true;
      last = performance.now();
    },
    giveUp() {
      const why = lost;
      lost = 'used';
      running = true;
      end('gus', why);
    },
    close() {
      closed = true;
      cancelAnimationFrame(frame);
    },
  };
}
