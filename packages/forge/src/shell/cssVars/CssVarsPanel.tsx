import './cssVars.css';
import {
  Input,
  type LabContribution,
  SegmentedBar,
  type SegmentedBarItem,
  type TokenCategory,
  TokenPanel,
  TrialIdContext,
  useLabContext,
  usePersistedState,
  useTrialId,
} from '@weasel-js/labkit';
import type { ThemeApi } from '@weasel-js/theme/engine';
import { historyKey } from '@weasel-js/core';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { Icon } from '@weasel-js/ui/components/Icon';
import { icon } from '../../icons.gen';
import { type Dispatch, type SetStateAction, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { getOwn } from '@weasel-js/registry';
import type { StoryGlobals } from '../../protocol/messages';
import { GLOBALS_KEY } from '../globals';
import { LoupeTrialsContext } from '../loupe/captureContext';
import { TrialThemeContext, useTrialGlobals } from '../StoryGlobalsContext';
import { useTrialFrame, varsReported } from '../trialFrames';
import { overrideValue } from './overrides';
import { type ShowToken, useRevealToken } from './reveal';
import { SectionJump } from './SectionJump';
import { scalesFor } from './themeScales';
import { DEFAULT_THEME, TOKEN_PREFIX, useTrialTheme } from './trialTheme';
import { keepSavesOf } from './saveRecords';
import { type ThemeSave, useThemeSave } from './useThemeSave';
import { useListedTokens } from './useListedTokens';
import { useStoryTokens } from './useStoryTokens';
import { useThemeTokens } from './useThemeTokens';
import type { VarsHistory } from './varsHistory';
import { useVarsEdits } from './useVarsEdits';

type Tab = 'theme' | 'story';

const TABS: readonly SegmentedBarItem<Tab>[] = [
  { value: 'theme', label: 'Theme' },
  { value: 'story', label: 'Story' },
];

export interface CssVarsPanelProps {
  /** The globals the trial renders under, which pick the axis values a save writes into. */
  readonly globals?: StoryGlobals;
  /** The name of the theme the trial shows, whose definition a save writes. Default `weasel`. */
  readonly themeName?: string;
  /** Where a save goes. Defaults to the dev server's theme store. */
  readonly themeApi?: ThemeApi;
}

const NO_GLOBALS: StoryGlobals = {};

/**
 * Shows and overrides the CSS variables of the trial it is rendered inside: the theme's tokens, or what its frame
 * reports. A scale edit, and a token the theme writes out, can be saved into the theme's definition file.
 */
export function CssVarsPanel(props: CssVarsPanelProps = {}) {
  const [tab, setTab] = useState<Tab>('theme');
  const [filter, setFilter] = useState('');
  // One panel per trial, so a save still in flight when the trial changes finishes on the one it was made from.
  return <TrialVarsPanel key={useTrialId()} {...props} view={{ tab, setTab, filter, setFilter }} />;
}

/** What the panel shows, which stays put as the trial changes. */
interface PanelView {
  readonly tab: Tab;
  readonly setTab: Dispatch<SetStateAction<Tab>>;
  readonly filter: string;
  readonly setFilter: Dispatch<SetStateAction<string>>;
}

function TrialVarsPanel({ globals = NO_GLOBALS, themeName = DEFAULT_THEME, themeApi, view }: CssVarsPanelProps & { readonly view: PanelView }) {
  const { tab, setTab, filter, setFilter } = view;
  const trialId = useTrialId();
  const frame = useTrialFrame(trialId);
  const theme = useTrialTheme(themeName, globals, themeApi);
  const { overrides, edited, history, write, editScale, previewWrite, previewScale, cancelPreview } = useVarsEdits(theme);
  const [folds, setFolds] = usePersistedState<Partial<Record<TokenCategory, boolean>>>(
    'fg-css-vars-folds',
    {},
    { scope: 'lab' },
  );

  const themeTokens = useThemeTokens(theme, frame.vars);
  const story = useStoryTokens(frame.vars);
  const tokens = tab === 'theme' ? themeTokens : story.tokens;
  const listRef = useRef<HTMLDivElement>(null);
  const byTab = useMemo(() => ({ theme: themeTokens, story: story.tokens }), [themeTokens, story.tokens]);
  const show = useCallback<ShowToken>((name, at, category) => {
    setTab(at);
    setFilter((was) => (name.toLowerCase().includes(was.trim().toLowerCase()) ? was : ''));
    setFolds((prev) => (prev[category] ? { ...prev, [category]: false } : prev));
  }, [setFolds, setTab, setFilter]);
  const { showUnused, setShowUnused } = story;
  const unhide = useCallback(
    (name: string) => {
      if (showUnused || !frame.vars.some((v) => v.name === name && !v.unreferenced)) return false;
      setShowUnused(true);
      return true;
    },
    [showUnused, setShowUnused, frame.vars],
  );
  useRevealToken(listRef, byTab, show, varsReported(frame), unhide);

  const valued = useMemo(
    () =>
      tokens.map((token) => {
        const override = getOwn(overrides, token.name);
        return override === undefined ? token : { ...token, value: override, overridden: true };
      }),
    [tokens, overrides],
  );
  const listed = useListedTokens(valued, filter, tab);
  const lists = listed ? valued.some((token) => listed.has(token.name)) : valued.length > 0;

  const scales = useMemo(
    () => (tab === 'theme' ? scalesFor(new Map(tokens.map((t) => [t.name, overrideValue(overrides, t.name) ?? t.value])), overrides, edited, theme) : undefined),
    [tab, tokens, overrides, edited, theme],
  );

  const state = useMemo(() => ({ overrides, scales: edited }), [overrides, edited]);
  const { save, ...saveRow } = useThemeSave({ theme, themeApi, state, history, trialId });
  const onCollapsedChange = useCallback(
    (category: TokenCategory, collapsed: boolean) => setFolds((prev) => ({ ...prev, [category]: collapsed })),
    [setFolds],
  );

  return (
    // Capture: React Aria's fields stop a keydown from bubbling past them.
    <div
      className="fg-css-vars"
      onKeyDownCapture={(e) => {
        // The filter's text has its own undo.
        const to = (e.target as HTMLElement).closest('.fg-css-vars__filter') ? null : historyKey(e);
        if (!to) return;
        e.preventDefault();
        history.step(to);
      }}
    >
      <div className="fg-css-vars__controls">
        <VarsBar tab={tab} onTab={setTab} filter={filter} onFilter={setFilter} history={history} />
        {tab === 'story' ? (
          <Checkbox className="fg-css-vars__unused" isSelected={story.showUnused} onChange={story.setShowUnused}>
            Show variables the story doesn’t use
          </Checkbox>
        ) : null}
        {tab === 'theme' ? <SaveRow {...saveRow} onSave={() => void save()} /> : null}
      </div>
      {!lists ? (
        <p className="fg-css-vars__empty">
          {tokens.length > 0 ? 'No variables match.' : tab === 'story' ? story.emptyText : 'The story’s frame has reported no variables.'}
        </p>
      ) : (
        <div ref={listRef} className="fg-css-vars__list">
          <TokenPanel
            tokens={valued}
            shown={listed}
            namePrefix={TOKEN_PREFIX}
            onChange={write}
            onInput={previewWrite}
            scales={scales}
            onScaleChange={editScale}
            onScaleInput={previewScale}
            onCancel={cancelPreview}
            collapsed={folds}
            onCollapsedChange={onCollapsedChange}
          />
        </div>
      )}
    </div>
  );
}

interface VarsBarProps {
  readonly tab: Tab;
  readonly onTab: (tab: Tab) => void;
  readonly filter: string;
  readonly onFilter: (filter: string) => void;
  readonly history: Pick<VarsHistory, 'step' | 'canUndo' | 'canRedo'>;
}

/** The tab switch, the filter, and the undo and redo buttons. */
function VarsBar({ tab, onTab, filter, onFilter, history }: VarsBarProps) {
  return (
    <div className="fg-css-vars__bar">
      <SegmentedBar
        aria-label="Variables"
        variant="flat"
        size="sm"
        items={TABS}
        value={tab}
        onChange={(next) => {
          if (next) onTab(next);
        }}
      />
      <Input
        className="fg-css-vars__filter"
        aria-label="Filter"
        placeholder="Filter"
        value={filter}
        onChange={onFilter}
        leadingAdornment={<Icon name={icon('ui:search')} size={12} />}
      />
      <div className="fg-css-vars__steps" role="group" aria-label="History">
        <Button iconOnly aria-label="Undo" variant="ghost" size="sm" disabled={!history.canUndo} onClick={() => history.step('undo')}>
          <Icon name={icon('core:undo')} size={14} />
        </Button>
        <Button iconOnly aria-label="Redo" variant="ghost" size="sm" disabled={!history.canRedo} onClick={() => history.step('redo')}>
          <Icon name={icon('core:redo')} size={14} />
        </Button>
      </div>
    </div>
  );
}

interface SaveRowProps extends Omit<ThemeSave, 'save'> {
  readonly onSave: () => void;
}

/** The Save to theme button while there is something to save, the edits a save leaves out and why, and what the last save said. */
function SaveRow({ pending, leftOut, unsavable, saving, notice, onSave }: SaveRowProps) {
  if (!pending && leftOut.length === 0 && !notice) return null;
  return (
    <div className="fg-css-vars__save">
      {pending ? (
        <Button stance="confirm" size="sm" loading={saving} disabled={saving} onClick={onSave}>
          Save to theme
        </Button>
      ) : null}
      {unsavable ? (
        <p className="fg-css-vars__notice">This theme has no file to save to.</p>
      ) : leftOut.length > 0 ? (
        <ul className="fg-css-vars__notice fg-css-vars__left-out" aria-label={pending ? 'Not saved with the rest' : 'Not saved'}>
          {leftOut.map(({ names, reason }) => (
            <li key={names.join(' ')}>
              {names.join(', ')}: {reason}
            </li>
          ))}
        </ul>
      ) : null}
      {notice ? (
        <p className={`fg-css-vars__notice fg-css-vars__notice--${notice.outcome}`} role={notice.outcome === 'error' ? 'alert' : 'status'}>
          {notice.text}
        </p>
      ) : null}
    </div>
  );
}

const NO_STORY_GLOBALS: ReadonlyMap<string, StoryGlobals> = new Map();
const noStoryGlobals = () => NO_STORY_GLOBALS;
const unsubscribed = () => () => {};

/** The globals the story in the trial `trialId` names declares for itself, once the trial has reported them. */
function useDeclaredGlobals(trialId: string | null): StoryGlobals | undefined {
  const trials = useContext(LoupeTrialsContext);
  const read = trials?.storyGlobals ?? noStoryGlobals;
  const all = useSyncExternalStore(trials?.subscribe ?? unsubscribed, read, read);
  return trialId === null ? undefined : all.get(trialId);
}

/** The panel for the lab's focused trial, rendered as though inside that trial. */
function FocusedCssVars() {
  const { focusedTrialId, trials, instruments } = useLabContext();
  const record = trials.find((trial) => trial.id === focusedTrialId);
  const declared = useDeclaredGlobals(record?.id ?? null);
  const globals = useTrialGlobals((record?.config as Record<string, unknown> | null | undefined)?.[GLOBALS_KEY], declared);
  const themeOf = useContext(TrialThemeContext);
  // A trial's last save outcome is kept with it, until it closes.
  useEffect(() => keepSavesOf(new Set(trials.map((trial) => trial.id))), [trials]);
  if (!record) return null;
  const instrument = instruments.find((i) => i.name === record.instrumentName);
  return (
    <section className="fg-css-vars-focus" aria-label="CSS Vars">
      <p className="fg-css-vars__trial">{record.title ?? instrument?.title ?? record.instrumentName}</p>
      <TrialIdContext.Provider value={record.id}>
        <CssVarsPanel globals={globals} themeName={themeOf?.(globals)} />
      </TrialIdContext.Provider>
    </section>
  );
}

export const CSS_VARS_SECTION: LabContribution = {
  id: 'fg-css-vars',
  region: 'aside',
  item: { title: 'CSS Vars', actions: <SectionJump />, fill: true, body: <FocusedCssVars /> },
};
