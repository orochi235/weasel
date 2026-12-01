import {
  type Action,
  actionBindings,
  createDispatcher,
  type DepRegistry,
  type ResolvedBindingOverrides,
  type ResolvedCandidate,
  type Tool,
} from '@weasel-js/core';
import { buildRouteRegistry } from '@weasel-js/core/routing';
import { overriddenBindings } from '@weasel-js/routing';
import { Badge } from '@weasel-js/ui/components/Badge';
import { DataGrid, type DataGridColumn } from '@weasel-js/ui/components/DataGrid';
import { PropertyPanel } from '@weasel-js/ui/components/Properties';
import { Select } from '@weasel-js/ui/components/Select';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { isApplePlatform, parseTargetSpec, type PointerButton, type TargetSpec } from '@weasel-js/gestures';
import { type ReactElement, useMemo, useState } from 'react';
import {
  AFFORDANCE_PREFIX,
  isPredicateTarget,
  keyNamesOf,
  KIND_PREFIX,
  RESOLUTION_BODY_TARGETS,
  RESOLUTION_BUTTONS,
  RESOLUTION_GESTURES,
  RESOLUTION_WHEEL_DIRECTIONS,
  type ResolutionGesture,
  type ResolutionMods,
  type ResolutionWheelDirection,
  synthesizeInput,
} from '../resolutionInput';
import s from '../ToolkitBuilder.module.css';
import { SPECIFICITY_HEADER, withUniqueIds } from './gridCells';

// Resolution: pick an input, see every binding that matches it in dispatch precedence order, with
// the winner marked and each loser's reason. `Dispatcher.resolveAll` is that walk without the
// invoking.
//
//  - Order and modifiers are exact: they are properties of the bindings themselves.
//  - Target is caveated. It stands in for a real hit-test, so a `kindOf` predicate can outrun
//    the synthesized hit; predicate rows carry a `?`.
//  - `disabled` reasons are caveated. `enabled()` runs against a stub DepRegistry that resolves
//    every dep to undefined, so `requiresOperands` reports "selection-required" whatever is
//    really selected. Those rows carry a `?` too.
//  - `ineligible` never appears: no `getRuleCtx` is supplied, so the eligibility gate is skipped.

const MOD_KEYS = ['shift', 'alt', 'meta', 'ctrl'] as const;
type ModKey = (typeof MOD_KEYS)[number];

/** `resolveAll` reads only what this ctx hands it, so a throwaway dispatcher and this inert stub are
 *  enough — the query never invokes anything and never resolves a dep. */
const STUB_DEP_REGISTRY: DepRegistry = {
  register: () => () => {},
  get: () => undefined,
};

const NO_OVERRIDES: ResolvedBindingOverrides = new Map();
const NO_HELD: readonly string[] = [];

const DEFAULT_TARGET: string = 'selected-body' satisfies (typeof RESOLUTION_BODY_TARGETS)[number];

export function ResolutionWidget({
  tools,
  actions,
  activeToolId,
  hotkeyStack = NO_HELD,
  apple = isApplePlatform(),
  bindingOverrides = NO_OVERRIDES,
}: {
  /** Live `Tool`s off the `ToolsApi`, each carrying the declared eligibility
   *  that decides which scope tier its bindings assemble at. */
  tools: readonly Tool[];
  actions: readonly Action[];
  activeToolId: string;
  /** The held hotkey tools, newest last, as the dispatcher reads them: a held tool outranks the active one. */
  hotkeyStack?: readonly string[];
  /** Whether a `mod` binding means Cmd rather than Ctrl, as the live canvas reads it. */
  apple?: boolean;
  /** The binding overrides in force (the actions registry's `bindingOverrides()`), laid over the tools' bindings
   *  as the live dispatcher lays them. */
  bindingOverrides?: ResolvedBindingOverrides | undefined;
}): ReactElement {
  const [gesture, setGesture] = useState<ResolutionGesture>('drag');
  const [pickedTarget, setTarget] = useState<string>(DEFAULT_TARGET);
  const [mods, setMods] = useState<ResolutionMods>({});
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const [direction, setDirection] = useState<ResolutionWheelDirection>('down');
  const [button, setButton] = useState<PointerButton>('primary');

  // The tools' bindings as the dispatcher sees them; the registry has already laid overrides over the actions'.
  const toolsInForce = useMemo(
    () => tools.map((t) => ({ ...t, bindings: overriddenBindings(t.bindings ?? [], t.id, bindingOverrides) })),
    [tools, bindingOverrides],
  );

  // Every binding the walk can reach: the tools', and the actions' own, which it walks too.
  const contributions = useMemo(() => [
    ...toolsInForce,
    ...actions.map((a) => ({ id: a.id, eligibility: { always: true }, bindings: actionBindings(a) })),
  ], [toolsInForce, actions]);

  // A key event matches only bindings naming its key, so the `key` gesture needs a key picked
  // from the ones the mounted tools and actions bind.
  const keyNames = useMemo(
    () => keyNamesOf(contributions.flatMap((c) => c.bindings.map((b) => b.spec))),
    [contributions],
  );
  const key = pickedKey !== null && keyNames.includes(pickedKey) ? pickedKey : keyNames[0];

  // Options come from the targets the mounted tools and actions actually bind against, so the
  // picker can't offer a target nothing listens for. Both lists are empty for a set that describes
  // its targets with predicates only.
  const { affordanceKinds, nodeKinds } = useMemo(() => {
    const affordances = new Set<string>();
    const nodes = new Set<string>();
    for (const entry of buildRouteRegistry(contributions)) {
      const parsed = entry.target === undefined ? null : parseTargetSpec(entry.target as TargetSpec);
      if (parsed?.form === 'affordance') affordances.add(parsed.kind);
      else if (parsed?.form === 'kind') nodes.add(parsed.requireSelected ? `${parsed.kind}:selected` : parsed.kind);
    }
    return {
      affordanceKinds: [...affordances].sort(),
      nodeKinds: [...nodes].sort(),
    };
  }, [contributions]);

  const targetOptions = [
    ...RESOLUTION_BODY_TARGETS.map((t) => ({ value: t, label: t })),
    ...affordanceKinds.map((k) => ({ value: `${AFFORDANCE_PREFIX}${k}`, label: `chrome: ${k}` })),
    ...nodeKinds.map((k) => ({ value: `${KIND_PREFIX}${k}`, label: `node: ${k}` })),
  ];
  const target = targetOptions.some((o) => o.value === pickedTarget) ? pickedTarget : DEFAULT_TARGET;

  // A `key` event carries no target for the matcher to read, so the picker
  // would be a control with no effect.
  const targetApplies = gesture !== 'key';

  const candidates = useMemo(() => {
    const dispatcher = createDispatcher();
    return dispatcher.resolveAll(
      synthesizeInput({ gesture, target, mods, direction, button, ...(key !== undefined ? { key } : {}) }),
      {
        actions: { list: () => actions },
        depRegistry: STUB_DEP_REGISTRY,
        activeToolId,
        hotkeyStack,
        entriesById: new Map(tools.map((t) => [t.id, t])),
        apple,
        bindingOverrides: () => bindingOverrides,
      },
      // On the default walk everything below the winner reads `shadowed`. Evaluating past the
      // winner distinguishes "outranked" from "outranked AND disabled".
      { evaluateShadowed: true },
    );
  }, [gesture, target, mods, key, direction, button, actions, activeToolId, hotkeyStack, tools, apple, bindingOverrides]);

  return (
    <PropertyPanel stance="debug" className={s.widget} title={`Resolution · ${candidates.length}`}>
      <div className={s.resolutionControls}>
        <Select<ResolutionGesture>
          label="gesture"
          orientation="row"
          width="fit"
          options={RESOLUTION_GESTURES.map((g) => ({ value: g, label: g }))}
          selectedKey={gesture}
          onSelectionChange={setGesture}
        />
        {gesture === 'key' && keyNames.length > 0 && (
          <Select
            label="key"
            orientation="row"
            width="fit"
            options={keyNames.map((k) => ({ value: k, label: k }))}
            selectedKey={key}
            onSelectionChange={setPickedKey}
          />
        )}
        {gesture === 'wheel' && (
          <Select<ResolutionWheelDirection>
            label="direction"
            orientation="row"
            width="fit"
            options={RESOLUTION_WHEEL_DIRECTIONS.map((d) => ({ value: d, label: d }))}
            selectedKey={direction}
            onSelectionChange={setDirection}
          />
        )}
        {gesture === 'drag' && (
          <Select<PointerButton>
            label="button"
            orientation="row"
            width="fit"
            options={RESOLUTION_BUTTONS.map((b) => ({ value: b, label: b }))}
            selectedKey={button}
            onSelectionChange={setButton}
          />
        )}
        <span
          title={targetApplies
            ? undefined
            : `target matching doesn't apply to a ${gesture} event — it carries no target for the matcher to read`}
        >
          <Select
            label="target"
            orientation="row"
            width="fit"
            disabled={!targetApplies}
            options={targetOptions}
            selectedKey={target}
            onSelectionChange={setTarget}
          />
        </span>
        <SegmentedBar<ModKey>
          mode="multiple"
          size="sm"
          aria-label="modifiers"
          sweep
          items={MOD_KEYS.map((m) => ({ value: m, label: m }))}
          value={MOD_KEYS.filter((m) => mods[m])}
          onChange={(next) => setMods(Object.fromEntries(next.map((m) => [m, true])))}
        />
      </div>
      <div className={s.widgetBodyScrollXY}>
        {candidates.length === 0 ? (
          <p className={s.empty}>No binding matches this input.</p>
        ) : (
          <DataGrid
            rows={withUniqueIds(candidates.map((c, i) => ({
              key: `${c.scope}|${c.ownerId ?? ''}|${c.actionId}`,
              rank: i + 1,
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

interface ResolutionRow { id: string; rank: number; candidate: ResolvedCandidate }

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
    render: ({ candidate: c }) => (
      <>
        {verdictText(c.verdict)}
        {c.verdict.kind === 'disabled' && (
          <Caveat text="`enabled()` ran against a synthesized context with no deps wired, so this reason reflects an empty selection / scene rather than the live one." />
        )}
      </>
    ),
  },
];

/** A `?` marking a result this panel can only approximate. */
function Caveat({ text }: { text: string }): ReactElement {
  return (
    <Badge className={s.predicateBadge} grade="warn" size="xs" aria-label="Approximate" tooltip={text}>
      ?
    </Badge>
  );
}

function verdictClass(kind: ResolvedCandidate['verdict']['kind']): string {
  if (kind === 'would-fire') return s.verdictFires;
  if (kind === 'shadowed') return s.verdictShadowed;
  return s.verdictBlocked;
}

function verdictText(verdict: ResolvedCandidate['verdict']): string {
  if (verdict.kind === 'would-fire') return 'fires';
  if (verdict.kind === 'shadowed') return 'shadowed';
  return `${verdict.kind}: ${verdict.reason}`;
}
