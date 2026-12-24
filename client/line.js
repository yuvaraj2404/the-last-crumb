// The page's own telephone line. It says and hears exactly what Twilio's Conversation Relay would, over the same kind of socket,
// so a call without a phone company runs through the same code as a real one.
import { PACE } from '../shared/call.js';

const PITCH = { 'en-GB': [0.55, 0.92], 'en-IN': [0.6, 0.95], 'en-US': [1.1, 1.05], 'en-AU': [1.9, 1.2] }; // Gus, Gus in Hinglish, the manager, Cousin Nibs
const synth = window.speechSynthesis;

/** on = { open, speaking(yes), firstSound(ms), close(why) }. sound = false: nothing is heard, but every line still takes its time. */
export function openLine({ code, visitor, lang, on, sound = true }) {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/phone/line/${code}`);
  let queue = [], now = null, open = '', openCode = '', closed = false, first = 0;
  const send = (m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
  ws.onopen = () => (send({ type: 'setup', sessionId: 'page', callSid: 'page', from: visitor, to: 'gus', direction: 'inbound', customParameters: { lang } }), on.open());

  function voiceFor(code) {
    const all = synth?.getVoices() ?? [], own = all.filter((v) => v.lang.replace('_', '-').startsWith(code)), any = all.filter((v) => v.lang.startsWith('en'));
    const list = own.length ? own : any;
    return list.find((v) => /male|daniel|george|ryan|ravi|rishi|prabhat/i.test(v.name) && !/female/i.test(v.name)) ?? list[0];
  }

  /** Speaks the next line of the queue, or only waits as long as it would take. */
  function next() {
    if (now || !queue.length || closed) return;
    now = queue.shift();
    const item = now, began = performance.now(), words = item.text.split(/\s+/).length;
    item.at = () => Math.min(item.text.length, item.reached ?? Math.round((((performance.now() - began) / 1000) * PACE * item.text.length) / words));
    const done = () => {
      if (now !== item) return;
      clearTimeout(item.timer);
      now = null;
      queue.length ? next() : on.speaking(false);
    };
    on.speaking(true);
    const voice = sound && voiceFor(item.code);
    if (!voice) return void (item.timer = setTimeout(done, (words / PACE) * 1000));
    const u = new SpeechSynthesisUtterance(item.text), [pitch, rate] = PITCH[item.code] ?? [1, 1];
    Object.assign(u, { voice, lang: voice.lang, pitch, rate });
    u.onstart = () => first && (on.firstSound(performance.now() - first), (first = 0));
    u.onboundary = (e) => (item.reached = e.charIndex);
    u.onend = u.onerror = done;
    item.timer = setTimeout(done, (words / PACE) * 1700 + 3000); // some browsers forget to say that they are done
    synth.speak(u);
  }
  function stop() {
    if (now) clearTimeout(now.timer);
    now = null;
    queue = [];
    synth?.cancel();
  }

  const files = {};
  function play(source) {
    if (!sound) return;
    const url = new URL(source).pathname; // the same file, from wherever this page came
    const a = (files[url] ??= new Audio(url));
    a.volume = 0.5;
    a.currentTime = 0;
    a.play().catch(() => {});
  }

  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.type === 'text') {
      if (!open && m.token && m.preemptible && now?.soft) stop();
      open += m.token;
      openCode = m.lang ?? openCode;
      // Long answers are spoken sentence by sentence while the rest is still being written.
      const cut = m.last ? open.length : (/^[\s\S]*[.?!…](?=\s)/.exec(open)?.[0].length ?? 0);
      const text = open.slice(0, cut).trim();
      if (text) queue.push({ text, code: openCode, soft: m.preemptible });
      open = m.last ? '' : open.slice(cut);
      next();
    } else if (m.type === 'play') play(m.source);
    else if (m.type === 'end') {
      closed = true;
      stop();
      on.close(JSON.parse(m.handoffData ?? '{}').why);
      ws.close();
    }
  };
  ws.onclose = () => closed || ((closed = true), stop(), on.close('lost'));

  return {
    /** The caller opens their mouth: he stops, and learns how far he was heard. */
    cutIn() {
      if (!now) return;
      const heard = now.text.slice(0, now.at()).replace(/\s+\S*$/, '');
      stop();
      open = '';
      on.speaking(false);
      send({ type: 'interrupt', utteranceUntilInterrupt: heard, durationUntilInterruptMs: '0' });
    },
    say(text) {
      this.cutIn();
      first = performance.now();
      send({ type: 'prompt', voicePrompt: text, lang: lang === 'in' ? 'hi-IN' : 'en-GB', last: true });
    },
    key: (digit) => send({ type: 'dtmf', digit }),
    hangUp: () => (stop(), (closed = true), ws.close(), on.close('left')),
    get speaking() { return !!now; },
    set sound(yes) { (sound = yes) || synth?.cancel(); },
  };
}

/** Browser speech recognition, held open while a button is down. Null where the browser has none. */
export function createEars({ lang, heard, error }) {
  const Rec = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Rec) return null;
  let rec = null, text = '';
  return {
    start() {
      rec?.abort();
      text = '';
      rec = Object.assign(new Rec(), { lang: lang() === 'in' ? 'hi-IN' : 'en-GB', interimResults: true, continuous: true });
      rec.onresult = (e) => heard((text = [...e.results].map((r) => r[0].transcript).join(' ')), false);
      rec.onerror = (e) => e.error !== 'aborted' && e.error !== 'no-speech' && error(e.error);
      rec.onend = () => (text.trim() && heard(text.trim(), true), (rec = null));
      rec.start();
    },
    stop: () => rec?.stop(),
  };
}
