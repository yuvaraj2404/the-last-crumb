// Everything that is Twilio's: signatures, call instructions (TwiML) and passes for the browser phone. No library, only WebCrypto.
import { VOICES, TTS, EARS, LIMITS } from '../../shared/call.js';

const bytes = (s) => new TextEncoder().encode(s);
const b64 = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer)));
const b64url = (buffer) => b64(buffer).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hmac = async (hash, secret, text) => crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', bytes(secret), { name: 'HMAC', hash }, false, ['sign']), bytes(text));

/** Compares without telling by its speed how much was right. */
function same(a, b) {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return !d;
}

/** Twilio signs the full address followed by every form field, sorted by name. For a socket the scheme may be written either way. */
export async function signed(request, token, params = {}) {
  const given = request.headers.get('X-Twilio-Signature');
  if (!token || !given) return false;
  const settings = request.headers.get('X-Twilio-Webhooks-Signature-Settings') ?? '', hash = /algorithm=HMAC_SHA256/i.test(settings) ? 'SHA-256' : 'SHA-1';
  const rest = request.url.replace(/^[a-z]+:\/\//i, ''), fields = Object.keys(params).sort().map((k) => k + params[k]).join('');
  const schemes = request.headers.get('Upgrade') === 'websocket' ? ['wss://', 'https://'] : ['https://'];
  for (const scheme of schemes) for (const url of [scheme + rest, scheme + rest.replace(/^([^/:]+)(?=\/)/, '$1:443')]) {
    if (same(given, b64(await hmac(hash, token, url + fields)))) return true;
  }
  return false;
}

/** A pass that lets one browser call our own app and nothing else. */
export async function accessToken(env, identity, now = Math.floor(Date.now() / 1000)) {
  const head = { cty: 'twilio-fpa;v=1', typ: 'JWT', alg: 'HS256' };
  const body = {
    jti: `${env.TWILIO_API_KEY}-${now}`, iss: env.TWILIO_API_KEY, sub: env.TWILIO_ACCOUNT_SID, iat: now, exp: now + LIMITS.tokenSeconds,
    grants: { identity, voice: { outgoing: { application_sid: env.TWILIO_APP_SID } } },
  };
  const text = [head, body].map((o) => b64url(bytes(JSON.stringify(o)))).join('.');
  return `${text}.${b64url(await hmac('SHA-256', env.TWILIO_API_SECRET, text))}`;
}
export const canCall = (env) => !!(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_API_KEY && env.TWILIO_API_SECRET && env.TWILIO_APP_SID);

const esc = (s) => String(s).replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
const xml = (inner) => new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${inner}</Response>`, { headers: { 'Content-Type': 'text/xml; charset=utf-8' } });
const talk = (text) => `<Say voice="${TTS}.${VOICES.manager.voice}">${esc(text)}</Say>`;

export const refuse = (text) => xml(`${talk(text)}<Hangup/>`);

/** Asks for the four letters of a friend's room; without them the caller gets a hotel full of bot rats. */
export const askRoom = (host) => xml(`<Gather input="dtmf" numDigits="4" timeout="4" action="https://${esc(host)}/phone/voice?step=room">${talk('Grand Marigold Hotel. If a friend gave you a room code, press its four letters now. If not, wait a moment.')}</Gather><Redirect>https://${esc(host)}/phone/voice?step=room</Redirect>`);

export function connect(host, code, lang) {
  const gus = lang === 'in' ? VOICES.desi : VOICES.gus;
  const people = Object.values(VOICES).map((v) => `<Language code="${v.code}" ttsProvider="${TTS}" voice="${v.voice}" transcriptionProvider="${EARS.provider}"/>`).join('');
  const hints = 'Gus, Deborah, Nibs, Pemberton, Marigold, pantry, laundry, ballroom, lobby, kitchen';
  return xml(`<Connect action="https://${esc(host)}/phone/after"><ConversationRelay url="wss://${esc(host)}/phone/relay/${esc(code)}" language="${gus.code}" ttsLanguage="${gus.code}" transcriptionLanguage="${EARS[lang]}" ttsProvider="${TTS}" voice="${gus.voice}" transcriptionProvider="${EARS.provider}" interruptible="any" interruptSensitivity="high" reportInputDuringAgentSpeech="true" preemptible="true" dtmfDetection="true" hints="${hints}">${people}<Parameter name="lang" value="${lang}"/></ConversationRelay></Connect>`);
}
export const after = () => xml('<Hangup/>');
