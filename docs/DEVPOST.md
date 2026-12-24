# Text for the entry

Draft. Lines marked **[after the first real call]** or **[after the first run with the model]** may only stay once that has happened. So far the Twilio side has only talked to a local stand-in, and the model's side has only been given made-up answers.

**Name:** Keep Him Talking
**One line:** Ring the hotel, lie to the caretaker, and your friends steal the wedding cake behind his back. A phone call that changes a live 3D game.
**Track:** 2, the Voice-First NPC

## What it is

The Last Crumb is a co-op browser game: rats in small hats steal a wedding cake from a hotel while Gus, the caretaker, hunts them with a broom. In this entry somebody can ring him.

The telephone rings inside the 3D hotel. Gus walks to it, picks up, and stops hunting while he argues with you. Tell him that the pantry is under water and, if he believes you, you can watch him go there. Ask about his knees and he forgets that there are rats at all. But he has eyes. When a champagne bottle walks past on small feet, he says that he has to go, and you have a few seconds to talk over him and pull him back.

## Why a call

In most games a character waits for you to press a button. Here the call is the weapon. The player with no screen decides what happens on everybody else's.

It also opens a door. A friend without a computer, or one who cannot play a 3D game because of their sight or their hands, can be the most important member of the team. Key 1 brings a whisper that says in words what the others see. That is our intention; we have not tested it with such players yet.

## How it works

- **[after the first real call]** **Twilio Conversation Relay** connects the phone to a Cloudflare Worker. A Durable Object holds the game room, the 3D game's rules and the call together, so there is no second server to wait for.
- **[after the first run with the model]** **Code decides, the model speaks.** The language model returns a small reading of what you said (claim, place, name, tone) and two lines: one if he believes you, one if he does not. A plain rules module adds up why he should believe you, and picks. You can open every sum on the page.
- **Being cut off matters.** With `utteranceUntilInterrupt` Gus only remembers the words you let him say. A question you never heard is not held against you. The game interrupts him as well: a crash, a squeak, a cake on the floor.
- **He remembers.** Your name, your last lies, your best time, and where he stopped the story of the cheese incident of 1987, which he tells in eight parts, one each time somebody asks. The caller is stored as a keyed hash, never as a number. "Forget me" works by voice and by key.
- **[after the first real call]** **Several voices on one line.** The night manager covers the walk to the telephone. Cousin Nibs whispers from inside the wall.
- **English and Hinglish**, with jokes written for each.
- **If the model fails, the show goes on.** Gus has a script of his own, and the page says which one spoke.

## What is new

The game existed before the hackathon: the hotel, the rats, the rules, and a bot Gus who hunts. Made for this entry: everything about the telephone. The call, the rules of trust, memory, the script, the voices, Gus walking and talking with a receiver at his ear, the page with the live camera and the decisions, the page's own line, and their tests.

## What was hard

- **[after the first run with the model]** **Speech and decision must fit.** If a model writes "I am coming!" and the rules say no, the character breaks. Asking for both lines and choosing in the middle of the stream solved it in one round trip.
- **A second line that cuts off the first.** The game shouts into the conversation, the caller does too, and his memory has to match what was really heard each time.
- **Making a good caller matter.** Scripted callers ring him for whole nights in our simulator (`tools/callers.mjs`). In the last run, 24 nights each, the bot rats got the cake in 46 % of the nights without a caller, in 42 % with a silent one, and in every night with a charmer. That is how we know that what you say matters, and not only that you rang.

## What we measured

**[after the first real call]** Middle answer time on the server: ___ ms over ___ answers (from the page, or `node tools/ring.mjs`). Do not fill this in by estimate.

## Built with

Twilio Conversation Relay, Twilio Voice JavaScript SDK, Cloudflare Workers, Durable Objects and Workers AI, Three.js, WebCrypto.

## Try it

Page for judges: `https://___/call` (one person is enough) · Phone: `___` · Code: https://github.com/yuvaraj2404/the-last-crumb · [Guide for judges](JUDGES.md)

## Before sending

- [ ] The licence (AGPL-3.0, in `LICENSE`) shows on the front page of the repository, which needs it on the main branch
- [ ] One real call was made with the real model answering, and every marked line was confirmed, filled in or removed
- [ ] The video is public and shorter than 3 minutes
- [ ] The phone number and the page work without a login, until the judging ends
- [ ] The rules page was read once more: https://twilio.devpost.com/rules
