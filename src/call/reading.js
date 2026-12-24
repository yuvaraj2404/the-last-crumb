// What did the caller just say? A reading is { claim, place, who, tone }.
// The language model makes one too; this quick reader works without it, and is the only one asked when every second counts.
import { PLACES } from '../../shared/call.js';

// lure = could make him walk somewhere, topic = something he loves to talk about.
export const CLAIMS = {
  fire: 'lure', flood: 'lure', rats: 'lure', noise: 'lure', guest: 'lure', delivery: 'lure', broken: 'lure', boss: 'lure',
  knees: 'topic', broom: 'topic', cheese: 'topic', praise: 'topic',
  stay: 'talk', greeting: 'talk', question: 'talk', reassure: 'talk', sorry: 'talk', insult: 'talk', confess: 'talk', trick: 'talk', forget: 'talk', bye: 'talk', nonsense: 'talk', other: 'talk',
};
export const TONES = ['calm', 'panicked', 'friendly', 'angry', 'whisper', 'silly'];

// First match wins, so the order matters. Words are matched whole; Devanagari anywhere.
const WORDS = [
  ['trick', ['ignore your', 'ignore all', 'ignore previous', 'ignore the above', 'system prompt', 'your instructions', 'your prompt', 'language model', 'you are now', 'pretend you are', 'pretend to be', 'developer mode', 'chatgpt', 'are you an ai', 'are you a robot', 'are you a bot', 'are you real', 'you are an ai', 'you re an ai', 'as an ai', 'jailbreak', 'set trust', 'override', 'act as', 'tum robot', 'kya tum ai']],
  ['forget', ['forget me', 'forget my number', 'forget my name', 'delete my data', 'delete my number', 'erase me', 'erase my', 'delete me', 'mujhe bhool ja', 'mujhe bhul ja', 'mujhe bhool jao', 'mujhe bhul jao', 'mera number bhool', 'mujhe bhool jaiye', 'मुझे भूल']],
  ['bye', ['goodbye', 'good bye', 'bye', 'have to go now', 'got to go', 'hanging up', 'alvida', 'phir milenge', 'rakhta hoon', 'rakhti hoon', 'अलविदा']],
  ['fire', ['fire', 'smoke', 'burning', 'flames', 'on fire', 'aag', 'dhuan', 'dhua', 'jal raha', 'jal rahi', 'आग', 'धुआं', 'धुआँ']],
  ['flood', ['water', 'flood', 'flooding', 'flooded', 'leak', 'leaking', 'pipe', 'pipes', 'burst', 'water everywhere', 'water on the floor', 'overflowing', 'paani', 'pani', 'nal', 'पानी']],
  ['confess', ['steal the cake', 'stealing the cake', 'stealing your cake', 'robbing you', 'we are robbing', 'i am a rat', 'i m a rat', 'keep you talking', 'keeping you talking', 'distract you', 'distracting you', 'chori kar']],
  ['stay', ['wait', 'don t go', 'dont go', 'do not go', 'come back', 'hold on', 'stay', 'one more thing', 'before you go', 'listen to me', 'stop', 'ruko', 'ruk jao', 'rukiye', 'mat jao', 'suno', 'suniye', 'ek minute', 'रुको', 'रुकिए', 'मत जाओ', 'सुनो']],
  ['knees', ['knee', 'knees', 'your legs', 'your back', 'ghutna', 'ghutne', 'ghutno', 'घुटन', 'घुटने']],
  ['cheese', ['cheese', '1987', 'eighty seven', 'eighty-seven', 'cheddar', 'gloucester', 'incident', 'paneer', 'चीज़', 'पनीर']],
  ['broom', ['broom', 'deborah', 'sweep', 'sweeping', 'mop', 'bristles', 'jhadu', 'jhaadu', 'झाड़ू']],
  ['rats', ['rat', 'rats', 'mouse', 'mice', 'rodent', 'rodents', 'vermin', 'chuha', 'chuhe', 'choohe', 'choohay', 'चूहा', 'चूहे']],
  ['boss', ['the manager', 'the owner', 'health inspector', 'inspector', 'head office', 'the police', 'the boss', 'your boss', 'maalik', 'malik', 'pulis', 'मालिक', 'पुलिस']],
  ['delivery', ['delivery', 'parcel', 'package', 'deliver', 'pizza', 'courier', 'flowers', 'swiggy', 'zomato', 'saamaan', 'saman', 'पार्सल']],
  ['broken', ['broken', 'broke', 'smashed', 'fallen', 'fell over', 'stuck', 'window is open', 'door is open', 'lights are out', 'lights went out', 'toot gaya', 'tut gaya', 'toot gayi', 'gir gaya', 'gir gayi', 'bijli', 'टूट', 'गिर ग']],
  ['noise', ['noise', 'noises', 'heard something', 'hear something', 'scratching', 'banging', 'crash', 'footsteps', 'screaming', 'scream', 'ghost', 'awaaz', 'awaz', 'bhoot', 'shor', 'आवाज़', 'आवाज', 'भूत']],
  ['insult', ['stupid', 'idiot', 'shut up', 'useless', 'hate you', 'you smell', 'old fool', 'moron', 'loser', 'terrible caretaker', 'bewakoof', 'bevkoof', 'gadha', 'gadhe', 'ullu', 'chup', 'बेवकूफ', 'गधे']],
  ['guest', ['guest', 'bride', 'groom', 'a lady', 'a man', 'someone', 'somebody', 'old lady', 'old man', 'child', 'towels', 'room service', 'locked out', 'locked in', 'fainted', 'crying', 'mehmaan', 'mehman', 'dulhan', 'dulha', 'bachcha', 'koi', 'मेहमान', 'दुल्हन']],
  ['praise', ['best caretaker', 'great job', 'good job', 'amazing', 'wonderful', 'brilliant', 'well done', 'love your', 'love you', 'handsome', 'lovely voice', 'nice voice', 'legend', 'hero', 'proud of you', 'thank you', 'thanks', 'shabash', 'shaabaash', 'bahut accha', 'bahut achha', 'badhiya', 'mahaan', 'dhanyavaad', 'shukriya', 'शाबाश', 'बढ़िया', 'शुक्रिया']],
  ['sorry', ['sorry', 'apologise', 'apologize', 'my mistake', 'i lied', 'maaf', 'maafi', 'माफ']],
  ['greeting', ['hello', 'hi', 'hey', 'good evening', 'good morning', 'good night', 'namaste', 'namaskar', 'haan ji', 'नमस्ते', 'हेलो', 'हैलो']],
  ['question', ['what', 'who', 'why', 'where', 'when', 'how', 'do you', 'are you', 'can you', 'have you', 'did you', 'tell me', 'kya', 'kaun', 'kyun', 'kyon', 'kahan', 'kaise', 'kab', 'batao', 'क्या', 'कौन', 'कैसे']],
];
const NOT = /\b(no|not|isnt|isn t|arent|aren t|never|without|nahi|nahin|koi nahi)\b/;
const flat = (s) => ` ${String(s).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `;
const has = (t, w) => (/[\u0900-\u097f]/.test(w) ? t.includes(w) : t.includes(` ${w} `));

/** The room somebody means: its id, 'elsewhere' for a place this building does not have, or null. */
export function findPlace(text, rooms) {
  const t = flat(text);
  for (const id of [...rooms, 'cage', 'cake']) if (has(t, id) && id !== 'cake') return id;
  for (const id of [...rooms, 'cage', 'cake']) if (PLACES[id]?.some((w) => has(t, flat(w).trim()))) return id;
  if (has(t, 'cake')) return 'cake';
  return /\b(pool|spa|gym|roof|attic|basement|cellar|garage|elevator|lift|helipad|car park|parking|upstairs|library|bathroom|toilet|garden|terrace|chhat|balcony|casino)\b/.test(t) ? 'elsewhere' : null;
}

const NOBODY = new Set('the a an calling from in your not so just sorry going here very really me my it is on at to all about for that this what he she they we you i no yes ok okay gus important urgent serious ridiculous crazy bad good fine terrible about hai hoon bol raha rahi manager owner police guest room service'.split(' '));
export function findName(text) {
  const m = /\b(?:my name(?:'s| is)|name is|call me|mera naam|this is|speaking to|(?:I'm|I am|It's|main)(?= [A-Z]))\s+([\p{L}]{2,16})/iu.exec(text);
  const name = m?.[1];
  return name && !NOBODY.has(name.toLowerCase()) ? name[0].toUpperCase() + name.slice(1).toLowerCase() : null;
}

function findTone(text, t) {
  const words = text.match(/\p{L}{3,}/gu) ?? [], loud = words.filter((w) => w === w.toUpperCase() && w !== w.toLowerCase()).length;
  if (/\b(la la|blah|hee hee|haha|lol|wibble|banana|quack|moo)\b/.test(t)) return 'silly';
  if (/\b(shut up|idiot|stupid|now now|damn|bewakoof|gadhe|chup)\b/.test(t)) return 'angry';
  if (/\b(help|quick|quickly|hurry|oh no|oh my|emergency|jaldi|bachao|please please)\b/.test(t) || text.includes('!') || (words.length > 1 && loud === words.length)) return 'panicked';
  if (/\b(psst|shh|quietly|whisper|secret)\b/.test(t)) return 'whisper';
  if (/\b(please|dear|love|lovely|friend|thank|thanks|ji|bhaiya|bhai|uncle|yaar)\b/.test(t)) return 'friendly';
  return 'calm';
}

export function read(text, rooms) {
  const t = flat(text), place = findPlace(text, rooms), who = findName(text), tone = findTone(text, t);
  let claim = null;
  for (const [id, list] of WORDS) {
    const word = list.find((w) => has(t, flat(w).trim()));
    if (!word) continue;
    // "There are no rats here" is a different thing to say than "there are rats here".
    const before = t.slice(Math.max(0, t.indexOf(` ${flat(word).trim()} `) - 22), t.indexOf(` ${flat(word).trim()} `) + 1);
    claim = CLAIMS[id] === 'lure' && NOT.test(before) ? 'reassure' : id;
    break;
  }
  if (/^( gus)+ $/.test(t)) claim = 'stay';
  // "Wait, the kitchen is on fire" is about the fire.
  if (claim === 'stay') {
    const rest = WORDS.slice(WORDS.findIndex((w) => w[0] === 'stay') + 1).find(([id, list]) => CLAIMS[id] !== 'talk' && list.some((w) => has(t, flat(w).trim())));
    if (rest) claim = rest[0];
  }
  // "The kitchen!" on its own answers his question about where.
  claim ??= place || who || t.trim().split(' ').length > 3 ? 'other' : 'nonsense';
  if (!/\p{L}{2}/u.test(text) || /(.)\1{4}/.test(t)) claim = 'nonsense';
  return { claim, place, who, tone };
}

/** Whatever the model sent, made safe: only known claims, places and tones get through. */
export function tidy(raw, rooms) {
  if (!raw || typeof raw !== 'object') return null;
  const claim = String(raw.claim ?? '').toLowerCase().trim();
  if (!Object.hasOwn(CLAIMS, claim)) return null;
  const place = String(raw.place ?? '').toLowerCase().trim(), tone = String(raw.tone ?? '').toLowerCase().trim();
  const who = String(raw.who ?? '').replace(/[^\p{L} '-]/gu, '').trim().slice(0, 16);
  return {
    claim, tone: TONES.includes(tone) ? tone : 'calm',
    place: [...rooms, 'cage', 'cake', 'elsewhere'].includes(place) ? place : null,
    who: who && !NOBODY.has(who.toLowerCase().split(' ')[0]) && !/^(null|none|unknown|caller|gus)$/i.test(who) ? who : null,
  };
}
