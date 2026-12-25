import { getOwn } from '@weasel-js/registry';
import type { ThemeDefinition } from '@weasel-js/theme';
import type { Lookup } from '@weasel-js/theme/engine';
import { Button } from '@weasel-js/ui/components/Button';
import { useEffect, useMemo, useRef, useState } from 'react';
import styles from '../ThemeEditor.module.css';
import { deriveDraft, draftChain, type DerivedDraft, type ModeView } from '../theme/draft';
import { issuesAt, ratioText } from '../theme/issues';
import { clearPinAt, setSemantic } from '../theme/model';
import { NO_TARGETS, rampStepsFor, ruleTargets, semanticRows, type RuleTargets, type SemanticRowView } from '../theme/semantics';
import { SemanticDrawer } from './SemanticDrawer';

export interface SemanticsLayerProps {
  readonly draft: ThemeDefinition;
  readonly derived: DerivedDraft;
  readonly lookup: Lookup;
  readonly highlight: readonly string[];
  readonly onChange: (next: ThemeDefinition, key: string, label?: string) => void;
}

/** The closest check with its own verdict, and how many were not measured: the row's `pass` also counts those. */
function contrastText({ ratio, min, unmeasured }: NonNullable<SemanticRowView['worst']>): string {
  const measured = ratio === null || min === null ? [] : [`${ratioText(ratio, min)} of ${min} ${ratio >= min ? 'pass' : 'fail'}`];
  return [...measured, ...(unmeasured > 0 ? [`${unmeasured} unmeasured`] : [])].join(', ');
}

export function SemanticsLayer({ draft, derived, lookup, highlight, onChange }: SemanticsLayerProps) {
  const rows = useMemo(() => semanticRows(draft, derived.merged, derived.views), [draft, derived]);
  // The drawer edits the draft itself, which may not derive yet; `derived` can be an older version.
  const chain = useMemo(() => draftChain(draft, lookup, derived), [draft, lookup, derived]);
  // The steps a rule for `name` can land on, less those that read it.
  const ramps = useMemo(() => (name: string) => (where: Readonly<Record<string, string>>) => rampStepsFor(chain, name, where), [chain]);
  const [selected, setSelected] = useState<string | null>(null);
  // What the open rule can point at, judged at the selections where the branch being edited applies. A branch of an
  // axis the workbench is not showing is derived at that value on its own.
  const targets = useMemo(() => {
    const cache = new Map<string, RuleTargets>();
    return (name: string) => (where: Readonly<Record<string, string>>): RuleTargets => {
      const key = `${name}\u0000${JSON.stringify(where)}`;
      const held = cache.get(key);
      if (held) return held;
      const agrees = (v: ModeView) => Object.entries(where).every(([axis, value]) => getOwn(v.selection, axis) === value);
      let views = derived.views.filter(agrees);
      if (views.length === 0) {
        try {
          views = deriveDraft(draft, lookup, { ...derived.primary.selection, ...where }).views.filter(agrees);
        } catch {
          views = [];
        }
      }
      const out = views.length === 0 ? NO_TARGETS : ruleTargets(name, chain, views);
      cache.set(key, out);
      return out;
    };
  }, [draft, lookup, derived, chain]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector('[data-highlight]')?.scrollIntoView?.({ block: 'nearest' });
  }, [highlight]);

  if (rows.length === 0) return <p className={styles.empty}>{draft.name} has no semantics.</p>;

  const modes = derived.views.map((v) => v.mode);
  // Revert clears the draft's own pin at the selections shown, every branch of the others kept, as Ramps and Pins do.
  const revert = (name: string) =>
    onChange(
      derived.views.reduce((d, v) => clearPinAt(d, name, v.selection), draft),
      `unpin:${name}`,
      `revert ${name}`,
    );
  const open = rows.find((r) => r.name === selected);
  const allIssues = derived.views.flatMap((v) => v.result.issues);
  const issuesOf = (name: string) => issuesAt(allIssues, 'semantics', name);

  return (
    <div ref={ref} className={styles.semantics}>
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Swatch</th>
              <th scope="col">Token</th>
              <th scope="col">Rule</th>
              {modes.map((m) => (
                <th key={m ?? 'value'} scope="col">
                  {m ?? 'Step'}
                </th>
              ))}
              <th scope="col">Contrast</th>
              <th scope="col">Pin</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const lit = highlight.includes(r.name);
              const classes = [lit ? styles.highlight : '', selected === r.name ? styles.selectedRow : ''].filter(Boolean).join(' ');
              return (
                <tr key={r.name} className={classes || undefined} data-highlight={lit || undefined}>
                  <td>
                    <span className={styles.swatchPair}>
                      {r.cells.map((c) => (
                        <span
                          key={c.mode ?? 'value'}
                          className={styles.swatchSmall}
                          style={{ background: c.hex }}
                          title={`${c.mode ?? ''} ${c.hex}`.trim()}
                        />
                      ))}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={styles.linkButton}
                      aria-expanded={selected === r.name}
                      onClick={() => setSelected(selected === r.name ? null : r.name)}
                    >
                      {r.name}
                    </button>
                  </td>
                  <td>
                    <code>{r.summary}</code>
                  </td>
                  {modes.map((m) => {
                    const cell = r.cells.find((c) => c.mode === m);
                    return (
                      <td key={m ?? 'value'}>
                        <code>{cell?.step ?? cell?.hex ?? '—'}</code>
                      </td>
                    );
                  })}
                  <td className={styles.num}>{r.worst ? contrastText(r.worst) : '—'}</td>
                  <td>
                    {r.ownPin ? (
                      <Button size="sm" variant="ghost" aria-label={`Revert ${r.name}`} onClick={() => revert(r.name)}>
                        Revert
                      </Button>
                    ) : r.pinned ? (
                      <span className={styles.metric}>inherited</span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {open && (
        <SemanticDrawer
          key={open.name}
          name={open.name}
          rule={getOwn(chain.semantics ?? {}, open.name) ?? getOwn(derived.merged.semantics ?? {}, open.name)!}
          row={open}
          axes={chain.axes ?? {}}
          ramps={ramps(open.name)}
          semantics={rows.map((r) => r.name)}
          targets={targets(open.name)}
          issues={issuesOf(open.name)}
          onRule={(rule, key) => onChange(setSemantic(draft, open.name, rule), key)}
          onRevert={() => revert(open.name)}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
