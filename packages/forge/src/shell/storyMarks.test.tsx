import { TrialIdContext } from '@weasel-js/labkit';
import { render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { meta, story } from '../story/define';
import { loadNativeModule } from '../story/native';
import { documentInstrument } from './documentInstrument';
import { createStoryHosts, StoryHostsContext } from './storyHosts';
import { captureHost, storyMarks } from './storyMarks';
import { storyInstrument } from './storyInstrument';
import { createAnswerBook } from './answers';
import { TrialHost } from './TrialHost';

const parse = (markup: string) => new DOMParser().parseFromString(markup, 'image/svg+xml');

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const fn of cleanups.splice(0)) fn();
});

function sized(el: HTMLElement, width: number, height: number) {
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: width });
  Object.defineProperty(el, 'offsetHeight', { configurable: true, value: height });
}

/** A host of `width × height` whose scroller holds `content`, scrolled down by `top`. */
function scrolled(width: number, height: number, content: { width: number; height: number; top: number }) {
  const host = document.createElement('div');
  host.className = 'fg-story';
  sized(host, width, height);
  const scroller = document.createElement('div');
  scroller.className = 'fg-story__scroll';
  Object.defineProperty(scroller, 'scrollWidth', { configurable: true, value: content.width });
  Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: content.height });
  scroller.scrollTop = content.top;
  host.append(scroller);
  return host;
}

const loaded = loadNativeModule({ default: meta({ title: 'Test/Shape' }), Shape: story({ render: () => <p>hello</p> }) }, 'Test/Auto')[0]!;
const entry = { id: loaded.id, title: 'Test/Shape', name: 'Shape', exportName: 'Shape', file: '/shape.stories.tsx' };

describe('storyMarks', () => {
  it("declares the trial's story host as its one target, sized by the host's layout box", () => {
    const hosts = createStoryHosts();
    const host = document.createElement('div');
    sized(host, 320, 200);
    hosts.attach('t1', host);
    const targets = storyMarks(hosts).targets(null, {}, { id: 't1', view: null });
    expect(targets).toHaveLength(1);
    expect(targets[0]?.id).toBe('story');
    expect(targets[0]?.ref).toBe(hosts.ref('t1'));
    expect(targets[0]?.content).toEqual({ width: 320, height: 200 });
  });

  it('keeps a positive content box before the host attaches, and the same ref after', () => {
    const hosts = createStoryHosts();
    const capability = storyMarks(hosts);
    const before = capability.targets(null, {}, { id: 't2', view: null })[0]!;
    expect(before.content).toEqual({ width: 1, height: 1 });
    const host = document.createElement('div');
    hosts.attach('t2', host);
    expect(before.ref.current).toBe(host);
  });

  it("refuses a capture whose trial swapped stories while it waited, rather than picture the new story", async () => {
    const hosts = createStoryHosts();
    const old = document.createElement('div');
    old.innerHTML = '<p>old story</p>';
    let rendered = () => {};
    hosts.attach('t9', old, () => new Promise((resolve) => { rendered = () => resolve(() => {}); }));
    const base = storyMarks(hosts).targets(null, {}, { id: 't9', view: null })[0]!.base!();
    const swapped = document.createElement('div');
    swapped.innerHTML = '<p>new story</p>';
    hosts.attach('t9', swapped);
    rendered();
    await expect(base).rejects.toThrow(/changed while its capture waited/);
  });

  it('places the host in the content its scroller scrolls, which is the content box', () => {
    const hosts = createStoryHosts();
    const host = scrolled(320, 200, { width: 320, height: 900, top: 150 });
    hosts.attach('t5', host);
    const target = storyMarks(hosts).targets(null, {}, { id: 't5', view: null })[0]!;
    expect(target.content).toEqual({ width: 320, height: 900 });
    expect(target.shown).toEqual({ x: 0, y: 150, width: 320, height: 200 });
  });

  it('exports the marks over a capture of the host', async () => {
    const hosts = createStoryHosts();
    const host = document.createElement('div');
    host.innerHTML = '<p>first<br>second</p>';
    document.body.append(host);
    cleanups.push(() => host.remove());
    hosts.attach('t3', host);
    const base = await storyMarks(hosts).targets(null, {}, { id: 't3', view: null })[0]!.base!();
    expect(base.kind).toBe('svg');
    if (base.kind !== 'svg') throw new Error('not svg');
    expect(parse(base.markup).documentElement.textContent).toContain('second');
  });
});

describe('captureHost', () => {
  it('wraps the host in a foreignObject that parses as XML', () => {
    const host = document.createElement('div');
    host.innerHTML = '<p>first<br>second</p>';
    document.body.append(host);
    cleanups.push(() => host.remove());
    const doc = parse(captureHost(host).markup);
    // An unclosed `<br>` is what an HTML serialization would have left behind.
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
    expect(doc.documentElement.localName).toBe('svg');
    expect(doc.getElementsByTagName('foreignObject')).toHaveLength(1);
  });

  it("pictures the whole scrolled content, spilling from a copy of the host at the host's own size", () => {
    const host = scrolled(320, 200, { width: 320, height: 900, top: 150 });
    document.body.append(host);
    cleanups.push(() => host.remove());
    const captured = captureHost(host);
    // The content box as measured on the mounted host, which an out-of-view target measured empty.
    expect(captured.content).toEqual({ width: 320, height: 900 });
    const doc = parse(captured.markup);
    expect(doc.documentElement.getAttribute('height')).toBe('900');
    expect(doc.documentElement.getAttribute('viewBox')).toBe('0 0 320 900');
    // The host is the size container a story's `100cqb` reads, so its copy keeps the host's size for cells to lay out as live.
    const css = Array.from(doc.getElementsByTagName('style'), (sheet) => sheet.textContent).join('\n');
    // Laid where the host's window was, its scroller moved back by the scroll so the content starts at the picture's origin.
    expect(css).toContain('[data-fg-capture] > .fg-story{width:320px;height:200px;contain:none;overflow:visible;translate:0px 150px;background:none}');
    expect(css).toContain('[data-fg-capture] > .fg-story > .fg-story__scroll{overflow:visible;width:320px;height:200px;translate:0px -150px}');
  });

  it('pictures a host still pending its first paint, which would otherwise draw at opacity 0', () => {
    const host = scrolled(320, 200, { width: 320, height: 200, top: 0 });
    host.setAttribute('data-pending', '');
    document.body.append(host);
    cleanups.push(() => host.remove());
    const copy = parse(captureHost(host).markup).querySelector('.fg-story');
    expect(copy).not.toBeNull();
    expect(copy?.hasAttribute('data-pending')).toBe(false);
    expect(host.hasAttribute('data-pending')).toBe(true);
  });

  it('pictures form controls as the user left them, not at their defaults', () => {
    const host = document.createElement('div');
    host.innerHTML =
      '<input type="text" value="default"><input type="checkbox" checked><input type="password">' +
      '<textarea>default</textarea><select><option>a</option><option>b</option></select>';
    document.body.append(host);
    cleanups.push(() => host.remove());
    const [text, box, password] = host.querySelectorAll('input');
    text!.value = 'typed';
    box!.checked = false;
    password!.value = 'secret';
    host.querySelector('textarea')!.value = 'written';
    host.querySelector('select')!.value = 'b';
    const markup = captureHost(host).markup;
    const doc = parse(markup);
    const inputs = doc.getElementsByTagName('input');
    expect(inputs[0]?.getAttribute('value')).toBe('typed');
    expect(inputs[1]?.hasAttribute('checked')).toBe(false);
    expect(markup).not.toContain('secret');
    expect(doc.getElementsByTagName('textarea')[0]?.textContent).toBe('written');
    const options = doc.getElementsByTagName('option');
    expect([options[0]?.hasAttribute('selected'), options[1]?.hasAttribute('selected')]).toEqual([false, true]);
    expect(text!.getAttribute('value')).toBe('default');
  });

  it('flattens shadow hosts after a select whose live selection is empty', () => {
    const host = document.createElement('div');
    host.innerHTML = '<select><option>One</option></select><div class="component"></div><p>Following</p>';
    host.querySelector('select')!.selectedIndex = -1;
    const shadow = host.querySelector('.component')!.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<span>Shadow content</span>';
    document.body.append(host);
    cleanups.push(() => host.remove());

    const copy = parse(captureHost(host).markup);
    expect(copy.querySelector('select option[disabled]')?.textContent).toBe('');
    expect(copy.querySelector('.component span')?.textContent).toBe('Shadow content');
    expect(copy.querySelector('p')?.textContent).toBe('Following');
  });

  it('copies mixed checkbox selectors without changing quoted CSS text', () => {
    const sheet = document.createElement('style');
    sheet.textContent = 'input:indeterminate::before { content: ":indeterminate"; }';
    document.head.append(sheet);
    cleanups.push(() => sheet.remove());

    const markup = captureHost(document.createElement('div')).markup;
    expect(markup).toContain('input:is(:indeterminate, [data-fg-indeterminate])::before');
    expect(markup).toContain('content: ":indeterminate"');
  });

  it("pictures each canvas by its pixels, keeping the canvas so its rules and box hold", () => {
    const host = document.createElement('div');
    host.innerHTML =
      '<canvas class="art" width="40" height="20" style="width: 200px; border: 2px solid"></canvas><canvas class="foreign"></canvas>';
    document.body.append(host);
    cleanups.push(() => host.remove());
    const [art, foreign] = host.querySelectorAll('canvas');
    sized(art!, 204, 104);
    vi.spyOn(art!, 'toDataURL').mockReturnValue('data:image/png;base64,AAAA');
    vi.spyOn(foreign!, 'toDataURL').mockImplementation(() => {
      throw new DOMException('tainted', 'SecurityError');
    });
    const doc = parse(captureHost(host).markup);
    expect(doc.getElementsByTagName('img')).toHaveLength(0);
    const [copy, blank] = Array.from(doc.getElementsByTagName('canvas'));
    const style = copy?.getAttribute('style') ?? '';
    expect(copy?.getAttribute('class')).toBe('art');
    expect(style).toContain('data:image/png;base64,AAAA');
    expect(style).toContain('width: 200px');
    expect(style).not.toContain('204px');
    expect(blank?.getAttribute('style')).not.toContain('background');
    expect(art!.getAttribute('style')).not.toContain('data:');
  });

  it("restates the custom properties as they resolve on the host, which no :root rule reaches", () => {
    const sheet = document.createElement('style');
    sheet.textContent = ':root{--fg-probe:#123456}.probe{color:var(--fg-probe)}';
    document.head.append(sheet);
    const host = document.createElement('div');
    host.innerHTML = '<span class="probe">x</span>';
    document.body.append(host);
    cleanups.push(() => {
      host.remove();
      sheet.remove();
    });
    const markup = captureHost(host).markup;
    expect(markup).toMatch(/\[data-fg-capture\]\{[^}]*--fg-probe: #123456;/);
  });

  it('restates only what the host inherits, not a custom property one element inside it declares', () => {
    const sheet = document.createElement('style');
    sheet.textContent = '.card{--pad-bg:red}.other{background:var(--pad-bg, blue)}';
    document.head.append(sheet);
    const host = document.createElement('div');
    host.innerHTML = '<div class="card">a</div><div class="other">b</div>';
    document.body.append(host);
    cleanups.push(() => {
      host.remove();
      sheet.remove();
    });
    const markup = captureHost(host).markup;
    expect(markup).not.toMatch(/\[data-fg-capture\]\{[^}]*--pad-bg/);
  });

  it('lays a scroller with a classic scrollbar out at its client size, the host at its own', () => {
    const host = scrolled(400, 300, { width: 400, height: 1200, top: 450 });
    const scroller = host.querySelector<HTMLElement>('.fg-story__scroll')!;
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 385 });
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 300 });
    document.body.append(host);
    cleanups.push(() => host.remove());
    const markup = captureHost(host).markup.replaceAll('&gt;', '>');
    expect(markup).toContain('[data-fg-capture] > .fg-story{width:400px;height:300px;');
    expect(markup).toContain('[data-fg-capture] > .fg-story > .fg-story__scroll{overflow:visible;width:385px;height:300px;translate:0px -450px}');
  });

  it("wraps the copy in stand-ins for the host's ancestors, with their tags and attributes, laid out as if absent", () => {
    const root = document.createElement('section');
    root.className = 'lk-root';
    root.setAttribute('lang', 'he');
    root.setAttribute('dir', 'rtl');
    const host = document.createElement('div');
    host.className = 'fg-story';
    root.append(host);
    document.body.append(root);
    cleanups.push(() => root.remove());
    const doc = parse(captureHost(host).markup);
    const stand = doc.querySelector('section.lk-root');
    expect(stand?.getAttribute('lang')).toBe('he');
    expect(stand?.getAttribute('dir')).toBe('rtl');
    expect(stand?.getAttribute('style')).toContain('display: contents !important');
    expect(stand?.hasAttribute('data-fg-capture')).toBe(true);
    expect(doc.querySelector('[data-fg-capture] > .fg-story')).not.toBeNull();
    expect(doc.querySelector('body > section.lk-root')).not.toBeNull();
  });
});

describe('which trials take marks', () => {
  it('is a story or index page rendered in the document, given the hosts', () => {
    const hosts = createStoryHosts();
    expect(documentInstrument({ entry, loaded: { kind: 'story', story: loaded }, setup: {}, hosts }).annotations).toBeDefined();
    expect(documentInstrument({ entry, loaded: { kind: 'story', story: loaded }, setup: {} }).annotations).toBeUndefined();
  });

  it('is never an isolated story, whose frame path gets no new features', () => {
    const instrument = storyInstrument({ entry, answers: createAnswerBook(), frameUrl: '/frame.html', onReady: () => {} });
    expect(instrument.annotations).toBeUndefined();
  });
});

describe('TrialHost', () => {
  it("attaches its element as its trial's story host, and a copy attaches nothing", () => {
    const hosts = createStoryHosts();
    const { container, unmount } = render(
      <StoryHostsContext.Provider value={hosts}>
        <TrialIdContext.Provider value="t4">
          <TrialHost layout="padded" setup={{}} config={{}}>
            {() => null}
          </TrialHost>
          <TrialHost layout="padded" setup={{}} config={{}} copy={{ id: 'copy-1', globals: {} }}>
            {() => null}
          </TrialHost>
        </TrialIdContext.Provider>
      </StoryHostsContext.Provider>,
    );
    const host = container.querySelector<HTMLElement>('.fg-story:not([data-fg-copy])');
    expect(hosts.ref('t4').current).toBe(host);
    unmount();
    expect(hosts.ref('t4').current).toBeNull();
  });

  /** An IntersectionObserver that always reports its element far from the viewport. */
  class FarObserver {
    constructor(private readonly report: IntersectionObserverCallback) {}
    observe(el: Element) {
      const entry = { target: el, isIntersecting: false, rootBounds: null } as unknown as IntersectionObserverEntry;
      this.report([entry], this as unknown as IntersectionObserver);
    }
    unobserve() {}
    disconnect() {}
  }

  it('renders a story out of view for an export of its marks, and unmounts it again after', async () => {
    const real = globalThis.IntersectionObserver;
    globalThis.IntersectionObserver = FarObserver as unknown as typeof IntersectionObserver;
    cleanups.push(() => {
      globalThis.IntersectionObserver = real;
    });
    const hosts = createStoryHosts();
    const { container, unmount } = render(
      <StoryHostsContext.Provider value={hosts}>
        <TrialIdContext.Provider value="t6">
          <TrialHost layout="padded" setup={{}} config={{}}>
            {() => <p>far away</p>}
          </TrialHost>
        </TrialIdContext.Provider>
      </StoryHostsContext.Provider>,
    );
    cleanups.push(unmount);
    await waitFor(() => expect(container.textContent).toBe(''));
    const base = await storyMarks(hosts).targets(null, {}, { id: 't6', view: null })[0]!.base!();
    if (base.kind !== 'svg') throw new Error('not svg');
    expect(parse(base.markup).documentElement.textContent).toContain('far away');
    await waitFor(() => expect(container.textContent).toBe(''));
  });
});
