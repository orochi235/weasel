import { Lab } from '@weasel-js/labkit';
import { LABS, THEME_EDITOR_LAB } from '@shared/labs';
import { Button } from '@weasel-js/ui/components/Button';
import { Input } from '@weasel-js/ui/components/Input';
import { deepEqual } from '@weasel-js/registry';
import { useCallback, useEffect, useRef, useState } from 'react';
import styles from './ThemeEditor.module.css';
import { ThemeWorkbench } from './ThemeWorkbench';
import { bundledThemeApi, httpThemeApi, type ThemeApi } from './theme/api';
import {
  clearDraft,
  clearDraftHistory,
  draftNames,
  loadDraft,
  loadLastTheme,
  persistDraft,
  persistLastTheme,
  pruneDraftHistories,
  type StoredDraft,
} from './theme/draftStorage';
import { starterDefinition, starterParent, themeNameProblem } from './theme/starter';
import type { StoredTheme } from '@weasel-js/theme/engine';

const KEPT_DRAFT = 'the browser refused to remove the stored draft, so it would open again';
const SUPERSEDED_KEPT = 'Saved, but the browser refused to remove the draft the save replaced: it is still stored and may open again after a reload.';
const sameJson = (a: unknown, b: unknown) => deepEqual(a, b, { undefinedAsAbsent: true });

interface Loaded {
  readonly api: ThemeApi;
  readonly themes: readonly StoredTheme[];
  /** What the api listed. A theme outside it has no file yet; the bundled themes have no hash either, and are not new. */
  readonly listed: ReadonlySet<string>;
  /** Bumped when the list comes from another api object, so a workbench opened against the last one starts over. */
  readonly generation: number;
}

/** Themes the list lacks that have a draft: new themes, not yet saved. */
function withUnsavedDrafts(themes: readonly StoredTheme[]): StoredTheme[] {
  const unsaved = draftNames().flatMap((name): StoredTheme[] => {
    if (themes.some((t) => t.name === name)) return [];
    const definition = loadDraft(name)?.definition;
    return definition ? [{ name, hash: '', emits: true, definition }] : [];
  });
  return [...themes, ...unsaved];
}

/** What the editor shows with no theme to open: an empty or misconfigured themes directory, or the last draft discarded. */
function NoThemes({ onNew }: { readonly onNew: (name: string) => string | null }) {
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Lab title="Theme editor" pages={LABS} path={THEME_EDITOR_LAB.href}>
      <div className={styles.loading}>
        <p>No themes to edit: the theme list came back empty. Name one to start it as a draft.</p>
        <Input label="Name" value={name} onChange={setName} errorMessage={problem ?? undefined} invalid={problem !== null} />
        <Button stance="confirm" onClick={() => setProblem(onNew(name.trim()))}>
          Create
        </Button>
      </div>
    </Lab>
  );
}

export function ThemeEditor({ api }: { readonly api?: ThemeApi }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [name, setName] = useState<string | null>(loadLastTheme);
  // Per theme, so a reload that finishes after a switch remounts only the theme it reloaded.
  const [generations, setGenerations] = useState<ReadonlyMap<string, number>>(() => new Map());

  useEffect(() => {
    let live = true;
    const primary = api ?? httpThemeApi();
    primary
      .list()
      .then((themes) => ({ api: primary, themes, complete: true }))
      .catch(async () => {
        const fallback = bundledThemeApi();
        return { api: fallback, themes: await fallback.list(), complete: false };
      })
      .then((next) => {
        if (!live) return;
        const themes = withUnsavedDrafts(next.themes);
        // The bundled themes stand in for a list that failed, which may name themes they lack.
        if (next.complete) pruneDraftHistories(themes.map((t) => t.name));
        setLoaded((prev) => ({
          api: next.api,
          themes,
          listed: new Set(next.themes.map((t) => t.name)),
          generation: !prev ? 0 : prev.api === next.api ? prev.generation : prev.generation + 1,
        }));
      });
    return () => {
      live = false;
    };
  }, [api]);

  const replace = useCallback(
    (theme: StoredTheme) => setLoaded((l) => l && { ...l, themes: l.themes.map((t) => (t.name === theme.name ? theme : t)) }),
    [],
  );
  // Drafts a save made obsolete that the browser would not remove: never reopened this session.
  const superseded = useRef(new Map<string, StoredDraft>());
  const [notices, setNotices] = useState<ReadonlyMap<string, string>>(() => new Map());
  // Here, not in the workbench, which may have unmounted before the save landed: the stored draft that began at the hash
  // the save started from is the saved file now, so it goes when it holds nothing more, and otherwise takes the new hash.
  const saved = useCallback(
    (theme: StoredTheme, fromHash: string | null) => {
      replace(theme);
      const stale = loadDraft(theme.name);
      if (!stale || stale.baseHash !== fromHash) return;
      if (!sameJson(stale.definition, theme.definition)) {
        void persistDraft({ definition: stale.definition, baseHash: theme.hash });
        return;
      }
      superseded.current.set(theme.name, stale);
      void clearDraft(theme.name).then((ok) => {
        if (ok) return;
        setNotices((n) => new Map(n).set(theme.name, SUPERSEDED_KEPT));
      });
    },
    [replace],
  );

  if (!loaded) {
    return (
      <Lab title="Theme editor" pages={LABS} path={THEME_EDITOR_LAB.href}>
        <p className={styles.loading}>Loading themes…</p>
      </Lab>
    );
  }

  const create = (newName: string): string | null => {
    const existing = loaded.themes.map((t) => t.name);
    const problem = themeNameProblem(newName, existing);
    if (problem) return problem;
    const definition = starterDefinition(newName, starterParent(newName, existing));
    setLoaded((l) => l && { ...l, themes: [...l.themes, { name: newName, hash: '', emits: true, definition }] });
    persistLastTheme(newName);
    setName(newName);
    return null;
  };
  const current = loaded.themes.find((t) => t.name === name) ?? loaded.themes[0];
  if (!current) return <NoThemes onNew={create} />;
  const onDisk = current.hash !== '' || loaded.listed.has(current.name);
  const kept = loadDraft(current.name);
  const old = superseded.current.get(current.name);
  const stored = kept && old && kept.baseHash === old.baseHash && sameJson(kept.definition, old.definition) ? null : kept;
  // A draft outlives its file: once the file is gone, its base hash names nothing to reload or save over.
  const draft = stored && !onDisk ? { ...stored, baseHash: null } : stored;
  const reload = async () => {
    const fresh = await loaded.api.get(current.name);
    if (!(await clearDraft(current.name))) throw new Error(KEPT_DRAFT);
    clearDraftHistory(current.name);
    replace(fresh);
    setGenerations((g) => new Map(g).set(current.name, (g.get(current.name) ?? 0) + 1));
  };
  const discard = async () => {
    if (!(await clearDraft(current.name))) throw new Error(KEPT_DRAFT);
    clearDraftHistory(current.name);
    setLoaded((l) => l && { ...l, themes: l.themes.filter((t) => t.name !== current.name) });
  };

  return (
    <ThemeWorkbench
      key={`${loaded.generation}:${current.name}:${generations.get(current.name) ?? 0}`}
      api={loaded.api}
      themes={loaded.themes}
      stored={current}
      start={draft ?? { definition: current.definition, baseHash: onDisk ? current.hash : null }}
      onPick={(next) => {
        persistLastTheme(next);
        setName(next);
      }}
      onSaved={saved}
      notice={notices.get(current.name) ?? null}
      onReload={reload}
      onDiscard={discard}
      onNew={create}
    />
  );
}
