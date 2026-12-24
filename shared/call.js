// Every number and name of the telephone. Limits come first, because calls cost money.
export const LIMITS = {
  seconds: 240, // one call, counted from the first word
  perCaller: 12, // calls a day from one number or one browser
  perDay: 200, // real calls a day from everybody
  pagePerDay: 2000, // calls a day over the page's own line, which cost nothing but a little of the model
  modelTurns: 150, // replies a day written by the language model; after that Gus speaks from his script
  pageShare: 0.6, // the page's own line may use this much of them, so that it cannot silence the real phone
  turns: 45, // things one caller can say in one call
  words: 60, // of what a caller says, the rest is dropped
  keepDays: 90, // a caller who stays away this long is forgotten
  tokenSeconds: 900, // how long a browser may start a call after asking to
};

// The language model behind Gus. src/call/brain.js is the only file that knows whose it is.
export const MODEL = { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', maxTokens: 170, temperature: 0.8, firstWord: 2500 }; // firstWord = ms he waits for it before he falls back on his script

// Conversation Relay picks the voice by language code, so every person on the line gets a code of their own.
export const VOICES = {
  gus: { code: 'en-GB', voice: 'en-GB-Chirp3-HD-Charon' },
  desi: { code: 'en-IN', voice: 'en-IN-Chirp3-HD-Charon' }, // Gus in Indian English and Hinglish
  manager: { code: 'en-US', voice: 'en-US-Chirp3-HD-Orus' },
  nibs: { code: 'en-AU', voice: 'en-AU-Chirp3-HD-Leda' },
};
export const TTS = 'Google';
export const EARS = { provider: 'Deepgram', en: 'en-GB', in: 'hi-IN' }; // who writes down what the caller says, and in which language

// Trust and patience run from 0 to 100. At 0 he hangs up.
export const MOOD = {
  trust: 58, patience: 72,
  drain: 0.5, // patience lost each second he stands there
  believe: 55, // a story worth this much sends him walking
  pull: 40, // words worth this much hold him back when he is about to go
  absorbed: 6, // seconds in which he sees nothing after a favourite subject
};

export const BODY = {
  walk: 4.2, // to the phone, and to wherever he was sent
  stroll: 1.25, // while he talks
  look: 2.6, // seconds he looks round when he gets there
  sight: 13, ear: 4.5, // metres
  window: 4.5, // seconds to cut in after he has said that he is going
  held: 6, // and once somebody has cut in, seconds to finish the sentence
  hunt: 11, // seconds he hunts with the phone in his hand before he asks who is still there
  calm: 9, // seconds between two outbursts
  blind: 16, // seconds after one sighting before the next
  nose: 0.75, // how often his feet take him towards the thieves while he talks
};
export const SILENCE = [6, 6, 6]; // seconds of nothing before he says something about it; after the last one he hangs up
export const PACE = 2.7; // words a second, to guess how far he has got

// Where the little telephone table stands on each map. Gus talks a step in front of it (south).
export const PHONES = {
  hotel: { x: -10.2, z: -11.8 }, castle: { x: 2.6, z: 3.7 }, garden: { x: 3.6, z: 5.6 }, works: { x: 0, z: 2.8 }, wharf: { x: 2.6, z: 3.8 }, market: { x: 2.6, z: 5.4 },
};

export const KEYS = {
  0: 'Hear the keys again', 1: 'Cousin Nibs whispers what is going on', 2: 'English or Hinglish', 3: 'Ask for the night manager', 4: 'Drop a tray in another room (once)', 6: 'Say that again', 9: 'Forget me', '#': 'Hang up',
};

// Other words people use for the rooms. The room names themselves always work.
export const PLACES = {
  lobby: ['reception', 'front desk', 'foyer', 'entrance', 'लॉबी', 'रिसेप्शन'], ballroom: ['ball room', 'dance floor', 'dining', 'wedding hall', 'party', 'बॉलरूम'], kitchen: ['oven', 'stove', 'fridge', 'rasoi', 'kichan', 'रसोई', 'किचन'],
  laundry: ['washing', 'washer', 'dryer', 'sheets', 'dhobi', 'लॉन्ड्री'], hall: ['corridor', 'hallway', 'passage', 'हॉल'], pantry: ['larder', 'store room', 'storeroom', 'godown', 'bhandar', 'पैंट्री'],
  chapel: ['church', 'altar'], greathall: ['great hall', 'banquet'], armoury: ['armory', 'weapons', 'cannon'], crypt: ['tomb', 'graves'], gate: ['gatehouse', 'drawbridge'], scullery: ['kitchen', 'sink'],
  cage: ['the cage', 'pinjra', 'पिंजरा'], cake: ['wedding cake', 'केक'],
};
