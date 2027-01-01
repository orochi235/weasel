import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { inertOutside } from './inertOutside';

describe('inertOutside', () => {
  it('makes inert what joins the root while it holds, but not an overlay', async () => {
    const root = document.createElement('div');
    const keep = document.createElement('div');
    root.append(keep);
    document.body.append(root);
    const release = inertOutside([keep], root);
    const late = document.createElement('div');
    const overlay = document.createElement('div');
    overlay.setAttribute('data-weasel-overlay', '');
    root.append(late, overlay);
    await waitFor(() => expect(late.hasAttribute('inert')).toBe(true));
    expect(overlay.hasAttribute('inert')).toBe(false);
    release();
    expect(late.hasAttribute('inert')).toBe(false);
    root.remove();
  });

  it('updates overlay stacking when a sibling moves across the modal', async () => {
    const root = document.body.appendChild(document.createElement('div'));
    const keep = root.appendChild(document.createElement('div'));
    const overlay = document.createElement('div');
    overlay.setAttribute('data-weasel-overlay', '');
    const release = inertOutside([keep], root);
    try {
      root.prepend(overlay);
      await waitFor(() => expect(overlay).toHaveAttribute('inert'));
      root.append(overlay);
      await waitFor(() => expect(overlay).not.toHaveAttribute('inert'));
    } finally {
      release();
      root.remove();
    }
  });

  it('makes new siblings inert inside an iframe', async () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const doc = frame.contentDocument!;
    const keep = doc.body.appendChild(doc.createElement('div'));
    const release = inertOutside([keep], doc.body);
    try {
      const toolbar = doc.body.appendChild(doc.createElement('button'));
      await waitFor(() => expect(toolbar).toHaveAttribute('inert'));
    } finally {
      release();
      frame.remove();
    }
  });

  it('leaves live an overlay already after the kept one, as one opened in the same render', () => {
    const root = document.body.appendChild(document.createElement('div'));
    const [lower, upper] = [0, 1].map(() => {
      const el = document.createElement('div');
      el.setAttribute('data-weasel-overlay', '');
      return el;
    });
    root.append(lower, upper);
    const releaseLower = inertOutside([lower], root);
    const releaseUpper = inertOutside([upper], root);
    expect(upper.hasAttribute('inert')).toBe(false);
    expect(lower.hasAttribute('inert')).toBe(true);
    releaseUpper();
    releaseLower();
    root.remove();
  });

  it('frees an element moved out of the root while it holds', async () => {
    const root = document.createElement('div');
    const keep = document.createElement('div');
    const toolbar = document.createElement('div');
    root.append(keep, toolbar);
    document.body.append(root);
    const release = inertOutside([keep], root);
    expect(toolbar.hasAttribute('inert')).toBe(true);
    document.body.append(toolbar);
    await waitFor(() => expect(toolbar.hasAttribute('inert')).toBe(false));
    root.append(toolbar);
    await waitFor(() => expect(toolbar.hasAttribute('inert')).toBe(true));
    release();
    expect(toolbar.hasAttribute('inert')).toBe(false);
    root.remove();
    toolbar.remove();
  });

  it('leaves alone what was inert before it', () => {
    const root = document.createElement('div');
    const keep = document.createElement('div');
    const before = document.createElement('div');
    before.setAttribute('inert', '');
    root.append(keep, before);
    inertOutside([keep], root)();
    expect(before.hasAttribute('inert')).toBe(true);
  });

  it('keeps a kept element whole, whichever way kept elements nest', () => {
    const page = document.body.appendChild(document.createElement('div'));
    const frame = document.body.appendChild(document.createElement('div'));
    const canvas = frame.appendChild(document.createElement('div'));
    const layer = frame.appendChild(document.createElement('div'));
    try {
      for (const keep of [[frame, layer], [layer, frame]]) {
        const release = inertOutside(keep);
        expect([page, canvas, layer].map((el) => el.hasAttribute('inert'))).toEqual([true, false, false]);
        release();
      }
    } finally {
      page.remove();
      frame.remove();
    }
  });

  it('leaves live what sits beside a kept element inside another kept element', () => {
    const page = document.body.appendChild(document.createElement('div'));
    const outer = document.body.appendChild(document.createElement('div'));
    const toolbar = outer.appendChild(document.createElement('div'));
    const inner = outer.appendChild(document.createElement('div'));
    try {
      const release = inertOutside([inner, outer]);
      expect(toolbar.hasAttribute('inert')).toBe(false);
      expect(page.hasAttribute('inert')).toBe(true);
      release();
    } finally {
      page.remove();
      outer.remove();
    }
  });

  it('makes inert a sibling that mounts outside a kept element after it holds', async () => {
    const box = document.body.appendChild(document.createElement('div'));
    const keep = box.appendChild(document.createElement('div'));
    const release = inertOutside([keep]);
    try {
      const late = document.body.appendChild(document.createElement('button'));
      const beside = box.appendChild(document.createElement('button'));
      await waitFor(() => expect(late).toHaveAttribute('inert'));
      await waitFor(() => expect(beside).toHaveAttribute('inert'));
      release();
      expect(late).not.toHaveAttribute('inert');
      late.remove();
    } finally {
      box.remove();
    }
  });
});
