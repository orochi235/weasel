import { getOwn } from '@weasel-js/registry';
import type { ThemeDefinition } from '@weasel-js/theme';
import type { Lookup, ScaleDef } from '@weasel-js/theme/engine';
import { Button } from '@weasel-js/ui/components/Button';
import { PropertyField, PropertyGroup, PropertyPanel, type PropertyNumberFieldProps } from '@weasel-js/ui/components/Properties';
import { useEffect, useMemo, useRef, useState } from 'react';
import styles from '../ThemeEditor.module.css';
import { draftChain, type DerivedDraft } from '../theme/draft';
import { issuesAt } from '../theme/issues';
import { setScale } from '../theme/model';
import { scaleTable } from '../theme/scales';
import { TYPED_DISPLAY } from '../typedDisplay';
import { maxOf } from '@weasel-js/geom';

export interface ScalesLayerProps {
  readonly draft: ThemeDefinition;
  readonly derived: DerivedDraft;
  readonly lookup: Lookup;
  readonly highlight: readonly string[];
  readonly onChange: (next: ThemeDefinition, key: string, label?: string) => void;
  /** A slider's drag in flight: drawn but not a step, until `onChange` commits it or `onCancelInput` takes it back. */
  readonly onInput?: (next: ThemeDefinition, key: string, label?: string) => void;
  readonly onCancelInput?: () => void;
}

const PARAMS = [
  { key: 'base', label: 'Base', min: 0, max: 64, step: 1 },
  { key: 'step', label: 'Step', min: 0, max: 32, step: 1 },
  { key: 'ratio', label: 'Ratio', min: 1, max: 3, step: 0.01 },
  { key: 'factors', label: 'Factors', min: 0, max: 0, step: 0 },
] as const;

const ruleOf = (entry: ScaleDef): string => (entry.step !== undefined ? 'linear' : entry.ratio !== undefined ? 'geometric' : 'explicit');

const pxOf = (v: string | undefined): number | undefined => {
  const m = v === undefined ? null : /^(-?(?:\d+(?:\.\d+)?|\.\d+))px$/.exec(v);
  return m ? Number.parseFloat(m[1]) : undefined;
};

type Param = (typeof PARAMS)[number];

/** A scale parameter holds any number the engine takes; the track is only where its slider starts. */
const OPEN = {} as const;

/**
 * A parameter's slider, its bounds widened to reach the theme's own value. They only grow, so a drag back toward
 * the default range does not pull the track out from under the pointer.
 */
type Edits = Pick<PropertyNumberFieldProps, 'onChange' | 'onInput' | 'onCancel'>;

function ScaleParam({ param, value, ...edits }: { param: Param; value: number } & Edits) {
  const [reach, setReach] = useState({ min: Math.min(param.min, value), max: Math.max(param.max, value) });
  if (value < reach.min || value > reach.max) setReach({ min: Math.min(reach.min, value), max: Math.max(reach.max, value) });
  return (
    <PropertyField
      kind="number"
      control="slider"
      label={param.label}
      value={value}
      min={Math.min(reach.min, value)}
      max={Math.max(reach.max, value)}
      step={param.step}
      valueRange={OPEN}
      display={TYPED_DISPLAY}
      {...edits}
    />
  );
}

function ScaleSection({
  name,
  entry,
  draft,
  lookup,
  highlight,
  derived,
  onChange,
  onInput = onChange,
  onCancelInput,
}: ScalesLayerProps & { name: string; entry: ScaleDef }) {
  // The draft may not derive mid-edit; the table then shows the last one that did.
  const table = useMemo(() => {
    try {
      return scaleTable(draft, lookup, name);
    } catch {
      return scaleTable(derived.definition, lookup, name);
    }
  }, [draft, derived, lookup, name]);
  // The ladder's columns reach selections the workbench is not showing, so what they raised is listed beside them.
  const issues = issuesAt([...derived.views.flatMap((v) => v.result.issues), ...table.issues], 'scales', name);
  const own = Object.hasOwn(draft.scales ?? {}, name);
  // A bar draws a length's magnitude: a negative step (tracking, an offset) is as long as its positive twin.
  const widest = Math.max(1, maxOf(table.columns.flatMap((c) => Object.values(c.values).flatMap((v) => Math.abs(pxOf(v) ?? 0)))));
  return (
    <section className={styles.ramp} aria-label={`${name} scale`}>
      <header className={styles.rampHeader}>
        <h3 className={styles.rampTitle}>{name}</h3>
        <span className={styles.metric}>{ruleOf(entry)}</span>
        {!own && (
          <span className={styles.rampActions}>
            <Button size="sm" onClick={() => onChange(setScale(draft, lookup, name, (e) => e), `own:scales.${name}`, `make ${name} own`)}>
              Make {name} this theme&apos;s own
            </Button>
          </span>
        )}
      </header>
      {!own && (
        <p className={styles.paramNote}>
          {draft.name} inherits {name}. Making it this theme&apos;s own generates every {name} step here, and the pins it inherits on them stop
          applying.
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
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Step</th>
              {table.columns.map((c) => (
                <th key={c.label} scope="col">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.steps.map((step) => {
              const token = `${name}-${step}`;
              const lit = highlight.includes(token);
              return (
                <tr key={step} className={lit ? styles.highlight : undefined} data-highlight={lit || undefined}>
                  <th scope="row">
                    <code>{token}</code>
                  </th>
                  {table.columns.map((c) => {
                    const value = getOwn(c.values, step);
                    const px = pxOf(value);
                    return (
                      <td key={c.label} className={styles.ladderCell}>
                        <span className={styles.num}>{value}</span>
                        {px !== undefined && <span className={styles.ladderBar} style={{ width: `${(Math.abs(px) / widest) * 100}%` }} />}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <PropertyPanel title={`${name} parameters`}>
        <PropertyGroup title="Scale">
          {PARAMS.map((p) => {
            const raw = entry[p.key];
            if (raw === undefined) return null;
            if (!own || typeof raw !== 'number') {
              return (
                <p key={p.key} className={styles.paramNote}>
                  {p.label}: <code>{JSON.stringify(raw)}</code>
                </p>
              );
            }
            const write = (send: ScalesLayerProps['onChange']) => (v: number) => send(setScale(draft, lookup, name, (e) => ({ ...e, [p.key]: v })), `scales.${name}.${p.key}`);
            return <ScaleParam key={p.key} param={p} value={raw} onChange={write(onChange)} onInput={write(onInput)} onCancel={onCancelInput} />;
          })}
        </PropertyGroup>
      </PropertyPanel>
    </section>
  );
}

export function ScalesLayer({ draft, derived, lookup, highlight, onChange, onInput, onCancelInput }: ScalesLayerProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector('[data-highlight]')?.scrollIntoView?.({ block: 'nearest' });
  }, [highlight]);
  const chain = useMemo(() => draftChain(draft, lookup, derived), [draft, lookup, derived]);
  const scales = Object.entries(chain.scales ?? {});
  if (scales.length === 0) return <p className={styles.empty}>{draft.name} has no scales.</p>;
  return (
    <div ref={ref} className={styles.ramps}>
      {scales.map(([name, entry]) => (
        <ScaleSection key={name} name={name} entry={entry} draft={draft} derived={derived} lookup={lookup} highlight={highlight} onChange={onChange} onInput={onInput} onCancelInput={onCancelInput} />
      ))}
    </div>
  );
}
