import { useMemo } from 'react';
import { asNodeId, type FeaturePreset, type Scene } from '@weasel-js/core';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { expect, within } from '@weasel-js/forge/play';
import { ID, createFirstScene } from './document';
import type { StoatData } from './drawBox';
import type { StoatLayer } from './Stoat';
import { Inspector } from './Inspector';
import { stoatPreset } from './preset';
import './Inspector.stories.css';

// --8<-- [start:inspector-args]
/** What a story sets: which of the first document's nodes are selected, and the fill Start is given. */
interface InspectorArgs {
  /** The selected nodes' ids, as the first document names them. */
  selected: readonly string[];
  /** Start's fill color, written into the document before the inspector reads it. */
  startFill: string;
}

/** Start's own fill in the first document, and Work's. */
const START_FILL = '#9ecae1';
const WORK_FILL = '#a1d99b';
/** Stoat's preset, which names the property schema the inspector draws for a box, as it does on Stoat's canvases. */
const FEATURES: readonly FeaturePreset[] = [stoatPreset];

/** The first document, with Start's fill set to `startFill`: one write, outside history, as the document's own are. */
function documentWith(startFill: string): Scene<StoatData, StoatLayer> {
  const scene = createFirstScene();
  const start = scene.get(ID.start)?.data;
  if (start?.role === 'box') {
    const data = { ...start, fill: { paint: { color: startFill } } };
    scene.untracked(() => scene.batch('Story', () => scene.update(ID.start, { data })));
  }
  return scene;
}

/** The inspector alone, over a document of its own, made again when the fill changes. */
function InspectorStory({ selected, startFill }: InspectorArgs) {
  const scene = useMemo(() => documentWith(startFill), [startFill]);
  const selection = { current: selected.map((id) => asNodeId(id)) };
  return (
    <div className="stoat-story">
      <Inspector scene={scene} selection={selection} features={FEATURES} />
    </div>
  );
}
// --8<-- [end:inspector-args]

// --8<-- [start:meta]
const meta: Meta<typeof InspectorStory> = {
  title: 'boxes/Inspector',
  component: InspectorStory,
  args: { startFill: START_FILL },
  argTypes: {
    // A list of ids has no control to draw it, so each story fixes its own.
    selected: { control: false },
    startFill: { control: 'color', name: "Start's fill" },
  },
};
export default meta;
// --8<-- [end:meta]

// --8<-- [start:stories]
type Story = StoryObj<typeof InspectorStory>;

/** With nothing selected, each half of the inspector says so. */
export const NothingSelected: Story = {
  args: { selected: [] },
  play: ({ canvasElement }) => {
    const story = within(canvasElement);
    expect(story.getByText('Nothing selected')).toBeTruthy();
    expect(story.getByText('No box selected')).toBeTruthy();
    expect(story.queryByLabelText('X')).toBeNull();
  },
};

/** Start alone: its place in its page's frame, and its paints. */
export const OneBox: Story = {
  args: { selected: [ID.start] },
  play: ({ canvasElement }) => {
    const story = within(canvasElement);
    expect((story.getByLabelText('X') as HTMLInputElement).value).toBe('40');
    expect((story.getByLabelText('Y') as HTMLInputElement).value).toBe('40');
    const style = within(story.getByRole('group', { name: 'Style' }));
    expect(style.getByRole('button', { name: 'Fill' }).textContent).not.toContain('Mixed');
  },
};

/** Start and Work, Start given Work's fill: the paint they share shows once, and what differs reads Mixed. */
export const MixedSelection: Story = {
  args: { selected: [ID.start, ID.work], startFill: WORK_FILL },
  play: ({ canvasElement }) => {
    const story = within(canvasElement);
    expect(story.getByText('2 selected')).toBeTruthy();
    const x = story.getByLabelText('X') as HTMLInputElement;
    expect(x.value).toBe('');
    expect(x.placeholder).toBe('Mixed');
    const style = within(story.getByRole('group', { name: 'Style' }));
    expect(style.getByRole('button', { name: 'Fill' }).textContent).not.toContain('Mixed');
    expect(style.getByRole('button', { name: 'Stroke' }).textContent).toContain('Mixed');
  },
};
// --8<-- [end:stories]
