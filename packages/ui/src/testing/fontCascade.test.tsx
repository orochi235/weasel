import { lazy, Suspense, useEffect, useReducer, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { render } from '@testing-library/react';
import { ListBox, ListBoxItem } from 'react-aria-components';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { caseStrays, exportedComponents, type Kit, settle, staleUnmounted } from './fontCascade';

const noKit: Kit = { types: new Set(), names: new Set() };
const WRONG = ".wrong { font-family: 'Wrong Face'; }";

function Broken(): never {
  throw new Error('broken story');
}

let overlay: Element = document.body;
const Popover = () => createPortal(<span className="wrong">menu</span>, overlay);
const PopoverStory = () => <Popover />;
const Caption = () => createPortal('bare caption', overlay);
const CaptionStory = () => <Caption />;

const Collection = () => (
  <ListBox aria-label="Choices">
    <ListBoxItem id="a">A</ListBoxItem>
  </ListBox>
);

const Loaded = () => <span className="wrong">loaded</span>;
const Late = lazy(() => new Promise<{ default: typeof Loaded }>((done) => setTimeout(() => done({ default: Loaded }), 150)));
const Never = lazy(() => new Promise<{ default: typeof Loaded }>(() => {}));
const NeverStory = () => (
  <Suspense fallback="waiting">
    <Never />
  </Suspense>
);
const LateStory = () => (
  <Suspense fallback="waiting">
    <Late />
  </Suspense>
);

const Themed = () => <div data-wzl-theme="dark"><span>themed</span></div>;
const Preview = () => <span className="wrong" style={{ ['--preview-font-family' as string]: 'x' }}>preview</span>;
const ThemedStory = () => <><Themed /><Preview /></>;
const Fallback = () => <span className="fallback">fallback</span>;
const Submit = () => <input type="submit" className="wrong" value="Save" />;

/** Re-renders on every animation frame, each render taking a few milliseconds. */
function Animated() {
  const [frames, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    let id = requestAnimationFrame(function frame() {
      tick();
      id = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(id);
  }, []);
  const until = performance.now() + 3;
  while (performance.now() < until) {}
  return <output>{frames}</output>;
}

describe('settle', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns while a story re-renders on every frame, as on a machine too loaded to render within one', { timeout: 5000 }, async () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 0));
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
    await expect(caseStrays(Animated, { kit: noKit, mounted: new Set() })).resolves.toEqual([]);
  });

  it('waits for markup a story only puts in after its first commit', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    setTimeout(() => (host.innerHTML = '<p>loaded</p>'), 70);
    await settle();
    expect(host.innerHTML).toBe('<p>loaded</p>');
    host.remove();
  });

  it('waits for a portal that fills in after the story itself holds still', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    host.innerHTML = '<p>story</p>';
    const portal = document.body.appendChild(document.createElement('div'));
    setTimeout(() => (portal.innerHTML = '<p>loading</p>'), 70);
    setTimeout(() => (portal.innerHTML = '<p>popover</p>'), 130);
    await settle();
    expect(portal.innerHTML).toBe('<p>popover</p>');
    host.remove();
    portal.remove();
  });
});

describe('exportedComponents', () => {
  it('takes PascalCase names that open on an acronym, and leaves constants out', () => {
    const fn = () => null;
    const found = exportedComponents([{ XYPad: fn, A11yPanel: fn, Slider: fn, SHAPE_TOOLS: fn, X: fn, useThing: fn }]);
    expect([...found.keys()]).toEqual(['XYPad', 'A11yPanel', 'Slider']);
  });

  it('throws on a name two modules give different components, and keeps one re-exported component once', () => {
    const fn = () => null;
    const other = () => null;
    expect([...exportedComponents([{ Slider: fn }, { Slider: fn }]).keys()]).toEqual(['Slider']);
    expect(() => exportedComponents([{ Controls: fn }, { Controls: other }])).toThrow(/Controls/);
  });
});

describe('staleUnmounted', () => {
  it('names an entry for a component a case mounts, or one nothing exports', () => {
    const components = new Map<string, unknown>([['Bar', 1], ['BarSpacer', 2], ['Slider', 3]]);
    const unmounted = { BarSpacer: 'renders nothing', Slider: 'needs a frame', BarGap: 'renamed since' };
    expect(staleUnmounted(components, unmounted, (name) => name === 'Slider')).toEqual(['Slider', 'BarGap']);
  });
});

describe('caseStrays', () => {
  it('takes its container out of the document when the story throws', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(caseStrays(Broken, { kit: noKit, mounted: new Set() })).rejects.toThrow('broken story');
    quiet.mockRestore();
    expect(document.querySelector('[data-font-probe]')).toBeNull();
  });

  it('judges what a kit component portals into a container already in the page', async () => {
    overlay = document.body.appendChild(document.createElement('div'));
    const sheet = document.head.appendChild(document.createElement('style'));
    sheet.textContent = WRONG;
    const kit: Kit = { types: new Set([Popover]), names: new Set(['Popover']) };
    try {
      const found = await caseStrays(PopoverStory, { kit, mounted: new Set() });
      expect(found).toEqual([expect.stringContaining('Wrong Face')]);
    } finally {
      overlay.remove();
      sheet.remove();
    }
  });

  it('judges text a kit component portals straight into a container', async () => {
    overlay = document.body.appendChild(document.createElement('div'));
    overlay.className = 'wrong';
    const sheet = document.head.appendChild(document.createElement('style'));
    sheet.textContent = WRONG;
    const kit: Kit = { types: new Set([Caption]), names: new Set(['Caption']) };
    try {
      expect(await caseStrays(CaptionStory, { kit, mounted: new Set() })).toEqual([expect.stringContaining('"bare caption"')]);
    } finally {
      overlay.remove();
      sheet.remove();
    }
  });

  it('throws when a story still shows its Suspense fallback once settling gives up', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    const view = render(<NeverStory />, { container: host });
    try {
      await expect(settle(host, 300)).rejects.toThrow(/Suspense/);
    } finally {
      view.unmount();
      host.remove();
    }
  });

  it("judges a lazy story's loaded content, not its fallback", async () => {
    const sheet = document.head.appendChild(document.createElement('style'));
    sheet.textContent = WRONG;
    const kit: Kit = { types: new Set([Loaded]), names: new Set(['Loaded']) };
    try {
      const found = await caseStrays(LateStory, { kit, mounted: new Set() });
      expect(found).toEqual([expect.stringContaining('"loaded"')]);
    } finally {
      sheet.remove();
    }
  });

  it('judges text against a theme root above it, and not against a custom property set inline', async () => {
    const sheet = document.head.appendChild(document.createElement('style'));
    sheet.textContent = `${WRONG} [data-wzl-theme] { font-family: 'Probe UI'; }`;
    const kit: Kit = { types: new Set([Themed, Preview]), names: new Set(['Themed', 'Preview']) };
    try {
      expect(await caseStrays(ThemedStory, { kit, mounted: new Set() })).toEqual([expect.stringContaining('"preview"')]);
    } finally {
      sheet.remove();
    }
  });

  it("judges an input button's caption", async () => {
    const sheet = document.head.appendChild(document.createElement('style'));
    sheet.textContent = WRONG;
    const kit: Kit = { types: new Set([Submit]), names: new Set(['Submit']) };
    // jsdom clips an input's overflow and lays out no box, which reads as visually hidden.
    const box = vi.spyOn(HTMLInputElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 80, 20));
    try {
      expect(await caseStrays(Submit, { kit, mounted: new Set() })).toEqual([expect.stringContaining('<input>')]);
    } finally {
      box.mockRestore();
      sheet.remove();
    }
  });

  it("judges a stack that keeps the container's face but swaps its fallbacks", async () => {
    const sheet = document.head.appendChild(document.createElement('style'));
    sheet.textContent = "[data-font-probe] { font-family: 'Cascade Probe'; } .fallback { font-family: 'Cascade Probe', monospace; }";
    const kit: Kit = { types: new Set([Fallback]), names: new Set(['Fallback']) };
    try {
      expect(await caseStrays(Fallback, { kit, mounted: new Set() })).toEqual([expect.stringContaining('monospace')]);
    } finally {
      sheet.remove();
    }
  });

  it("leaves alone a portal into a container outside the page, as React Aria's collections make", async () => {
    await expect(caseStrays(Collection, { kit: noKit, mounted: new Set() })).resolves.toEqual([]);
  });
});

it('attributes bare portal text to its rendering component, including through a kit portal', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  target.className = 'wrong';
  const sheet = document.head.appendChild(document.createElement('style'));
  sheet.textContent = WRONG;
  const KitCaption = () => 'kit caption';
  const ConsumerCaption = () => 'consumer caption';
  const KitPortal = ({ children }: { children: ReactNode }) => createPortal(<><KitCaption />{children}</>, target);
  const Story = () => <KitPortal><ConsumerCaption /></KitPortal>;
  const kit: Kit = { types: new Set([KitPortal]), names: new Set() };
  try {
    expect(await caseStrays(Story, { kit, mounted: new Set() })).toEqual([expect.stringContaining('"kit caption"')]);
  } finally {
    sheet.remove();
    target.remove();
  }
});

it('removes the font probe host when a story cleanup throws', async () => {
  function BrokenCleanup() {
    useEffect(() => () => { throw new Error('cleanup failed'); }, []);
    return null;
  }
  await expect(caseStrays(BrokenCleanup, { kit: noKit, mounted: new Set() })).rejects.toThrow('cleanup failed');
  expect(document.querySelector('[data-font-probe]')).toBeNull();
});
