# The Oval: rules and files

How the two modes work, how to put the server online, and what each file does. The numbers were checked against the code on 23 December 2026; if they ever differ, the code is right. Decisions, measurements and history are in [PROJECT.md](PROJECT.md) (in Vietnamese).

[Solo story](#solo-story) · [Fleet Council](#fleet-council) · [Putting the server online](#putting-the-server-online) · [Files](#files)

## Solo story

You are the Commander of a space station. A run lasts 20, 30 or 40 turns. Each turn brings one situation with four options, and your choice moves the bars.

| Bar | Start | Meaning |
| --- | --- | --- |
| Public Approval | 50 | Your standing with the citizens |
| Interstellar Tension | 30 | How close the sector is to war with rival colonies |
| Economic State | 70 | The financial health of the station |
| State Control | 50 | Your authority over the state |
| Party Loyalty | 60 | How firmly your own party stands behind you |
| Energy Core | 100 | Spent or restored by choices, and +1 every turn |

- **Situations.** There are 110: 22 each on the environment, the economy, war, civil rights and scandal.
- **Shorter runs count more.** Choices move the bars 1.7 times as far in a 20-turn run and 1.25 times in a 30-turn run, so the story arcs still have time to start.
- **Story arcs.** Convergence Route, The Scandal and The Revolution can take over when the bars reach certain values. The Permanent Record opens on the last turn. A run meets at most three of the four.
- **Warnings.** Low Approval or a failing economy brings one warning. If the next turn does not fix it, that bar goes back to 50 and the other bars pay for it.
- **Party Loyalty** below 20 can lock two of the four options.
- **Hidden traits.** Empathy, Integrity, Courage and Ideology build the Moral Profile on the end screen.
- **Saving.** The run is kept in your browser, so you can close the page and continue later.

A run can end early in five ways:

- The Energy Core reaches 0. This is the ending called The Lazarus Protocol.
- Economic State falls to 5 or below.
- Party Loyalty stays below 10 for four turns, and the party removes you.
- You resign or are removed during The Revolution.
- Convergence Route reaches its last act.

Every run closes with one of 14 endings. They are checked in a fixed order and the first one that fits wins; after Convergence Route, its last choice decides instead. The Archives light up the endings you have reached, and each of them is also a title you can wear in Fleet Council.

## Fleet Council

Every team is a world with 1 to 4 pilots, and a room holds 2 to 4 worlds. A match lasts 6, 10 or 14 turns (10 by default). After the last turn, the world with the most Power wins. All worlds start equal: 50 Morale, Economy, Energy and Security, 50 gold, 50 ore and 3 ships.

### Council votes

- Each turn every world gets one situation with three or four options. Every pilot has one vote. Voting lasts at most 30, 45 or 75 seconds (45 by default) and ends sooner once everyone has voted on the card and the crew plans and used their station. The report after it lasts 12 seconds, or until everyone presses Ready.
- The option with the most votes wins. An exact tie takes the **average** of the tied options. With no votes at all, the option marked Default is used.
- There are 45 situations. In 30 of them every option has a gain and a cost, and all options are worth about the same. The other 15 are crises, drawn about a third of the time: every option costs more than it gives, and the crew picks the least bad.

### Crew plans

Anything that spends the world's resources or fleet is a plan the crew votes on: construction, ship orders (1 to 3 ships at 8 gold and 8 ore each, with a Shipyard), aid, raids and trade treaties. There is one plan of each kind per turn. It passes when the vote ends with more yes than no and at least half the crew saying yes.

### Buildings

The first four start at level 1, the others at level 0. The highest level is 4, and no building can be higher than the Command Core. A level costs its number times the price in the table, so Command Core level 2 costs 50 gold and 50 ore.

| Building | Price | Each level gives |
| --- | --- | --- |
| Command Core | 25 gold, 25 ore | Lets the other six reach the same level |
| Gold Mine | 15 gold, 15 ore | 10 gold a turn |
| Ore Refinery | 15 gold, 10 ore | 10 ore a turn |
| Reactor | 15 gold, 15 ore | 3 Energy a turn |
| Shipyard | 15 gold, 15 ore | Room for 3 more ships; a world without one can hold 3 |
| Shield Array | 15 gold, 20 ore | 20% more defence |
| Habitat Ring | 20 gold, 15 ore | 2 Morale a turn |

- **Output** depends on Economy: 50% at 0, 100% at 50, 150% at 100. It halves when Energy is below 25, stops at 0 Energy, and drops by a quarter when Morale is below 20.
- **Storage** holds three turns of basic output. The rest is lost until someone harvests.
- **Upkeep** every turn: 1 Morale, 2 Energy plus 1 for every 3 ships, and 1 gold for every 2 ships, rounded up.
- **How far it goes:** in 10-turn matches between bots, the Command Core usually ends at level 2 or 3.
- **The planet on the screen** is drawn from its state: buildings, ships in orbit, shields, blackouts, and smoke after a lost raid.

### Crew stations

Every pilot holds one of four stations and can use it once per turn. Stations nobody uses run on autopilot when the vote ends, so small crews lose nothing. A rematch deals other stations.

| Station | Action |
| --- | --- |
| Engineer | One building produces 50% more this turn |
| Quartermaster | Swaps 10 gold for 10 ore, or the other way round |
| Navigator | 10% more attack or 10% more defence this turn |
| Envoy | Raises one stat by 2 |

### Harvest and special cards

Harvesting moves a building's storage to the treasury. It gives the pilot experience (EXP) and a 25% chance of a special card. A pilot holds at most five cards; in a smaller crew the limit grows with the plays per turn, up to 20 for a pilot alone against four.

- **Overclock:** 50% more production this turn.
- **Shield Matrix:** double defence this turn.
- **Sabotage:** a rival loses half its unharvested storage and 4 Energy.
- **Trade Convoy:** 15 gold and 10 ore now.
- **Veto:** strikes one option from your own vote. At least two must remain.
- **Rally:** 6 Morale now.
- **Recruit Crew:** 1 ship now, if there is room.

Every world starts with as many cards as the largest crew has pilots and can play about as many per turn. A solo pilot against a crew of four holds and plays four.

### Raids, aid and treaties

- **Raids** open on turn 2, need 2 ships and cost 10 Energy. Attack grows with ships and Energy; defence grows with ships, Security and the Shield Array. Both sides get a random swing of up to 15%, and the crew sees the expected numbers before it votes.
- **A won raid** takes half of the rival's gold, 40% of its ore and half of its unharvested storage, plus 30 gold and 30 ore of spoils. The raided world is protected on the next turn.
- **A repelled raid** pays the defender 15 gold and costs the attacker 35% of its ships, rounded up: two of four, three of seven.
- **Aid** sends 20 gold or ore and arrives as 30. The giver gains 4 Morale and 2 Economy, and the receiver cannot raid the giver for 2 turns.
- **Trade treaties** need three or four worlds. One crew votes to offer, the other votes on the answer next turn. Each side then gets 5 gold and 5 ore a turn for 3 turns, and neither can raid the other.

### Catching up

- A world below 90% of the leader's Power gets 30% more production and 25% more defence that turn.
- A raided world gets 30% more attack against its raider for 2 turns.
- A smaller crew gets 2% more production for each pilot it has fewer than the largest crew. In 10,000 matches between bots, a crew of four beat a single pilot 51.3% of the time.

### Power and ranking

- **Power** is the sum of the four stats, half of the gold and ore, 8 per ship, and half of what the buildings cost. Gold, ore, ships and buildings all count at the same rate, so spending does not lower it.
- **EXP:** 5 for a vote, 3 for a station, up to 3 for a card, 4 for a building you proposed, 5 for aid or a treaty, 20 for a won raid, 8 for a repelled one, 10 for finishing and 30 for winning. Harvests give EXP by amount.
- **Ranking:** each match ranks its pilots by EXP. An optional PIN of 4 to 8 digits reserves a pilot name. Only pilots with a PIN enter the all-time ranking, and the PIN lets them continue on another device.

### Rooms

- Friends join with a 4-letter code or the invite link. The host picks the number of worlds, turns and vote time, adds bots and launches the match.
- Reloading the page keeps your seat. If the host is away for 30 seconds in the lobby or after a match, a pilot who is there becomes the host.
- Rooms, accounts and the ranking are saved, so a match goes on where it stopped after a server restart. If something goes wrong in one room, only that room closes. A room nobody uses is removed after two hours.
- Six quick signals, such as "Truce?" and "Need help here", let the worlds talk to each other.
- One network address can open 20 rooms an hour and try to join 60 times in ten minutes. Five wrong PINs for a name close that name to that address for ten minutes; twenty wrong PINs close every name with a PIN. Going back to your own seat after a reload is never refused.
- Practice runs the same rules in the browser, with labelled bots and no server. While the tab is open, a practice match also goes on after a reload.

## Putting the server online

The server is one Node.js process without packages. On [Render](https://render.com/):

- **Web Service** (online rooms): Language `Node`, Build Command `npm install`, Start Command `npm start`, Health Check Path `/healthz`. Render provides `PORT`. The free plan sleeps after 15 minutes without visitors and takes about a minute to wake up.
- **Storage:** set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (a free Upstash Redis database, REST API section) so rooms, accounts and the ranking survive restarts and deploys. Without them the server writes JSON files to `var/` (or `DATA_DIR`), which a free Render instance loses whenever it restarts. Changed rooms are saved every 15 seconds and on shutdown.
- **Headers:** the server adds `nosniff`, a referrer policy, a permissions policy and `frame-ancestors 'self'` to every answer, so other sites cannot show the game in a frame. A static host sends its own headers instead.
- **Without a server:** GitHub Pages, or any static host, can publish the repository root as it is. The solo story and Fleet Council practice work there; online rooms link to the server.

On your own computer, `npm start` runs everything on port 8080 (`.\tools\start-online.cmd 9000` for another port on Windows). `.\tools\start-local.cmd` serves only the static pages on port 8000 and needs Python.

## Files

There is no build step. The pages load plain scripts that attach to `window` (`TheOval…` and `FleetCouncil…`), and Node loads the same files for the server and the tests.

| File | What it does |
| --- | --- |
| **Solo story** | |
| `index.html` | The page; loads the scripts in order |
| `app/game-core.js` | The rules: state of a run, choices, story arcs, endings, saving |
| `app/client.js` | The interface; it only shows what the rules decide |
| `app/oval-art.js` | Illustrations drawn as SVG: the window, one scene per topic and arc, one seal per ending |
| `app/audio.js` | Generated music and sound effects |
| `data/content.js` | Situations, story arcs and endings |
| `web/styles.css` | Styles |
| **Fleet Council** | |
| `world.html` | The page |
| `app/world-core.js` | The rules: votes, plans, buildings, raids, turns, EXP. Seeded, with no access to the page or the network |
| `app/world-room.js` | Rooms: lobby, timers, bots, what each player may see. Runs on the server and in the browser |
| `app/world-client.js` | The interface, online and in practice |
| `app/world-art.js` | Illustrations drawn as SVG: planet, buildings, situations, battles, cards |
| `data/world-content.js` | Situations, buildings, stations, special cards and signals |
| `web/world.css` | Styles, also used by the feedback page |
| **Server** | |
| `server/server.js` | Static files, JSON API, live updates (Server-Sent Events), accounts, ranking, saving |
| `server/storage.js` | Storage: Upstash Redis over HTTPS, or JSON files |
| **Shared** | |
| `app/i18n.js`, `data/vi-*.js` | English and Vietnamese: the game is written in English and translated as it is shown |
| `app/tips.js` | First-game tips, each shown once |
| `app/city.js` | The sign that links to Thanh's City |
| `feedback.html` | Feedback form, and the list of everything the game stores |
| `web/*.png` | Tab icon and the pictures for link previews |
| **Checks and documents** | |
| `tests/` | Tests for the rules, the content, the pages and the server |
| `tools/run-checks.cmd` | Every check in one command (Windows) |
| `tools/sim/` | Balance simulators: `fleet.js` plays bots against bots, `oval.js` plays solo runs |
| `docs/PROJECT.md` | Decisions, status, measurements and pull request history (Vietnamese) |
| `docs/BALANCE.md` | Is a crew of four fair against one pilot? Method, numbers and what they mean |
| `docs/PLAYTEST.md` | Plan for the first playtest (Vietnamese) |
| `CHANGELOG.md` | What players see change (Vietnamese) |
| `old/` | Archive: early planning documents and the hackathon slides and script |
