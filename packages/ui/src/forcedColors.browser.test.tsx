import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import { ColorField } from '@weasel-js/ui/components/ColorField';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import { Input } from '@weasel-js/ui/components/Input';
import { ItemList } from '@weasel-js/ui/components/ItemList';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { Along } from '@weasel-js/ui/components/Along';
import { Radio, RadioGroup } from '@weasel-js/ui/components/RadioGroup';
import { Switch } from '@weasel-js/ui/components/Switch';
import { Tab, TabList, TabPanel, Tabs } from '@weasel-js/ui/components/Tabs';
import { Tree } from '@weasel-js/ui/components/Tree';

// Windows high contrast: the browser repaints backgrounds as Canvas and drops box-shadows, so a
// state or a focus ring drawn only with those is gone.

beforeAll(() => commands.forcedColors('active'));
afterAll(() => commands.forcedColors('none'));
afterEach(cleanup);

const bg = (el: Element, pseudo?: string) => getComputedStyle(el, pseudo).backgroundColor;
const part = (root: Element, name: string) => root.querySelector(`[class*='${name}']`)!;

/** The color forced colors repaint every author background as. */
function canvas(): string {
  const probe = document.body.appendChild(document.createElement('div'));
  probe.setAttribute('style', 'background: red');
  const color = bg(probe);
  probe.remove();
  return color;
}

/** A system color as forced colors leave it, on an element that opts out. */
function system(color: string): string {
  const probe = document.body.appendChild(document.createElement('div'));
  probe.setAttribute('style', `forced-color-adjust: none; background: ${color}`);
  const out = bg(probe);
  probe.remove();
  return out;
}

/** Whether the element shows a ring of its own while focused. */
function ringed(el: Element): boolean {
  const s = getComputedStyle(el);
  return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0;
}

test('the emulation is on', () => {
  expect(matchMedia('(forced-colors: active)').matches).toBe(true);
});

describe('a chosen control still reads as chosen', () => {
  test('a checked checkbox draws its mark apart from its box', () => {
    render(<Checkbox defaultSelected>on</Checkbox>);
    const box = screen.getByRole('checkbox');
    expect(bg(box, '::before')).not.toBe(bg(box));
  });

  test('a switch draws its thumb apart from its track, on and off', () => {
    render(<><Switch defaultSelected>on</Switch><Switch>off</Switch></>);
    for (const sw of screen.getAllByRole('switch')) {
      const label = sw.closest('label')!;
      expect(bg(part(label, 'thumb'))).not.toBe(bg(part(label, 'track')));
      // The off track keeps its alpha under forced colors, so its thumb must stand apart from the page too.
      if (!(sw as HTMLInputElement).checked) expect(bg(part(label, 'thumb'))).not.toBe(canvas());
    }
  });

  test('a mixed switch paints its track in a system color, selected or not', () => {
    render(<><Switch indeterminate>a</Switch><Switch indeterminate defaultSelected>b</Switch></>);
    for (const sw of screen.getAllByRole('checkbox')) {
      const label = sw.closest('label')!;
      expect(bg(part(label, 'track'))).toBe(canvas());
      expect(bg(part(label, 'thumb'))).not.toBe(canvas());
    }
  });

  test('a chosen radio draws its dot apart from its ring', () => {
    render(<RadioGroup aria-label="g" defaultValue="a"><Radio value="a">a</Radio><Radio value="b">b</Radio></RadioGroup>);
    const label = screen.getByRole('radio', { name: 'a' }).closest('label')!;
    const dot = part(label, 'dot');
    expect(bg(dot, '::after')).not.toBe(bg(dot));
  });

  test('the selected tab keeps its indicator', () => {
    render(
      <Tabs><TabList aria-label="t"><Tab id="a">A</Tab><Tab id="b">B</Tab></TabList><TabPanel id="a">x</TabPanel><TabPanel id="b">y</TabPanel></Tabs>,
    );
    const tab = screen.getByRole('tab', { name: 'A' });
    expect(bg(tab, '::after')).not.toBe(canvas());
  });

  test('a curved tab list strokes its selection marker in Highlight', async () => {
    render(
      <div style={{ position: 'relative', width: 320, height: 320 }}>
        <Along arc={{ at: 0, span: '120deg', inset: 24 }}>
          <Tabs><TabList aria-label="t"><Tab id="a">A</Tab><Tab id="b">B</Tab></TabList><TabPanel id="a">x</TabPanel><TabPanel id="b">y</TabPanel></Tabs>
        </Along>
      </div>,
    );
    const marker = await vi.waitFor(() => {
      const found = document.querySelector('[data-tab-marker]');
      if (!found) throw new Error('the marker is not drawn yet');
      return found;
    });
    const probe = document.body.appendChild(document.createElement('div'));
    probe.setAttribute('style', 'forced-color-adjust: none; color: Highlight');
    expect(getComputedStyle(marker).stroke).toBe(getComputedStyle(probe).color);
    probe.remove();
    expect(getComputedStyle(marker).stroke).not.toBe(getComputedStyle(document.querySelector('[data-tab-rule]')!).stroke);
  });

  test('a selected segment fills apart from the others', () => {
    render(
      <SegmentedBar
        mode="each"
        aria-label="Bar"
        items={['a', 'b'].map((v, i) => ({ value: v, label: v, selected: i === 0, onChange: () => {} }))}
      />,
    );
    const [on, off] = screen.getAllByRole('button');
    expect(bg(on!)).not.toBe(bg(off!));
    expect(bg(on!)).not.toBe(canvas());
  });

  test('a curved bar strokes its on segment in Highlight and outlines its mixed one', () => {
    render(
      <div style={{ position: 'relative', width: 320, height: 320 }}>
        <Along arc={{ at: 0, span: '120deg', inset: 24 }}>
          <SegmentedBar mode="multiple" aria-label="Curved" items={['a', 'b', 'c'].map((v) => ({ value: v, label: v }))}
            value={['a']} mixedValues={['b']} onChange={() => {}} />
        </Along>
      </div>,
    );
    const group = screen.getByRole('group', { name: 'Curved' });
    const lit = group.querySelector('[data-lit="on"]')!;
    const probe = document.body.appendChild(document.createElement('div'));
    probe.setAttribute('style', 'forced-color-adjust: none; color: Highlight');
    expect(getComputedStyle(lit).stroke).toBe(getComputedStyle(probe).color);
    probe.remove();
    const [on, mixed, off] = screen.getAllByRole('button');
    expect(getComputedStyle(on!).color).not.toBe(getComputedStyle(off!).color);
    expect(ringed(mixed!)).toBe(true);
    expect(ringed(off!)).toBe(false);
  });
});

describe('a focused mixed segment changes its ring and stays marked mixed', () => {
  test.each([['straight', false], ['curved', true]] as const)('on a %s bar', async (_, curved) => {
    const bar = (
      <SegmentedBar mode="multiple" aria-label="Mixed" items={['a', 'b'].map((v) => ({ value: v, label: v }))}
        value={[]} mixedValues={['a']} onChange={() => {}} />
    );
    render(curved
      ? <div style={{ position: 'relative', width: 320, height: 320 }}><Along arc={{ at: 0, span: '120deg', inset: 24 }}>{bar}</Along></div>
      : bar);
    const mixed = screen.getAllByRole('button')[0]!;
    const rest = getComputedStyle(mixed);
    const before = [rest.outlineStyle, rest.outlineWidth, rest.outlineColor].join(' ');
    expect(rest.outlineStyle).toBe('dashed');
    await userEvent.keyboard('{Tab}');
    expect(document.activeElement).toBe(mixed);
    const now = getComputedStyle(mixed);
    expect(now.outlineStyle).toBe('dashed');
    expect([now.outlineStyle, now.outlineWidth, now.outlineColor].join(' ')).not.toBe(before);
  });
});

describe('a chosen row still reads as chosen', () => {
  test('the selected row of a tree', () => {
    render(<Tree aria-label="T" selectionMode="single" defaultSelectedIds={['a']} nodes={[{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]} />);
    const row = (name: string) => screen.getByRole('treeitem', { name }).firstElementChild as Element;
    expect(bg(row('A'))).not.toBe(canvas());
  });

  test.each([['current', { current: true }], ['muted', { muted: true }], ['disabled', { disabled: true }]])(
    'a selected tree row that is also %s keeps the system text color for its fill, its fold mark included', (_, flag) => {
      const nodes = [{ id: 'a', label: 'A', children: [], ...flag }, { id: 'b', label: 'B', controls: <button type="button">Go</button> }];
      const { rerender } = render(<Tree aria-label="T" selectionMode="single" selectedIds={['a']} nodes={nodes.slice(0, 1)} />);
      const probe = document.body.appendChild(document.createElement('div'));
      probe.setAttribute('style', 'forced-color-adjust: none; color: HighlightText');
      const expected = getComputedStyle(probe).color;
      probe.remove();
      const check = () => {
        expect(getComputedStyle(screen.getByText('A')).color).toBe(expected);
        expect(getComputedStyle(document.querySelector('[data-tree-twisty]')!).color).toBe(expected);
      };
      check();
      // With controls beside it, the same row is drawn as a treegrid's.
      rerender(<Tree aria-label="T" selectionMode="single" selectedIds={['a']} nodes={nodes} />);
      check();
    });

  test('the selected row of an item list', () => {
    render(<ItemList selectionMode="single" rows={[{ id: 'a', label: 'A', selected: true }, { id: 'b', label: 'B' }]} containerProps={{ 'aria-label': 'Items' }} />);
    const row = (name: string) => screen.getByRole('option', { name });
    expect(bg(row('A'))).not.toBe(canvas());
  });

  test('a disabled selected item keeps the system text color for its fill', () => {
    render(
      <ItemList disabled selectionMode="single" rows={[{ id: 'a', label: 'A', selected: true, muted: true }]} />,
    );
    const label = screen.getByText('A');
    const probe = document.body.appendChild(document.createElement('div'));
    probe.setAttribute('style', 'forced-color-adjust: none; color: HighlightText');
    const expected = getComputedStyle(probe).color;
    probe.remove();
    expect(getComputedStyle(label).color).toBe(expected);
  });
});

describe('a list keeps its marks', () => {
  test('a fixed, unlabeled cut of an item list draws its line', () => {
    render(<ItemList rows={[{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]} cuts={['b']} />);
    expect(bg(part(screen.getByRole('separator'), 'line'))).not.toBe(canvas());
  });

  test('the drop seam of an item list', () => {
    render(<ItemList rows={[{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]} dropIndex={1} />);
    const row = screen.getByText('B').closest('[data-drop]')!;
    expect(bg(row, '::before')).not.toBe(canvas());
  });
});

/** The ring's color while the element is focused from the keyboard, and the system's color of that name. */
function ringAndSystem(el: Element, name: string): [string, string] {
  const probe = document.body.appendChild(document.createElement('div'));
  probe.setAttribute('style', `forced-color-adjust: none; color: ${name}`);
  const system = getComputedStyle(probe).color;
  probe.remove();
  return [getComputedStyle(el).outlineColor, system];
}

describe('a focused control that opts out of forced colors rings itself in a system color', () => {
  test.each([['checked', { defaultSelected: true }], ['mixed', { indeterminate: true }]])('a %s checkbox', async (_, state) => {
    render(<Checkbox {...state}>c</Checkbox>);
    await userEvent.keyboard('{Tab}');
    const box = screen.getByRole('checkbox');
    expect(ringed(box)).toBe(true);
    const [ring, system] = ringAndSystem(box, 'CanvasText');
    expect(ring).toBe(system);
  });

  test('a selected row and segment, in the color of its text', async () => {
    render(
      <>
        <Tree aria-label="T" selectionMode="single" defaultSelectedIds={['a']} nodes={[{ id: 'a', label: 'A' }]} />
        <ItemList selectionMode="single" rows={[{ id: 'a', label: 'B', selected: true }]} containerProps={{ 'aria-label': 'Items' }} />
        <SegmentedBar mode="each" aria-label="Bar" items={[{ value: 'c', label: 'C', selected: true, onChange: () => {} }]} />
      </>,
    );
    const rings: Array<[string, () => Element]> = [
      ['tree', () => screen.getByRole('treeitem').firstElementChild!],
      ['item list', () => screen.getByRole('option')],
      ['segment', () => screen.getByRole('button', { name: 'C' })],
    ];
    for (const [name, at] of rings) {
      await userEvent.keyboard('{Tab}');
      expect(ringed(at()), name).toBe(true);
      const [ring, system] = ringAndSystem(at(), 'HighlightText');
      expect(ring, name).toBe(system);
    }
  });
});

describe('a focused control shows a ring forced colors keep', () => {
  test('checkbox, switch, radio, tab, tab panel and text field', async () => {
    render(
      <>
        <Checkbox>c</Checkbox>
        <Switch>s</Switch>
        <RadioGroup aria-label="g"><Radio value="a">r</Radio></RadioGroup>
        <Tabs><TabList aria-label="t"><Tab id="a">A</Tab></TabList><TabPanel id="a">x</TabPanel></Tabs>
        <Input label="i" />
      </>,
    );
    const rings: Array<[string, () => Element]> = [
      ['checkbox', () => screen.getByRole('checkbox')],
      ['switch', () => part(screen.getByRole('switch').closest('label')!, 'track')],
      ['radio', () => part(screen.getByRole('radio').closest('label')!, 'dot')],
      ['tab', () => screen.getByRole('tab')],
      ['tab panel', () => screen.getByRole('tabpanel')],
      ['text field', () => part(screen.getByRole('textbox').closest('[class*=field]')!, 'frame')],
    ];
    for (const [name, ring] of rings) {
      await userEvent.keyboard('{Tab}');
      expect(ringed(ring()), name).toBe(true);
    }
  });
});

describe('a range keeps its track, its fill and its marks', () => {
  const range = (props: { fill?: boolean; marks?: number[]; disabled?: boolean }) => {
    render(<InlineRange aria-label="Width" value={40} {...props} {...(props.disabled ? { disabledReason: 'Locked' } : {})} onChange={() => {}} />);
    return screen.getByRole('slider');
  };
  const image = (el: Element) => getComputedStyle(el).backgroundImage;

  test('a filled range paints its fill in Highlight and the rest of its track apart from the page', () => {
    const paint = image(range({}));
    expect(paint).toContain(system('Highlight'));
    expect(paint).toContain(system('CanvasText'));
  });

  test('a filled range cuts its marks into the track in Canvas', () => {
    expect(image(range({ marks: [0.5] }))).toContain(system('Canvas'));
  });

  test('an unfilled range paints its track apart from the page, and its marks in Highlight', () => {
    const el = range({ fill: false, marks: [0.5] });
    expect(getComputedStyle(el).getPropertyValue('--wzl-range-track-bg').trim()).toBe('CanvasText');
    expect(image(el)).toContain(system('Highlight'));
  });

  test('a disabled range draws its fill in GrayText', () => {
    expect(image(range({ disabled: true }))).toContain(system('GrayText'));
  });

  test('a focused range rings itself apart from the page', async () => {
    const el = range({});
    await userEvent.tab();
    expect(el).toHaveFocus();
    expect(getComputedStyle(el).outlineColor).toBe(system('CanvasText'));
  });
});

test.each([{ mixed: true }, { unset: true }])('keeps the placeholder color checker visible in forced colors (%o)', (state) => {
  const { container } = render(<ColorField value="#ffffff" onChange={() => {}} {...state} />);
  const checker = getComputedStyle(part(container, 'chip'), '::after');
  expect(checker.forcedColorAdjust).toBe('none');
  expect(checker.backgroundImage).toContain('repeating-conic-gradient');
});
