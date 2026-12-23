# The Oval

[![checks](https://github.com/thanhtq2701-alt/the-oval/actions/workflows/checks.yml/badge.svg)](https://github.com/thanhtq2701-alt/the-oval/actions/workflows/checks.yml)

The Oval is a browser game about running a space station: almost every decision helps one thing and hurts another.

You can play it alone, as a story of 20, 30 or 40 decisions, or in teams that vote on how to run their planet. It is made for my friends, students in Vietnam who are new to it, so it opens in Vietnamese. The links on this page open it in English.

**[Play in English](https://thanhtq2701-alt.github.io/the-oval/?lang=en)** (free, in the browser, no account)

I am Thanh, a high-school student in Vietnam. In March 2026 my hackathon team of five made the first version. Since October I have continued it on my own, with AI coding tools. [How it was built](#how-it-was-built) says who did what.

![The solo story on turn 10 of 20. Through the station's window, rival ships are close. Below it are six bars. On the right is a situation called The Seed Vault with four decisions to choose from.](docs/solo-decision.png)

## Try this first

1. [Open the solo story](https://thanhtq2701-alt.github.io/the-oval/?lang=en) and press **20 turns**.
2. Read the situation, click a decision, then click it again to confirm. The page shows what you gained and what you lost. Three or four turns are enough to see how it works.
3. [Open Fleet Council](https://thanhtq2701-alt.github.io/the-oval/world.html?lang=en), the team mode. Type any name, press **Practice offline with bots**, then **Launch match**. You share a planet with two bots and vote with them; three more bots run the rival planet.

![Fleet Council on turn 4 of 10. The crew is voting on a crisis called Rust Plague; each option shows its effects and who voted for it. On the right, the crew also votes on a plan to build Command Core level 2.](docs/fleet-vote.png)

To play with other people, use the [online version](https://fleet-council.onrender.com/world.html?lang=en). Its free server sleeps when nobody is there, so the first page can take about a minute.

## Worth a look

- **Balance is measured.** In 6,000 ten-turn matches between bots, only one of two equal teams could upgrade its main building. If upgrading paid off, that team would win more than half. It won 9.7%: hoarding beat building. Claude found this and proposed the fix, and I approved it: buildings now count towards the score at the same rate as stored gold (pull request [#40](https://github.com/thanhtq2701-alt/the-oval/pull/40)). The same team now wins 36.0%, and 55.1% with raids turned off. The change has a price: a team that leads at half-time now wins more often than before (numbers in [docs/PROJECT.md](docs/PROJECT.md) §3, in Vietnamese). To run the test yourself, use `node tools/sim/fleet.js --scenario upgrade`; it takes about a minute.
- **One rules file, no packages.** The game is plain JavaScript. The browser, the server and the tests all load the same [app/world-core.js](app/world-core.js), so the rules that decide a match are written once.
- **Rooms survive a restart.** One of the tests in [tests/world-core.test.js](tests/world-core.test.js) stops the server, starts it again, and checks that the room, the match, the accounts and the ranking are still there.

## How it was built

My team, Auraa (five people), made the first version for the EVE Frontier × Sui hackathon, 11–31 March 2026 ([commit c931463](https://github.com/thanhtq2701-alt/the-oval/tree/c931463), [demo video](https://www.youtube.com/watch?v=1O_4v6ecZNU)). It was a hackathon prototype with a demo-only wallet screen. The five of us designed the system and wrote the situations together, and we used Claude and Gemini to write the code. The Energy meter was my idea. I also designed the look of the game and worked out its turn loop. All 12 commits from March came from my account on the last day, so the history does not show who did what.

I have continued on my own since then: the first new commit is from 27 October 2026, and Fleet Council was added on 7 November. Most of the solo story is still the team's work. In 100 of its 110 situations and in all four story arcs, every option keeps the numbers the team gave it in March, and 60% of the texts are word for word the same. The rest were reworded, mostly in November, when the story moved to a space setting ([commit 8378d78](https://github.com/thanhtq2701-alt/the-oval/commit/8378d78)). Ten of its 14 endings also date from March.

**What AI did.** Since October, AI coding tools have written most of the code, the tests, the documentation and the new game texts: mainly Claude, with some GitHub Copilot. In October, ChatGPT (Codex) wrote a long design document for a team version of the game ([in Vietnamese](old/THE-OVAL-Ho-so-dinh-huong-va-phat-trien-game-vu-tru.txt)). Several of its proposals are in Fleet Council today. All 49 commits from November 2026 (merges not counted) name an AI tool as co-author: 47 name Claude and 2 name Copilot. The two commits from October and those since December carry no such line, but were made with AI tools too.

**What I did.**

- *The idea.* I wrote my plan for Fleet Council by hand before it was built: every team is a world, and each vote offers three or four cards of nearly equal value (first row of the decisions in [docs/PROJECT.md](docs/PROJECT.md) §2, in Vietnamese).
- *The direction.* I decide what to build next and how the rules should work. For example, the ending called The Resignation came up in only 0.1% of random runs. Claude traced this to 15 choices that say you step down but did not end the run. I decided that leaving office ends the run, and the ending rose to 4.3% (pull request [#23](https://github.com/thanhtq2701-alt/the-oval/pull/23)).
- *Play-testing.* I play new versions by hand and approve changes before they go live. The instructions for the AI tools, [CLAUDE.md](CLAUDE.md), tell them to ask me before every push and to merge only after I confirm.

**What nobody has checked yet.**

- *Other players.* A playtest with about ten classmates was planned for 17 November 2026 and has not been held. The balance numbers above come from bots only.
- *Safari and screen readers.* The pages were checked in Chrome, Edge and Firefox on Windows, and in WebKit, the engine Safari is built on. They were not checked in Safari itself or with a screen reader.
- *Heavy use.* The server has not been tested with many players at once.

## Checks

`npm test` runs 107 tests: 43 for the solo story, 64 for Fleet Council and its server (23 December 2026). GitHub runs them on every pull request, together with syntax checks and a short run of both simulators. On Windows, `.\tools\run-checks.cmd` does all of this in one command.

To measure balance yourself, run `node tools/sim/fleet.js --scenario 4v1 --matches 1000`. Over 10,000 such matches, a crew of four beat a single pilot 51.3% of the time; one run of 1,000 can be a few points off.

## Limits

- The wallet and NFT buttons are a demo left from the hackathon. Nothing is sent to a blockchain.
- A solo run and the endings you collect are saved only in your own browser.
- The optional PIN (4 to 8 digits) reserves a pilot name. It is not meant to protect anything valuable.
- Online rooms run on one free server, with at most 200 rooms at a time.

## Run it on your computer

You need [Node.js](https://nodejs.org/) 18 or newer. There is nothing else to install.

```
git clone https://github.com/thanhtq2701-alt/the-oval.git
cd the-oval
npm start
```

Then open `http://localhost:8080/?lang=en`. Press Ctrl+C to stop.

## More to read

- [docs/GAME.md](docs/GAME.md): the rules of both modes, how to put the server online, and what each file does.
- [docs/BALANCE.md](docs/BALANCE.md): is a crew of four fair against one pilot? The question, the method and the numbers.
- [docs/PROJECT.md](docs/PROJECT.md): decisions, measurements and history (in Vietnamese).
- [CHANGELOG.md](CHANGELOG.md): what changed for players (in Vietnamese).

## Author and license

Made by Thanh, a high-school student in Vietnam. The Oval is part of [Thanh's City](https://thanhcity.onrender.com/#cong-vien-giai-tri).

There is no license yet. The first version belongs to five people, so please ask before you reuse the code or the artwork.
