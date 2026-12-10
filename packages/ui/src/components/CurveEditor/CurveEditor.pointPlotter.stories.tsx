import type { Meta, StoryObj } from '@weasel-js/forge';
import { useState } from 'react';
import { CurveEditor, POINT_PLOTTER_PROPS, type ControlPoint } from '@weasel-js/ui/components/CurveEditor';

interface InteractiveProps {
  initial: ControlPoint[];
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  showGrid: boolean;
  gridDivisions: number;
  showAxes: boolean;
  minPoints?: number;
  maxPoints?: number;
  addPointMode: 'click-empty' | 'never';
  width: number;
}

function Interactive(props: InteractiveProps) {
  const [value, setValue] = useState<ControlPoint[]>(props.initial);
  if (props.xMin === props.xMax || props.yMin === props.yMax) {
    return <p role="alert">Each axis needs a max that differs from its min: a range with no span has nowhere to plot.</p>;
  }
  return (
    <CurveEditor
      {...POINT_PLOTTER_PROPS}
      value={value}
      onInput={setValue}
      xRange={[props.xMin, props.xMax]}
      yRange={[props.yMin, props.yMax]}
      grid={props.showGrid ? { divisions: props.gridDivisions } : false}
      axes={props.showAxes ? {} : false}
      minPoints={props.minPoints}
      maxPoints={props.maxPoints}
      addPointMode={props.addPointMode}
      width={props.width}
      height={Math.round(props.width / 2)}
    />
  );
}

const meta: Meta<typeof Interactive> = {
  title: 'ui/CurveEditor',
  component: Interactive,
  argTypes: {
    initial: { control: false },
    xMin: { control: { type: 'number', step: 0.1 } },
    xMax: { control: { type: 'number', step: 0.1 } },
    yMin: { control: { type: 'number', step: 0.1 } },
    yMax: { control: { type: 'number', step: 0.1 } },
    showGrid: { control: 'boolean' },
    gridDivisions: { control: { type: 'number', min: 1, max: 20, step: 1 } },
    showAxes: { control: 'boolean' },
    minPoints: { control: { type: 'number', min: 0, max: 20, step: 1 } },
    maxPoints: { control: { type: 'number', min: 1, max: 50, step: 1 } },
    addPointMode: { control: 'inline-radio', options: ['click-empty', 'never'] },
    width: { control: { type: 'number', min: 100, max: 800, step: 20 } },
  },
};
export default meta;

type Story = StoryObj<typeof Interactive>;

const COMMON: Partial<InteractiveProps> = {
  xMin: 0, xMax: 1, yMin: 0, yMax: 1,
  showGrid: true, gridDivisions: 3, showAxes: true,
  addPointMode: 'click-empty',
  width: 400,
};

export const PointPlotter: Story = {
  args: {
    ...COMMON,
    initial: [
      { x: 0.2, y: 0.3 },
      { x: 0.5, y: 0.6 },
      { x: 0.8, y: 0.2 },
    ],
  },
};

export const PointPlotterBounded: Story = {
  args: {
    ...COMMON,
    initial: [{ x: 0.5, y: 0.5 }],
    minPoints: 1,
    maxPoints: 6,
  },
};

export const PointPlotterEmpty: Story = {
  args: { ...COMMON, initial: [] },
};

export const PointPlotterNoInsert: Story = {
  args: {
    ...COMMON,
    initial: [{ x: 0.25, y: 0.5 }, { x: 0.75, y: 0.5 }],
    addPointMode: 'never',
  },
};

export const PointPlotterCustomRange: Story = {
  args: {
    ...COMMON,
    initial: [{ x: 0, y: 0 }],
    xMin: -5, xMax: 5,
    yMin: -10, yMax: 10,
  },
};
