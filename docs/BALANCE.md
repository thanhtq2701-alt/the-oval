# Is a crew of four fair against one pilot?

Fleet Council lets worlds with different numbers of pilots play against each other. This page asks whether four pilots on one side have an advantage over a pilot who plays alone, and how sure the answer is. The numbers are from 23 December 2026.

## What the rules do about it

- Both worlds start with the same resources, and each world makes one decision per turn, whatever its size.
- A pilot alone against four starts with four special cards, as many as the whole crew of four, and can play four per turn.
- Stations nobody uses run on autopilot.
- The smaller crew gets 2% more production for each pilot it has fewer: 6% for one pilot against four.

The project's target is that the crew of four wins 51 to 52% of the matches ([docs/PROJECT.md](PROJECT.md) §2, in Vietnamese).

## How it is measured

[tools/sim/fleet.js](../tools/sim/fleet.js) lets bots play whole matches with the real rules and the real room bots. No person takes part.

- Each match has two worlds, four bots against one, and lasts ten turns.
- The two sides swap places in every other match, so the place on the map favours nobody.
- Each match has its own seed, a number that fixes everything random in it. The same command always gives the same result.
- Match number *i* uses the seed plus *i*. The ten blocks below start 10,000 apart, so no match is counted twice.
- When both worlds have the same Power, the match is a tie and counts as half a win for each.

To repeat the first block:

```
node tools/sim/fleet.js --scenario 4v1 --matches 1000 --seed 1
```

For the others, use 10001, 20001 and so on up to 90001 as the seed. The command prints the win rates; the wins and ties in the table were counted from the same matches.

## Results

| First seed | Crew of four won | One pilot won | Ties | Win rate, crew of four |
|---|---|---|---|---|
| 1 | 513 | 480 | 7 | 51.6% |
| 10001 | 509 | 486 | 5 | 51.1% |
| 20001 | 536 | 459 | 5 | 53.9% |
| 30001 | 481 | 511 | 8 | 48.5% |
| 40001 | 492 | 503 | 5 | 49.5% |
| 50001 | 507 | 488 | 5 | 51.0% |
| 60001 | 522 | 476 | 2 | 52.3% |
| 70001 | 529 | 466 | 5 | 53.1% |
| 80001 | 520 | 476 | 4 | 52.2% |
| 90001 | 500 | 495 | 5 | 50.3% |
| **All 10,000** | **5,109** | **4,840** | **51** | **51.3%** |

## How sure is this number?

The 95% confidence interval for a proportion is p ± 1.96 × √(p × (1 − p) / n), with n = 10,000 matches:

1. Win rate: p = (5,109 + 25.5) / 10,000 = 0.51345. The 25.5 is half of the 51 ties.
2. Standard error: √(0.51345 × 0.48655 / 10,000) ≈ 0.0050
3. Margin: 1.96 × 0.0050 ≈ 0.0098
4. Interval: 0.51345 ± 0.0098, so **from 50.4% to 52.3%**

## What it means

Across these 10,000 bot games (not human players), the 95% confidence interval runs from 50.4% to 52.3%, which sits entirely above 50% and contains the 51–52% project target—so the data supports a real edge consistent with our goal, even though the true rate could still be slightly below 51% or above 52%.

Still, having an edge is different from noticing one: 51–52% is only about 1–2 more wins per 100 than an even split (roughly +7 to +14 Elo), which is probably too small for human players to notice in normal play.

The condition for confirming an edge—getting the entire interval above 50%—is already met here, so I would only change my mind if real human testing or another large run pulled the interval back down to include 50% or dropped it entirely below 51%.

## Limits

- Bots are not people. All bots follow the same fixed priorities, and all of them voted in time in every match. Real pilots can talk, forget to vote or run out of time.
- Only ten-turn matches with two worlds are counted here.
- The numbers hold for the rules of this date. After a change of the rules, they have to be measured again.
