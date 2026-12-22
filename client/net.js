export const session = (() => {
  try {
    sessionStorage.setItem('t', '1');
    return sessionStorage;
  } catch {
    return new Map(); // private mode: identity lasts until the tab reloads
  }
})();
session.getItem ??= Map.prototype.get.bind(session);
session.setItem ??= Map.prototype.set.bind(session);

function myId() {
  let id = session.getItem('pid');
  if (!id) session.setItem('pid', (id = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, '0')).join('')));
  return id;
}

/** Connects to a room and keeps reconnecting (phones drop the socket when they lock). */
export function connect(room, who, onMessage, onStatus) {
  let ws, tries = 0, closed = false, timer;
  const open = () => {
    clearTimeout(timer);
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${room}`);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', pid: myId(), ...who }));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'welcome') (tries = 0), onStatus('open');
      if (m.t === 'full') closed = true;
      onMessage(m);
    };
    const mine = ws;
    ws.onclose = (e) => {
      if (closed || mine !== ws) return;
      if (e.code === 4001) return onStatus('elsewhere');
      onStatus(++tries > 8 ? 'failed' : 'retry');
      if (tries <= 8) timer = setTimeout(open, Math.min(4000, 300 * 2 ** tries));
    };
  };
  open();
  // Back from the lock screen or a dead spot: try at once instead of waiting out the pause.
  const wake = () => {
    if (closed || document.hidden || ws.readyState < 2) return;
    tries = 0;
    open();
  };
  document.addEventListener('visibilitychange', wake);
  addEventListener('online', wake);
  return {
    send: (m) => ws.readyState === 1 && ws.send(JSON.stringify(m)),
    close() {
      closed = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
      removeEventListener('online', wake);
      if (ws.readyState === 1) ws.send('{"t":"bye"}');
      ws.close();
    },
  };
}
