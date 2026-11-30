import { Component, type ReactNode, Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNearViewport, useWindowEvent } from '@weasel-js/react';
import { FORGE_LAB } from '@shared/labs';
import { Tab, TabList, TabPanel, Tabs } from '@weasel-js/ui/components/Tabs';
import { DEMOS, DEMOS_BY_ID, placeOf, type DemoEntry, type DemoSourceTab } from './registry';
import { sessionStore } from '@shared/chunkReload';
import { PageBoundary } from './PageBoundary';
import { TAGLINE } from './FrontPage/tagline';
import { VersionPill } from './FrontPage/VersionPill';
import { Wordmark } from './FrontPage/Wordmark';
import {
  DEMOS_ID,
  FEATURES_ID,
  FRONT_ID,
  GET_STARTED_ID,
  OLDER_RELEASES_ID,
  RELEASES_ID,
  WHATS_NEW_ID,
  goFront,
  releasesRouteFor,
  routeOf,
} from './routes';
import { isPackagePage } from './Packages/catalog';
import { ageOf } from './isoDay';
import { isPlainClick } from './isPlainClick';
import { SiteNav } from './SiteNav';
import { DemoFrame } from './DemoFrame';
import { DevtoolsSplit } from './DevtoolsSplit';
import { ColorModeControl } from '@weasel-js/ui/components/ColorModeControl';
import { InlineMarkdown } from '@weasel-js/ui/components/InlineMarkdown';
import { Switch } from '@weasel-js/ui/components/Switch';
import { SiteColorModeContext, useSiteColorMode } from './colorMode';
import { SiteThemeProvider } from './SiteThemeProvider';
import { SitePalette } from './CommandPalette/SitePalette';
import logoUrl from './assets/weasel-logo.svg';

// These are lazy so the entry bundle carries only the nav: `Releases` and
// `OlderReleases` pull in the release history's indexes, and
// `SourceView` pulls in `prism-react-renderer`. None is needed to show a demo.
const SourceView = lazy(() => import('./SourceView'));
const PackagePages = lazy(() => import('./Packages/Packages'));
const WhatsNew = lazy(() => import('./WhatsNew').then((m) => ({ default: m.WhatsNew })));
const Releases = lazy(() => import('./Releases').then((m) => ({ default: m.Releases })));
const OlderReleases = lazy(() => import('./OlderReleases').then((m) => ({ default: m.OlderReleases })));
const GetStarted = lazy(() => import('./FrontPage/GetStarted').then((m) => ({ default: m.GetStarted })));
const Features = lazy(() => import('./Features/Features').then((m) => ({ default: m.Features })));
// A development aid only: production carries neither the toggle nor the panel.
const DemoDevtools = import.meta.env.DEV ? lazy(() => import('./DemoDevtools')) : null;

function readHash(): string {
  if (window.location.hash === `#${DEMOS_ID}`) return DEMOS[0].id;
  const id = routeOf(window.location.hash, (page) => DEMOS_BY_ID.has(page) || isPackagePage(page));
  return releasesRouteFor(id, window.location.search);
}

export function WeaselDemos() {
  const [activeId, setActiveId] = useState<string>(() => readHash());
  const colorMode = useSiteColorMode();

  // A page opened from inside the app is a history entry of its own, so Back
  // returns to the one before it.
  const open = (id: string): void => {
    if (id !== activeId) window.history.pushState(null, '', `#${id}`);
    setActiveId(id);
  };

  useWindowEvent('hashchange', () => setActiveId(readHash()));

  useEffect(() => {
    // A hash that named nothing: hand the page back to the front page.
    if (activeId === FRONT_ID) goFront('replace');
    else if (window.location.hash.replace(/^#/, '') !== activeId) {
      window.history.replaceState(null, '', `#${activeId}`);
    }
  }, [activeId]);

  // A new page starts at its top, not where the last one was left. The main pane scrolls, or on a
  // narrow viewport the whole app does, so both are reset. A layout effect, so it lands before a
  // page's own effects can scroll to a deep link.
  const appRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    for (const pane of [appRef.current, mainRef.current]) if (pane) pane.scrollTop = 0;
  }, [activeId]);

  const active = DEMOS_BY_ID.get(activeId) ?? null;

  if (activeId === FRONT_ID) return null;

  return (
    <div className="ckd-app" ref={appRef}>
      <aside className="ckd-sidebar">
        <header className="ckd-sidebar-header">
          <img src={logoUrl} alt="weasel logo" className="ckd-sidebar-logo" />
          <h1>
            <a
              href="./"
              className="ckd-sidebar-home"
              aria-label="weasel home"
              onClick={(e) => { if (!isPlainClick(e)) return; e.preventDefault(); goFront('push'); }}
            ><Wordmark /></a>
            <VersionPill className="ckd-sidebar-version" />
          </h1>
          <p>{TAGLINE}</p>
          <p><a href={FORGE_LAB.href}>UI catalog →</a></p>
          <p><a href="./draw/">WeaselDraw →</a></p>
          <p><a href="./draw/#/dev/toolkits">Toolkit builder →</a></p>
          <p><a href="./chart/">WeaselChart →</a></p>
          <ColorModeControl
            className="ckd-sidebar-mode"
            value={colorMode.preference}
            onChange={colorMode.setPreference}
            size="sm"
          />
        </header>
        <SiteNav activeId={activeId} onPick={open} />
      </aside>

      <main className="ckd-main" ref={mainRef}>
        <PageBoundary key={activeId} reload={() => window.location.reload()} store={sessionStore()}>
          {active ? (
            <SiteColorModeContext.Provider value={colorMode.mode}>
              <SiteThemeProvider className="ckd-demo-theme">
                <DemoView entry={active} key={active.id} />
              </SiteThemeProvider>
            </SiteColorModeContext.Provider>
          ) : null}
          <Suspense fallback={null}>
            {!active && activeId === GET_STARTED_ID ? <GetStarted /> : null}
            {!active && activeId === FEATURES_ID ? <Features /> : null}
            {!active && activeId === RELEASES_ID ? <Releases /> : null}
            {!active && activeId === OLDER_RELEASES_ID ? <OlderReleases /> : null}
            {!active && activeId === WHATS_NEW_ID ? <WhatsNew onSelect={open} /> : null}
            {!active && isPackagePage(activeId) ? <PackagePages id={activeId} /> : null}
          </Suspense>
        </PageBoundary>
      </main>

      <SitePalette />
    </div>
  );
}

/** A source tab's text: `null` while it loads, `'failed'` when it could not be fetched. */
function useSourceText(tab: DemoSourceTab | undefined, enabled: boolean): string | null | 'failed' {
  // Keyed by the tab it was fetched for, so a switched tab never renders the last one's text.
  const [state, setState] = useState<{ tab: DemoSourceTab; text: string | 'failed' } | null>(null);
  useEffect(() => {
    if (!tab || !enabled) return;
    let live = true;
    tab.load().then(
      (t) => { if (live) setState({ tab, text: t.trim() }); },
      () => { if (live) setState({ tab, text: 'failed' }); },
    );
    return () => { live = false; };
  }, [tab, enabled]);
  return state && state.tab === tab ? state.text : null;
}

/** Shows the source unhighlighted when the highlighter fails, so the demo above keeps running. */
class PlainOnError extends Component<{ code: string; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override render(): ReactNode {
    return this.state.failed ? <pre className="ckd-source-plain"><code>{this.props.code}</code></pre> : this.props.children;
  }
}

function DemoView({ entry }: { entry: DemoEntry }) {
  const Component = entry.Component;
  // Tabs: the demo's primary TSX is always first; companions follow. Paths and
  // languages are known up front; only the visible tab's text is fetched.
  const tabs = entry.sources;
  // Starts on the TSX tab for every demo because the caller keys this view by demo id.
  const [activeTab, setActiveTab] = useState(0);
  const current = tabs[activeTab];
  const panelRef = useRef<HTMLDivElement>(null);
  // Once asked for, the source stays wanted: scrolling away does not drop the text.
  const near = useNearViewport(panelRef, '300px', false);
  const [wanted, setWanted] = useState(false);
  if (near && !wanted) setWanted(true);
  const code = useSourceText(current, wanted);
  const [devtools, setDevtools] = useState(false);

  const source = (
    <div className="ckd-source">
      {code === 'failed' ? (
        <p className="ckd-source-failed" role="status">This file could not be loaded. Reload the page to try again.</p>
      ) : code == null ? <div className="ckd-source-loading" /> : (
        <PlainOnError code={code}>
          <Suspense fallback={<div className="ckd-source-loading" />}>
            <SourceView code={code} language={current.language} />
          </Suspense>
        </PlainOnError>
      )}
    </div>
  );

  return (
    <article className="ckd-demo">
      <header>
        <div className="ckd-eyebrow">
          {placeOf(entry)}
          {entry.lastModified && ageOf(entry.lastModified) && (
            <>
              <span className="ckd-eyebrow-sep" aria-hidden> · </span>
              <span className="ckd-eyebrow-date">
                last modified <time dateTime={entry.lastModified} title={entry.lastModified}>{ageOf(entry.lastModified)}</time>
              </span>
            </>
          )}
        </div>
        <h2>{entry.title}</h2>
        <p className="ckd-desc"><InlineMarkdown text={entry.description} /></p>
        {entry.links && (
          <p className="ckd-links">
            {entry.links.map((l) => (
              <a key={l.href} href={l.href} target="_blank" rel="noreferrer">{l.label}</a>
            ))}
          </p>
        )}
        {DemoDevtools && <Switch isSelected={devtools} onChange={setDevtools}>Devtools</Switch>}
      </header>

      <DevtoolsSplit panel={DemoDevtools && devtools ? <Suspense fallback={null}><DemoDevtools /></Suspense> : null}>
        <div className="ckd-canvas-wrap">
          <Suspense fallback={<div className="ckd-demo-loading" />}>
            <DemoFrame label={entry.title}>
              <Component />
            </DemoFrame>
          </Suspense>
          {entry.hint && <span className="ckd-hint"><InlineMarkdown text={entry.hint} /></span>}
        </div>
      </DevtoolsSplit>

      <div className="ckd-code-panel" ref={panelRef}>
        {tabs.length > 1 ? (
          <Tabs
            selectedKey={current.path}
            onSelectionChange={(path) => setActiveTab(tabs.findIndex((tab) => tab.path === path))}
          >
            <div className="ckd-code-header">
              <TabList aria-label="Source files" className="ckd-code-tabs">
                {tabs.map((tab) => (
                  <Tab key={tab.path} id={tab.path} className="ckd-code-tab">{tab.path.split('/').pop()}</Tab>
                ))}
              </TabList>
            </div>
            <TabPanel key={current.path} id={current.path} className="ckd-code-tabpanel">{source}</TabPanel>
          </Tabs>
        ) : (
          <>
            <div className="ckd-code-header">
              <span className="ckd-code-meta">{entry.path}</span>
            </div>
            {source}
          </>
        )}
      </div>
    </article>
  );
}

