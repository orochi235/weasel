import { createHostedAnimator, createTarget, type TargetAxes } from '/Users/mike/src/weasel/.worktrees/animator-over-blits/packages/animator/src/index';
const turn = process.argv[2] === 'turn';
const n = 1000;
let now = 0;
const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
const axes: TargetAxes<number[]> = { count: 4, to: (v) => v, from: (a) => Array.from(a), ...(turn ? { rotations: [0] } : {}) };
const targets = Array.from({ length: n }, () => { let v = [0, 0, 0, 1]; return createTarget<number[]>({ get: () => v, set: (x) => { v = x; }, axes }); });
const s = Math.SQRT1_2;
for (let i = 0; i < n; i++) h.animator.spring({ target: targets[i]!, to: i % 2 ? [s, 0, 0, s] : [0, s, 0, s], stiffness: 1, damping: 0.001 });
const out = new Float64Array(n * 4);
const t0 = performance.now(); let frames = 0;
while (performance.now() - t0 < 1500) { now += 16; h.tick(now); frames++; for (let i = 0; i < n; i++) targets[i]!.readInto(out, i * 4); }
console.log(turn ? 'turn' : 'plain', ((performance.now() - t0) / frames).toFixed(3), 'ms/frame', frames);
