const LOOK_MOUSE = 0.0024, LOOK_TOUCH = 0.006, STICK = 50;
// How quickly the view catches up with the hand, per second. Thumbs report in coarse steps, so they get more easing.
const EASE_MOUSE = 45, EASE_TOUCH = 17;
// A mouse that is not captured stops at the screen's edge, so the outer part of the screen keeps turning (radians per second).
const EDGE = 0.08, EDGE_TURN = 2.4;

/** Keyboard + mouse and touch, both feeding the same { mx, my, run, yaw, pitch }. */
export function createInput({ onAction, onSqueak, onPower, touch = matchMedia('(pointer: coarse)').matches }) {
  const $ = (s) => document.querySelector(s);
  const canvas = $('#game'), base = $('#stick'), knob = $('#stick i');
  const keys = new Set();
  const stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 }, look = { id: null, x: 0, y: 0 };
  let runHeld = false, edge = 0; // edge: -1 = pointer at the far left .. 1 = far right
  const captured = () => document.pointerLockElement === canvas;

  const aim = { yaw: 0, pitch: -0.2 }, view = { yaw: 0, pitch: -0.2 }; // where the hand points, and where the camera is
  const input = {
    mx: 0, my: 0, run: false, touch: false, enabled: false, sense: 1,
    get yaw() { return view.yaw; },
    set yaw(v) { aim.yaw = view.yaw = v; },
    get pitch() { return view.pitch; },
    set pitch(v) { aim.pitch = view.pitch = v; },
    poll(dt) {
      if (input.enabled && !captured()) aim.yaw -= edge * EDGE_TURN * input.sense * dt;
      const k = 1 - Math.exp(-dt * (input.touch ? EASE_TOUCH : EASE_MOUSE));
      view.yaw += (aim.yaw - view.yaw) * k;
      view.pitch += (aim.pitch - view.pitch) * k;
      const on = (...codes) => (input.enabled && codes.some((c) => keys.has(c)) ? 1 : 0);
      let x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + (input.enabled ? stick.x : 0);
      let y = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - (input.enabled ? stick.y : 0);
      const len = Math.max(1, Math.hypot(x, y));
      input.mx = x / len;
      input.my = y / len;
      input.run = input.enabled && (runHeld || !!on('ShiftLeft', 'ShiftRight'));
    },
    release: () => document.pointerLockElement && document.exitPointerLock(),
    /** Hides the pointer so that the mouse only looks around. Fails where the browser wants a click first or never allows it. */
    async capture() {
      if (!input.touch && !captured()) await canvas.requestPointerLock();
    },
  };

  const turn = (dx, dy, k) => {
    aim.yaw -= dx * k * input.sense;
    aim.pitch = Math.max(-1.2, Math.min(1, aim.pitch - dy * k * input.sense));
  };
  const setTouch = () => {
    input.touch = true;
    document.body.classList.add('touch');
  };
  if (touch) setTouch();

  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey) return;
    if (input.enabled && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault();
    keys.add(e.code);
    if (!input.enabled || e.repeat) return;
    if (e.code === 'KeyE' || e.code === 'Space') onAction();
    if (e.code === 'KeyQ') onSqueak();
    if (e.code === 'KeyF') onPower();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => {
    keys.clear();
    runHeld = false;
    edge = 0;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (input.touch || !input.enabled) return;
    if (e.button === 2) return onPower();
    if (e.button) return;
    if (captured()) return onAction();
    input.capture().catch(onAction); // no capture here: then a click is just a click
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  document.documentElement.addEventListener('mouseleave', () => (edge = 0));
  addEventListener('mousemove', (e) => {
    const side = e.clientX / innerWidth, push = Math.max(0, EDGE - Math.min(side, 1 - side)) / EDGE;
    edge = captured() || e.target !== canvas ? 0 : side < 0.5 ? -push : push;
    if (input.touch || !input.enabled) return;
    // Some browsers report one huge jump when the pointer locks.
    if (Math.abs(e.movementX) < 200 && Math.abs(e.movementY) < 200) turn(e.movementX, e.movementY, LOOK_MOUSE);
  });

  const onTouch = (type, fn) =>
    canvas.addEventListener(type, (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) fn(t);
    }, { passive: false });
  onTouch('touchstart', (t) => {
    setTouch();
    if (t.clientX < innerWidth * 0.45 && stick.id === null) {
      Object.assign(stick, { id: t.identifier, x0: t.clientX, y0: t.clientY });
      base.style.cssText = `display:block;left:${t.clientX - 65}px;top:${t.clientY - 65}px`;
    } else if (look.id === null) Object.assign(look, { id: t.identifier, x: t.clientX, y: t.clientY });
  });
  onTouch('touchmove', (t) => {
    if (t.identifier === stick.id) {
      const dx = t.clientX - stick.x0, dy = t.clientY - stick.y0, k = Math.min(1, STICK / (Math.hypot(dx, dy) || 1));
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      const far = Math.hypot(dx, dy) * k > STICK * 0.15;
      stick.x = far ? (dx * k) / STICK : 0;
      stick.y = far ? (dy * k) / STICK : 0;
    } else if (t.identifier === look.id) {
      turn(t.clientX - look.x, t.clientY - look.y, LOOK_TOUCH);
      Object.assign(look, { x: t.clientX, y: t.clientY });
    }
  });
  const lift = (t) => {
    if (t.identifier === look.id) look.id = null;
    if (t.identifier !== stick.id) return;
    Object.assign(stick, { id: null, x: 0, y: 0 });
    base.style.display = 'none';
    knob.style.transform = '';
  };
  onTouch('touchend', lift);
  onTouch('touchcancel', lift);

  const press = (sel, down, up) => {
    const el = $(sel);
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (input.enabled) down();
    });
    if (up) for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, up);
  };
  press('#act', () => onAction());
  press('#squeak', () => onSqueak());
  press('#power', () => onPower());
  press('#run', () => (runHeld = true), () => (runHeld = false));
  return input;
}
