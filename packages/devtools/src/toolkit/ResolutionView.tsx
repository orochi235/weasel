/**
 * Pick an input, and see every binding that matches it in dispatch precedence order, the winner marked
 * and each loser's reason. `Dispatcher.resolveAll` is that walk without the invoking.
 *
 *  - Order and modifiers are exact: they are properties of the bindings themselves.
 *  - Target is caveated. It stands in for a real hit-test, so a `kindOf` predicate can outrun the
 *    synthesized hit; predicate rows carry a `?`.
 *  - In the standalone catalog, `disabled` reasons are caveated. `enabled()` runs against a stub DepRegistry that resolves every dep
 *    to undefined, so `requiresOperands` reports "selection-required" whatever is really selected. Those
 *    rows carry a `?` too.
 *  - In the standalone catalog, `ineligible` never appears: no `getRuleCtx` is supplied, so the eligibility gate is skipped.
 */
import {
  type Action,
  actionBindings,
  createDispatcher,
  type DepRegistry,
  type ResolvedBindingOverrides,
  type ResolvedCandidate,
  type Tool,
} from '@weasel-js/core';
import { overriddenBindings } from '@weasel-js/routing';
import { Badge } from '@weasel-js/ui/components/Badge';
import { DataGrid, type DataGridColumn } from '@weasel-js/ui/components/DataGrid';
import { PropertyPanel } from '@weasel-js/ui/components/Properties';
import { isApplePlatform, type InputEvent } from '@weasel-js/gestures';
import { type ReactElement, useLayoutEffect, useMemo, useState } from 'react';
import { REREAD_MS, usePoll } from '../hooks';
import { panelClassFor, SPECIFICITY_HEADER, withUniqueIds } from './gridCells';
import { ResolutionControls, type ResolutionPicks } from './ResolutionControls';
import {
  AFFORDANCE_PREFIX, chromeOption, fingerCountsOf, ingestTypesOf, isPredicateTarget, keyOptionsOf, synthesizeInput, targetOptionsFor,
  type ResolutionInput,
} from './resolutionInput';
import s from './tables.module.css';
import own from './ResolutionView.module.css';

/** Props for {@link ResolutionView}. */
export interface ResolutionViewProps {
  /** The entries the canvas routes to, one per id (`useToolReflection`'s `bindingTools`), each carrying the declared
   *  eligibility that decides which scope tier its bindings assemble at. A second entry with an id overrides the
   *  first, as no canvas would route it. */
  tools: readonly Tool[];
  actions: readonly Action[];
  /** The tool in the active slot, or `''` with none. */
  activeToolId: string;
  /** The held hotkey tools, newest last, as the dispatcher reads them: a held tool outranks the active one. */
  hotkeyStack?: readonly string[];
  /** Whether a `mod` binding means Cmd rather than Ctrl, as the live canvas reads it. Default: this platform's. */
  apple?: boolean;
  /** The binding overrides in force (the actions registry's `bindingOverrides()`), laid over the tools'
   *  bindings as the live dispatcher lays them. */
  bindingOverrides?: ResolvedBindingOverrides | undefined;
  /** The input the pickers start on, laid over the default: a primary drag on a selected body. Read at mount. */
  startInput?: Partial<ResolutionInput>;
  /** Resolve through a live canvas instead of the standalone binding catalog. */
  resolve?: (input: InputEvent) => ResolvedCandidate[];
  className?: string;
}

/** `resolveAll` reads only what its ctx hands it, so a throwaway dispatcher and this inert stub are enough:
 *  the query never invokes anything and never resolves a dep. */
const STUB_DEP_REGISTRY: DepRegistry = {
  register: () => () => {},
  get: () => undefined,
};

const NO_OVERRIDES: ResolvedBindingOverrides = new Map();
const NO_HELD: readonly string[] = [];
const DEFAULT_TARGET = 'selected-body';
const FIRST_PICKS: ResolutionPicks = {
  gesture: 'drag', target: DEFAULT_TARGET, mods: {}, direction: 'down', pinch: 'out', motion: 'move', held: false, button: 'primary',
};

/** A debug panel: pick an input, and see every binding it matches in dispatch order, the winner marked and each loser's reason. */
export function ResolutionView({
  tools,
  actions,
  activeToolId,
  hotkeyStack = NO_HELD,
  apple = isApplePlatform(),
  bindingOverrides = NO_OVERRIDES,
  startInput,
  resolve,
  className,
}: ResolutionViewProps): ReactElement {
  const [picked, setPicked] = useState<ResolutionPicks>(() => firstPicks(startInput));

  // Every binding the walk can reach: the tools', overrides laid over them as the dispatcher sees them
  // (the registry has already laid them over the actions'), and the actions' own, which it walks too.
  const contributions = useMemo(() => [
    ...tools.map((t) => ({ ...t, bindings: overriddenBindings(t.bindings ?? [], t.id, bindingOverrides) })),
    ...actions.map((a) => ({ id: a.id, eligibility: { always: true }, bindings: actionBindings(a) })),
  ], [tools, actions, bindingOverrides]);

  // A key event matches only bindings naming its key, and the targets offered are the ones something
  // binds against, so no picker offers a choice nothing listens for.
  const specs = useMemo(() => contributions.flatMap((c) => c.bindings.map((b) => b.spec)), [contributions]);
  const { gesture } = picked;
  const offers = useMemo(() => ({
    keys: keyOptionsOf(specs, gesture === 'keyHeld' ? 'keyHeld' : 'key', picked.mods.shift === true),
    fingers: fingerCountsOf(specs, gesture === 'multiTouchTap' ? 'multiTouchTap' : 'multiTouch'),
    types: ingestTypesOf(specs, gesture === 'drop' || gesture === 'paste' ? gesture : 'carry'),
  }), [specs, gesture, picked.mods.shift]);
  const listedTargets = useMemo(() => targetOptionsFor(contributions), [contributions]);
  // A chrome kind typed rather than listed stays picked while the list changes; a listed one that disappears does not.
  const [typed, setTyped] = useState<string | undefined>(undefined);
  const targetOptions = useMemo(() =>
    typed === undefined || listedTargets.some((o) => o.value === typed) ? listedTargets : [...listedTargets, chromeOption(typed)],
  [listedTargets, typed]);
  const keyOption = offers.keys.find((o) => o.value === picked.key) ?? offers.keys[0];
  const key = keyOption?.value;
  const fingers = offered(picked.fingers, offers.fingers);
  const type = offered(picked.type, offers.types);
  const target = targetOptions.some((o) => o.value === picked.target) ? picked.target : DEFAULT_TARGET;
  const picks: ResolutionPicks = {
    ...picked,
    target,
    ...(key !== undefined ? { key } : {}),
    ...(fingers !== undefined ? { fingers } : {}),
    ...(type !== undefined ? { type } : {}),
  };
  const { mods, direction, pinch, motion, held, button } = picks;

  const input = useMemo(() => synthesizeInput({
    gesture, target, mods, direction, pinch, motion, held, button,
    ...(keyOption !== undefined ? { key: keyOption.key } : {}),
    ...(keyOption?.code !== undefined ? { code: keyOption.code } : {}),
    ...(fingers !== undefined ? { fingers } : {}),
    ...(type !== undefined ? { type } : {}),
  }), [gesture, target, mods, direction, pinch, motion, held, button, keyOption, fingers, type]);
  const [liveCandidates, setLiveCandidates] = useState<ResolvedCandidate[]>([]);
  // The live answer also turns on what the canvas changes with no notice (the selection, the mode, a gesture in
  // flight, an open keymap, whatever `enabled` reads), so it is read again on a poll as well as when a prop changes.
  // Each read returns new objects: the state changes only when what the table shows does.
  const readLive = (): void => {
    if (!resolve) return;
    const next = resolve(input);
    setLiveCandidates((prev) => (candidatesKey(prev) === candidatesKey(next) ? prev : next));
  };
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The canvas publishes its context at commit.
    readLive();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- readLive reads these.
  }, [resolve, input, actions, activeToolId, hotkeyStack, tools, bindingOverrides]);
  usePoll(readLive, REREAD_MS, resolve !== undefined);

  const catalogCandidates = useMemo(() => {
    if (resolve) return [];
    return createDispatcher().resolveAll(
      input,
      {
        actions: { list: () => actions },
        depRegistry: STUB_DEP_REGISTRY,
        activeToolId,
        hotkeyStack,
        entriesById: new Map(tools.map((t) => [t.id, t])),
        apple,
        bindingOverrides: () => bindingOverrides,
      },
      // On the default walk everything below the winner reads `shadowed`. Evaluating past the winner
      // tells "outranked" from "outranked and disabled".
      { evaluateShadowed: true },
    );
  }, [resolve, input, actions, activeToolId, hotkeyStack, tools, apple, bindingOverrides]);
  const candidates = resolve ? liveCandidates : catalogCandidates;

  return (
    <PropertyPanel stance="debug" className={panelClassFor(className)} title={`Resolution · ${candidates.length}`}>
      <ResolutionControls
        picks={picks}
        offers={offers}
        targetOptions={targetOptions}
        onChange={(next) => {
          if (next.target !== undefined && next.target.startsWith(AFFORDANCE_PREFIX) && !listedTargets.some((o) => o.value === next.target)) setTyped(next.target);
          setPicked((prev) => ({ ...prev, ...next }));
        }}
      />
      <div className={s.scrollXY}>
        {candidates.length === 0 ? (
          <p className={s.empty}>No binding matches this input.</p>
        ) : (
          <DataGrid
            rows={withUniqueIds(candidates.map((c, i) => ({
              key: `${c.scope}|${c.ownerId ?? ''}|${c.actionId}`,
              rank: i + 1,
              live: resolve !== undefined,
              candidate: c,
            })))}
            columns={RESOLUTION_COLUMNS}
            rowClassName={(r) => verdictClass(r.candidate.verdict.kind)}
          />
        )}
      </div>
    </PropertyPanel>
  );
}

/** The picks a view starts on: `start`'s fields over the default ones, its key or code naming the key option that
 *  presses it. */
function firstPicks(start: Partial<ResolutionInput> | undefined): ResolutionPicks {
  if (!start) return FIRST_PICKS;
  const { key, code, ...rest } = start;
  const defined = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) as Partial<ResolutionPicks>;
  const keyOption = code !== undefined ? `code:${code}` : key !== undefined ? `key:${key}` : undefined;
  return { ...FIRST_PICKS, ...defined, ...(keyOption !== undefined ? { key: keyOption } : {}) };
}

/** What the table shows of each candidate, so two reads that would draw the same rows compare equal. */
function candidatesKey(candidates: readonly ResolvedCandidate[]): string {
  return JSON.stringify(candidates.map((c) => [
    c.scope, c.ownerId ?? null, c.actionId, c.binding.spec, c.verdict.kind, 'reason' in c.verdict ? c.verdict.reason : null,
  ]));
}

/** The picked value while the bindings still offer it, else the first they offer. */
function offered<T>(picked: T | undefined, offers: readonly T[]): T | undefined {
  return picked !== undefined && offers.includes(picked) ? picked : offers[0];
}

interface ResolutionRow { id: string; rank: number; live: boolean; candidate: ResolvedCandidate }

const RESOLUTION_COLUMNS: readonly DataGridColumn<ResolutionRow>[] = [
  { id: 'rank', header: '#', sortable: false },
  { id: 'scope', header: 'Scope', sortable: false, render: (r) => r.candidate.scope },
  {
    id: 'tool',
    header: 'Tool',
    sortable: false,
    render: ({ candidate: c }) => (
      <>
        <code>{c.ownerId ?? '—'}</code>
        {isPredicateTarget(c.binding.spec) && (
          <Caveat text="Evaluated against a synthesized hit — a predicate reading more than `kind` may differ at runtime." />
        )}
      </>
    ),
  },
  { id: 'action', header: 'Action', sortable: false, render: (r) => <code>{r.candidate.actionId}</code> },
  {
    id: 'specificity',
    header: SPECIFICITY_HEADER,
    sortable: false,
    render: (r) => <code>{r.candidate.specificity.join(' · ')}</code>,
  },
  {
    id: 'verdict',
    header: 'Verdict',
    sortable: false,
    render: ({ candidate: c, live }) => (
      <>
        {verdictText(c.verdict)}
        {!live && c.verdict.kind === 'disabled' && (
          <Caveat text="`enabled()` ran against a synthesized context with no deps wired, so this reason reflects an empty selection / scene rather than the live one." />
        )}
      </>
    ),
  },
];

/** A `?` marking a result this view can only approximate. */
function Caveat({ text }: { text: string }): ReactElement {
  return (
    <Badge className={own.caveat} grade="warn" size="xs" aria-label="Approximate" tooltip={text}>
      ?
    </Badge>
  );
}

function verdictClass(kind: ResolvedCandidate['verdict']['kind']): string {
  if (kind === 'would-fire') return own.fires;
  if (kind === 'shadowed') return own.shadowed;
  return own.blocked;
}

const CANNOT_RUN = { 'wrong-stage': 'wrong stage of the carry', misbound: 'an ongoing action on a hover' } as const;

function verdictText(verdict: ResolvedCandidate['verdict']): string {
  if (verdict.kind === 'would-fire') return 'fires';
  if (verdict.kind === 'shadowed') return 'shadowed';
  if (verdict.kind === 'cannot-run') return `cannot run: ${CANNOT_RUN[verdict.reason]}`;
  return `${verdict.kind}: ${verdict.reason}`;
}
