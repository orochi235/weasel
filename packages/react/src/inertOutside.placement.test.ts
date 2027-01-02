import { waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { inertOutside } from './inertOutside';

let release = (): void => {};
beforeEach(() => { release = () => {}; });
afterEach(() => {
  release();
  document.body.replaceChildren();
});

const add = (parent: ParentNode, overlay = false): HTMLElement => {
  const el = document.createElement('div');
  if (overlay) el.setAttribute('data-weasel-overlay', '');
  parent.append(el);
  return el;
};
const inert = (...els: Element[]): boolean[] => els.map((el) => el.hasAttribute('inert'));
const settled = (els: Element[], expected: boolean[]) => waitFor(() => expect(inert(...els)).toEqual(expected));

describe('inertOutside, when a kept element moves', () => {
  it('follows it into a sibling, and hears what joins it there', async () => {
    const [keep, wrapper, page] = [add(document.body), add(document.body), add(document.body)];
    const beside = add(wrapper);
    release = inertOutside([keep]);
    wrapper.append(keep);
    await settled([wrapper, beside, page], [false, true, true]);
    const late = add(wrapper);
    await settled([late], [true]);
    document.body.append(keep);
    await settled([wrapper, beside, late, page], [true, false, false, true]);
    release();
    expect(inert(wrapper, beside, late, page)).toEqual([false, false, false, false]);
  });

  it.each([['the page', false], ['a shadow root', true]])('frees the page while it is out of %s, and holds it again on its return', async (_, shadow) => {
    const page = add(document.body);
    const box = add(document.body);
    const home = shadow ? box.attachShadow({ mode: 'open' }) : add(box);
    const keep = add(home);
    release = inertOutside([keep]);
    expect(inert(page)).toEqual([true]);
    keep.remove();
    await settled([page], [false]);
    home.append(keep);
    await settled([page, box], [true, false]);
  });
});

it('releases a late claim when its attribute reaction ends inert placement', async () => {
  const keep = add(document.body);
  release = inertOutside([keep]);
  customElements.define('inert-dismiss', class extends HTMLElement {
    static observedAttributes = ['inert'];
    attributeChangedCallback(_name: string, _previous: string | null, value: string | null) {
      if (value !== null) release();
    }
  });
  const late = document.body.appendChild(document.createElement('inert-dismiss'));
  const after = add(document.body);
  await Promise.resolve();
  expect(inert(late, after)).toEqual([false, false]);
});

it('tracks a nested kept element after it leaves its kept ancestor', async () => {
  const dialog = add(document.body);
  const kept = add(add(dialog));
  const panel = add(document.body);
  const toolbar = add(panel);
  release = inertOutside([dialog, kept]);
  expect(inert(panel)).toEqual([true]);
  toolbar.append(kept);
  await settled([panel], [false]);
});

it('releases a detached scope and restores its claims when it returns', async () => {
  const root = add(add(document.body));
  const kept = add(root);
  const beside = add(root);
  release = inertOutside([kept], root);
  expect(inert(beside)).toEqual([true]);
  root.remove();
  await settled([beside], [false]);
  document.body.append(root);
  await settled([beside], [true]);
});

describe('inertOutside, across shadow roots', () => {
  it('makes inert what is beside a kept element in a shadow root, and beside its host', async () => {
    const [page, host] = [add(document.body), add(document.body)];
    const shadow = host.attachShadow({ mode: 'open' });
    const [beside, keep] = [add(shadow), add(shadow)];
    release = inertOutside([keep]);
    expect(inert(page, host, beside, keep)).toEqual([true, false, true, false]);
    const late = add(shadow);
    await settled([late], [true]);
  });

  it('makes inert what is beside the slot a kept element is laid out in', async () => {
    const [page, host] = [add(document.body), add(document.body)];
    const shadow = host.attachShadow({ mode: 'open' });
    const [bar, frame, other] = [add(shadow), add(shadow), add(shadow)];
    const slot = frame.appendChild(document.createElement('slot'));
    slot.name = 'dialog';
    other.appendChild(document.createElement('slot')).name = 'other';
    const [keep, sibling] = [add(host), add(host)];
    keep.slot = 'dialog';
    release = inertOutside([keep]);
    expect(inert(page, host, bar, frame, slot, other, keep, sibling)).toEqual([true, false, true, false, false, true, false, true]);
    keep.slot = 'other';
    await settled([bar, frame, other], [true, true, false]);
  });

  it('keeps whole a kept element that holds another through a shadow root', () => {
    const host = add(document.body);
    const shadow = host.attachShadow({ mode: 'open' });
    const [beside, inner] = [add(shadow), add(shadow)];
    release = inertOutside([inner, host]);
    expect(inert(beside, inner)).toEqual([false, false]);
  });
});

describe('inertOutside, with a root of its own', () => {
  it('holds all of the root, and nothing else, for a kept element elsewhere, but an overlay after it', async () => {
    const [before, portal, root] = [add(document.body), add(document.body), add(document.body)];
    const [content, overlay] = [add(root), add(root, true)];
    const keep = add(portal);
    release = inertOutside([keep], root);
    expect(inert(before, portal, root, content, overlay)).toEqual([false, false, false, true, false]);
    document.body.append(portal);
    await settled([overlay], [true]);
    content.append(keep);
    await settled([content, overlay, portal], [false, false, false]);
  });

  it('leaves all of the root live for a kept element that holds it', () => {
    const keep = add(document.body);
    const [root, page] = [add(keep), add(document.body)];
    const content = add(root);
    release = inertOutside([keep], root);
    expect(inert(page, root, content)).toEqual([false, false, false]);
  });
});

it('frees a sibling marked as an overlay while it holds, and takes back one whose mark goes', async () => {
  const [, keep, late] = [add(document.body), add(document.body), add(document.body)];
  release = inertOutside([keep]);
  expect(inert(late)).toEqual([true]);
  late.setAttribute('data-weasel-overlay', '');
  await settled([late], [false]);
  late.removeAttribute('data-weasel-overlay');
  await settled([late], [true]);
});
