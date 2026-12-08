# Token Radar — make.fun token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/JEFF4RICHA/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/JEFF4RICHA/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: 200 pre-token protocols ranked by implied value, each with a farm plan
that states its cost and time. The value model (radar-2) is calibrated on the snapshot itself —
each category's base multiple is the median market-cap-per-TVL of that category's live-token
protocols in the same snapshot, shrunk toward the global live median — with log-scaled 7-day
growth, maturity from age with no token, a small chain-diversity factor, and TVL with
diminishing returns. Live-token protocols are shown apart, never ranked. No protocol name is
ever special-cased.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <path to snapshot.json>
```

Reads the snapshot, writes `out/board.json`, `out/data.js`, copies `dashboard/` and
`screenshots/` to `out/`, and writes `out/dossier.json`. Node 22 or later, standard library
only. Two runs write identical bytes.

## Layout

- `main.ts` — entrypoint: snapshot in, board + dashboard + dossier out.
- `lib/model.ts` — the radar-2 model, the board builder, the farm plans.
- `dashboard/` — the static page: sortable board, filters, a detail view per protocol, a
  live-token comparison, and the model explained. Views by hash: `#board`, `#detail/<slug>`,
  `#filter/<category>`, `#live`.
- `vendor/makefun-board.ts` — the house dossier library, unchanged.
- `screenshots/` — three screenshots of the dashboard: the board, a detail view, a filtered view.

---

<sub>Entered on [make.fun](https://make.fun/?ref=4bv4gnr8&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
