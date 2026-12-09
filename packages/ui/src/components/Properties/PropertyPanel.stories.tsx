import type { Meta, StoryObj } from '@weasel-js/forge';
import { useState, type ComponentProps } from 'react';
import { decimal } from '@weasel-js/quantity';
import { EMPHASES, GRADES, STANCES } from '@weasel-js/theme';
import { EffectList, type EffectKind, type EffectListItem } from '@weasel-js/ui/components/EffectList';
import { Subpanel, PropertyField, PropertyList, type PropertyListPack, PropertySpan, PropertyPanel, PropertyRow } from '@weasel-js/ui/components/Properties';
import { Switch } from '@weasel-js/ui/components/Switch';
import { Sequence, valuesSweep } from '@weasel-js/ui/components/Sequence';
import s from './PropertyPanel.stories.module.css';

// Args common to most stories — exposed as controls so the
// title, pack mode, and container width can be tweaked live.
interface DemoArgs {
  title: string;
  pack: PropertyListPack;
  width: number;
}

const meta: Meta<DemoArgs> = {
  title: 'ui/Properties/PropertyPanel',
  argTypes: {
    title: { control: 'text' },
    pack: {
      control: 'inline-radio',
      // A record, so typecheck fails when a packing is added and not offered here.
      options: Object.keys({ 'auto-color': 0, pairs: 0, 'one-up': 0 } satisfies Record<PropertyListPack, 0>),
      description:
        "PropertyList packing. 'auto-color' (default) spans non-color rows full-width; 'pairs' packs every row two-per-row; 'one-up' spans every row full-width, color rows included.",
    },
    width: { control: { type: 'number', min: 200, max: 600, step: 10 } },
  },
  args: {
    title: 'Shape',
    pack: 'auto-color',
    width: 320,
  },
};
export default meta;

type Story = StoryObj<DemoArgs>;

function Demo({ title, pack, width }: DemoArgs) {
  const [opacity, setOpacity] = useState(0.65);
  const [radius, setRadius] = useState(12);
  const [fill, setFill] = useState('#b08adb');
  const [stroke, setStroke] = useState('#1a1428');
  const [label, setLabel] = useState('Untitled');
  const [visible, setVisible] = useState(true);

  return (
    <div style={{ width }}>
      <PropertyPanel title={title}>
        <PropertyList pack={pack}>
          <PropertyField
            kind="number"
            control="slider"
            label="Opacity"
            value={opacity}
            min={0}
            max={1}
            step={0.01}
            onChange={setOpacity}
            display={decimal({ places: 2 })}
          />
          <PropertyField
            kind="number"
            control="slider"
            label="Radius"
            value={radius}
            min={0}
            max={64}
            step={1}
            onChange={setRadius}
            unit="px"
          />
          <PropertyField kind="color" label="Fill" value={fill} onChange={setFill} />
          <PropertyField kind="color" label="Stroke" value={stroke} onChange={setStroke} />
          <PropertyField kind="string" label="Label" value={label} onChange={setLabel} />
          <PropertyField kind="boolean" label="Visible" value={visible} onChange={setVisible} />
        </PropertyList>
      </PropertyPanel>
    </div>
  );
}

export const Default: Story = {
  render: (args) => <Demo {...args} />,
};

export const NoTitle: Story = {
  args: { title: '' },
  render: ({ title, pack, width }) => (
    <div style={{ width }}>
      <PropertyPanel title={title || undefined}>
        <PropertyList pack={pack}>
          <PropertyField kind="number" control="slider" label="Just a slider" value={50} min={0} max={100} onChange={() => {}} />
        </PropertyList>
      </PropertyPanel>
    </div>
  ),
};

function AllRowsDemo({ title, pack, width }: DemoArgs) {
  const [opacity, setOpacity] = useState(0.65);
  const [count, setCount] = useState(8);
  const [fill, setFill] = useState('#b08adb');
  const [stroke, setStroke] = useState('#1a1428');
  const [name, setName] = useState('Untitled');
  const [visible, setVisible] = useState(true);
  const [mode, setMode] = useState<'fill' | 'stroke' | 'both'>('both');
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('center');

  return (
    <div style={{ width }}>
      <PropertyPanel title={title}>
        <PropertyList pack={pack}>
          <PropertyField
            kind="number"
            control="slider"
            label="Opacity"
            value={opacity}
            min={0}
            max={1}
            step={0.01}
            onChange={setOpacity}
            display={decimal({ places: 2 })}
          />
          <PropertyField kind="number" label="Count" value={count} onChange={setCount} min={0} max={100} step={1} />
          <PropertyField kind="color" label="Fill" value={fill} onChange={setFill} />
          <PropertyField kind="color" label="Stroke" value={stroke} onChange={setStroke} />
          <PropertyField kind="string" label="Name" value={name} onChange={setName} />
          <PropertyField
            kind="enum"
            label="Mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'fill', label: 'Fill only' },
              { value: 'stroke', label: 'Stroke only' },
              { value: 'both', label: 'Fill + stroke' },
            ]}
          />
          <PropertyField
            kind="enum"
            control="toggle"
            label="Align"
            value={align}
            onChange={setAlign}
            options={[
              { value: 'left', label: 'L' },
              { value: 'center', label: 'C' },
              { value: 'right', label: 'R' },
            ]}
          />
          <PropertyField kind="boolean" label="Visible" value={visible} onChange={setVisible} />
        </PropertyList>
      </PropertyPanel>
    </div>
  );
}

export const AllRows: Story = {
  tags: ['gallery'],
  args: { title: 'Everything' },
  render: (args) => <AllRowsDemo {...args} />,
};

export const CustomPropertyRow: Story = {
  args: { title: 'Custom row' },
  render: ({ title, pack, width }) => (
    <div style={{ width }}>
      <PropertyPanel title={title}>
        <PropertyList pack={pack}>
          <PropertyRow label="Anything" readout="custom">
            <button type="button">click me</button>
          </PropertyRow>
        </PropertyList>
      </PropertyPanel>
    </div>
  ),
};

export const ListWithoutChrome: Story = {
  // No title — this story explicitly demonstrates rendering without the panel chrome.
  argTypes: { title: { table: { disable: true } } },
  render: ({ pack, width }) => (
    <div style={{ width }}>
      <PropertyList pack={pack}>
        <PropertyField kind="number" control="slider" label="Bare" value={50} min={0} max={100} onChange={() => {}} />
        <PropertyField kind="color" label="Color A" value="#b08adb" onChange={() => {}} />
        <PropertyField kind="color" label="Color B" value="#1a1428" onChange={() => {}} />
      </PropertyList>
    </div>
  ),
};

function StanceRows() {
  const [amount, setAmount] = useState(0.4);
  const [on, setOn] = useState(true);
  return (
    <PropertyList>
      <PropertyField kind="number" control="slider" label="Amount" value={amount} min={0} max={1} step={0.01} onChange={setAmount} />
      <PropertyField kind="boolean" label="Enabled" value={on} onChange={setOn} />
    </PropertyList>
  );
}

type PanelLook = Pick<ComponentProps<typeof PropertyPanel>, 'stance' | 'grade' | 'emphasis' | 'tint'>;

/** One cell of `Stances`: a panel in `look`, or nested in `nestIn`. */
interface StanceCell {
  title: string;
  look: PanelLook;
  nestIn?: PanelLook & { title: string };
}

const STANCE_CELLS: readonly StanceCell[] = [
  { title: 'no stance', look: {} },
  ...STANCES.map((stance) => ({ title: stance, look: { stance } })),
  ...GRADES.map((grade) => ({ title: `grade ${grade}`, look: { grade } })),
  ...EMPHASES.map((emphasis) => ({ title: `emphasis ${emphasis}`, look: { emphasis } })),
  ...[0, 1, 2, 3].map((tint) => ({ title: `clarify, tint ${tint}`, look: { stance: 'clarify' as const, tint } })),
  { title: 'tint 2, no stance', look: { tint: 2 } },
  { title: 'danger', look: { grade: 'danger' }, nestIn: { stance: 'clarify', tint: 4, title: 'danger nested in clarify' } },
  ...STANCES.map((stance) => ({ title: stance, look: { stance }, nestIn: { stance: 'clarify' as const, tint: 4, title: `${stance} nested in clarify` } })),
];

/** No stance and every stance, each grade, high and low emphasis, tints 0–3 on `clarify`, then a panel nested in each stance and a danger one in `clarify`. */
export const Stances: Story = {
  render: () => (
    <Sequence aria-label="Panel stances" sweep={valuesSweep(STANCE_CELLS, (c) => c.nestIn?.title ?? c.title)} caption={false}>
      {({ title, look, nestIn }) => {
        const panel = <PropertyPanel {...look} title={title}><StanceRows /></PropertyPanel>;
        if (!nestIn) return <div className={s.cell}>{panel}</div>;
        const { title: outer, ...around } = nestIn;
        return <div className={s.cell}><PropertyPanel {...around} title={outer}>{panel}</PropertyPanel></div>;
      }}
    </Sequence>
  ),
};

/** `actions` sits on the title row's trailing edge. A `debug` panel is
 *  selectable by default, so the ids below can be dragged over and copied. */
export const HeaderActionsAndSelection: Story = {
  render: function Render() {
    const [unhandled, setUnhandled] = useState(false);
    return (
      <div className={s.column}>
        <PropertyPanel
          stance="debug"
          title="Dispatch · 3"
          actions={<Switch isSelected={unhandled} onChange={setUnhandled}>unhandled</Switch>}
        >
          <PropertyList>
            <PropertyRow label="tool">editor.rect</PropertyRow>
            <PropertyRow label="action">insert</PropertyRow>
            <PropertyRow label="target">node:7f3a2c</PropertyRow>
          </PropertyList>
        </PropertyPanel>
      </div>
    );
  },
};

// ── A sidebar of panels ──────────────────────────────────────────────
// Rebuilt from a speech-balloon editor's side panels: readouts with units and
// alpha, two-per-row bodies, and a subpanel for a shape's own parameters.

function BodyPanel() {
  const [base, setBase] = useState<'rectangle' | 'oval' | 'polygon' | 'cloud'>('rectangle');
  const [width, setWidth] = useState(220);
  const [height, setHeight] = useState(140);
  const [lean, setLean] = useState(0);
  const [textColor, setTextColor] = useState('#e6e7ec');
  const [textAlpha, setTextAlpha] = useState(1);

  return (
    <PropertyPanel title={`Body — ${base}`}>
      <PropertyList>
        <PropertyField
          kind="enum"
          label="Base shape"
          value={base}
          onChange={(v) => setBase(v as typeof base)}
          options={[
            { value: 'rectangle', label: 'rectangle' },
            { value: 'oval', label: 'oval' },
            { value: 'polygon', label: 'polygon' },
            { value: 'cloud', label: 'cloud' },
          ]}
        />
        <PropertyField
          kind="number"
          control="slider"
          label="Width"
          value={width}
          min={60}
          max={500}
          step={2}
          unit="px"
          onChange={setWidth}
        />
        <PropertyField
          kind="number"
          control="slider"
          label="Height"
          value={height}
          min={20}
          max={500}
          step={2}
          unit="px"
          onChange={setHeight}
        />
        <PropertyField
          kind="number"
          control="slider"
          label="Italic lean"
          value={lean}
          min={-25}
          max={25}
          step={0.5}
          unit="°"
          onChange={setLean}
        />
        <PropertyField
          kind="color"
          label="Text color"
          value={textColor}
          onChange={setTextColor}
          alpha={textAlpha}
          onAlphaChange={setTextAlpha}
        />
      </PropertyList>
    </PropertyPanel>
  );
}

// A single tail's editor body — demonstrates pack='pairs' + a Subpanel
// divider for the shape-specific section (e.g. Bubbles parameters).
function TailBody() {
  const [shape, setShape] = useState<'classic' | 'bubbles' | 'lightning' | 'wavy'>('bubbles');
  const [angle, setAngle] = useState(115);
  const [outAngle, setOutAngle] = useState(0);
  const [arc, setArc] = useState(0);
  const [size, setSize] = useState(60);
  const [bubbleDiameter, setBubbleDiameter] = useState(30);
  const [count, setCount] = useState(3);
  const [gap, setGap] = useState(0.15);
  const [radial, setRadial] = useState(0);

  return (
    <PropertyList pack="pairs">
      <PropertyField
        kind="enum"
        label="Shape"
        value={shape}
        onChange={(v) => setShape(v as typeof shape)}
        options={[
          { value: 'classic', label: 'classic' },
          { value: 'bubbles', label: 'bubbles' },
          { value: 'lightning', label: 'lightning' },
          { value: 'wavy', label: 'wavy' },
        ]}
      />
      <PropertyField
        kind="number"
        control="slider"
        label="Angle"
        value={angle}
        min={0}
        max={359}
        unit="°"
        onChange={setAngle}
      />
      <PropertyField
        kind="number"
        control="slider"
        label="Tip angle"
        value={outAngle}
        min={-90}
        max={90}
        unit="°"
        onChange={setOutAngle}
      />
      <PropertyField
        kind="number"
        control="slider"
        label="Bend"
        value={arc}
        min={-1}
        max={1}
        step={0.02}
        display={decimal({ places: 2 })}
        onChange={setArc}
      />
      <PropertyField
        kind="number"
        control="slider"
        label="Length"
        value={size}
        min={8}
        max={220}
        step={0.5}
        unit="px"
        onChange={setSize}
      />
      {shape === 'bubbles' && (
        <Subpanel title="Bubbles">
          <PropertyField
            kind="number"
            control="slider"
            label="Size"
            value={bubbleDiameter}
            min={8}
            max={120}
            unit="px"
            onChange={setBubbleDiameter}
          />
          <PropertyField kind="number" control="slider" label="Count" value={count} min={1} max={8} onChange={setCount} />
          <PropertyField
            kind="number"
            control="slider"
            label="Gap"
            value={gap}
            min={-1}
            max={1}
            step={0.02}
            display={decimal({ places: 2 })}
            onChange={setGap}
          />
          <PropertyField
            kind="number"
            control="slider"
            label="Base distance"
            value={radial}
            min={-60}
            max={60}
            step={0.5}
            unit="px"
            onChange={setRadial}
          />
        </Subpanel>
      )}
    </PropertyList>
  );
}

function StrokePanel() {
  const [width, setWidth] = useState(2);
  const [color, setColor] = useState('#161921');
  const [alpha, setAlpha] = useState(1);
  return (
    <PropertyPanel title="Stroke">
      <PropertyList pack="pairs">
        <PropertyField
          kind="number"
          control="slider"
          label="Width"
          value={width}
          min={0.5}
          max={12}
          step={0.5}
          unit="px"
          display={decimal({ places: 1 })}
          onChange={setWidth}
        />
        <PropertyField
          kind="color"
          label="Color"
          value={color}
          onChange={setColor}
          alpha={alpha}
          onAlphaChange={setAlpha}
        />
      </PropertyList>
    </PropertyPanel>
  );
}

function ShadowPanel() {
  const [dx, setDx] = useState(4);
  const [dy, setDy] = useState(8);
  const [blur, setBlur] = useState(10);
  const [opacity, setOpacity] = useState(0.4);
  const [enabled, setEnabled] = useState(true);
  return (
    <PropertyPanel title="Shadow">
      <PropertyList pack="pairs">
        <PropertySpan>
          <PropertyField kind="boolean" label="Enabled" value={enabled} onChange={setEnabled} />
        </PropertySpan>
        <PropertyField
          kind="number"
          control="slider"
          label="Offset X"
          value={dx}
          min={-20}
          max={20}
          step={0.5}
          unit="px"
          display={decimal({ places: 1 })}
          onChange={setDx}
        />
        <PropertyField
          kind="number"
          control="slider"
          label="Offset Y"
          value={dy}
          min={-20}
          max={20}
          step={0.5}
          unit="px"
          display={decimal({ places: 1 })}
          onChange={setDy}
        />
        <PropertyField
          kind="number"
          control="slider"
          label="Blur"
          value={blur}
          min={0}
          max={30}
          step={0.5}
          unit="px"
          display={decimal({ places: 1 })}
          onChange={setBlur}
        />
        <PropertyField
          kind="number"
          control="slider"
          label="Opacity"
          value={opacity}
          min={0}
          max={1}
          step={0.05}
          display={decimal({ places: 2 })}
          onChange={setOpacity}
        />
      </PropertyList>
    </PropertyPanel>
  );
}

/** Panels stacked as an editor's sidebar: units on the readouts, a color with
 *  alpha, `pack="pairs"` bodies, and a checkbox spanning a paired grid. */
export const Sidebar: Story = {
  render: () => (
    <div className={s.sidebar}>
      <BodyPanel />
      <StrokePanel />
      <ShadowPanel />
    </div>
  ),
};

const TAIL_KINDS: Record<string, EffectKind> = {
  classic: { label: 'Classic', color: 0 },
  bubbles: { label: 'Bubbles', color: 1 },
  wavy: { label: 'Wavy', color: 2 },
};

/**
 * A panel of like items, each a card that reorders, opens and goes away: an
 * `EffectList` inside the panel. Each tail's kind takes the next tint of the theme's
 * list, which colors its edge and number and every control inside it, and its
 * number is its handle. The open card's body pairs its rows and gives the shape's own
 * parameters a `Subpanel`.
 */
export const TintList: Story = {
  render: () => {
    function Tails() {
      const [tails, setTails] = useState<EffectListItem[]>([
        { id: '1', kind: 'classic', name: 'classic', on: true },
        { id: '2', kind: 'bubbles', name: 'bubbles', on: true },
        { id: '3', kind: 'wavy', name: 'wavy', on: true },
      ]);
      const [open, setOpen] = useState<string | null>('1');
      return (
        <PropertyPanel title="Tails">
          <EffectList
            aria-label="Tails"
            items={tails}
            kinds={TAIL_KINDS}
            onChange={setTails}
            selected={open}
            onSelectionChange={setOpen}
            renderBody={() => <TailBody />}
          />
        </PropertyPanel>
      );
    }
    return (
      <div className={s.wide}>
        <Tails />
      </div>
    );
  },
};
