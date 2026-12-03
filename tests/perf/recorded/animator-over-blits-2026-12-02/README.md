# animator over blits, before and after (2026-12-02)

One fleet node (teitou), one job per side, `onto do --kind bench`. `main-*` is main at that sha on blits 1.7.0;
`branch-*` is `animator-over-blits` on blits 1.8.0. Each side ran, from its own tree:

    for i in 1 2 3; do for m in held heldrows behind; do node tests/perf/target-reads/run.mjs table 1000 $m; done; done
    npm run perf:bench -- --out arcs.json --raw arcs-raw.json tests/perf/bench/animator-arcs.bench.ts

`animator-arcs.bench.ts` was copied into main's tree uncommitted. On main, `rotations` is ignored, so its two
rotation rows both time plain axes.

Rerun (2026-12-02 evening, same node and commands, after blits 1.8.1's `solveSpring`): `main-aaeedcd629-r2` and
`branch-15a28752c6`, the branch on blits 1.8.1. The branch's tree was installed and built in a job of its own first,
since setup inside the `--max-cores 1` job broke its core cap.

After blits 1.8.2 (2026-12-03, teitou, same commands, setup in its own job first): `branch-de066c2fe2`. A
springing rotation target costs 2.49× plain at 100 targets and 2.41× at 1000, from 5.4× and 6.4× in
`branch-15a28752c6`.

`plain-ab-blits-181-182/`: whether plain axes got slower on 1.8.2, since `branch-de066c2fe2`'s plain rows
read 5–12% below `branch-15a28752c6`'s. `rot.ts` bundled with esbuild against each blits checkout's source
(`--alias:@msb235/blits=<checkout>/src/index.ts`), run 1000 targets interleaved in one job on msb-uai.
`runs-2.txt` puts 1.8.2 at 0.985× of 1.8.1 (`bpre` is blits `main` just before `sphere-crowds`, 0.965×):
noise, not a regression. An earlier 8-round run there read 1.036×; its raw file was deleted by mistake.
