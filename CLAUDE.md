# CLAUDE.md

## Working guidelines

1. **Think before coding.** Analyze thoroughly. If requirements are unclear or ambiguous, ask questions first instead of guessing or making assumptions.
2. **Keep it simple.** Implement the simplest solution that works. Do not add unrequested features, over-engineer, or introduce unnecessary abstractions.
3. **Modify the right place.** Limit changes strictly to the relevant scope. Do not touch, refactor, or break unrelated code.
4. **Goal-driven execution.** Define explicit verification criteria and run tests or checks iteratively until the goal is fully achieved.

## Project

One browser game, **The Oval**, with two modes, plain JavaScript, no build step and no npm dependencies. Call them modes of the same game, not separate games.

- **Solo story** (`index.html`): solo card-based governance story, 20/30/40 turns. Rules in `app/game-core.js` (functions on the run state; content callbacks receive it as `gs`), UI in `app/client.js` (renders only: keep rules out of it), content in `data/content.js`, illustrations in `app/oval-art.js` (inline SVG: the window of the Oval follows the bars, one scene per card topic and arc, one seal per ending), styles in `web/styles.css`.
- **Fleet Council** (`world.html`): team multiplayer mode. Rules in `app/world-core.js` (pure, seeded), rooms/phases/bots in `app/world-room.js`, art in `app/world-art.js`, UI in `app/world-client.js`, content in `data/world-content.js`, styles in `web/world.css`, server in `server/server.js`.

Browser scripts are classic scripts that attach to `window` (`TheOval*`, `FleetCouncil*`) and also export with `module.exports`, so the same files run in Node tests and on the server.

Language: the game is written in English and shown in Vietnamese by default. `app/i18n.js` translates text as it appears on the page (exact phrases, then patterns for texts with numbers or names) using `data/vi-common.js`, `data/vi-solo-ui.js`, `data/vi-solo-content.js`, `data/vi-fleet-ui.js` and `data/vi-fleet-content.js`; the player's choice (`oval.lang`) is remembered in the browser. Rules, data, counters and the simulators stay in English.

First-game tips: `app/tips.js` (`TheOvalTips.show(id)`, texts in `TIPS`, Vietnamese in `data/vi-common.js`) shows each tip once; seen tips are remembered in the browser (`oval.tips`). Both clients call it through a guarded `tip(id)` helper so the simulators run without it, and take the tip away with `closeTip()` when the game moves on to another screen.

Thanh's City: The Oval is the Công viên giải trí building of Thanh's City (`https://thanhcity.onrender.com`). `app/city.js` puts a small sign in every `[data-city]` element (solo title screen, Fleet Council footer): the link back to the city and the city's other products, listed only in its `CITY` constant; Vietnamese in `data/vi-common.js`. Links only: no tracking, cookies or network calls. The city lists every product too: tell the owner before changing a product's name, address, scope or intro line, never change it on one side only. City roadmap for The Oval: `docs/PROJECT.md` section 7.

## Commands

- Run everything: `npm start` → `http://localhost:8080/` (Node 18+).
- Static only (solo + Fleet Council practice): `.\tools\start-local.cmd` → port 8000.
- Checks: `.\tools\run-checks.cmd` (syntax checks + `tests/game-core.test.js` + `tests/world-core.test.js` + a quick smoke run of the simulators). Run before every commit.
- CI: `.github/workflows/checks.yml` runs the same checks on every pull request and push to `main`; the `protect-main` ruleset requires the `checks` job to pass before merging, so every change to `main` goes through a pull request.
- Balance simulations: `node tools/sim/fleet.js` (Fleet Council bot vs bot) and `node tools/sim/oval.js` (The Oval auto-play through the real `client.js`). Seeded; options are listed at the top of each file.

## Deployment (Render and GitHub Pages, auto-deploy from `main`)

- `https://fleet-council.onrender.com` — the game with its server: Web Service (`npm start`, health check `/healthz`), serving the solo story at `/` and Fleet Council at `/world.html` including online rooms. Free tier: sleeps after 15 minutes idle, no persistent disk, so it relies on Upstash (Singapore) for storage.
- The Render Static Sites (`hackathon-gu8x`, `hackathon-z00g`) were deleted on 2026-11-14. `ONLINE_URL` in `app/world-client.js` still points static copies (e.g. `start-local.cmd`) to the Web Service.
- `https://thanhtq2701-alt.github.io/the-oval/` — GitHub Pages, published from the root of `main` file by file (`.nojekyll`): the solo story and Fleet Council practice, never asleep; add `?lang=en` for English. No server there: on a `*.github.io` host the pages send no counters, do not ask for the ranking, and link online rooms and feedback to Render.

## Things to keep in mind

- Crisis cards (`crisis: true` in `data/world-content.js`) are net-negative by design (every option about -3); they still follow the balance rule below.
- Balance numbers live in `data/world-content.js` (costs, rates) and at the top of `app/world-core.js` (raid spoils, aid, trade treaties, underdog, revenge, crisis share, small-crew bonus). After changing them, re-run a bot-vs-bot simulation before shipping.
- Power (`worldPower` in `app/world-core.js`) counts gold, ore, ships and buildings at the same rate, half of their cost, so spending never lowers it. Keep that for anything new a world can buy; a flat value per level made hoarding beat building until PR #40.
- Fleet Council card options must stay balanced: the test requires every option on a card to be within 1 point of the others (`optionValue` in `app/world-core.js`) and to have both a gain and a cost. New situations match the others: options worth +3 (crises -3). After adding cards, run `node tools/sim/fleet.js --scenario 4v1 --matches 1000` with seeds far apart (e.g. 1, 10001, 20001): match i uses seed+i, so nearby seeds repeat the same matches.
- Results shown to players must come from the change actually applied, not from the raw card numbers.
- Online rooms need the Node server; on static hosting the page falls back to offline practice.
- Storage (`server/storage.js`): Upstash Redis when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set, otherwise JSON files in `var/` (git-ignored, `DATA_DIR` overrides). Keys: `accounts`, `leaderboard`, `rooms` (index), `room:CODE`, `stats` (anonymous counters) and `feedback` (newest 200 messages). Rooms, stats and feedback are saved every 15 s when changed and on SIGTERM; keep writes rare because the Upstash free tier has a daily command limit (do not point the health check at an endpoint that hits storage).
- Accounts: an optional 4–8 digit PIN reserves a pilot name (scrypt hash, 5 wrong tries from one network address close it to that address for 10 minutes; all limits per address are in `LIMITS` in `server/server.js`). Only PIN-protected pilots are ranked.
- Player data: store only what `feedback.html#privacy` lists (no email, phone, IP or third-party analytics; counters carry no names or ids). Any new stored data must be added to that page first.
- Solo run in progress: saved in the browser (`oval.run`) at every new situation and right after each confirmed choice, through `packRun` / `unpackRun` in `app/game-core.js`. When the run state changes shape, raise `SAVE_VERSION` there so older saves are ignored. The endings a player has reached are kept the same way, as ids in `oval.endings`.
- Endings (`ENDINGS` in `data/content.js`) are checked in order and the first that fits wins. A new ending needs a seal in `app/oval-art.js`, its entry in `TITLES` (`data/world-content.js`: endings are worn as pilot titles in Fleet Council), its Vietnamese, and a before/after run of `tools/sim/oval.js`.
- Wallet and NFT features are demos and must be labelled as such.
- Any new or changed player-facing English text needs its Vietnamese in `data/vi-*.js` (dictionary keys must match the English exactly; texts with numbers or names need a pattern). The tests fail if card, arc, ending or Fleet content, or a message from a bot match, has no translation; plain UI labels are not checked automatically, so look at the page in Vietnamese.
- Setting: both modes share one space setting. In the solo story the player is the **Commander** of a colony/station ruling from **the Oval** (its command deck); rivals are other colonies, the "UN" is the Sector Assembly, money is credits (glossary in `docs/PROJECT.md`). "Content" changes apply to both modes.
- `docs/PROJECT.md` is the single living project document (decisions, status, PR history, open questions, roadmap): read it for context and update it when decisions or status change. `README.md` and `docs/GAME.md` (rules of both modes and the file table) are in English for outside readers: when a rule, number, test count or file they mention changes, change them in the same PR. Their two pictures (`docs/*.png`) show the English screens, like `web/preview*.png`: retake them when those screens change. `CHANGELOG.md` is the player-facing news (Vietnamese, newest first, by merge date): every PR that changes what players see adds a line with the mode and the PR number, worded so the owner can copy it into the Thanh's City newsletter. Content with a set opening date goes under that date. Write only what is merged: no exaggeration, no player numbers or effects that were not measured. On a day with several lines, put the change players notice most first. `old/` is a read-only archive of earlier planning docs and the original hackathon script/slides: do not edit it unless asked.
- Crew plans: anything that spends a world's shared resources or fleet (raid, construction, ship order, aid) or binds it (trade treaty) is a plan the crew votes on (`PLAN_FIELDS` in `app/world-core.js`), settled when the vote ends with `crewApproves`. Keep new spending actions in this pattern. The one exception is the Quartermaster station, which only swaps equal amounts.
- Crew stations (`STATIONS` in `data/world-content.js`, rules under "Crew stations" in `app/world-core.js`): four per world, one per pilot, one action per turn; unused ones run on autopilot when the vote ends, so crew size stays fair. Together they speed up the economy, which helps big crews: after changing their numbers or `SMALL_CREW_BONUS`, measure 4v1 over many distant seeds (target 51–52% for the crew of four).
- Workflow: work on a branch and commit; **ask the owner before every `git push`**; open a pull request and merge only after the owner confirms. `main` is protected against deletion (GitHub ruleset `protect-main`); never delete or force-push it.
