import { createRef, type CSSProperties } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { UNBOUNDED, type MeasureEnv } from '@weasel-js/ui-logic';
import { buttonFaceOf, domButton, type DomButtonState } from './components/Button';
import { domItemList, itemListFaceOf } from './components/ItemList';
import { nodeText } from './nodeText';
import { ControlSizeScope } from './components/ControlSize';

afterEach(cleanup);

/** A style setting custom properties, which `CSSProperties` does not name. */
const custom = (props: Record<string, string>) => props as CSSProperties;

const env: MeasureEnv = {
  token: (n) => ({ '--wzl-control-h': '28px', '--wzl-space-3': '6px', '--wzl-space-4': '8px', '--wzl-space-6': '12px', '--wzl-font-size': '12px', '--wzl-font-size-sm': '11px' } as Record<string, string>)[n],
  text: (t) => ({ width: t.length * 6, ascent: 10, descent: 2 }),
};

describe('nodeText', () => {
  it('reads the strings and numbers under a node, through elements', () => {
    expect(nodeText(<>Save <b>{3}</b> files</>)).toBe('Save 3 files');
    expect(nodeText(null)).toBe('');
  });
});

describe('domButton', () => {
  it('reads its children as the label, or as the icon when icon-only', () => {
    expect(buttonFaceOf({ children: <span>Go</span> })).toMatchObject({ label: 'Go', size: 'md' });
    expect(buttonFaceOf({ iconOnly: true, 'aria-label': 'Add', children: '+' })).toMatchObject({ iconOnly: true, icon: '+' });
    expect(buttonFaceOf({}).label).toBeUndefined();
  });

  it('draws an unsized button at the size it measures, inside a ControlSizeScope too', () => {
    render(<ControlSizeScope size="sm">{domButton.draw({ children: 'Save' }, {})}</ControlSizeScope>);
    expect(domButton.measure({ children: 'Save' }, UNBOUNDED, env).height).toBe(28);
    expect(screen.getByRole('button').className).toMatch(/size_md/);
  });

  it('measures a full-width button across the width it is offered, as it draws', () => {
    const offered = { minWidth: 20, maxWidth: 200, minHeight: 0, maxHeight: Infinity };
    expect(domButton.measure({ fullWidth: true, children: 'Go' }, offered, env).width).toBe(200);
    expect(domButton.measure({ fullWidth: true, children: 'Go' }, UNBOUNDED, env).width).toBe(36);
  });

  it('hands the target ref the button it draws, over a ref among the props', () => {
    const target = createRef<HTMLButtonElement>();
    const own = createRef<HTMLButtonElement>();
    render(domButton.draw({ children: 'Save', ref: own } as DomButtonState, { ref: target }));
    expect(target.current).toBe(screen.getByRole('button'));
  });

  it('refuses to measure a link button, which the surrounding text sizes', () => {
    expect(() => domButton.measure({ variant: 'link', children: 'More' }, UNBOUNDED, env)).toThrow(/link/);
  });

  it('gives a label that renders nothing no label part', () => {
    for (const children of [null, false, true, '', <>{false}</>, <>{null}{''}</>]) {
      expect(buttonFaceOf({ leadingIcon: '+', children }).label).toBeUndefined();
      render(domButton.draw({ leadingIcon: '+', children }, {}));
      expect(screen.getByRole('button').children).toHaveLength(1);
      cleanup();
    }
  });

  it('gives an empty iterable label no label part, as an empty array has none', () => {
    function* none(): Generator<string> { /* yields nothing */ }
    for (const children of [new Set<string>(), none(), <>{new Set<string>()}</>]) {
      expect(buttonFaceOf({ leadingIcon: '+', children }).label).toBeUndefined();
    }
  });

  it('draws the label it measured from a generator, top-level and nested', () => {
    function* save() { yield 'Sa'; yield 've'; }
    for (const children of [save(), <b>{save()}</b>]) {
      const state: DomButtonState = { children };
      expect(domButton.measure(state, UNBOUNDED, env).width).toBe(48);
      render(domButton.draw(state, {}));
      expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
      render(domButton.draw(state, {}));
      expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(2);
      cleanup();
    }
  });

  it('refuses a style that sizes the button, naming it, and measures one that leaves the box alone', () => {
    const sizing: DomButtonState['style'][] = [
      { width: 160 }, { minHeight: 40 }, { maxInlineSize: '50%' }, { padding: 4 }, { paddingInlineStart: 2 },
      { border: '2px solid' }, { borderTopWidth: 3 }, { fontSize: 20 }, { fontWeight: 700 }, { lineHeight: 2 },
      { letterSpacing: 1 }, { wordSpacing: 1 }, { gap: 2 }, { display: 'block' }, { boxSizing: 'content-box' },
      { writingMode: 'vertical-rl' }, custom({ '--btn-height': '40px' }), custom({ '--btn-padx': '0' }),
    ];
    for (const style of sizing) {
      const [key] = Object.keys(style!);
      expect(() => domButton.measure({ children: 'Save', style }, UNBOUNDED, env)).toThrow(`style.${key}`);
    }
    const plain = domButton.measure({ children: 'Save' }, UNBOUNDED, env);
    for (const style of [{ margin: 8 }, { color: 'red' }, { borderColor: 'red', borderRadius: 4 }, { width: undefined }]) {
      expect(domButton.measure({ children: 'Save', style }, UNBOUNDED, env)).toEqual(plain);
    }
  });

  it('reads a theme token its style sets, as the drawn button does', () => {
    const style = custom({ '--wzl-button-h': '40px', '--wzl-button-pad-x': '20px' });
    expect(domButton.measure({ children: 'Save', style }, UNBOUNDED, env)).toMatchObject({ width: 64, height: 40 });
  });

  it('measures a bold run of the label in its own weight, and takes a label width it is given', () => {
    const bold: MeasureEnv = { ...env, text: (t, font) => ({ width: t.length * ((font.weight ?? 400) >= 600 ? 8 : 6), ascent: 10, descent: 2 }) };
    expect(buttonFaceOf({ children: <>Save <b>all</b></> }).runs).toEqual([{ text: 'Save ' }, { text: 'all', weight: ['bolder'] }]);
    expect(buttonFaceOf({ children: <>Save <b>all</b></> }, () => 'Save all').runs).toBeUndefined();
    expect(domButton.measure({ children: <>Save <b>all</b></> }, UNBOUNDED, bold).width).toBe(5 * 6 + 3 * 8 + 24);
    expect(domButton.measure({ children: 'Save all' }, UNBOUNDED, bold).width).toBe(8 * 6 + 24);
    expect(domButton.measure({ children: 'Save', labelWidth: () => 40 }, UNBOUNDED, bold).width).toBe(40 + 24);
    render(domButton.draw({ children: 'Save', labelWidth: () => 40 }, {}));
    expect(screen.getByRole('button').hasAttribute('labelwidth')).toBe(false);
  });

  it('measures through the shared measure and draws the button', () => {
    expect(domButton.measure({ children: 'Save' }, UNBOUNDED, env)).toMatchObject({ width: 48, height: 28 });
    render(domButton.draw({ children: 'Save' }, {}));
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  });

  it('renders a slot for each part the shared measure lays out, in its order', () => {
    const props = { children: 'Go', leadingIcon: <i />, trailingIcon: <i /> };
    render(domButton.draw(props, {}));
    expect(screen.getByRole('button').children).toHaveLength(domButton.measure(props, UNBOUNDED, env).layout.parts.length);
  });
});

/** A label as a translation component gives it: React renders its text, which its element does not hold. */
function Message({ text }: { text: string }) {
  return <>{text}</>;
}

describe('a label whose text a component renders', () => {
  it('is measured by the text the caller supplies, for a button', () => {
    const supplied = domButton.measure({ children: <Message text="Save" />, labelText: () => 'Save' }, UNBOUNDED, env);
    expect(supplied.width).toBe(domButton.measure({ children: 'Save' }, UNBOUNDED, env).width);
    expect(buttonFaceOf({ children: <Message text="Save" /> }, () => 'Save').label).toBe('Save');
  });

  it('refuses to measure a button whose label holds one and no text is supplied, naming it', () => {
    expect(() => domButton.measure({ children: <b><Message text="Save" /></b> }, UNBOUNDED, env)).toThrow(/<Message>/);
    expect(domButton.measure({ children: <b>Save</b> }, UNBOUNDED, env).width).toBe(48);
  });

  it('is measured by the text the caller supplies, for an item list row', () => {
    const rows = [{ id: 'a', label: <Message text="Alpha" /> }];
    expect(itemListFaceOf({ props: { rows }, labelText: () => 'Alpha' }).rows[0]!.label).toBe('Alpha');
  });
});

describe('domItemList', () => {
  const rows = [{ id: 'a', label: <em>Alpha</em>, leading: <i /> }, { id: 'b', label: 'Be' }];

  it('reads each label by its text, and its slots by the widths given', () => {
    expect(itemListFaceOf({ props: { rows }, slotWidth: () => 12 }).rows).toEqual([
      { id: 'a', label: 'Alpha', leadingWidth: 12, trailingWidth: undefined },
      { id: 'b', label: 'Be', leadingWidth: undefined, trailingWidth: undefined },
    ]);
  });

  it('measures rows a control height tall and draws the list', () => {
    expect(domItemList.measure({ props: { rows } }, UNBOUNDED, env).height).toBe(28 * 2 + 1);
    render(domItemList.draw({ props: { rows, selectionMode: 'single' } }, {}));
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });
});
