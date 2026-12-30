import { afterEach, describe, expect, it, vi } from 'vitest';
import { createA11yHighlighter, resolveTarget } from './a11yHighlight';

const boxes = () => document.querySelectorAll('[data-fg-a11y-highlight]');

afterEach(() => {
  document.body.innerHTML = '';
});

describe('resolveTarget', () => {
  it('finds the element a selector names, and nothing for one that names none or does not parse', () => {
    document.body.innerHTML = '<img id="cat">';
    expect(resolveTarget(document, ['#cat'])).toBe(document.getElementById('cat'));
    expect(resolveTarget(document, ['#dog'])).toBeNull();
    expect(resolveTarget(document, ['[[['])).toBeNull();
  });

  it('stops when a former frame was replaced by a placeholder', () => {
    document.body.innerHTML = '<div id="outer"></div><img id="inner">';
    expect(resolveTarget(document, ['#outer', '#inner'])).toBeNull();
  });

  it('steps into a shadow root for each selector after the first', () => {
    document.body.innerHTML = '<div id="outer"></div>';
    const shadow = document.getElementById('outer')!.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<img id="inner">';
    expect(resolveTarget(document, ['#outer', '#inner'])).toBe(shadow.getElementById('inner'));
  });
});

describe('resolveTarget within an audited root', () => {
  it('finds the copy inside the root when an earlier copy in the document shares its id', () => {
    document.body.innerHTML = '<div id="host"><b id="fixed">audited</b></div>';
    const host = document.getElementById('host')!;
    // A second host, added after the audit, comes first in the document and repeats the fixed id.
    const other = document.createElement('div');
    other.innerHTML = '<b id="fixed">other</b>';
    document.body.prepend(other);
    expect(resolveTarget(document, ['#fixed'])?.textContent).toBe('other');
    expect(resolveTarget(document, ['#fixed'], host)?.textContent).toBe('audited');
    expect(resolveTarget(document, ['#nowhere'], host)).toBeNull();
  });

  it('finds the root itself when the selector names it', () => {
    document.body.innerHTML = '<div id="host" class="h"><b></b></div>';
    const host = document.getElementById('host')!;
    expect(resolveTarget(document, ['.h'], host)).toBe(host);
  });

  it('outlines the audited copy, not an earlier one', () => {
    document.body.innerHTML = '<div id="host"><b id="fixed">audited</b></div>';
    const host = document.getElementById('host')!;
    const other = document.createElement('div');
    other.innerHTML = '<b id="fixed">other</b>';
    document.body.prepend(other);
    const audited = host.querySelector('b')!;
    vi.spyOn(audited, 'getBoundingClientRect').mockReturnValue(new DOMRect(7, 9, 3, 4));
    const highlighter = createA11yHighlighter(document, host);
    highlighter.show([['#fixed']]);
    expect((boxes()[0] as HTMLElement).style.left).toBe('7px');
    highlighter.dispose();
  });
});

describe('createA11yHighlighter', () => {
  it('draws one box per element found, replaces them on the next show, and clears on an empty one', () => {
    document.body.innerHTML = '<img id="a"><img id="b">';
    const highlighter = createA11yHighlighter(document);
    highlighter.show([['#a'], ['#b'], ['#missing']]);
    expect(boxes()).toHaveLength(2);
    highlighter.show([['#a']]);
    expect(boxes()).toHaveLength(1);
    highlighter.show([]);
    expect(boxes()).toHaveLength(0);
    highlighter.show([['#a']]);
    highlighter.dispose();
    expect(boxes()).toHaveLength(0);
    expect(document.querySelector('[data-fg-a11y-highlight-style]')).toBeNull();
  });

  it.each([false, true])('outlines a replacement for the current selector (removed first: %s)', async (removed) => {
    document.body.innerHTML = '<img id="cat">';
    const original = document.getElementById('cat')!;
    const updated = document.createElement('img');
    updated.id = 'cat';
    vi.spyOn(updated, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 4, 5, 6));
    const tick = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const highlighter = createA11yHighlighter(document);
    try {
      highlighter.show([['#cat']]);
      if (removed) {
        original.remove();
        await tick();
        expect(boxes()).toHaveLength(0);
        document.body.append(updated);
        await tick();
      } else {
        original.replaceWith(updated);
        await tick();
      }
      expect(boxes()).toHaveLength(1);
      expect((boxes()[0] as HTMLElement).style.left).toBe('20px');
    } finally {
      highlighter.dispose();
    }
  });

  it('places and clips an iframe outline as the target moves', async () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const inner = frame.contentDocument!;
    inner.body.innerHTML = '<button id="btn"></button>';
    const button = inner.getElementById('btn')!;
    vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 50, 300, 200));
    vi.spyOn(frame, 'clientWidth', 'get').mockReturnValue(300);
    vi.spyOn(frame, 'clientHeight', 'get').mockReturnValue(200);
    let buttonTop = 10;
    vi.spyOn(button, 'getBoundingClientRect').mockImplementation(() => new DOMRect(5, buttonTop, 20, 8));
    const highlighter = createA11yHighlighter(document);
    highlighter.show([['iframe', '#btn']]);
    const box = boxes()[0] as HTMLElement;
    expect([box.style.left, box.style.top, box.style.width, box.style.height]).toEqual(['105px', '60px', '20px', '8px']);
    buttonTop = -4;
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    expect([box.style.top, box.style.height]).toEqual(['50px', '4px']);
    buttonTop = -30;
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    expect(box.style.display).toBe('none');
    highlighter.dispose();
    vi.restoreAllMocks();
  });

  it('follows a moving shadow target without a document event and removes its outline when detached', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const target = document.createElement('button');
    shadow.append(target);
    let left = 5;
    vi.spyOn(target, 'getBoundingClientRect').mockImplementation(() => new DOMRect(left, 4, 20, 8));
    const highlighter = createA11yHighlighter(document);
    try {
      highlighter.show([['div', 'button']]);
      const box = boxes()[0] as HTMLElement;
      expect(box.style.left).toBe('5px');
      left = 20;
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      expect(box.style.left).toBe('20px');
      target.remove();
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      expect(boxes()).toHaveLength(0);
    } finally {
      highlighter.dispose();
      vi.restoreAllMocks();
    }
  });

});
