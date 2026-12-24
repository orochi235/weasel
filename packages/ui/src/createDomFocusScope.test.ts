import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDomFocusScope } from './createDomFocusScope';

afterEach(() => { document.body.innerHTML = ''; });

const mount = (html: string) => {
  const root = document.createElement('div');
  root.innerHTML = html;
  document.body.append(root);
  const el = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;
  return { root, el, scope: createDomFocusScope(root) };
};

describe('createDomFocusScope', () => {
  it('orders a positive tabindex first, then document order, skipping what Tab skips', () => {
    const { scope } = mount(`
      <button id="a">a</button><button id="b" tabindex="2">b</button><button id="off" disabled>x</button>
      <div id="c" tabindex="0">c</div><button id="d" tabindex="1">d</button><button id="neg" tabindex="-1">x</button>
      <div hidden><button id="h">x</button></div><input id="e">`);
    expect(scope.tabOrder().map((e) => e.id)).toEqual(['d', 'b', 'a', 'c', 'e']);
  });

  it('skips what CSS leaves unrendered: display none on it or above it, and visibility hidden', () => {
    const { scope } = mount(`
      <button id="a">a</button><div style="display: none"><button id="x">x</button></div>
      <button id="y" style="display: none">y</button><div style="visibility: hidden"><button id="z">z</button></div>
      <div style="visibility: hidden"><button id="b" style="visibility: visible">b</button></div>`);
    expect(scope.tabOrder().map((e) => e.id)).toEqual(['a', 'b']);
  });

  it('stops on an image map link where the image using its map is drawn', () => {
    // As a browser answers: an area has no box, so checkVisibility is false for it.
    const proto = HTMLElement.prototype as { checkVisibility?: () => boolean };
    proto.checkVisibility = function (this: HTMLElement) { return this.localName !== 'area' && !this.closest('[style*="none"]'); };
    try {
      const { scope } = mount(`
        <img src="x.png" usemap="#m" alt=""><map name="m"><area id="in" href="#a" alt="a"></map>
        <map name="unused"><area id="orphan" href="#b" alt="b"></map>
        <div style="display: none"><img src="y.png" usemap="#gone" alt=""></div><map name="gone"><area id="hid" href="#c" alt="c"></map>`);
      expect(scope.tabOrder().map((e) => e.id)).toEqual(['in']);
    } finally {
      delete proto.checkVisibility;
    }
  });

  it('stops on an audio or video player that shows its controls, as Tab does', () => {
    const { scope } = mount('<button id="a">a</button><video id="v" controls></video><audio id="s"></audio><audio id="m" controls></audio>');
    expect(scope.tabOrder().map((e) => e.id)).toEqual(['a', 'v', 'm']);
  });

  it('stops on an editing host with no tabindex, but not on editable content inside one', () => {
    const { scope } = mount(`
      <button id="a">a</button><div id="ed" contenteditable="true"><span id="in" contenteditable>x</span></div>
      <div contenteditable="false"><p id="island" contenteditable="">y</p></div><button id="b">b</button>`);
    expect(scope.tabOrder().map((e) => e.id)).toEqual(['a', 'ed', 'island', 'b']);
  });

  it('leaves an SVG tab stop out of its targets, so what it moves to is what focused reads', () => {
    const { scope, el } = mount('<button id="a">a</button><svg id="s" tabindex="0"></svg><button id="b">b</button>');
    expect(scope.tabOrder().map((e) => e.id)).toEqual(['a', 'b']);
    el('a').focus();
    expect(scope.moveFocus('next')).toBe(el('b'));
    expect(scope.focused).toBe(el('b'));
  });

  it('skips a control a disabled fieldset disables', () => {
    const { scope } = mount('<button id="a">a</button><fieldset disabled><button id="x">x</button><input id="y"></fieldset>');
    expect(scope.tabOrder().map((e) => e.id)).toEqual(['a']);
  });

  it('enters a radio group with none checked at its last radio going back, as Shift+Tab does', () => {
    const { scope, el } = mount(`
      <button id="a">a</button><input type="radio" name="size" id="s"><input type="radio" name="size" id="m">
      <input type="radio" name="size" id="l"><button id="b">b</button>`);
    el('b').focus();
    expect(scope.moveFocus('prev')?.id).toBe('l');
    expect(scope.moveFocus('prev')?.id).toBe('a');
    expect(scope.moveFocus('next')?.id).toBe('s');
    expect(scope.moveFocus('next')?.id).toBe('b');
  });

  it('takes a radio group at its checked radio, or its first with none checked, as Tab does', () => {
    const { scope } = mount(`
      <input type="radio" name="g" id="g1"><input type="radio" name="g" id="g2" checked><input type="radio" name="g" id="g3">
      <input type="radio" name="h" id="h1"><input type="radio" name="h" id="h2"><input type="radio" id="lone">`);
    expect(scope.tabOrder().map((e) => e.id)).toEqual(['g2', 'h1', 'lone']);
  });

  it('enters a radio group with none checked at its first or last radio in tab order, not document order', () => {
    const { scope } = mount('<button id="a">a</button><input type="radio" name="g" id="r1"><input type="radio" name="g" id="r2" tabindex="1">');
    expect(scope.tabOrder('next').map((e) => e.id)).toEqual(['r2', 'a']);
    expect(scope.tabOrder('prev').map((e) => e.id)).toEqual(['a', 'r1']);
  });

  it('skips what a closed details hides, but not its summary', () => {
    const { scope } = mount('<details><summary id="s">s</summary><button id="x">x</button></details><details open><summary id="t">t</summary><button id="y">y</button></details>');
    expect(scope.tabOrder().map((e) => e.id)).toEqual(['s', 't', 'y']);
  });

  it('keeps a closed details that takes focus itself, skipping only what it hides', () => {
    const { scope } = mount('<details id="d" tabindex="0"><summary id="s">s</summary><button id="x">x</button></details>');
    expect(scope.tabOrder().map((e) => e.id)).toEqual(['d', 's']);
  });

  it('focuses and blurs elements inside it, and refuses ones outside', () => {
    const { el, scope } = mount('<button id="a">a</button>');
    const outside = document.createElement('button');
    document.body.append(outside);
    expect(scope.focus(el('a'))).toBe(true);
    expect(scope.focused).toBe(el('a'));
    expect(scope.focus(outside)).toBe(false);
    expect(scope.focused).toBe(el('a'));
    scope.focus(null);
    expect(scope.focused).toBeNull();
  });

  it('moves through the tab order and runs off either end, as a HUD does', () => {
    const { el, scope } = mount('<button id="a">a</button><button id="b">b</button>');
    expect(scope.moveFocus('next')).toBe(el('a'));
    expect(scope.moveFocus('next')).toBe(el('b'));
    expect(scope.moveFocus('next')).toBeNull();
    expect(scope.focused).toBeNull();
    expect(scope.moveFocus('prev')).toBe(el('b'));
  });

  it('passes over a target that will not take focus, returning what did, as focused reads it', () => {
    const { el, scope } = mount('<button id="a">a</button><button id="b">b</button><button id="c">c</button>');
    vi.spyOn(el('b'), 'focus').mockImplementation(() => {});
    scope.focus(el('a'));
    expect(scope.moveFocus('next')).toBe(el('c'));
    expect(scope.focused).toBe(el('c'));
    vi.spyOn(el('c'), 'focus').mockImplementation(() => {});
    scope.focus(el('a'));
    expect(scope.moveFocus('next')).toBeNull();
    expect(scope.focused).toBeNull();
  });

  it('steps from where an element out of the tab order sits', () => {
    const { el, scope } = mount('<button id="a">a</button><div id="x" tabindex="-1">x</div><button id="b">b</button>');
    scope.focus(el('x'));
    expect(scope.moveFocus('next')).toBe(el('b'));
    scope.focus(el('x'));
    expect(scope.moveFocus('prev')).toBe(el('a'));
  });

  it('tracks and moves focus in a scope inside a shadow tree', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = document.createElement('div');
    root.innerHTML = '<button id="a">a</button><button id="b">b</button>';
    host.attachShadow({ mode: 'open' }).append(root);
    const [a, b] = root.querySelectorAll('button');
    const scope = createDomFocusScope(root);
    expect(scope.focus(a!)).toBe(true);
    expect(scope.focused).toBe(a);
    expect(scope.moveFocus('next')).toBe(b);
    expect(scope.moveFocus('next')).toBeNull();
    expect(scope.focused).toBeNull();
  });

  it('reads, moves, and reports focus in a same-origin iframe, grouping its radios', () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const doc = frame.contentDocument!;
    const root = doc.body.appendChild(doc.createElement('div'));
    root.innerHTML = `<button id="a">a</button><button id="b">b</button>
      <input type="radio" name="g" id="g1"><input type="radio" name="g" id="g2">`;
    const el = (id: string) => doc.getElementById(id)!;
    const scope = createDomFocusScope(root);
    const fn = vi.fn();
    const off = scope.subscribeFocus(fn);
    expect(scope.tabOrder().map((e) => e.id)).toEqual(['a', 'b', 'g1']);
    expect(scope.focus(el('a'))).toBe(true);
    expect(scope.focused).toBe(el('a'));
    expect(scope.moveFocus('next')).toBe(el('b'));
    off();
    expect(fn.mock.calls).toEqual([[el('a')], [el('b')]]);
  });

  it('steps from an element out of the tab order by its place in it, not document order alone', () => {
    const { el, scope } = mount('<button id="a">a</button><div id="x" tabindex="-1">x</div><button id="b">b</button><button id="c" tabindex="1">c</button>');
    scope.focus(el('x'));
    expect(scope.moveFocus('next')).toBe(el('b'));
  });

  it('leaves a radio group it entered going back for what follows it, going forward', () => {
    const { el, scope } = mount(`
      <input type="radio" name="g" id="r1"><input type="radio" name="g" id="r2">
      <button id="one" tabindex="1">1</button><button id="d">d</button>`);
    el('d').focus();
    expect(scope.moveFocus('prev')).toBe(el('r2'));
    expect(scope.moveFocus('next')).toBe(el('d'));
  });

  it('tells a subscriber what took focus, and null when focus leaves', () => {
    const { el, scope } = mount('<button id="a">a</button>');
    const outside = document.createElement('button');
    document.body.append(outside);
    const fn = vi.fn();
    const off = scope.subscribeFocus(fn);
    el('a').focus();
    outside.focus();
    off();
    el('a').focus();
    expect(fn.mock.calls).toEqual([[el('a')], [null]]);
  });
});

it('uses the radio group’s tab stop even when it is outside the scope', () => {
  const form = document.body.appendChild(document.createElement('form'));
  form.innerHTML = `
    <input type="radio" name="size" id="first">
    <div><input type="radio" name="size" id="inside"></div>
    <input type="radio" name="size" id="last">`;
  const scope = createDomFocusScope(form.querySelector('div')!);
  expect(scope.tabOrder('next')).toEqual([]);
  expect(scope.tabOrder('prev')).toEqual([]);

  form.querySelector<HTMLInputElement>('#inside')!.checked = true;
  expect(scope.tabOrder().map((el) => el.id)).toEqual(['inside']);
  form.querySelector<HTMLInputElement>('#last')!.checked = true;
  expect(scope.tabOrder()).toEqual([]);
});
