// The addresses under /phone/: Twilio's questions, the pass for the browser phone, and the sockets that go on to a room.
import { signed, accessToken, canCall, refuse, askRoom, connect, after } from './twilio.js';
import { MANAGER } from './lines.js';
import { digits } from './book.js';

const CONSONANTS = 'BCDFGHJKLMNPQRSTVWXZ';
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => CONSONANTS[n % 20]).join('');

export async function phone(request, env) {
  const url = new URL(request.url), [, , what, code] = url.pathname.split('/'), desk = () => env.DESK.getByName('desk');
  const socket = request.headers.get('Upgrade') === 'websocket';

  if ((what === 'watch' || what === 'line' || what === 'relay') && socket && /^[A-Z]{4}$/.test(code ?? '')) {
    // Real calls must carry Twilio's signature. The page's own line may not come from another website.
    if (what === 'relay' && !(await signed(request, env.TWILIO_AUTH_TOKEN))) return new Response('bad signature', { status: 403 });
    if (what !== 'relay' && request.headers.get('Origin') && new URL(request.headers.get('Origin')).host !== url.host) return new Response('other site', { status: 403 });
    if (what === 'watch') await desk().list(code);
    return env.ROOMS.getByName(code).fetch(request);
  }

  if (what === 'info') {
    if (env.TWILIO_NUMBER && /^[A-Z]{4}$/.test(code ?? '')) await desk().list(code); // so that its keys open this room
    return Response.json({ number: env.TWILIO_NUMBER ?? null, browser: canCall(env), keys: /^[A-Z]{4}$/.test(code ?? '') ? digits(code) : null });
  }

  if (what === 'token' && request.method === 'POST') {
    if (!canCall(env)) return new Response('no telephone', { status: 503 });
    const { visitor } = await request.json().catch(() => ({}));
    if (!/^[a-z0-9]{12,40}$/.test(visitor ?? '')) return new Response('who?', { status: 400 });
    if (!(await desk().mayAsk(`address:${request.headers.get('CF-Connecting-IP') ?? ''}`))) return new Response('enough for today', { status: 429 });
    return Response.json({ token: await accessToken(env, `visitor_${visitor}`) });
  }

  if ((what === 'voice' || what === 'after') && request.method === 'POST') {
    const form = Object.fromEntries(await request.formData());
    if (!(await signed(request, env.TWILIO_AUTH_TOKEN, form))) return new Response('bad signature', { status: 403 });
    if (what === 'after') return after();
    if (!(await desk().mayCall(`relay:${form.From ?? ''}`))) return refuse(MANAGER.en.limit);
    const lang = form.lang === 'in' || (!form.lang && /^\+91/.test(form.From ?? '')) ? 'in' : 'en';
    if (/^[A-Z]{4}$/.test(form.room ?? '')) return connect(url.host, form.room, lang); // from the page's call button
    if (url.searchParams.get('step') !== 'room') return askRoom(url.host);
    return connect(url.host, (form.Digits && (await desk().room(form.Digits))) || newCode(), lang);
  }
  return new Response('not found', { status: 404 });
}
