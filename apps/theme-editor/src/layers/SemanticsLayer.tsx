import { getOwn } from '@weasel-js/registry';
import type { ThemeDefinition } from '@weasel-js/theme';
import type { Lookup } from '@weasel-js/theme/engine';
import { Button } from '@weasel-js/ui/components/Button';
import { useEffect, useMemo, useRef, useState } from 'react';
import styles from '../ThemeEditor.module.css';
import { draftChain, type DerivedDraft } from '../theme/draft';
import { issuesAt, ratioText } from '../theme/issues';
import { clearPinAt, ruleSummary, setSemantic } from '../theme/model';
import { ruleSearch, type RuleSearch } from '../theme/ruleSearch';
import { semanticRows, type SemanticRowView } from '../theme/semantics';
import { SemanticDrawer, type Shelved } from './SemanticDrawer';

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

/** The rule the drawer edits: the draft's, else the last derivation's while the draft lacks it. */
const ruleOf = (chain: ThemeDefinition, derived: DerivedDraft, name: string) =>
  getOwn(chain.semantics ?? {}, name) ?? getOwn(derived.merged.semantics ?? {}, name)!;

export function SemanticsLayer({ draft, derived, lookup, highlight, onChange }: SemanticsLayerProps) {
  const rows = useMemo(() => semanticRows(draft, derived.merged, derived.views), [draft, derived]);
  // The drawer edits the draft itself, which may not derive yet; `derived` can be an older version.
  const chain = useMemo(() => draftChain(draft, lookup, derived), [draft, lookup, derived]);
  const [selected, setSelected] = useState<string | null>(null);
  // What the open rule can start on and take, found by deriving the draft with each candidate written at the branch
  // being edited, at every selection where it applies; kept per draft, name and branch.
  const search = useMemo(() => {
    const cache = new Map<string, RuleSearch>();
    return (name: string) => (where: Readonly<Record<string, string>>): RuleSearch => {
      const key = `${name}\u0000${JSON.stringify(where)}`;
      let held = cache.get(key);
      if (!held) {
        held = ruleSearch({ draft, lookup, chain, name, rule: ruleOf(chain, derived, name), where });
        cache.set(key, held);
      }
      return held;
    };
  }, [draft, lookup, derived, chain]);
  // Each rule's shelf, kept by the draft's own rule object: undo and redo put that same object back, and its shelf with it.
  const [shelves] = useState(() => new WeakMap<object, readonly Shelved[]>());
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
  const ownRule = open && getOwn(draft.semantics ?? {}, open.name);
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
                    <code>{ruleSummary(ruleOf(chain, derived, r.name))}</code>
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
          rule={ruleOf(chain, derived, open.name)}
          row={open}
          modes={modes}
          axes={chain.axes ?? {}}
          search={search(open.name)}
          issues={issuesOf(open.name)}
          shelf={(ownRule && shelves.get(ownRule)) ?? []}
          onRule={(rule, key, shelf) => {
            shelves.set(rule, shelf);
            onChange(setSemantic(draft, open.name, rule), key);
          }}
          onRevert={() => revert(open.name)}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
