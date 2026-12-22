import { DurableObject } from 'cloudflare:workers';
import { Game } from './game.js';
import { TICK } from '../shared/config.js';
import { MAPS } from '../shared/maps.js';
import assetlinks from '../android/assetlinks.json';

export default {
  fetch(request, env) {
    const path = new URL(request.url).pathname, room = path.match(/^\/ws\/([A-Z]{4})$/)?.[1];
    // Proves to Android that the app and this site belong together, so the app runs full screen.
    if (path === '/.well-known/assetlinks.json') return Response.json(assetlinks);
    if (!room) return env.ASSETS.fetch(request);
    return env.ROOMS.getByName(room).fetch(request);
  },
};

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);

/** One room code = one of these. The whole round lives in memory and ends when everyone leaves. */
export class Room extends DurableObject {
  sockets = new Map();
  timer = null;
  game = this.newGame();

  newGame() {
    return new Game((id, msg) => {
      try {
        this.sockets.get(id)?.send(JSON.stringify(msg));
      } catch {} // the close event does the clean-up
    });
  }

  /** A plain request asks which map is being played, so that a guest can fetch the right one at once. */
  fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return Response.json({ map: this.game.options.map });
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    this.attach(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  attach(ws) {
    let pid = null, second = 0, count = 0;

    ws.addEventListener('message', ({ data }) => {
      const now = Math.floor(Date.now() / 1000);
      if (now !== second) (second = now), (count = 0);
      if (typeof data !== 'string' || data.length > 500 || ++count > 60) return;
      let msg;
      try {
        msg = JSON.parse(data);
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;
      if (pid) {
        if (this.sockets.get(pid) !== ws) return;
        if (msg.t !== 'bye') return this.game.message(pid, msg);
        this.sockets.delete(pid); // left on purpose, so do not keep the seat
        return this.game.leave(pid);
      }
      if (msg.t !== 'join' || typeof msg.pid !== 'string' || !/^[a-z0-9]{8,32}$/.test(msg.pid)) return ws.close(1008, 'bad join');
      if (!this.game.players.size && Object.hasOwn(MAPS, msg.map)) this.game.options.map = msg.map; // the host brings the map they already have
      const old = this.sockets.get(msg.pid);
      this.sockets.set(msg.pid, ws);
      if (!this.game.join(msg.pid, clean(msg.name, 14) || 'Rat', clean(msg.hat, 12))) {
        this.sockets.delete(msg.pid);
        ws.send(JSON.stringify({ t: 'full' }));
        return ws.close(1013, 'full');
      }
      pid = msg.pid;
      old?.close(4001, 'opened elsewhere');
      this.start();
    });

    const drop = () => {
      if (!pid || this.sockets.get(pid) !== ws) return;
      this.sockets.delete(pid);
      this.game.away(pid);
    };
    ws.addEventListener('close', drop);
    ws.addEventListener('error', drop);
  }

  start() {
    if (this.timer) return;
    let last = Date.now();
    this.timer = setInterval(() => {
      const now = Date.now(), dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      try {
        this.game.tick(dt);
      } catch (e) {
        console.error(e);
      }
      if (this.sockets.size || this.game.players.size) return;
      clearInterval(this.timer);
      this.timer = null;
      this.game = this.newGame();
    }, TICK * 1000);
  }
}
