import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { reloadOnStaleChunks } from '@shared/chunkReload';
import { registerDefaultFont } from '@shared/defaultFont';
import { Select } from '@weasel-js/ui/components/Select';
import { STEPS } from './steps';
import { StepBoundary } from './StepBoundary';
import './page.css';

/** The step a `?chapter=N` query names, or the latest step of Stoat itself. */
function initialIndex(): number {
  const n = Number(new URLSearchParams(location.search).get('chapter'));
  const i = STEPS.findIndex((s) => s.chapter === n);
  return i >= 0 ? i : STEPS.map((s) => !s.side).lastIndexOf(true);
}

/** `?embed` drops the picker: the guide's chapters show one step in a frame. */
const EMBEDDED = new URLSearchParams(location.search).has('embed');

/** The one step this page shows. Its module is the only step's the page loads, and so is its stylesheet. */
const INDEX = initialIndex();
const App = lazy(async () => ({ default: await STEPS[INDEX].load() }));

/** Shows another step by loading the page again at its chapter, which leaves the last step's stylesheet behind. */
function showStep(index: number) {
  const url = new URL(location.href);
  url.searchParams.set('chapter', String(STEPS[index].chapter));
  location.assign(url);
}

function StepPicker() {
  const step = <div className="stoat-step"><StepBoundary><Suspense fallback={null}><App /></Suspense></StepBoundary></div>;
  if (EMBEDDED) return <div className="stoat-app">{step}</div>;
  return (
    <div className="stoat-app">
      <div className="stoat-steps">
        <Select
          label="Chapter"
          options={STEPS.map((s, i) => ({ value: i, label: `${s.chapter}. ${s.title}` }))}
          selectedKey={INDEX}
          onSelectionChange={(next) => next !== null && showStep(next)}
        />
      </div>
      {step}
    </div>
  );
}

// A chapter's chunk gone after a deploy reloads the page once; an embedded chapter has no picker to leave it by.
reloadOnStaleChunks();
registerDefaultFont('Stoat');

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

// Reuse the root across HMR re-evaluations; a second createRoot on one node warns.
type ContainerWithRoot = HTMLElement & { __reactRoot?: ReturnType<typeof createRoot> };
const slot = container as ContainerWithRoot;
slot.__reactRoot ??= createRoot(slot);
slot.__reactRoot.render(<StrictMode><StepPicker /></StrictMode>);
