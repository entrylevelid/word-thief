# word-thief

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/entrylevelid/word-thief/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/entrylevelid/word-thief/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Word Thief is a Boggle-style word heist: trace words on a 5×5 letter grid to steal them from the Librarian's vault, chain shared-letter combos, and outscore the Librarian before the 3-minute round ends.

## Run it

```sh
node serve.ts # then open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=47b9k3qc&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>

## How to play

You are the Word Thief. The Librarian keeps every word locked in her vault, and you have three minutes to steal as many as you can — and finish with a higher score than her haul.

- **Trace words** on the 5×5 grid: click touching tiles (including diagonals), or type the letters. Each tile can be used once per word, and words need at least 3 letters and must be in the vault's dictionary.
- **Steal it** with the button or Enter. Stolen letters vanish and fresh ones drop from above, so the board never sits still.
- **Rare letters pay more.** Letter values follow rarity (E is worth 1, Q and Z are worth 10), and longer words pay much more: a 5-letter word doubles its letters, a 7-letter word triples them.
- **Combos:** if your next word shares a letter with the last one you stole, the whole word pays double, then triple, and so on. Chaining words through a shared letter is where the big scores live.
- **The Librarian fights back.** Every 15 seconds she locks a letter you cannot use; every 30 seconds she shelves a whole word off the board into her own haul.
- **Win the round** by finishing the 3 minutes with a higher score than her haul. Three hints per round: a hint lights up a word hiding on the board.

## Controls

- Mouse: click tiles to trace, click a traced tile to cut the trace back, Enter or "Steal it" to submit, Esc to clear.
- Keyboard: type letters to trace, Backspace to undo, Enter to steal, Esc to clear.
- Sound: synthesized in code with WebAudio (no audio files), with a mute toggle.

## The wordplay at its heart

Every steal is a small heist with two decisions: which word to take, and which letter to keep. A long rare word pays the most, but a short word that shares a letter with your last steal doubles your next one — so the best play is often a chain of overlapping words rather than the longest word on the board. The Librarian's locks and shelving keep the board moving, so a word you spotted ten seconds ago may be gone, and the letter you need may be padlocked when you need it most.

## Files

- `game/index.html` — the page; `game/styles.css` — the midnight-library look.
- `game/src/` — one module per job: `random.js` (seeded RNG and the letter bag), `dictionary.js` (letter values and the word list), `grid.js` (grid, planting, gravity, word finding), `words.js` (scoring and combos), `librarian.js` (locks and shelving), `render.js` (DOM painting), `sound.js` (WebAudio blips), `main.js` (state, input, clock, screenshot modes).
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `serve.ts` — a tiny static server for local play.
- `shots.json` — the three screenshot shots (`?shot=start`, `?shot=play`, `?shot=end`, all with `seed=1`).

No build step, no network, no dependencies: open `game/index.html` in a browser, or run `node serve.ts`.
