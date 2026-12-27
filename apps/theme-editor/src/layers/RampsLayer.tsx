import { deepEqual, getOwn } from '@weasel-js/registry';
import { isByAxis, type AxisChoice, type ThemeDefinition } from '@weasel-js/theme';
import {
  DEFAULT_CONSTRAINTS,
  generate,
  solidHex,
  type CategoricalRampDef,
  type LightnessRampDef,
  type Lookup,
  type RampDef,
} from '@weasel-js/theme/engine';
import { Button } from '@weasel-js/ui/components/Button';
import { Dialog } from '@weasel-js/ui/components/Dialog';
import { PropertyField, PropertyGroup, PropertyPanel, PropertyRow } from '@weasel-js/ui/components/Properties';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnchorList } from '../AnchorList';
import { PinIcon } from '../PinIcon';
import styles from '../ThemeEditor.module.css';
import { ConstraintsPanel, type SetConstraint } from '../palette/ConstraintsPanel';
import { infeasibility } from '../palette/unmetGates';
import { draftChain, generatedStepPin, type DerivedDraft, type ModeView } from '../theme/draft';
import { issuesAt } from '../theme/issues';
import { adoptGenerated, clearPinAt, ownPinAt, pinApplies, setPin, setRamp } from '../theme/model';
import { anchorSetsHueAndPeakEverywhere, gateConstraintsAt, rampView, readParam, writeParam, type StepView } from '../theme/ramps';

export interface RampsLayerProps {
  readonly draft: ThemeDefinition;
  readonly derived: DerivedDraft;
  readonly lookup: Lookup;
  readonly highlight: readonly string[];
  /** The ramp the preview compares pinned against generated. */
  readonly focused: string | null;
  readonly onFocus: (ramp: string | null) => void;
  readonly onChange: (next: ThemeDefinition, key: string, label?: string) => void;
  /** A slider's drag in flight: drawn but not a step, until `onChange` commits it or `onCancelInput` takes it back. */
  readonly onInput?: (next: ThemeDefinition, key: string, label?: string) => void;
  readonly onCancelInput?: () => void;
  /** Draw `next` without committing it, as an anchor's color pick in flight does. */
  readonly onPreview?: (next: ThemeDefinition) => void;
  /** Drop the preview: the pick ended with nothing to commit. */
  readonly onCancelPreview?: () => void;
}

const PARAMS = [
  { key: 'lightness.0', label: 'First L', min: 0, max: 1, step: 0.001, digits: 3 },
  { key: 'lightness.1', label: 'Last L', min: 0, max: 1, step: 0.001, digits: 3 },
  { key: 'curve', label: 'Curve', min: 0, max: 1, step: 0.01, digits: 2 },
  { key: 'hue', label: 'Hue', min: 0, max: 360, step: 1, digits: 0 },
  { key: 'chroma.peak', label: 'Chroma peak', min: 0, max: 0.37, step: 0.0005, digits: 4 },
  { key: 'chroma.lightBias', label: 'Light bias', min: 0, max: 2, step: 0.01, digits: 2 },
  { key: 'chroma.darkBias', label: 'Dark bias', min: 0, max: 2, step: 0.01, digits: 2 },
] as const;

/** A lightness or a gap in it, to three places; a dash where the color has no lightness to measure. */
const measured = (n: number | null) => (n === null ? '—' : n.toFixed(3));

/** A ramp's spread as a ratio; a collapsed gap makes it unbounded. */
const spreadText = (spread: number) => (Number.isFinite(spread) ? `${spread.toFixed(2)}×` : '∞×');

function Swatch({ hex, caption }: { hex: string; caption?: string }) {
  return (
    <span className={styles.swatchCell}>
      <span className={styles.swatch} style={{ background: hex }} title={hex} />
      <code className={styles.hex}>{hex}</code>
      {caption !== undefined && <span className={styles.metric}>{caption}</span>}
    </span>
  );
}

type Edit = RampsLayerProps['onChange'];

interface EditorProps<T> {
  readonly name: string;
  readonly entry: T;
  readonly draft: ThemeDefinition;
  readonly lookup: Lookup;
  readonly onChange: Edit;
  /** The ramp is inherited: editing it would make it the theme's own. */
  readonly readOnly: boolean;
}

type Drag = Pick<RampsLayerProps, 'onInput' | 'onCancelInput'>;

function LightnessParams({
  name,
  entry,
  draft,
  merged,
  lookup,
  onChange,
  onInput = onChange,
  onCancelInput,
  readOnly,
}: EditorProps<LightnessRampDef> & Drag & { readonly merged: ThemeDefinition }) {
  // Only a chromatic anchor, at every selection, supplies hue and peak; a neutral one or none leaves them in use.
  const anchored = anchorSetsHueAndPeakEverywhere(entry, merged);
  return (
    <PropertyPanel title={`${name} parameters`}>
      <PropertyGroup title="Walk">
        {PARAMS.filter((p) => !(anchored && (p.key === 'hue' || p.key === 'chroma.peak'))).map((p) => {
          const raw = readParam(entry, p.key);
          if (readOnly && raw === undefined) return null;
          if (readOnly || (raw !== undefined && typeof raw !== 'number')) {
            return (
              <p key={p.key} className={styles.paramNote}>
                {p.label}: <code>{JSON.stringify(raw)}</code>
              </p>
            );
          }
          return (
            <PropertyField
              kind="number"
              control="slider"
              key={p.key}
              label={p.label}
              value={(raw as number | undefined) ?? 0}
              min={p.min}
              max={p.max}
              step={p.step}
              format={(v) => v.toFixed(p.digits)}
              onChange={(v) => onChange(setRamp(draft, lookup, name, (e) => writeParam(e as LightnessRampDef, p.key, v)), `ramps.${name}.${p.key}`)}
              onInput={(v) => onInput(setRamp(draft, lookup, name, (e) => writeParam(e as LightnessRampDef, p.key, v)), `ramps.${name}.${p.key}`)}
              onCancel={onCancelInput}
            />
          );
        })}
        {anchored && <p className={styles.paramNote}>Hue and chroma peak come from the anchor.</p>}
      </PropertyGroup>
    </PropertyPanel>
  );
}

const GATE_DEFAULTS: Readonly<Record<string, unknown>> = { ...DEFAULT_CONSTRAINTS };

function GatesEditor({
  name,
  entry,
  draft,
  merged,
  lookup,
  onChange,
  onInput = onChange,
  onCancelInput,
  onPreview,
  onCancelPreview,
  readOnly,
  selection,
  infeasibleAt,
  viewCount,
}: EditorProps<CategoricalRampDef> &
  Drag &
  Pick<RampsLayerProps, 'onPreview' | 'onCancelPreview'> & {
    readonly merged: ThemeDefinition;
    /** The selection the controls show: the primary one. */
    readonly selection: AxisChoice;
    /** The views whose derive reported this ramp infeasible. */
    readonly infeasibleAt: readonly ModeView[];
    /** How many views there are, so a failure in only some names its mode. */
    readonly viewCount: number;
  }) {
  // A gate written as a variation by axis or a reference is shown as written, never overwritten by a slider.
  const { gates, held } = useMemo(() => {
    const entries = isByAxis(entry.gates) ? [] : Object.entries(entry.gates ?? {});
    const plain = (key: string, v: unknown) => !isByAxis(v) && typeof v === typeof getOwn(GATE_DEFAULTS, key) && !/^\{.*\}$/.test(String(v));
    return { gates: Object.fromEntries(entries.filter(([k, v]) => plain(k, v))), held: Object.fromEntries(entries.filter(([k, v]) => !plain(k, v))) };
  }, [entry]);
  const c = useMemo(() => gateConstraintsAt(entry, merged, selection, gates), [entry, merged, selection, gates]);
  const failing = infeasibleAt[0];
  const explained = useMemo(() => (failing ? gateConstraintsAt(entry, merged, failing.selection, gates) : null), [entry, merged, failing, gates]);
  // Only to explain which gates are unmet; derive has already run the generator. With a gate held, `c` is not what it ran.
  const explain = explained !== null && !readOnly && Object.keys(held).length === 0;
  const palette = useMemo(() => (explain ? generate(explained) : null), [explained, explain]);
  if (isByAxis(entry.gates)) {
    return <p className={styles.paramNote}>{name}&apos;s gates vary by {entry.gates.by}; edit them in the definition file.</p>;
  }
  if (readOnly) {
    const values: [string, unknown][] = [...Object.entries(entry.gates ?? {}), ...(entry.anchors ? [['anchors', entry.anchors] as [string, unknown]] : [])];
    return (
      <div className={styles.gates}>
        {values.map(([key, value]) => (
          <p key={key} className={styles.paramNote}>
            {key}: <code>{JSON.stringify(value)}</code>
          </p>
        ))}
      </div>
    );
  }
  const edit = (update: (e: CategoricalRampDef) => CategoricalRampDef, key: string) =>
    onChange(setRamp(draft, lookup, name, (e) => update(e as CategoricalRampDef) as RampDef), key);
  const gateSetter = (send: EditorProps<CategoricalRampDef>['onChange']): SetConstraint => (key, value) =>
    send(setRamp(draft, lookup, name, (e) => ({ ...e, gates: { ...((e as CategoricalRampDef).gates as object | undefined), [key]: value } }) as RampDef), `ramps.${name}.gates.${key}`);
  const setGate = gateSetter(onChange);
  const report = explained ? infeasibility(explained, palette && !palette.feasible ? palette : null) : null;
  // Where only some modes fail, say which.
  const where = failing?.mode !== undefined && infeasibleAt.length < viewCount ? `In ${infeasibleAt.map((v) => v.mode).join(', ')}:` : '';
  // The palette lab picks its surface itself, so the panel has no surface control: the ramp's goes here.
  const surface =
    Object.hasOwn(held, 'surface') || solidHex(c.surface) === undefined ? (
      <PropertyRow label="Surface">
        <code>{JSON.stringify(getOwn(held, 'surface') ?? c.surface)}</code>
      </PropertyRow>
    ) : (
      <PropertyField kind="color" label="Surface" value={c.surface} onChange={(v) => setGate('surface', v)} />
    );
  return (
    <div className={styles.gates}>
      <PropertyPanel title={`${name} gates`}>
        <ConstraintsPanel c={c} onSet={setGate} onInput={gateSetter(onInput)} onCancel={onCancelInput} fixedCount held={held} setRows={surface} />
        <AnchorList
          anchors={entry.anchors ?? []}
          onChange={(anchors, key) => edit((e) => ({ ...e, anchors }), `ramps.${name}.anchors.${key}`)}
          onPreview={onPreview && ((anchors) => onPreview(setRamp(draft, lookup, name, (e) => ({ ...(e as CategoricalRampDef), anchors }) as RampDef)))}
          onCancel={onCancelPreview}
        />
      </PropertyPanel>
      {report && (
        <p role="status" className={styles.status}>
          {where !== '' && <>{where} </>}<strong>{report.heading}</strong> {report.details.join('; ')}
        </p>
      )}
    </div>
  );
}

export function RampsLayer({ draft, derived, lookup, highlight, focused, onFocus, onChange, onInput, onCancelInput, onPreview, onCancelPreview }: RampsLayerProps) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const [editingGates, setEditingGates] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector('[data-highlight]')?.scrollIntoView?.({ block: 'nearest' });
  }, [highlight]);

  const chain = useMemo(() => draftChain(draft, lookup, derived), [draft, lookup, derived]);
  const ramps = Object.entries(chain.ramps ?? {});
  if (ramps.length === 0) return <p className={styles.empty}>{draft.name} has no ramps.</p>;

  const adopt = (ramp: string) => onChange(adoptGenerated(draft, lookup, ramp), `adopt:${ramp}`, `adopt generated ${ramp}`);
  // weasel's own ramps feed every surface the visual baselines record.
  const requestAdopt = (ramp: string) => (draft.name === 'weasel' ? setConfirming(ramp) : adopt(ramp));
  const allIssues = derived.views.flatMap((v) => v.result.issues);
  const issuesOf = (name: string) => issuesAt(allIssues, 'ramps', name);
  // A pin is held per axis branch, so who owns the one shown is asked at the selection shown (4ec95d96f0, 355fecbcff).
  const { result: primaryResult, selection } = derived.primary;
  const ownHere = (s: StepView) => ownPinAt(draft, primaryResult, s.token, selection);
  const shownPinned = (s: StepView) => pinApplies(primaryResult, s.token);
  const togglePin = (ramp: string, s: StepView) => {
    if (ownHere(s)) {
      onChange(clearPinAt(draft, s.token, selection), `unpin:${s.token}`, `unpin ${s.token}`);
      return;
    }
    const pin = generatedStepPin(draft, derived, lookup, ramp, s.token);
    const own = getOwn(draft.pins ?? {}, s.token);
    if (pin !== undefined && !deepEqual(pin, own)) onChange(setPin(draft, s.token, pin), `pin:${s.token}`, `pin ${s.token}`);
  };

  return (
    <div ref={ref} className={styles.ramps}>
      {ramps.map(([name, entry]) => {
        const view = rampView(name, entry, derived.primary.result, derived.primary.resolved, chain, derived.primary.selection);
        const lit = (token: string) => highlight.includes(token);
        const issues = issuesOf(name);
        const authored = view.steps.some((s) => s.authored);
        // Each step answers for itself: one authored with nothing generated beside it hides no other step's comparison.
        const compared = view.steps.some((s) => s.generated !== undefined);
        const own = Object.hasOwn(draft.ramps ?? {}, name);
        // Generated drops only the draft's own pins, at every selection, so a ramp pinned only by a parent has nothing to
        // compare or adopt, and one pinned only in another mode does. Adopting answers it: it changes the draft or it doesn't.
        const adoptable = adoptGenerated(draft, lookup, name) !== draft;
        const infeasibleAt = derived.views.filter((v) => v.result.issues.some((i) => i.kind === 'infeasible-ramp' && i.ramp === name));
        return (
          <section key={name} className={focused === name ? `${styles.ramp} ${styles.rampFocused}` : styles.ramp} aria-label={`${name} ramp`}>
            <header className={styles.rampHeader}>
              <h3 className={styles.rampTitle}>{name}</h3>
              <span className={styles.metric}>{view.kind}</span>
              {view.spread !== null && <span className={styles.metric}>spread {spreadText(view.spread)}</span>}
              {view.anyPinned && view.generatedSpread !== null && <span className={styles.metric}>generated {spreadText(view.generatedSpread)}</span>}
              <span className={styles.rampActions}>
                {!own && (
                  <Button size="sm" onClick={() => onChange(setRamp(draft, lookup, name, (e) => e), `own:${name}`, `make ${name} own`)}>
                    Make {name} this theme&apos;s own
                  </Button>
                )}
                {(adoptable || focused === name) && (
                  <Button size="sm" pressed={focused === name} onClick={() => onFocus(focused === name ? null : name)}>
                    Compare in preview
                  </Button>
                )}
                <Button size="sm" disabled={!adoptable} onClick={() => requestAdopt(name)}>
                  Adopt generated
                </Button>
                {entry.kind === 'categorical' && (
                  <Button size="sm" pressed={editingGates === name} onClick={() => setEditingGates(editingGates === name ? null : name)}>
                    {own ? 'Edit gates' : 'Show gates'}
                  </Button>
                )}
              </span>
            </header>
            {!own && (
              <p className={styles.paramNote}>
                {draft.name} inherits {name}. Making it this theme&apos;s own generates every {name} step here, and the pins it inherits on
                them stop applying.
              </p>
            )}
            {issues.length > 0 && (
              <div role="status" className={styles.status}>
                <ul className={styles.issues}>
                  {issues.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className={styles.tableScroll}>
              <table className={styles.strip}>
                <tbody>
                  <tr>
                    <th scope="row">{view.anyPinned ? 'Pinned' : authored ? 'Authored' : 'Generated'}</th>
                    {view.steps.map((s) => (
                      <td key={s.step} className={lit(s.token) ? styles.highlight : undefined} data-highlight={lit(s.token) || undefined}>
                        <Swatch hex={s.hex} caption={s.step} />
                      </td>
                    ))}
                  </tr>
                  {compared && (
                    <tr>
                      <th scope="row">Generated</th>
                      {view.steps.map((s) => (
                        <td key={s.step}>{s.generated !== undefined ? <Swatch hex={s.generated} /> : <span className={styles.metric}>—</span>}</td>
                      ))}
                    </tr>
                  )}
                  {entry.kind === 'lightness' && (
                    <>
                      <tr>
                        <th scope="row">L</th>
                        {view.steps.map((s) => (
                          <td key={s.step} className={styles.num}>{measured(s.L)}</td>
                        ))}
                      </tr>
                      <tr>
                        <th scope="row">ΔL</th>
                        <td />
                        {view.dL.map((d, i) => (
                          <td key={view.steps[i + 1].step} className={styles.num}>{measured(d)}</td>
                        ))}
                      </tr>
                    </>
                  )}
                  <tr>
                    <th scope="row">Pin</th>
                    {view.steps.map((s) => (
                      <td key={s.step}>
                        <Button
                          size="sm"
                          variant="ghost"
                          iconOnly
                          aria-label={`${shownPinned(s) ? 'Unpin' : 'Pin'} ${s.token}`}
                          pressed={shownPinned(s)}
                          disabled={shownPinned(s) && !ownHere(s)}
                          onClick={() => togglePin(name, s)}
                        >
                          <PinIcon />
                        </Button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            {entry.kind === 'lightness' && <LightnessParams name={name} entry={entry} draft={draft} merged={chain} lookup={lookup} onChange={onChange} onInput={onInput} onCancelInput={onCancelInput} readOnly={!own} />}
            {entry.kind === 'categorical' && editingGates === name && (
              <GatesEditor name={name} entry={entry} draft={draft} merged={chain} lookup={lookup} onChange={onChange} onInput={onInput} onCancelInput={onCancelInput} onPreview={onPreview} onCancelPreview={onCancelPreview} readOnly={!own} selection={derived.primary.selection} infeasibleAt={infeasibleAt} viewCount={derived.views.length} />
            )}
          </section>
        );
      })}
      <Dialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open) setConfirming(null);
        }}
        role="alertdialog"
        title="Adopt the generated ramp?"
        footer={
          <>
            <Button onClick={() => setConfirming(null)}>Cancel</Button>
            <Button
              stance="confirm"
              onClick={() => {
                if (confirming !== null) adopt(confirming);
                setConfirming(null);
              }}
            >
              Adopt
            </Button>
          </>
        }
      >
        <p>
          This removes the pins on every {confirming} step, so each takes its generated color. Every surface that reads them moves, and the
          visual baselines have to be re-recorded.
        </p>
      </Dialog>
    </div>
  );
}
