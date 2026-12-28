import { afterEach, describe, expect, it, vi } from 'vitest';
import { requireValue } from '../../testing/require';
import { copyFrameDocument, framedRootAt, stillLoads } from './frameCopy';

/** An iframe under `parent` drawn at its own size from (0, 0), whose document's hit test answers `inner`. */
function frameIn(parent: ParentNode) {
  const frame = document.createElement('iframe');
  parent.append(frame);
  frame.getBoundingClientRect = () => new DOMRect(0, 0, 100, 50);
  Object.defineProperty(frame, 'offsetWidth', { value: 100 });
  Object.defineProperty(frame, 'offsetHeight', { value: 50 });
  const doc = frame.contentDocument;
  if (!doc) throw new Error('jsdom gave the frame no document');
  const inner = doc.createElement('p');
  doc.body.append(inner);
  doc.elementFromPoint = () => inner;
  return { frame, doc };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('framedRootAt', () => {
  it('finds the document of a frame inside an open shadow root, from its host', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    const { frame, doc } = frameIn(shadow);
    shadow.elementFromPoint = () => frame;
    const framed = framedRootAt(host, { x: 30, y: 20 });
    expect(framed?.root).toBe(doc.documentElement);
    expect(framed?.frame).toBe(frame);
  });

  it('answers null for an element that leads into no frame', () => {
    const el = document.body.appendChild(document.createElement('div'));
    expect(framedRootAt(el, { x: 30, y: 20 })).toBeNull();
  });
});

describe('stillLoads', () => {
  it('takes the page out of a copy that is itself a frame, an embed or an object, and its autoplay', () => {
    const frame = document.createElement('iframe');
    frame.setAttribute('src', 'https://example.com/story');
    frame.setAttribute('srcdoc', '<p>x</p>');
    stillLoads(frame);
    expect(frame.hasAttribute('src') || frame.hasAttribute('srcdoc')).toBe(false);
    const embed = document.createElement('embed');
    embed.setAttribute('src', 'a.svg');
    stillLoads(embed);
    expect(embed.hasAttribute('src')).toBe(false);
    const object = document.createElement('object');
    object.setAttribute('data', 'a.svg');
    stillLoads(object);
    expect(object.hasAttribute('data')).toBe(false);
    const video = document.createElement('video');
    video.setAttribute('autoplay', '');
    stillLoads(video);
    expect(video.hasAttribute('autoplay')).toBe(false);
  });
});

/** A story frame's document holding `html`, its base URL `base`. */
function story(html: string, base = 'http://localhost:3000/stories/example/') {
  const { doc } = frameIn(document.body);
  doc.documentElement.innerHTML = html;
  Object.defineProperty(doc, 'baseURI', { value: base });
  return doc;
}

describe('copyFrameDocument', () => {
  it('resolves a relative base the way the story does', () => {
    // At /stories/example/index.html, `./assets/` resolves to /stories/example/assets/.
    const doc = story(
      '<head><base href="./assets/"></head><body><p>x</p></body>',
      'http://localhost:3000/stories/example/assets/',
    );
    const box = document.body.appendChild(document.createElement('div'));
    const copy = copyFrameDocument(box, doc.documentElement);
    expect(copy?.ownerDocument.baseURI).toBe('http://localhost:3000/stories/example/assets/');
  });

  it('keeps every element of the story in its place, so state mirrored by position lands on the same element', () => {
    const doc = story(
      '<head><script>1</script><title>t</title></head><body><ul class="list"><li>a</li></ul><script src="b.js"></script><p>end</p></body>',
    );
    const box = document.body.appendChild(document.createElement('div'));
    const copy = requireValue(copyFrameDocument(box, doc.documentElement));
    const names = (el: Element) => [...el.querySelectorAll('*')].map((e) => e.localName);
    const source = names(doc.documentElement);
    expect(names(copy).slice(0, source.length)).toEqual(source);
    for (const script of copy.querySelectorAll('script'))
      expect(script.getAttribute('type')).not.toMatch(/javascript|module/);
    expect(copy.ownerDocument.baseURI).toBe('http://localhost:3000/stories/example/');
  });

  it('lays the copy out in the story’s mode, standards or quirks', () => {
    const box = document.body.appendChild(document.createElement('div'));
    const standards = story('<body><p>s</p></body>');
    standards.open();
    standards.write('<!DOCTYPE html><html><body><p>s</p></body></html>');
    standards.close();
    expect(copyFrameDocument(box, standards.documentElement)?.ownerDocument.compatMode).toBe(
      'CSS1Compat',
    );
    const quirks = story('<body><p>q</p></body>');
    expect(quirks.compatMode).toBe('BackCompat');
    const copy = copyFrameDocument(box, quirks.documentElement);
    expect(copy?.ownerDocument.compatMode).toBe('BackCompat');
    expect(copy?.querySelector('p')?.textContent).toBe('q');
  });
});

it('imports nested open roots and makes their scripts and frame loads inert', () => {
  const doc = story('<body><div class="host"></div></body>');
  const host = requireValue(doc.querySelector('.host'));
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = '<style>span { color: red; }</style><div class="nested"></div>';
  requireValue(shadow.querySelector('.nested')).attachShadow({ mode: 'open' }).innerHTML =
    '<span>inside</span><script>1</script><iframe srcdoc="<p>external</p>"></iframe>';
  const box = document.body.appendChild(document.createElement('div'));
  const copy = copyFrameDocument(box, doc.documentElement);
  const copiedShadow = copy?.querySelector('.host')?.shadowRoot;
  expect(copiedShadow?.querySelector('style')?.textContent).toContain('color: red');
  const nested = copiedShadow?.querySelector('.nested')?.shadowRoot;
  expect(nested?.querySelector('span')?.textContent).toBe('inside');
  expect(nested?.querySelector('script')?.type).toBe('text/x-lk-lens-copy');
  expect(nested?.querySelector('iframe')?.hasAttribute('srcdoc')).toBe(false);
});
