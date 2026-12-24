# Keep Him Talking: how the telephone works

Somebody rings the hotel. Gus, the caretaker who hunts the rats, walks to the telephone in the live 3D game, picks up, and stops hunting for as long as he talks. The caller lies to him. The rats steal the cake.

## Try it

```bash
npm install
npm run dev
```

Open http://localhost:8787/call and press **Ring Gus**. No account and no key is needed: the page has its own telephone line, and Gus speaks from a script. With a Cloudflare login, `npm run dev:model` lets the language model write his lines; that uses the free daily allowance of the account you are logged in to.

| To | Do |
|---|---|
| Ring from an ordinary room | In the room, press "Let a friend ring Gus while you play" |
| Watch callers play whole nights in the terminal | `node tools/callers.mjs 1 liar show` (also `charmer`, `desi`, `silent`, `shouter`, `babbler`, `tricker`, `quitter`) |
| Measure a running copy | `node tools/ring.mjs https://your-address 3` |
| Run the tests | `npm test` |

## What happens in a call

```
 a phone            Twilio                       Cloudflare Worker                          every screen in the room
 or a browser  -->  Conversation Relay  -->  src/call/door.js   checks the signature
                    (speech to text,         src/call/office.js one room: who watches, who rings
 the page's own     text to speech)          src/call/call.js   one call: speaking, listening, being cut off
 line  ------------------------------------> src/call/reading.js what was said: { claim, place, who, tone }
                                             src/call/rules.js  what he does about it, with a reason
                                             src/call/body.js   Gus in the building ------------> the 3D hotel
```

The page's own line sends and receives the same messages as Conversation Relay (`setup`, `prompt`, `interrupt`, `dtmf`; `text`, `play`, `language`, `end`), so both kinds of call run through the same code.

### Code decides, the model speaks

The language model answers in three lines: a small reading of what the caller said, a line for "he believes it" and a line for "he does not". When the first line has arrived, `rules.js` decides, and only the fitting line is spoken. The rules are plain functions without a network, a clock or chance in them. The model cannot move Gus, raise his trust or end the call. Whatever it sends is reduced to a list of known words first.

If the model is missing, slow (`MODEL.firstWord`), out of its form or out of character, Gus takes the line from his script instead (`src/call/lines.js`). The page says which one spoke.

### A lie is a sum

"There is water in the pantry!" is worth 54 for a flood, plus his trust, plus 8 for naming a room, plus 8 for sounding urgent. False alarms, stories told before, a changed name, a room he is standing in or a room that does not exist take points off. At 55 he goes there. The page shows every sum. If there really are rats where he was sent, the caller gains trust: a true tip buys the next lie.

### Being cut off

- When the caller talks over him, Conversation Relay reports how far he was heard. His memory of his own line is cut at that word, and that shorter version is what the model sees next.
- A question the caller never heard cannot be held against them.
- When he sees loot walk past, he says that he is leaving. Half a sentence is enough to make him stop in the doorway. What it says decides whether he stays, and each time it takes more.
- The game cuts him off too: a crash, a squeak, missing loot, a toppled cake.

### What is remembered

The night desk (`src/call/book.js`, one Durable Object) keeps, per caller: the name they gave, the last six lies, how many tips were true, the longest call, and which of his stories they have heard. The caller is a keyed hash (HMAC-SHA-256) with a random secret made on first use. The number itself is never stored. Saying "forget me" or pressing 9 deletes the entry and leaves nothing of the current call. Entries go after 90 days without a call.

What a caller says is shown to everybody in the same room while it happens, and is not stored.

### Keys

0 repeats the keys, 1 is a whisper from Cousin Nibs about what is going on, 2 switches between English and Hinglish, 3 is the night manager, 4 drops a tray in another room (once), 6 repeats, 9 forgets, # hangs up.

## Settings

Everything is in `shared/call.js`: limits, model, voices, moods, seconds, places.

| Limit | Value |
|---|---|
| Length of a call | 240 seconds |
| Calls a day from one caller | 12 |
| Real calls a day, all together | 200 |
| Answers a day from the language model | 150, of which the page's own line may use 60 % |

## Connect a real telephone

Real calls need a paid Twilio account; Twilio does not offer Conversation Relay on trial accounts. This path has been tested against a stand-in signed with Twilio's own library, not yet with a real call.

1. Deploy once: `npx wrangler deploy`.
2. Store the secrets, each with `npx wrangler secret put NAME`: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_API_KEY`, `TWILIO_API_SECRET`, `TWILIO_APP_SID`, and `TWILIO_NUMBER` (shown on the page).
3. In the Twilio console, accept the terms for Conversation Relay.
4. Point the number's voice webhook, and the voice address of a TwiML App, to `https://your-address/phone/voice` (POST). `TWILIO_APP_SID` is the id of that TwiML App; the page's call button uses it.
5. Ring. A phone caller may type the four letters of a friend's room code, or wait and get a hotel with bot rats.
6. Listen to each voice in `VOICES` and check the languages in `EARS`: the names follow Twilio's pattern, but they have not been heard on a real line yet.

Without these secrets the page offers its own line only, and every request that claims to come from Twilio is refused.

## Who it is meant for

A friend without a computer, or one who cannot play a 3D game because of their sight or their hands, can still be the most important person in the room: the one on the telephone. That is why key 1 tells in words what the others see, why everything works by voice, by typing and by keys, and why the whole conversation is on the screen as text. This is the intention. It has not been tested with such players yet.

## What was measured

Nothing here is estimated. The page and `tools/ring.mjs` show times taken in the running call: on the server from the arrival of the caller's words to the first word sent back, and from outside including the way there and back. The recognition of speech and the voice itself come on top and are Twilio's. In one run of `tools/ring.mjs` against a local copy (six answers, all from the script) the server's share was 1 to 5 milliseconds. The language model has not been measured yet, because it needs a Cloudflare login.
