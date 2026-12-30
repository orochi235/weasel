import type { Meta, StoryObj } from '@weasel-js/forge';
import { expect } from '@weasel-js/forge/play';
import { useState } from 'react';
import { Select, SelectItem, SelectSection, type SelectProps } from '@weasel-js/ui/components/Select';
import st from './Select.stories.module.css';

const meta: Meta<typeof Select> = {
  title: 'ui/Select',
  component: Select,
};
export default meta;

/** A story's args less its rows, which each story gives one way or the other: a component takes `options` or
 *  `children`, never both, and args typed for either would carry the other. */
function shared<P extends { options?: unknown; children?: unknown }>({ options: _options, children: _children, ...rest }: P): Omit<P, 'options' | 'children'> {
  return rest;
}

type Story = StoryObj<typeof Select>;

const COLORS = [
  { value: 'r', label: 'Red' },
  { value: 'g', label: 'Green' },
  { value: 'b', label: 'Blue' },
];

export const OptionsArray: Story = {
  args: { label: 'Color', options: COLORS, placeholder: 'Pick one' },
};

export const ExplicitChildren: Story = {
  args: { label: 'Color', defaultSelectedKey: 'g' },
  render: (args) => (
    <Select {...shared(args)}>
      <SelectItem id="r">Red</SelectItem>
      <SelectItem id="g">Green</SelectItem>
      <SelectItem id="b" disabled>Blue (unavailable)</SelectItem>
    </Select>
  ),
  // The trigger needs `overflow: hidden` for its ellipsis, which turns the line
  // box into a clip: a line-height under the font's own leading cuts the
  // ascenders and descenders off "Green". jsdom resolves neither of them, so
  // this has to run in a browser.
  play: async ({ canvasElement }) => {
    const value = canvasElement.querySelector('button > span');
    if (!value) throw new Error('no trigger value');
    expect(value.scrollHeight).toBe(value.clientHeight);
  },
};

/** The two rows differ only in `width`. `fit` takes what its widest option —
 *  "Vermilion" — needs and leaves the rest of the row to its neighbors; the
 *  default `fill` swallows the slack and squeezes them to min-content. */
export const FitWidth: Story = {
  render: (args) => (
    <div className={st.stackWide}>
      <div className={st.row}>
        <button type="button">Add trial</button>
        <Select {...shared(args)}
          aria-label="Fits its options"
          width="fit"
          placeholder="Pick one"
          options={[...COLORS, { value: 'v', label: 'Vermilion' }]}
        />
        <span>tail</span>
      </div>
      <div className={st.row}>
        <button type="button">Add trial</button>
        <Select {...shared(args)}
          aria-label="Fills the row"
          placeholder="Pick one"
          options={[...COLORS, { value: 'v', label: 'Vermilion' }]}
        />
        <span>tail</span>
      </div>
    </div>
  ),
};

/**
 * `orientation='row'` sets the label beside the trigger. Filling, the trigger
 * takes the rest of the row; fitted, the pair sits at its own width. A
 * description drops to a line of its own.
 */
export const LabelBeside: Story = {
  render: (args) => (
    <div className={st.column320}>
      <Select {...shared(args)} label="Bundle" orientation="row" defaultSelectedKey="g" options={COLORS} />
      <Select {...shared(args)} label="Bundle" orientation="row" width="fit" defaultSelectedKey="g" options={COLORS} />
      <Select {...shared(args)}
        label="Bundle"
        orientation="row"
        description="Filters the tree to one bundle's members."
        defaultSelectedKey="g"
        options={COLORS}
      />
    </div>
  ),
};

/** Rows that are links: a click follows one, and a cmd- or shift-click opens it in a new tab or window. */
export const Links: Story = {
  render: (args) => (
    <Select {...shared(args)}
      aria-label="Project"
      variant="bare"
      width="fit"
      popup="below"
      selectedKey="draw"
      options={[
        { value: 'draw', label: 'Draw', href: '#draw' },
        { value: 'chart', label: 'Chart', href: '#chart' },
        { value: 'site', label: 'Site', href: '#site' },
      ]}
    />
  ),
};

/** Titled sections, from `options` entries with their own `title` and
 *  `options`, or from `<SelectSection>` in the children form. */
export const Sections: Story = {
  render: (args) => (
    <div className={st.column240}>
      <Select {...shared(args)}
        label="Font"
        defaultSelectedKey="inter"
        options={[
          { value: 'system', label: 'System' },
          { title: 'Sans', options: [{ value: 'inter', label: 'Inter' }, { value: 'helvetica', label: 'Helvetica' }] },
          { title: 'Serif', options: [{ value: 'garamond', label: 'Garamond' }, { value: 'charter', label: 'Charter' }] },
        ]}
      />
      <Select {...shared(args)} label="Blend" defaultSelectedKey="multiply">
        <SelectSection title="Darken">
          <SelectItem id="darken">Darken</SelectItem>
          <SelectItem id="multiply">Multiply</SelectItem>
        </SelectSection>
        <SelectSection title="Lighten">
          <SelectItem id="lighten">Lighten</SelectItem>
          <SelectItem id="screen">Screen</SelectItem>
        </SelectSection>
      </Select>
    </div>
  ),
};

export const Disabled: Story = {
  args: { label: 'Color', options: COLORS, defaultSelectedKey: 'r', disabled: true },
};

export const Controlled: Story = {
  render: (args) => {
    const [v, setV] = useState<string>('r');
    return (
      <Select<string>
        {...shared(args as Extract<SelectProps, { options: unknown }>)}
        label={`Color (= ${v})`}
        options={COLORS}
        selectedKey={v}
        onSelectionChange={(next) => next !== null && setV(next)}
      />
    );
  },
};

/**
 * A select set in a row of other chrome. `variant='bare'` drops the box and,
 * with it, the caret: 10px of caret is a tenth of a value this narrow, and the
 * value carries the affordance itself — dotted at rest, solid under the
 * pointer. The second row right-aligns its value, which the list follows.
 */
export const InARow: Story = {
  render: (args) => (
    <div className={st.stackNarrow}>
      <div className={st.row}>
        <span>Wave</span>
        <Select {...shared(args)} aria-label="Wave" variant="bare" defaultSelectedKey="g" options={COLORS} />
      </div>
      <div
        className={st.rowEnd}
      >
        <span>Wave</span>
        <Select {...shared(args)} aria-label="Wave, right-aligned" variant="bare" defaultSelectedKey="g" options={COLORS} />
      </div>
    </div>
  ),
};

/**
 * Where the list lands. `over` (the default) puts the selected row on the
 * trigger, so choosing what is already chosen moves nothing; `below` hangs the
 * list under the trigger and takes its width.
 */
export const PopupPlacement: Story = {
  render: (args) => (
    <div className={st.pair}>
      <Select {...shared(args)} label="Over (default)" options={COLORS} defaultSelectedKey="g" />
      <Select {...shared(args)} label="Below" popup="below" options={COLORS} defaultSelectedKey="g" />
    </div>
  ),
};

/** `shortcut` hovers as `Name (⌘K)`; `tooltip` replaces that text with a
 *  longer hint for a trigger whose value alone doesn't say what it sets. */
export const Tooltips: Story = {
  render: (args) => (
    <div className={st.pair}>
      <Select {...shared(args)} aria-label="Color" shortcut="⌘K" width="fit" options={COLORS} defaultSelectedKey="g" />
      <Select {...shared(args)}
        aria-label="Color"
        tooltip="Channel the curve edits"
        width="fit"
        options={COLORS}
        defaultSelectedKey="b"
      />
    </div>
  ),
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((m) => ({
  value: m,
  label: m,
}));

/** A select in a toolbar along the window's top edge, set to a late option.
 *  Laying that row over the trigger would push the rows above it past the
 *  edge, so the list stops at the edge instead. */
export const AtTheTopEdge: Story = {
  // The premise is the window's edge: in the workshop document the list clamps to the page, not the trial.
  parameters: { forge: { isolate: 'asserts placement against the window edge' } },
  render: (args) => (
    <div className={st.topEdge}>
      <Select {...shared(args)} aria-label="Month" width="fit" options={MONTHS} defaultSelectedKey="Nov" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const trigger = canvasElement.querySelector('button');
    if (!trigger) throw new Error('no trigger');
    trigger.focus();
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    let popover: Element | null = null;
    for (let i = 0; i < 40 && !popover?.querySelector('[data-selected]'); i++) {
      await new Promise((r) => requestAnimationFrame(r));
      popover = trigger.ownerDocument.querySelector('[data-weasel-overlay][role="dialog"], [data-weasel-overlay]');
    }
    if (!popover) throw new Error('list never opened');
    if (!popover.querySelector('[data-selected]')) throw new Error('the list opened with no selected row to land at the edge');
    for (let i = 0; i < 5; i++) await new Promise((r) => requestAnimationFrame(r));
    expect(popover.getBoundingClientRect().top).toBeGreaterThanOrEqual(12);
  },
};
