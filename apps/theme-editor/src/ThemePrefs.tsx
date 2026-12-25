import { Lab } from '@weasel-js/labkit';
import type { PrefGroup, PrefsStore } from '@weasel-js/prefs';
import { usePrefsStore, usePrefsState } from '@weasel-js/prefs/react';
import { localStorageAdapter, type SyncStorageAdapter } from '@weasel-js/storage';
import {
  themeFromPrefs,
  themePrefsReferences,
  themePrefsSchema,
  themePrefsSelection,
  themePrefsValues,
} from '@weasel-js/theme/prefs';
import { getOwn } from '@weasel-js/registry';
import { weaselTheme, type Theme } from '@weasel-js/theme';
import { PrefsForm } from '@weasel-js/ui/components/Prefs';
import { useMemo, useState } from 'react';
import { LABS, THEME_PREFS_LAB } from '@shared/labs';
import { HistorySlot } from './HistorySlot';
import { ThemePreview } from './ThemePreview';
import { usePrefsHistory } from './usePrefsHistory';
import { tokenReferenceRenderer } from './TokenReference';
import styles from './ThemePrefs.module.css';

export interface ThemePrefsProps {
  /** The theme the schema is drawn from and the pins go over. Default `weaselTheme`. */
  readonly theme?: Theme;
  /** Where the store keeps what was set. Default the browser's local storage. */
  readonly storage?: SyncStorageAdapter;
}

const PREFIX = 'theme-prefs.';

/** The value at a leaf's `path` in a values tree shaped as `store.values()`. */
function valueAt(values: Record<string, unknown>, path: string): unknown {
  const dot = path.indexOf('.');
  if (dot < 0) return getOwn(values, path);
  const group = getOwn(values, path.slice(0, dot)) as Record<string, unknown> | undefined;
  return group && getOwn(group, path.slice(dot + 1));
}

/**
 * A theme as a preferences form: a page in the rail for each token group, a row per token, and a color that
 * differs by mode split into one member per mode. What is set is pinned over the theme, and the preview draws the
 * result.
 */
export function ThemePrefs({ theme = weaselTheme, storage = localStorageAdapter }: ThemePrefsProps) {
  const schema = useMemo(() => themePrefsSchema(theme), [theme]);
  const store = usePrefsStore(schema, { storage, prefix: PREFIX }) as PrefsStore<PrefGroup>;
  const { auto } = usePrefsState(store);
  const { history, set, setAuto, pin, reset, setAt } = usePrefsHistory(store);
  const { values, scopes } = themePrefsValues(store, theme);
  // Pinned at what the row shows, which for an alias of a pinned token is the pinned theme's value, not the store's.
  const onAutoChange = (path: string, next: boolean): void => {
    const shown = next ? undefined : (scopes.get(path) ?? valueAt(values, path));
    if (shown === undefined) setAuto(path, next);
    else pin(path, shown);
  };
  const { mode: _mode, ...selection } = themePrefsSelection(store);
  // A reference followed to its token selects that token's row, which opens its page and brings it into view.
  const [opened, setOpened] = useState<readonly string[]>([]);
  const renderers = useMemo(
    () => ({ string: tokenReferenceRenderer(themePrefsReferences(store.schema), (path) => setOpened([path])) }),
    [store],
  );
  return (
    <Lab title="Theme prefs" pages={LABS} path={THEME_PREFS_LAB.href}>
      <HistorySlot history={history} />
      <div className={styles.frame}>
        <div className={styles.layout}>
          <div className={styles.form}>
            <PrefsForm
              layout="rail"
              filterable
              schema={store.schema}
              values={values}
              scopes={scopes}
              onChange={set}
              onChangeAt={setAt}
              auto={auto}
              onAutoChange={onAutoChange}
              onReset={reset}
              inheritHint={() => 'from theme'}
              renderers={renderers}
              selected={opened}
            />
          </div>
          <div className={styles.preview}>
            <ThemePreview variants={[{ id: 'prefs', label: 'Pinned', theme: themeFromPrefs(store, theme) }]} selection={selection} />
          </div>
        </div>
      </div>
    </Lab>
  );
}
