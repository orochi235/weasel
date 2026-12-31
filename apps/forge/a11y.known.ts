// Text drawn in a theme token that misses 4.5:1 on its surface: a theme decision, recorded in docs/unruled.md.
const TOKENS = 'theme token below 4.5:1 on its surface (docs/unruled.md)';
const contrast = { 'color-contrast': TOKENS };

/** Why a known violation stands: a reason, which sets it aside in every story of the file, or one limited to the stories
 * named, by export name. */
export type Known = string | { readonly why: string; readonly stories: readonly string[] };

/** Whether `known`, one file's entry in KNOWN, sets aside `rule` in the story exported as `story`. */
export const excused = (known: Readonly<Record<string, Known>>, rule: string, story: string): boolean => {
  if (!Object.hasOwn(known, rule)) return false;
  const why = known[rule]!;
  return typeof why === 'string' || why.stories.includes(story);
};

/** What `known`, one file's entry in KNOWN, lists that `seen`, the stories each rule was set aside in, never met: a rule,
 * or `<rule> (<story>)` for each story named by an entry limited to some. */
export const stale = (known: Readonly<Record<string, Known>>, seen: ReadonlyMap<string, ReadonlySet<string>>): string[] =>
  Object.entries(known).flatMap(([rule, why]) => {
    const met = seen.get(rule);
    if (typeof why === 'string') return met ? [] : [rule];
    return why.stories.filter((story) => !met?.has(story)).map((story) => `${rule} (${story})`);
  });

/**
 * Violations the sweep knows of, by story file under `packages/` and rule, each with why it stands. A known
 * violation is set aside; one that no longer happens fails the sweep, so the list only shrinks.
 */
export const KNOWN: Readonly<Record<string, Readonly<Record<string, Known>>>> = {
  'labkit/src/annotations/calibration/Calibration.stories.tsx': {
    'scrollable-region-focusable': 'the story scrolls a frame holding only a picture; a lab frame holds controls',
  },
  'labkit/src/chrome/regions/SidebarPanes.stories.tsx': {
    'scrollable-region-focusable': 'the story fills its sections with prose; a lab section holds controls',
  },
  'labkit/src/lab/Lab.stories.tsx': {
    'landmark-unique': {
      why: 'two trials of one instrument share the name "Trial <instrument>"; which name tells them apart is unruled',
      stories: ['TwoTrials'],
    },
  },
  'labkit/src/controls/AutoControls.stories.tsx': contrast,
  'labkit/src/controls/ControlPanel.stories.tsx': contrast,
  'labkit/src/primitives/JobProgress.stories.tsx': contrast,
  'labkit/src/specimen/Specimen.stories.tsx': contrast,
  'ui/src/components/Badge/Badge.stories.tsx': contrast,
  'ui/src/components/Bar/Bar.stories.tsx': contrast,
  'ui/src/components/Button/Button.stories.tsx': contrast,
  'ui/src/components/Callout/Callout.stories.tsx': contrast,
  'ui/src/components/Code/Code.stories.tsx': contrast,
  'ui/src/components/CodeBlock/CodeBlock.stories.tsx': contrast,
  'ui/src/components/DataGrid/DataGrid.stories.tsx': contrast,
  'ui/src/components/Disabled/Disabled.stories.tsx': contrast,
  'ui/src/components/EffectList/EffectList.stories.tsx': contrast,
  'ui/src/components/Field/Field.stories.tsx': {
    ...contrast,
    'aria-input-field-name': {
      why: "WithOutput's two Slider thumbs carry no name of their own; the Field label names the slider, not each thumb",
      stories: ['WithOutput'],
    },
  },
  'ui/src/components/Input/Input.stories.tsx': contrast,
  'ui/src/components/Keycaps/Keycap.stories.tsx': contrast,
  'ui/src/components/Keycaps/KeySequence.stories.tsx': contrast,
  'ui/src/components/MotifFrame/MotifFrame.stories.tsx': contrast,
  'ui/src/components/Prefs/pane/GroupTabs.stories.tsx': contrast,
  'ui/src/components/Prefs/leafDrawing/PrefKindBadge.stories.tsx': contrast,
  'ui/src/components/Prefs/leafKinds/PrefMixed.stories.tsx': contrast,
  'ui/src/components/Prefs/Prefs.heading.stories.tsx': contrast,
  'ui/src/components/Prefs/Prefs.kinds.stories.tsx': contrast,
  'ui/src/components/Prefs/Prefs.stories.tsx': contrast,
  'ui/src/components/PrefsBar/PrefsBar.stories.tsx': contrast,
  'ui/src/components/Properties/rowParts/PropertyAutoReadout.stories.tsx': contrast,
  'ui/src/components/Properties/PropertyField.stories.tsx': contrast,
  'ui/src/components/Properties/lists/PropertyGroup.stories.tsx': contrast,
  'ui/src/components/Properties/panel/PropertyPanel.stories.tsx': contrast,
  'ui/src/components/Properties/row/PropertyRow.stories.tsx': contrast,
  'ui/src/components/Properties/rowParts/RowScope.stories.tsx': contrast,
  'ui/src/components/Properties/panel/Subpanel.stories.tsx': contrast,
  'ui/src/components/TextArea/TextArea.stories.tsx': contrast,
  'ui/src/components/Timeline/Timeline.stories.tsx': contrast,
  'ui/src/components/ToggleChips/ToggleChips.stories.tsx': contrast,
};

/** The step of `runStory` a fault comes from, which its message leads with (`render fault: …`). */
export type FaultPhase = 'load' | 'mount' | 'render' | 'play' | 'check' | 'cleanup';

/** Stories, by export name, that fault before the sweep can judge them: why, the step they fault in, and text the
 * fault's message holds. */
export interface Unswept {
  readonly stories: readonly string[];
  readonly why: string;
  readonly phase: FaultPhase;
  readonly fault: string;
}

/**
 * Stories the sweep does not judge, by file under `packages/`. Only for a story that faults before axe can look at it; a
 * violation goes in KNOWN instead. The sweep fails once one renders, or faults some other way.
 */
export const UNSWEPT: Readonly<Record<string, Unswept>> = {
  'labkit/src/clock/ClockFrames.stories.tsx': {
    stories: ['Frames'],
    why: 'faults in the browser sweep though it declares a timeline; renders under runStory in jsdom (2026-11-20)',
    phase: 'render',
    fault: 'usePlayhead: this story declares no timeline',
  },
};

/** What is wrong with `entry` listing `story`, which `render` renders; null while the story still faults as it says,
 * in the step it names and with its text: the same text from another step is a different fault. */
export async function unsweptProblem(
  entry: Unswept,
  story: { readonly isolate: string | null } | undefined,
  render: () => Promise<void>,
): Promise<string | null> {
  if (!story) return 'the file has no such story: take it out of UNSWEPT';
  if (story.isolate !== null) return 'the sweep skips it as isolated: take it out of UNSWEPT';
  try {
    await render();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const asRecorded = message.startsWith(`${entry.phase} fault: `) && message.includes(entry.fault);
    return asRecorded ? null : `faults another way than UNSWEPT records (${entry.phase} fault: ${entry.fault}): ${message}`;
  }
  return 'it renders: take it out of UNSWEPT so the sweep judges it';
}

/** Rules the sweep turns off for every story (`OFF` in `a11y.suite.tsx`) that a story file is still judged on, by file under `packages/`. */
export const JUDGED: Readonly<Record<string, readonly string[]>> = {
  'ui/src/components/BandEditor/BandEditor.stories.tsx': ['label-content-name-mismatch'],
};
