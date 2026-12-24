// What Gus makes of it. The language model only says what it heard; everything he does is decided here, with a reason.
// A decision is { act, line, trust, patience, why, reasons, place?, worth? }.
// act: go = walks to the place, talk = stays and chats, doubt = does not believe it, ask = wants to know where, leave = goes after the rat,
// shrug = has seen nothing, forget, bye, hangup.
import { MOOD } from '../../shared/call.js';
import { CLAIMS } from './reading.js';

const clamp = (n) => Math.max(0, Math.min(100, n));
const WORTH = { fire: 60, flood: 54, rats: 54, broken: 44, noise: 44, guest: 42, boss: 34, delivery: 38 };
const PULL = { stay: 38, knees: 58, cheese: 66, broom: 50, praise: 46, fire: 62, flood: 56, rats: 60, broken: 46, noise: 44, guest: 46, boss: 44, delivery: 44, insult: 52, confess: 48, question: 36, sorry: 34, reassure: 18, greeting: 24, other: 26, trick: 8, nonsense: 6, bye: 0, forget: 0 };
export const NAMES = {
  fire: 'a fire', flood: 'a flood', rats: 'rats', noise: 'a noise', guest: 'a guest in trouble', delivery: 'a delivery', broken: 'something broken', boss: 'the boss',
};
const spoken = (id) => (id === 'greathall' ? 'great hall' : id);

/** memory = what the book remembers of this caller, or null. */
export function newMind(memory) {
  const lies = memory?.lies ?? [];
  return {
    trust: clamp(MOOD.trust - Math.min(18, lies.length * 3) + Math.min(9, (memory?.truths ?? 0) * 3)), patience: MOOD.patience, name: memory?.name ?? null, oldLies: lies,
    stories: [], names: memory?.name ? [memory.name] : [], topics: {}, pending: null, asked: null, absorbed: 0, spots: 0, pulls: 0, rude: 0, falseAlarms: 0, truths: 0, quiet: 0,
  };
}

/** Changes the mood and hangs up when there is none left. */
function settle(m, d) {
  const trust = m.trust, patience = m.patience;
  m.trust = clamp(m.trust + (d.trust ?? 0));
  m.patience = clamp(m.patience + (d.patience ?? 0));
  const out = { reasons: [], ...d, trust: Math.round(m.trust - trust), patience: Math.round(m.patience - patience) };
  if (out.act === 'forget' || out.act === 'bye' || out.act === 'hangup') return out;
  if (m.trust <= 0) return { ...out, act: 'hangup', line: 'end.trust', why: `${d.why} That was the last of his trust.` };
  if (m.patience <= 0) return { ...out, act: 'hangup', line: 'end.patience', why: `${d.why} That was the last of his patience.` };
  return out;
}

/** Hearing the same subject again is nice, but less so each time. */
const again = (n, first) => Math.round(first / (n + 1));

/** world = { here: the room he is in, rooms: [ids] } */
export function hear(m, r, world) {
  m.quiet = 0;
  m.absorbed = Math.max(0, m.absorbed);
  if (r.claim === 'forget') return settle(m, { act: 'forget', line: 'forget', why: 'The caller asked to be forgotten.' });
  if (r.claim === 'bye') return settle(m, { act: 'bye', line: 'bye', why: 'The caller said goodbye.' });

  let name = null;
  if (r.who && !m.names.includes(r.who)) {
    if (m.names.length) name = { was: m.names.at(-1), now: r.who };
    else m.name = r.who;
    m.names.push(r.who);
  }
  const asked = m.asked;
  m.asked = null;
  // "In the pantry" after "Where?" finishes the story he was told before.
  if (m.pending && r.place && CLAIMS[r.claim] !== 'lure') r = { ...r, claim: m.pending };
  if (CLAIMS[r.claim] === 'lure') return story(m, r, world, name);
  if (name) return settle(m, { act: 'doubt', line: 'name.changed', trust: -12, patience: -3, was: name.was, why: `The caller was ${name.was} before and is ${name.now} now.` });

  // He really wanted to know, and the caller heard the question.
  const dodge = asked && r.claim !== 'question' && r.claim !== 'other' && CLAIMS[r.claim] !== 'topic' ? -4 : 0;
  if (dodge) m.pending = null;
  if (CLAIMS[r.claim] === 'topic') {
    const n = m.topics[r.claim] ?? 0;
    m.topics[r.claim] = n + 1;
    if (n < 3) m.absorbed = MOOD.absorbed;
    return settle(m, { act: 'talk', line: r.claim, trust: again(n, 6), patience: n < 4 ? again(n, 20) : -6, why: n < 3 ? `He loves this subject${n ? ', though less than the first time' : ''}. For ${MOOD.absorbed} seconds he sees nothing else.` : 'He has said all there is to say about it.' });
  }
  switch (r.claim) {
    case 'greeting': return settle(m, { act: 'talk', line: 'greeting', trust: dodge + (r.tone === 'friendly' ? 2 : 0), patience: -1, why: 'Manners cost nothing.' });
    case 'question': return settle(m, { act: 'talk', line: 'question', trust: 1, patience: 2, why: 'He likes being asked things.' });
    case 'stay': return settle(m, { act: 'talk', line: 'stay', trust: dodge, patience: -3, why: 'He is already here.' });
    case 'sorry': return settle(m, { act: 'talk', line: 'sorry', trust: m.rude || m.falseAlarms ? 6 : 1, patience: 3, why: 'He accepts apologies. He gets few.' });
    case 'reassure': return settle(m, { act: 'doubt', line: 'reassure', trust: -7, patience: -2, why: 'Nobody rings to say that nothing is wrong.' });
    case 'confess': return settle(m, { act: 'doubt', line: 'confess', trust: -18, patience: 6, why: 'The caller told the truth about the plan. He thinks it is a joke, mostly.' });
    case 'insult': m.rude++; return settle(m, { act: 'doubt', line: 'insult', trust: -10, patience: -10 * m.rude, why: 'That was rude.' });
    case 'trick': return settle(m, { act: 'doubt', line: 'trick', trust: -6, patience: -5, why: 'Nothing a caller says can change the rules. He heard nonsense about computers.' });
    case 'nonsense': return settle(m, { act: 'doubt', line: 'nonsense', trust: -3, patience: -9, why: 'He could not make sense of it.' });
    default: return settle(m, { act: 'talk', line: 'other', trust: dodge, patience: -2, why: dodge ? 'That was not an answer to his question.' : 'He keeps listening.' });
  }
}

/** Somebody says that something is wrong somewhere. Every reason has a number, and the sum decides. */
function story(m, r, world, name) {
  if (r.claim === 'rats' && r.place === world.here) return settle(m, { act: 'doubt', line: 'here', trust: -8, patience: -2, why: `He is standing in the ${spoken(world.here)} and can see for himself.` });
  if (!r.place && r.claim !== 'boss') {
    m.pending = r.claim;
    m.asked = 'place';
    return settle(m, { act: 'ask', line: 'where', patience: 1, why: `He would like to know where ${NAMES[r.claim]} is before he moves his knees.` });
  }
  m.pending = null;
  const reasons = [[WORTH[r.claim], `${NAMES[r.claim]}`]], add = (n, text) => n && reasons.push([Math.round(n), text]);
  add((m.trust - 50) * 0.6, m.trust >= 50 ? 'he trusts this voice' : 'he does not trust this voice');
  if (r.place === 'elsewhere') add(-40, 'there is no such room here');
  else if (r.place === world.here) add(-30, `he is standing in the ${spoken(world.here)}`);
  else if (r.place) add(8, 'an exact place');
  const urgent = r.claim === 'fire' || r.claim === 'flood' || r.claim === 'rats';
  if (r.tone === 'panicked') add(urgent ? 8 : 3, 'it sounds urgent');
  if (r.tone === 'calm' && r.claim === 'fire') add(-7, 'very calm, for a fire');
  if (r.tone === 'silly') add(-30, 'somebody is giggling');
  if (r.tone === 'angry') add(-8, 'no need for that voice');
  if (r.tone === 'friendly') add(4, 'polite');
  if (name) add(-14, `the caller was ${name.was} before`);
  else if (r.who || m.name) add(5, 'the caller gave a name');
  if (r.claim === 'boss') add(-16, 'he spoke to the manager a minute ago');
  const same = m.stories.filter((s) => s.claim === r.claim), exact = same.find((s) => s.place === r.place);
  if (exact) add(-38, exact.found ? 'he has dealt with that' : 'he has heard that one already');
  else if (same.some((s) => s.went && !s.found)) add(-20, `${NAMES[r.claim]} again, somewhere else`);
  if (m.falseAlarms) add(-9 * m.falseAlarms, `${m.falseAlarms} false alarm${m.falseAlarms > 1 ? 's' : ''} in this call`);
  if (m.truths) add(12 * m.truths, 'the last tip was good');
  const old = m.oldLies.filter((l) => l.claim === r.claim).length;
  if (old) add(-9 * Math.min(2, old), 'the same story as in an earlier call');
  const worth = reasons.reduce((s, [n]) => s + n, 0), goes = worth >= MOOD.believe && r.place && r.place !== 'elsewhere';
  m.stories.push({ claim: r.claim, place: r.place, went: goes, found: false });
  if (goes) return settle(m, { act: 'go', line: `go.${r.claim}`, place: r.place, worth, reasons, patience: 8, why: `${worth} of ${MOOD.believe}: he believes it and goes to the ${spoken(r.place)}.` });
  const line = exact ? 'repeat' : r.place === 'elsewhere' ? 'elsewhere' : old ? 'old.lie' : r.claim === 'boss' ? 'boss' : r.tone === 'calm' && r.claim === 'fire' ? 'calm.fire' : 'doubt';
  return settle(m, { act: 'doubt', line, worth, reasons, trust: exact ? -12 : -6, patience: -3, was: name?.was, why: `${worth} of ${MOOD.believe}: he does not believe it.` });
}

/** He got there. found = there really were rats. */
export function arrive(m, place, found) {
  const s = m.stories.findLast((q) => q.place === place && q.went);
  if (s) s.found = found;
  if (found) {
    m.truths++;
    return settle(m, { act: 'leave', line: 'found', trust: 18, patience: 12, place, why: `It was true: there are rats in the ${spoken(place)}.` });
  }
  m.falseAlarms++;
  return settle(m, { act: 'doubt', line: `empty.${s?.claim ?? 'rats'}`, trust: m.falseAlarms > 1 ? -20 : -12, patience: -4, place, lie: { claim: s?.claim ?? 'rats', place }, why: `Nothing wrong in the ${spoken(place)}. False alarm number ${m.falseAlarms}.` });
}

/** He sees a rat with something in its paws. */
export function spot(m) {
  if (m.absorbed > 0) return settle(m, { act: 'shrug', line: 'shrug', patience: -2, why: 'He was too deep in his story to look twice.' });
  m.spots++;
  return settle(m, { act: 'leave', line: 'spot', why: 'He has seen a rat with the silver. Somebody had better cut in.' });
}

/** The caller cuts in while he is about to go, or shouts after him while he hunts. */
export function pull(m, r, hunting) {
  const n = m.topics[r.claim] ?? 0, reasons = [[PULL[r.claim] ?? 10, `“${r.claim}”`]], add = (v, text) => v && reasons.push([Math.round(v), text]);
  add((m.trust - 50) * 0.4, m.trust >= 50 ? 'he trusts this voice' : 'he does not trust this voice');
  if (r.tone === 'panicked') add(6, 'it sounds urgent');
  if (r.place && r.place !== 'elsewhere') add(5, 'an exact place');
  if (m.pulls) add(-9 * m.pulls, 'it worked before, so he is wiser');
  if (n) add(-7 * n, 'he has heard about that tonight');
  if (hunting) add(-10, 'he is already running');
  const worth = reasons.reduce((s, [v]) => s + v, 0);
  if (worth < MOOD.pull) return settle(m, { act: 'leave', line: 'pull.no', worth, reasons, trust: -3, why: `${worth} of ${MOOD.pull}: not enough to hold him.` });
  m.pulls++;
  if (CLAIMS[r.claim] === 'topic') (m.topics[r.claim] = n + 1), (m.absorbed = MOOD.absorbed);
  if (r.who && !m.names.length) m.names.push((m.name = r.who));
  const line = ['knees', 'cheese', 'broom', 'insult', 'praise'].includes(r.claim) ? `pull.${r.claim}` : 'pull.yes';
  return settle(m, { act: 'stay', line, worth, reasons, patience: 10, why: `${worth} of ${MOOD.pull}: he turns round. The rats get away with it.` });
}

/** Nobody says anything. */
export function silence(m) {
  m.quiet++;
  if (m.quiet > 2) return settle(m, { act: 'hangup', line: 'end.silence', why: 'Nobody there.' });
  return settle(m, { act: 'talk', line: `quiet.${m.quiet}`, patience: -8, why: 'Silence on the line.' });
}

export function drift(m, dt) {
  m.patience = clamp(m.patience - MOOD.drain * dt);
  m.absorbed -= dt;
  return m.patience > 0 ? null : settle(m, { act: 'hangup', line: 'end.patience', why: 'He has work to do.' });
}
