import { Lab, type LabContribution } from '@weasel-js/labkit';
import { LABS, THEME_EDITOR_LAB } from '@shared/labs';
import { fullAxisChoice, type AxisChoice, type ThemeDefinition } from '@weasel-js/theme';
import { deepEqual, getOwn } from '@weasel-js/registry';
import { ThemeReferenceError, derive, type IssueReport, type Lookup, type PutResult, type StoredTheme } from '@weasel-js/theme/engine';
import { Button } from '@weasel-js/ui/components/Button';
import { Dialog } from '@weasel-js/ui/components/Dialog';
import { Input } from '@weasel-js/ui/components/Input';
import { Select } from '@weasel-js/ui/components/Select';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { LayerRail } from './LayerRail';
import { RampsLayer } from './layers/RampsLayer';
import { ScalesLayer } from './layers/ScalesLayer';
import { SemanticsLayer } from './layers/SemanticsLayer';
import styles from './ThemeEditor.module.css';
import { ThemePreview, type InspectedPane, type PreviewVariant } from './ThemePreview';
import { TokenLayer } from './TokenLayer';
import type { ThemeApi } from './theme/api';
import { PinRepair } from './PinRepair';
import { deriveDraft, type DerivedDraft } from './theme/draft';
import { clearDraft, draftHistory, persistDraft, type StoredDraft } from './theme/draftStorage';
import { EXPORTS, download, exportFile } from './theme/exportFiles';
import { describeIssue } from './theme/issues';
import { readLinkedSources } from './theme/cssWritten';
import { documentSheets, tokensReadAt } from './theme/inspect';
import { LAYERS, adoptGenerated, countTokens, jumpLayerFor, layerNames, runtimeTheme, type LayerId } from './theme/model';
import { HistorySlot } from './HistorySlot';
import { useLabHistory } from './useLabHistory';
import { icon } from './icons.gen';

export interface WorkbenchProps {
  readonly api: ThemeApi;
  readonly themes: readonly StoredTheme[];
  readonly stored: StoredTheme;
  /** Read once, at mount: a restored draft, or the stored definition. */
  readonly start: StoredDraft;
  readonly onPick: (name: string) => void;
  /** A save landed: `stored` is the theme as written, `fromHash` the hash the save began from. */
  readonly onSaved: (stored: StoredTheme, fromHash: string | null) => void;
  /** Said in the status area: what the editor around this found, such as a draft it could not remove. */
  readonly notice?: string | null;
  readonly onReload: () => Promise<void>;
  /** Drops a theme that has no file, draft and all. */
  readonly onDiscard: () => Promise<void>;
  /** Starts a new theme by that name; answers what is wrong with the name, or null. */
  readonly onNew: (name: string) => string | null;
}

const sameJson = (a: unknown, b: unknown) => deepEqual(a, b, { undefinedAsAbsent: true });
const selectionText = (s: AxisChoice) => Object.values(s).join(', ') || 'every selection';

function IssueList({ title, issues }: { title: string; issues: readonly IssueReport[] }) {
  return (
    <div className={styles.status}>
      <p className={styles.statusTitle}>{title}</p>
      <ul className={styles.issues}>
        {issues.map((r, i) => (
          <li key={i}>
            <code>{selectionText(r.selection)}</code> {describeIssue(r.issue)}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SaveReport({ report, onReload, onDismiss }: { report: PutResult; onReload: () => void; onDismiss: () => void }) {
  if (report.status === 'conflict') {
    return (
      <div className={styles.status}>
        <p>
          <strong>The file changed on disk since this draft began.</strong> Saving would overwrite that change.
        </p>
        <div className={styles.statusActions}>
          <Button size="sm" onClick={onReload}>Reload from disk</Button>
          <Button size="sm" variant="ghost" onClick={onDismiss}>Keep editing</Button>
        </div>
      </div>
    );
  }
  if (report.status === 'invalid') return <p className={styles.status}>{report.message}</p>;
  return (
    <>
      <p className={styles.status}>
        Saved.{report.regenerated ? ' The generated token files were rewritten.' : ''}
        {report.problems.length > 0 ? ` The generated token files were left alone: ${report.problems.length} problem(s) across the themes.` : ''}
      </p>
      {report.issues.length > 0 && <IssueList title="Saved with issues" issues={report.issues} />}
    </>
  );
}

/** Header content drawn as it stands each render. */
const headerPart = (id: string, node: ReactNode): LabContribution => ({ id, region: 'header', render: () => node });

export function ThemeWorkbench({ api, themes, stored, start, onPick, onSaved, notice = null, onReload, onDiscard, onNew }: WorkbenchProps) {
  const history = useLabHistory<ThemeDefinition>(start.definition, draftHistory(stored.name));
  const { state: draft } = history;
  const [saved, setSaved] = useState<ThemeDefinition>(() => (sameJson(start.definition, stored.definition) ? start.definition : stored.definition));
  const [baseHash, setBaseHash] = useState(start.baseHash);
  // A save this editor began, here or in a workbench since unmounted, can land while this one is open: the file it began
  // from is then the one just written, so the draft takes its hash and what it saved, keeping its edits.
  const [seenStored, setSeenStored] = useState(stored);
  if (stored !== seenStored) {
    setSeenStored(stored);
    if (stored.hash !== seenStored.hash && baseHash !== null && baseHash === seenStored.hash) {
      setBaseHash(stored.hash);
      setSaved(stored.definition);
    }
  }
  const [report, setReport] = useState<PutResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [layer, setLayer] = useState<LayerId>('ramps');
  const [axisValues, setAxisValues] = useState<AxisChoice>({});
  const [highlight, setHighlight] = useState<readonly string[]>([]);
  const [inspecting, setInspecting] = useState(false);
  // Each token the inspected element reads, and the page whose row shows it; null where no page lists it.
  const [reads, setReads] = useState<readonly { readonly token: string; readonly layer: LayerId | null }[]>([]);
  const [focusRamp, setFocusRamp] = useState<string | null>(null);
  const [reloadError, setReloadError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newProblem, setNewProblem] = useState<string | null>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  // A theme with no file is unsaved even untouched.
  const dirty = (draft !== saved && !sameJson(draft, saved)) || baseHash === null;

  // Save disables itself on click, which would drop keyboard focus to the body.
  useEffect(() => {
    if (report) statusRef.current?.focus();
  }, [report]);

  const reload = async () => {
    setReloadError(null);
    try {
      await onReload();
    } catch (e) {
      setReloadError(`Couldn't reload ${stored.name} from disk: ${(e as Error).message}`);
    }
  };
  const discard = async () => {
    setReloadError(null);
    try {
      await onDiscard();
    } catch (e) {
      setReloadError(`Couldn't discard ${stored.name}: ${(e as Error).message}`);
    }
  };

  const lookup = useMemo<Lookup>(() => {
    const byName = new Map(themes.map((t) => [t.name, t.definition]));
    byName.set(draft.name, draft);
    return (name) => byName.get(name);
  }, [themes, draft]);

  // A draft mid-edit can fail to derive (a reference typed half-way); the editor keeps showing the last one that did.
  const lastGood = useRef<DerivedDraft | null>(null);
  const { derived, error, fault } = useMemo(() => {
    try {
      return { derived: deriveDraft(draft, lookup, axisValues), error: null, fault: null };
    } catch (e) {
      // The names the engine knew were at fault, so the repair need not guess them from the message.
      return { derived: lastGood.current, error: (e as Error).message, fault: e instanceof ThemeReferenceError ? e : null };
    }
  }, [draft, lookup, axisValues]);
  // Kept from a committed render only, so a draft that derived in a render
  // React threw away is never shown as the last good one.
  useEffect(() => {
    if (error === null) lastGood.current = derived;
  }, [derived, error]);
  // A repair that settles closes the repair screen under its field: focus goes to the editor, not the page body.
  const editorRef = useRef<HTMLElement>(null);
  const repairing = useRef(false);
  useEffect(() => {
    if (!derived) {
      repairing.current = true;
      return;
    }
    if (!repairing.current) return;
    repairing.current = false;
    if (document.activeElement === null || document.activeElement === document.body) editorRef.current?.focus();
  }, [derived]);

  // Only a draft that derives is stored: the stored one is what a reload opens, with no last good one to show. A
  // preview in flight (a color pick) is not stored; its commit or cancel runs this again.
  const [unkept, setUnkept] = useState(false);
  // The browser refused to remove a draft this one no longer needs, so a reload may open it.
  const [staleKept, setStaleKept] = useState(false);
  const previewing = draft !== history.committed;
  useEffect(() => {
    let live = true;
    if (previewing) return;
    if (!dirty) void clearDraft(draft.name).then((ok) => live && setStaleKept(!ok));
    else if (error === null) void persistDraft({ definition: draft, baseHash }).then((ok) => {
      if (!live) return;
      setUnkept(!ok);
      setStaleKept(false);
    });
    return () => {
      live = false;
    };
  }, [dirty, draft, baseHash, error, previewing]);

  const contributions = useMemo<readonly LabContribution[]>(
    () => [
      {
        id: 'export',
        region: 'header',
        item: {
          icon: icon('ui:export'),
          label: 'Export',
          showLabel: true,
          onActivate: () => {
            setExportError(null);
            setExporting(true);
          },
        },
      },
      {
        id: 'new',
        region: 'header',
        item: {
          icon: icon('ui:add'),
          label: 'New theme',
          showLabel: true,
          onActivate: () => {
            setNewName('');
            setNewProblem(null);
            setCreating(true);
          },
        },
      },
    ],
    [],
  );

  // A draft that does not derive has no generated variant to compare, and neither does a ramp with no pin of the draft's
  // own left: adopting it would change nothing, so the comparison ends by itself (after Adopt, or an undo past the pin).
  const comparing = useMemo(
    () => (focusRamp !== null && error === null && adoptGenerated(draft, lookup, focusRamp) !== draft ? focusRamp : null),
    [focusRamp, draft, lookup, error],
  );
  // Removing the pins can leave a reference dangling that the pinned draft satisfied, so the generated variant may not bake.
  const generated = useMemo(() => {
    if (comparing === null) return null;
    try {
      return { theme: runtimeTheme(adoptGenerated(draft, lookup, comparing), lookup, `draft-${draft.name}-generated`), error: null };
    } catch (e) {
      return { theme: null, error: (e as Error).message };
    }
  }, [comparing, draft, lookup]);
  const generatedTheme = generated?.theme ?? null;

  // Reachable from the repair screen too: a draft that does not derive can still be exported as its definition.
  const exportDialog = (
    <Dialog open={exporting} onOpenChange={setExporting} title={`Export ${draft.name}`} footer={<Button onClick={() => setExporting(false)}>Done</Button>}>
      <p>The draft as it stands, saved or not.</p>
      <div className={styles.statusActions}>
        {EXPORTS.map(({ kind, label }) => (
          <Button
            key={kind}
            size="sm"
            onClick={() => {
              try {
                download(exportFile(kind, draft, lookup));
                setExportError(null);
              } catch (e) {
                setExportError((e as Error).message);
              }
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      {exportError && <p role="status">{exportError}</p>}
    </Dialog>
  );

  const themePick = (
    <Select aria-label="Theme" width="fit" options={themes.map((t) => ({ value: t.name, label: t.name }))} selectedKey={stored.name} onSelectionChange={(next) => next !== null && onPick(next)} />
  );
  if (!derived) {
    return (
      <Lab title="Theme editor" pages={LABS} path={THEME_EDITOR_LAB.href} labChrome={[headerPart('pick', themePick), ...contributions.filter((c) => c.id === 'export')]}>
        <HistorySlot history={history.history} />
        <div className={styles.deadDraft}>
          <div role="alert" className={styles.status}>
            <p>
              {stored.name} does not derive: {error}
            </p>
            <div className={styles.statusActions}>
              {baseHash === null ? (
                <Button size="sm" onClick={discard}>Discard this unsaved theme</Button>
              ) : (
                <Button size="sm" onClick={reload}>Discard the draft and reload from disk</Button>
              )}
            </div>
          </div>
          {reloadError && <p role="status" className={styles.status}>{reloadError}</p>}
          <PinRepair draft={draft} fault={fault} onChange={history.update} />
        </div>
        {exportDialog}
      </Lab>
    );
  }

  const save = async () => {
    setSaving(true);
    const from = baseHash;
    try {
      const result = await api.put(draft.name, draft, from);
      setReport(result);
      if (result.status === 'saved') {
        setSaved(draft);
        setBaseHash(result.hash);
        onSaved({ ...stored, hash: result.hash, definition: draft }, from);
      }
    } catch (e) {
      setReport({ status: 'invalid', message: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const counts = countTokens(draft, derived.primary.result, derived.merged, derived.primary.selection);
  const jump = (to: LayerId, tokens: readonly string[]) => {
    setLayer(to);
    setHighlight(tokens);
  };
  // What the clicked pane reads: its mode's derive, and for the Generated variant the adopted definition's at that mode.
  const inspect = (target: Element, pane: Element, at: InspectedPane) => {
    const view = derived.views.find((v) => v.mode === at.mode) ?? derived.primary;
    let result = view.result;
    if (at.variant === 'generated' && comparing !== null) {
      try {
        result = derive(adoptGenerated(draft, lookup, comparing), view.selection, lookup);
      } catch {
        return;
      }
    }
    const set = (t: string) => Object.hasOwn(result.tokens, t);
    const known = tokensReadAt(target, pane, documentSheets(), set).filter(set);
    // The pages list tokens at the default mode, so a token read only in another mode may have no row to go to.
    const rows = new Map<LayerId, readonly string[]>();
    const rowsOf = (l: LayerId) => rows.get(l) ?? rows.set(l, layerNames(l, draft, derived.primary.result, derived.primary.selection, derived.merged)).get(l)!;
    const found = known.map((token) => {
      const l = jumpLayerFor(draft, result, token, view.selection);
      return { token, layer: rowsOf(l).includes(token) ? l : null };
    });
    setReads(found);
    const first = found.find((r) => r.layer !== null);
    if (first) jump(first.layer!, found.filter((r) => r.layer !== null).map((r) => r.token));
  };
  const liveIssues: IssueReport[] = derived.views.flatMap((v) => v.result.issues.map((issue) => ({ selection: v.selection, issue })));
  const layerLabel = LAYERS.find((l) => l.id === layer)!.label;
  const previewVariants: readonly PreviewVariant[] = generatedTheme
    ? [{ id: 'draft', label: 'Pinned', theme: derived.theme }, { id: 'generated', label: `Generated ${focusRamp}`, theme: generatedTheme }]
    : [{ id: 'draft', label: 'Draft', theme: derived.theme }];

  const layerEditor = (() => {
    switch (layer) {
      case 'ramps':
        return <RampsLayer draft={draft} derived={derived} lookup={lookup} highlight={highlight} focused={comparing} onFocus={setFocusRamp} onChange={history.update} onInput={history.input} onCancelInput={history.cancelInput} onPreview={history.preview} onCancelPreview={history.cancelPreview} />;
      case 'scales':
        return <ScalesLayer draft={draft} derived={derived} lookup={lookup} highlight={highlight} onChange={history.update} onInput={history.input} onCancelInput={history.cancelInput} />;
      case 'semantics':
        return <SemanticsLayer draft={draft} derived={derived} lookup={lookup} highlight={highlight} onChange={history.update} />;
      default:
        return <TokenLayer layer={layer} draft={draft} result={derived.primary.result} merged={derived.merged} selection={derived.primary.selection} highlight={highlight} onChange={history.update} onInput={history.input} onCancelInput={history.cancelInput} />;
    }
  })();

  const header = (
    <div className={styles.header}>
      {themePick}
      {Object.entries(derived.axes)
        .filter(([axis]) => axis !== 'mode')
        .map(([axis, def]) => (
          <Select
            key={axis}
            aria-label={axis}
            width="fit"
            options={Object.keys(def.values).map((v) => ({ value: v, label: `${axis}: ${v}` }))}
            selectedKey={getOwn(fullAxisChoice(derived.axes, axisValues), axis)}
            onSelectionChange={(v) => v !== null && setAxisValues((s) => ({ ...s, [axis]: v }))}
          />
        ))}
      <span className={styles.overridden}>
        {counts.overridden} of {counts.total} overridden
      </span>
    </div>
  );
  const saveButton = (
    <Button stance="confirm" size="sm" disabled={!dirty || saving || error !== null} onClick={save} aria-label={dirty ? 'Save, with unsaved changes' : 'Save'}>
      {dirty && <span className={styles.dirtyDot} aria-hidden="true" />}
      Save
    </Button>
  );

  return (
    <Lab
      title="Theme editor"
      pages={LABS}
      path={THEME_EDITOR_LAB.href}
      labChrome={[headerPart('theme', header), ...contributions, headerPart('save', saveButton)]}
    >
      <HistorySlot history={history.history} />
      <div className={styles.workbench}>
        <LayerRail counts={counts.layers} selected={layer} onSelect={setLayer} />
        <section ref={editorRef} tabIndex={-1} className={styles.editor} aria-label={`${layerLabel} layer`}>
          {(report || reloadError) && (
            <div ref={statusRef} role="status" tabIndex={-1} className={styles.statusStack}>
              {reloadError && <p className={styles.status}>{reloadError}</p>}
              {report && <SaveReport report={report} onReload={reload} onDismiss={() => setReport(null)} />}
            </div>
          )}
          {notice && <p role="status" className={styles.status}>{notice}</p>}
          {staleKept && !dirty && (
            <p role="status" className={styles.status}>
              The browser refused to remove the draft this one replaces, so it is still stored and may open again after a reload.
            </p>
          )}
          {unkept && dirty && (
            <p role="status" className={styles.status}>
              This draft is not being kept in the browser, which refused to store it: a reload loses it. Save or export it to keep it.
            </p>
          )}
          {error && (
            <p role="status" className={styles.status}>
              This draft does not derive: {error}. The preview shows the last version that did, and the browser keeps that one
              until this derives again: a reload opens it, not these edits.
            </p>
          )}
          {generated?.error != null && (
            <p role="status" className={styles.status}>
              The generated {comparing} ramp cannot be compared: {generated.error}
            </p>
          )}
          {liveIssues.length > 0 && <IssueList title="Issues" issues={liveIssues} />}
          {layerEditor}
        </section>
        <aside className={styles.previewColumn} aria-label="Preview">
          <div className={styles.previewBar}>
            <Button size="sm" pressed={inspecting} onClick={() => {
              if (!inspecting) void readLinkedSources(documentSheets());
              setInspecting(!inspecting);
            }}>
              Inspect
            </Button>
            {inspecting && reads.length === 0 && <span className={styles.metric}>Click a component to see the tokens it reads.</span>}
            {reads.length > 0 && (
              <ul className={styles.reads} aria-label="Tokens read">
                {reads.map(({ token, layer: to }) => (
                  <li key={token}>
                    {to === null ? (
                      <span>{token}</span>
                    ) : (
                      <button type="button" className={styles.linkButton} onClick={() => jump(to, [token])}>
                        {token}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <ThemePreview variants={previewVariants} selection={axisValues} inspecting={inspecting} onInspect={inspect} />
        </aside>
      </div>
      {exportDialog}
      <Dialog
        open={creating}
        onOpenChange={setCreating}
        title="New theme"
        footer={
          <>
            <Button onClick={() => setCreating(false)}>Cancel</Button>
            <Button
              stance="confirm"
              onClick={() => {
                const problem = onNew(newName.trim());
                setNewProblem(problem);
                if (!problem) setCreating(false);
              }}
            >
              Create
            </Button>
          </>
        }
      >
        <p>It extends weasel, starts from three seeds, and stays a draft until you save it into packages/theme/themes/.</p>
        <Input label="Name" value={newName} onChange={setNewName} errorMessage={newProblem ?? undefined} invalid={newProblem !== null} />
      </Dialog>
    </Lab>
  );
}
