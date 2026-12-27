// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { instanceRootOf, ownClosest, ownMatches } from './ownElements';

const ROOT = '[data-root]';
const ITEM = '[data-item]';

const byId = (id: string): Element => document.getElementById(id)!;
const ids = (els: readonly Element[]): string[] => els.map((el) => el.id);

afterEach(() => { document.body.innerHTML = ''; });

/** An instance holding an item that holds a nested instance, and a nested instance that is itself an item. */
function draw(): Element {
  document.body.innerHTML = `
    <div id="outer" data-root>
      <div id="a" data-item><i id="inA"></i></div>
      <div id="b" data-item>
        <div id="inner" data-root><div id="innerA" data-item><i id="inInnerA"></i></div><i id="innerGap"></i></div>
      </div>
      <div id="both" data-root data-item><div id="bothA" data-item></div></div>
      <i id="gap"></i>
    </div>
    <div id="outside" data-item></div>`;
  return byId('outer');
}

describe('instanceRootOf', () => {
  it('is the nearest root strictly above, so a root belongs to the instance around it', () => {
    draw();
    expect(instanceRootOf(byId('inA'), ROOT)).toBe(byId('outer'));
    expect(instanceRootOf(byId('innerA'), ROOT)).toBe(byId('inner'));
    expect(instanceRootOf(byId('inner'), ROOT)).toBe(byId('outer'));
    expect(instanceRootOf(byId('outer'), ROOT)).toBeNull();
  });
});

describe('ownMatches', () => {
  it('lists what the root holds itself, a nested root included and what is in it left out', () => {
    expect(ids(ownMatches(draw(), ITEM, ROOT))).toEqual(['a', 'b', 'both']);
    expect(ids(ownMatches(byId('inner'), ITEM, ROOT))).toEqual(['innerA']);
  });

  it('takes a root the boundary does not match', () => {
    draw().removeAttribute('data-root');
    expect(ids(ownMatches(byId('outer'), ITEM, ROOT))).toEqual(['a', 'b', 'both']);
  });
});

describe('ownClosest', () => {
  it('finds the item a target is or lies in', () => {
    const outer = draw();
    expect(ownClosest(outer, byId('inA'), ITEM, ROOT)).toBe(byId('a'));
    expect(ownClosest(outer, byId('a'), ITEM, ROOT)).toBe(byId('a'));
    expect(ownClosest(outer, byId('gap'), ITEM, ROOT)).toBeNull();
  });

  it('answers a target in a nested instance with the item holding that instance', () => {
    const outer = draw();
    expect(ownClosest(outer, byId('inInnerA'), ITEM, ROOT)).toBe(byId('b'));
    expect(ownClosest(outer, byId('innerGap'), ITEM, ROOT)).toBe(byId('b'));
    expect(ownClosest(outer, byId('bothA'), ITEM, ROOT)).toBe(byId('both'));
    expect(ownClosest(byId('inner'), byId('inInnerA'), ITEM, ROOT)).toBe(byId('innerA'));
  });

  it('is null outside the root, for the root itself, and for what is no element', () => {
    const outer = draw();
    outer.setAttribute('data-item', '');
    expect(ownClosest(outer, byId('outside'), ITEM, ROOT)).toBeNull();
    expect(ownClosest(outer, outer, ITEM, ROOT)).toBeNull();
    expect(ownClosest(byId('inner'), byId('innerGap'), ITEM, ROOT)).toBeNull();
    expect(ownClosest(outer, document, ITEM, ROOT)).toBeNull();
    expect(ownClosest(outer, null, ITEM, ROOT)).toBeNull();
  });
});

describe('across a shadow root', () => {
  /** An instance whose item is a host, its shadow holding a nested instance and a slot inside that instance. */
  function drawShadow(): { outer: Element; shadow: ShadowRoot } {
    document.body.innerHTML = `
      <div id="outer" data-root>
        <div id="host" data-item><i id="slotted" data-item></i></div>
        <div id="plain" data-item></div>
      </div>`;
    const shadow = byId('host').attachShadow({ mode: 'open' });
    shadow.innerHTML = '<b id="loose"></b><div id="inner" data-root><u id="innerA" data-item></u><slot></slot></div>';
    return { outer: byId('outer'), shadow };
  }

  it('walks out by the host, and puts a slotted element where it is laid out', () => {
    const { outer, shadow } = drawShadow();
    const inner = shadow.getElementById('inner')!;
    const innerA = shadow.getElementById('innerA')!;
    expect(instanceRootOf(innerA, ROOT)).toBe(inner);
    expect(instanceRootOf(inner, ROOT)).toBe(outer);
    expect(instanceRootOf(shadow.getElementById('loose')!, ROOT)).toBe(outer);
    expect(instanceRootOf(byId('slotted'), ROOT)).toBe(inner);
    expect(ownClosest(outer, innerA, ITEM, ROOT)).toBe(byId('host'));
    expect(ownClosest(outer, byId('slotted'), ITEM, ROOT)).toBe(byId('host'));
  });

  it('lists nothing from inside a shadow root, nor what is slotted into an instance there', () => {
    const { outer } = drawShadow();
    expect(ids(ownMatches(outer, ITEM, ROOT))).toEqual(['host', 'plain']);
  });

  /** An instance drawn in a shadow root around a slot, which `slotted` fills from the host's light DOM. */
  function drawAround(slotted: string): Element {
    document.body.innerHTML = `<div id="host">${slotted}</div>`;
    const shadow = byId('host').attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <div id="root" data-root>
        <u id="before" data-item></u><slot><u id="fallback" data-item></u></slot><u id="after" data-item></u>
      </div>`;
    return shadow.getElementById('root')!;
  }

  it('lists what is slotted into the root where its slot stands, each as ownClosest finds it', () => {
    const root = drawAround(`
      <button id="slotted" data-item></button>
      <p><button id="deep" data-item></button></p>
      <div id="nested" data-root data-item><button id="nestedA" data-item></button></div>`);
    const own = ownMatches(root, ITEM, ROOT);
    expect(ids(own)).toEqual(['before', 'slotted', 'deep', 'nested', 'after']);
    for (const el of own) expect(ownClosest(root, el, ITEM, ROOT)).toBe(el);
  });

  it('lists the fallback content of a slot that is assigned nothing', () => {
    expect(ids(ownMatches(drawAround(''), ITEM, ROOT))).toEqual(['before', 'fallback', 'after']);
  });

  it('lists what reaches the root through a slot passed on to another slot', () => {
    document.body.innerHTML = '<div id="outerHost"><button id="passed" data-item></button></div>';
    const outer = byId('outerHost').attachShadow({ mode: 'open' });
    outer.innerHTML = '<div id="innerHost"><slot></slot></div>';
    const inner = outer.getElementById('innerHost')!.attachShadow({ mode: 'open' });
    inner.innerHTML = '<div id="root" data-root><slot></slot></div>';
    const root = inner.getElementById('root')!;
    expect(ids(ownMatches(root, ITEM, ROOT))).toEqual(['passed']);
    expect(ownClosest(root, byId('passed'), ITEM, ROOT)).toBe(byId('passed'));
  });
});
