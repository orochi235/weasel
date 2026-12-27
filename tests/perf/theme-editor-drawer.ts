/**
 * What the theme editor's semantic drawer computes when it opens and when it lists a ramp's Step options, timed the same
 * way against any version of the editor's sources: one older than `ruleSearch` reads its targets from the views the
 * workbench derived (`rampStepsFor`, `ruleTargets`), one with it derives the draft with each candidate rule in place.
 *
 * Each case first derives the draft as the workbench does (`deriveDraft`), outside the timing, since the drawer only
 * opens over a derived draft. Also timed: `derive` itself, with the theme unchanged and with its categorical ramp
 * changed on every call, which no memory of an earlier call can answer.
 *
 *   node --import ./tests/perf/bench/node-hooks.mjs tests/perf/theme-editor-drawer.ts
 *
 * Writes `{records: [{case, unit, times}]}` to $WEASEL_PERF_OUT (stdout without it), as `ab.mjs` reads.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { derivableAxisChoices, isByAxis, type ThemeDefinition } from '@weasel-js/theme';
import { derive, type Lookup } from '@weasel-js/theme/engine';

const root = resolve(import.meta.dirname, '../..');
const theme = `${root}/apps/theme-editor/src/theme`;
const { lookupOf, weasel } = await import(`${theme}/fixtures.ts`);
const { deriveDraft, draftChain } = await import(`${theme}/draft.ts`);
const sem = await import(`${theme}/semantics.ts`);
const search = await import(`${theme}/ruleSearch.ts`).catch(() => undefined);

type Where = Readonly<Record<string, string>>;
type Rule = Record<string, unknown>;

const first = performance.now();
const records: { case: string; unit: string; times: number[] }[] = [];

/** The draft as the workbench holds it when the drawer opens over it. */
function opened(draft: ThemeDefinition, lookup: Lookup, name: string) {
  const derived = deriveDraft(draft, lookup, {});
  const chain: ThemeDefinition = draftChain(draft, lookup, derived);
  const rule = (chain.semantics?.[name] ?? derived.merged.semantics?.[name]) as Rule;
  return { draft, lookup, derived, chain, name, rule };
}
type Opened = ReturnType<typeof opened>;

const leafAt = (rule: Rule, where: Where): Rule => (isByAxis(rule) ? (rule[where[rule.by as string] ?? ''] as Rule) : rule);

/** The drawer opening on `name` at `where`: the Rule picker's options, a step rule's Step options, and, in a version whose
 *  search answers for them, the ramps or origins the rule can point at. */
function open(o: Opened, where: Where): unknown {
  const leaf = leafAt(o.rule, where);
  if (search) {
    const s = search.ruleSearch({ draft: o.draft, lookup: o.lookup, chain: o.chain, name: o.name, rule: o.rule, where });
    return [
      search.ruleKindOptions(s),
      'step' in leaf ? s.steps(leaf.ramp as string) : undefined,
      search.rampOptions && 'ramp' in leaf ? search.rampOptions(s, leaf.ramp) : undefined,
      search.originOptions && 'from' in leaf ? search.originOptions(s, leaf.from) : undefined,
    ];
  }
  const here = sem.rampStepsFor(o.chain, o.name, where);
  const agrees = (v: { selection: Record<string, string> }) => Object.entries(where).every(([axis, value]) => v.selection[axis] === value);
  let views = o.derived.views.filter(agrees);
  if (views.length === 0) {
    try {
      views = deriveDraft(o.draft, o.lookup, { ...o.derived.primary.selection, ...where }).views.filter(agrees);
    } catch {
      views = [];
    }
  }
  const pointable = views.length === 0 ? sem.NO_TARGETS : sem.ruleTargets(o.name, o.chain, views);
  return [sem.ruleKindOptions(here, pointable), 'step' in leaf ? here[leaf.ramp as string] : undefined];
}

/** The Step options of `ramp` in a drawer already open on `name` at `where`: picking that ramp lists them. */
function stepsOf(o: Opened, where: Where, ramp: string): () => unknown {
  if (search) return () => search.ruleSearch({ draft: o.draft, lookup: o.lookup, chain: o.chain, name: o.name, rule: o.rule, where }).steps(ramp);
  const here = sem.rampStepsFor(o.chain, o.name, where);
  return () => here[ramp];
}

function time(name: string, f: () => unknown, { warm = 3, runs = 25 } = {}) {
  for (let i = 0; i < warm; i++) f();
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const t = performance.now();
    f();
    times.push(performance.now() - t);
  }
  records.push({ case: name, unit: 'ms', times });
}

const lookup: Lookup = lookupOf();
// A child holding a flat step rule, as the drawer leaves one after Rule → Step.
const stepped: ThemeDefinition = { name: 'stepped', extends: 'weasel', semantics: { picked: { ramp: 'gray', step: '500', type: 'color' } } } as ThemeDefinition;
const steppedLookup: Lookup = lookupOf(stepped);

const surface = opened(weasel, lookup, 'surface');
const contrast = opened(weasel, lookup, 'secondary-fg');
const picked = opened(stepped, steppedLookup, 'picked');

// The first open in the process, after the workbench's own derive: what a first click pays, JIT and all.
{
  const t = performance.now();
  open(surface, { mode: 'light' });
  records.push({ case: 'first open: surface, light branch', unit: 'ms', times: [performance.now() - t] });
}

time('open: surface (ref by mode), light branch', () => open(surface, { mode: 'light' }));
time('open: secondary-fg (flat contrast rule)', () => open(contrast, {}));
time('open: picked (flat step rule, lists gray)', () => open(picked, {}));
time('steps: picked, secondary ramp', stepsOf(picked, {}, 'secondary'));
time('steps: picked, gray ramp', stepsOf(picked, {}, 'gray'));

const selections = derivableAxisChoices(surface.chain.axes ?? {});
let n = 0;
time('derive: weasel, one selection', () => derive(weasel, selections[n++ % selections.length], lookup), { runs: 60 });
// Every call a different palette, so no derive can be answered from memory.
const swatch = weasel.ramps!.swatch as Rule;
time('derive: weasel, swatch gates changed each call', () => {
  const gates = { ...(swatch.gates as Rule), hueFloor: 0.5 + (n++ % 997) / 2500 };
  return derive({ ...weasel, ramps: { ...weasel.ramps, swatch: { ...swatch, gates } } } as ThemeDefinition, selections[0], lookup);
}, { runs: 30 });

const out = JSON.stringify({ version: search ? 'ruleSearch' : 'ruleTargets', total: performance.now() - first, records }, null, 1);
if (process.env.WEASEL_PERF_OUT) writeFileSync(process.env.WEASEL_PERF_OUT, out);
else console.log(out);
