import '@weasel-js/theme/tokens.css';
import '@weasel-js/labkit/styles.css';
import { reloadOnStaleChunks } from '@shared/chunkReload';
import { type Decorator, defineFrameConfig, type StoryContext } from '@weasel-js/forge';
import { ThemeContext, ThemeProvider, themeContextValue } from '@weasel-js/theme/react';
import { useMemo, type ReactNode } from 'react';
import { icons as drawIcons } from '@draw/icons.table';
import { icons as pathToolsIcons } from '@weasel-js/path-tools/icons';
import { icons as rigIcons } from '@weasel-js/rig/icons';
import { devtoolsDock } from './devtools';
import { fontRule, fontTheme, loadWebFonts } from './fonts';
import { followScheme, useResolvedMode } from './mode';
import { applyTrialTheme, trialChoice } from './themes';

if (typeof document !== 'undefined') {
  loadWebFonts(document);
  reloadOnStaleChunks();
}

const isLabkit = (title: string): boolean => title.startsWith('labkit/');

/** The trial's theme with the font globals' families in it, under its own name, so code reading the context gets the faces `fontRule` sets. */
function publishedChoice(globals: StoryContext['globals']) {
  const { theme, density } = trialChoice(globals);
  return { theme: fontTheme(theme, globals, theme.name), density };
}

// Imported only for labkit's own stories: the package is most of what a frame would otherwise load.
let LabRoot: typeof import('@weasel-js/labkit').LabRoot | null = null;

// A LabRoot with no theme above it applies labkit's own, over the trial's.
function LabkitTrial({ globals, children }: { globals: StoryContext['globals']; children: ReactNode }) {
  const Root = LabRoot!;
  const { theme, density } = publishedChoice(globals);
  const mode = useResolvedMode(globals.mode);
  return (
    <ThemeProvider theme={theme} selection={{ mode, density }}>
      <Root>{children}</Root>
    </ThemeProvider>
  );
}

const labkitRoot: Decorator = (story, ctx) =>
  LabRoot && isLabkit(ctx.title) ? <LabkitTrial globals={ctx.globals}>{story()}</LabkitTrial> : story();

// The theme applyGlobals puts on the story root, published as a ThemeProvider would publish it, so a story that scopes
// a mode or reads the resolved theme gets the trial's. No wrapper element: one would change every story's layout.
function TrialTheme({ globals, children }: { globals: StoryContext['globals']; children: ReactNode }) {
  const { theme, density } = publishedChoice(globals);
  const mode = useResolvedMode(globals.mode);
  const value = useMemo(() => themeContextValue(theme, { mode, density }), [theme, mode, density]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

const trialTheme: Decorator = (story, ctx) =>
  LabRoot && isLabkit(ctx.title) ? story() : <TrialTheme globals={ctx.globals}>{story()}</TrialTheme>;

const applyGlobals = followScheme((globals, { root, scope, style }, mode) => {
  style(fontRule(globals, scope));
  return applyTrialTheme(root, globals, mode);
});
import.meta.hot?.dispose(applyGlobals.dispose);

export default defineFrameConfig({
  decorators: [labkitRoot, devtoolsDock, trialTheme],
  icons: [pathToolsIcons, rigIcons, drawIcons],
  prepare: async (story) => {
    if (isLabkit(story.title)) LabRoot ??= (await import('@weasel-js/labkit')).LabRoot;
  },
  applyGlobals,
  cssVarsScope: ':is(:root, [data-wzl-theme], [data-wzl-mode], [data-wzl-density])',
  parameters: {
    layout: 'padded',
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
  },
});
