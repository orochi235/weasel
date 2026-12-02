import { reloadOnStaleChunks } from '@shared/chunkReload';
import { defineShellConfig, FOLLOW_APP } from '@weasel-js/forge';
import { FORGE_LAB, LABS } from '@shared/labs';
import { DEVTOOLS_GLOBALS } from './devtools';
import { FONT_GLOBALS, fontTheme, loadWebFonts } from './fonts';
import { LIBRARIES } from './libraries';
import { chromeTheme, THEME_GLOBAL } from './themes';

if (typeof document !== 'undefined') {
  loadWebFonts(document);
  reloadOnStaleChunks();
}

export default defineShellConfig({
  pages: LABS,
  path: FORGE_LAB.href,
  libraries: LIBRARIES,
  globals: {
    theme: THEME_GLOBAL,
    mode: {
      label: 'Mode',
      section: 'Appearance',
      // App follows the lab header's own mode switch, which styles the workshop's chrome either way.
      default: FOLLOW_APP,
      follows: (chrome) => chrome.mode,
      // A lens's opposite-mode comparison; App and Auto reach it as the mode they show.
      opposite: (value) => (value === 'light' ? 'dark' : value === 'dark' ? 'light' : undefined),
      options: [
        { value: 'auto', label: 'Auto (OS)' },
        { value: 'light', label: 'Light' },
        { value: 'dark', label: 'Dark' },
      ],
    },
    density: {
      label: 'Density',
      section: 'Appearance',
      default: 'comfortable',
      options: [
        { value: 'compact', label: 'Compact' },
        { value: 'comfortable', label: 'Comfortable' },
        { value: 'roomy', label: 'Roomy' },
      ],
    },
    ...FONT_GLOBALS,
    ...DEVTOOLS_GLOBALS,
  },
  labTheme: (globals) => fontTheme(chromeTheme, globals),
  // loadWebFonts' stylesheet and the faces it names, so a capture renders the fonts the screen does.
  capture: { allowOrigins: ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'] },
});
