import { reloadOnStaleChunks } from '@shared/chunkReload';
import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { StrictMode, Suspense, use } from 'react';
import { createRoot } from 'react-dom/client';
import { IconRegistryProvider } from '@weasel-js/icons/react';
import { AmbientContributionsProvider, WeaselProvider } from '@weasel-js/core';
import { DEV_DEVTOOLS } from '@weasel-js/devtools/mount';
import { ThemeProvider } from '@weasel-js/theme/react';
import icons from 'virtual:weasel-icons';
import { App } from './App';
import { drawTheme } from './theme';
import { ColorModeProvider } from './colorMode';
import { registerDrawExports } from './exportPage';
import { registerAvailableFonts } from '@weasel-js/font';
import { registerDefaultFont } from '@shared/defaultFont';
import { migrateLegacyPanelFlags } from './surfaces/surfaceState';
import { drawPrefs, importLegacyPrefs } from './prefs';
import { openSession } from './openSession';
import { DevRouteSurface, useDevRoute } from './devRouter';

reloadOnStaleChunks();
const ICON_VARIANTS = {
  all: () => import('virtual:weasel-icons/all'),
  draw: () => import('virtual:weasel-icons/draw'),
};

// --8<-- [start:session-opened]
// The scene is made from the session's records, which read synchronously only once open: the editor waits on them
// behind the `<Suspense>` below rather than painting a starter drawing first.
const sessionOpened = openSession();

function SessionApp() {
  use(sessionOpened);
  return <App />;
}
// --8<-- [end:session-opened]

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

registerDefaultFont('WeaselDraw');

// Everything past the baked default comes from the machine: each candidate
// family that's actually installed is enrolled with the kit's dynamic
// canvas-SDF tier, which rasterizes glyphs on demand.
const machineFonts = registerAvailableFonts();

// File › Export lists @weasel-js/export's PNG and these.
const releaseExports = registerDrawExports();

import.meta.hot?.dispose(() => {
  machineFonts.dispose();
  releaseExports();
});

// The v2 blob lands first, so the panel flags fold into what it held.
importLegacyPrefs(drawPrefs());
migrateLegacyPanelFlags();

/** Hash-based router: a hash naming one of `DEV_SURFACES` mounts that dev page, anything else the main App, whose
 *  `<EditorShell>` mounts the kit's providers. The dev surfaces get theirs from a `<WeaselProvider>`. */
function Root() {
  const route = useDevRoute();
  // The dev surfaces' canvases have no shell to give them devtools; the app's `<EditorShell>` does.
  const surface = route ? (
    <WeaselProvider>
      <AmbientContributionsProvider contributions={DEV_DEVTOOLS}><DevRouteSurface route={route} /></AmbientContributionsProvider>
    </WeaselProvider>
  ) : <SessionApp />;
  return (
    <ColorModeProvider>
      {(mode) => (
        <ThemeProvider theme={drawTheme} selection={{ mode, ...(route?.roomy ? { density: 'roomy' } : {}) }}>
          <Suspense fallback={null}>{surface}</Suspense>
        </ThemeProvider>
      )}
    </ColorModeProvider>
  );
}

// Stash the React root on the container element so Vite HMR doesn't construct
// a second `createRoot` on the same DOM node when the module re-evaluates —
// that produces the `ReactDOMClient.createRoot() on a container that has
// already been passed to createRoot()` warning. On a fresh load we create
// the root; on HMR re-runs we reuse the existing one and just re-render.
type ContainerWithRoot = HTMLElement & { __reactRoot?: ReturnType<typeof createRoot> };
const slot = container as ContainerWithRoot;
slot.__reactRoot ??= createRoot(slot);
slot.__reactRoot.render(
  <StrictMode>
    <IconRegistryProvider icons={icons} variants={ICON_VARIANTS}>
      <Root />
    </IconRegistryProvider>
  </StrictMode>,
);
