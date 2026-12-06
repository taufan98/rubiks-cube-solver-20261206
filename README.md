# Rubik's Cube Solver

A solver for the [rubiks-cube-solver-01](https://make.fun) competition: one program
(`main.ts`, Node 22, no dependencies) answers 10 scrambled 3×3×3 cubes in a single run,
writing each solution to `/output/<id>/solution.txt`.

## Approach

Herbert Kociemba's two-phase algorithm, as cubejs 1.3.2 implements it (`cube.mjs`,
`twophase.mjs`; MIT, see `NOTICE`). The house baseline takes the first solution of at
most 22 moves in a single orientation. This entry improves on it two ways:

1. **Keep searching for shorter solutions** — instead of stopping at the first solution,
   the search runs on until a fixed node budget is spent, keeping the shortest solution
   found (at most 22 moves).
2. **Three orientations** — the cube is re-oriented so the two-phase subgroup's U/D axis
   is U/D, F/B, or R/L in turn, and the shortest solution across all three wins. Whole-cube
   rotations are derived from the facelet net geometry and verified to map solutions back
   exactly (see `main.ts`).

The search is budgeted by **nodes, never the clock**, so two runs on the same set write
the same bytes. Budget: 10,000,000 nodes per orientation, 30,000,000 per cube — about
15 seconds for a set of 10 locally, inside the 60-second wall with headroom. If a cube
finds no solution within budget, it falls back to the first solution of at most 22 moves,
as the baseline does.

## Results on the practice set

| instance | scramble | par | solution | points |
|----------|----------|-----|----------|--------|
| i001 | 18 | 16 | 19 | 767 |
| i002 | 16 | 14 | 20 | 592 |
| i003 | 17 | 15 | 19 | 699 |
| i004 | 16 | 14 | 20 | 592 |
| i005 | 18 | 16 | 19 | 767 |
| i006 | 16 | 14 | 19 | 634 |
| i007 | 18 | 16 | 20 | 712 |
| i008 | 17 | 15 | 18 | 756 |
| i009 | 17 | 15 | 20 | 650 |
| i010 | 17 | 15 | 18 | 756 |

Practice score: **692,470** of 1,000,000 (baseline: 22 moves everywhere, 585,405).
Every solution verified by the kit's checker.

## Local run

```sh
mkdir -p out
MAKEFUN_INPUT_DIR=path/to/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`. The two-phase solver is derived from cubejs 1.3.2 (MIT);
attribution is in `NOTICE`.
