import { useEffect, useRef, useState } from 'react';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { SceneCanvas, useScene } from '@weasel-js/core';
import { ItemList } from '@weasel-js/ui/components/ItemList';
import type { HudListRow, ListWidget as HudListWidget } from '@weasel-js/hud';
import { useHud, useHudContribution } from '@weasel-js/hud/react';
import s from '../widgets.stories.module.css';

interface ListWidgetArgs {
  selectionMode: 'none' | 'single' | 'multiple';
  rowCount: number;
  width: number;
  /** Split the rows with a cut that drags, keys, and may sit below the last row. */
  cuts: boolean;
}

const LABELS = ['Background', 'Sketch', 'Ink', 'Highlights', 'Shadows', 'Notes', 'Grid', 'Guides'];

/** A HUD list beside the DOM `ItemList` it shares one measure with, both on the same rows. Tab into the canvas,
 *  move with the arrows or by typing, pick with Enter or a press. */
function ListWidget({ selectionMode, rowCount, width, cuts: withCuts }: ListWidgetArgs) {
  const hud = useHud();
  const entry = useHudContribution(hud);
  const scene = useScene<{ id: string }>({ items: [] });
  const [current, setCurrent] = useState<readonly string[]>(['b']);
  const activate = (id: string) => {
    setCurrent((selected) => selectionMode === 'multiple'
      ? (selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id])
      : [id]);
  };
  const [cuts, setCuts] = useState<string[]>(['c']);
  const cutProps = withCuts ? { cuts, onCutsChange: setCuts, minGroup: 0, cutLabel: () => 'shown above' } : {};
  const rows = LABELS.slice(0, rowCount).map((label, i): HudListRow => {
    const id = String.fromCharCode(97 + i);
    return { id, label, selected: selectionMode === 'multiple' ? current.includes(id) : id === current.at(-1), ...(i === 0 ? { swatch: '#3b82f6' } : {}) };
  });
  const select = selectionMode === 'none' ? undefined : selectionMode;

  const list = useRef<HudListWidget | null>(null);
  useEffect(() => {
    const w = hud.list({
      id: 'layers', x: 16, y: 16, width, rows, selectionMode: select, accessibleName: 'Layers', onActivate: activate, ...cutProps,
    });
    list.current = w;
    return () => { w.dispose(); list.current = null; };
    // Created once per shape; the rows follow below without costing the widget its focus.
  }, [hud, width, select, withCuts]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { list.current?.setRows(rows); });
  useEffect(() => { if (withCuts) list.current?.setCuts(cuts); }, [withCuts, cuts]);

  return (
    <div className={s.pair}>
      <SceneCanvas scene={scene} width={width + 32} height={320} ambient={[entry]} aria-label="HUD list" />
      <div className={s.dom} style={{ width }}>
        <ItemList
          rows={rows.map(({ swatch, ...r }) => (swatch ? { ...r, leading: <span className={s.swatch} /> } : r))}
          selectionMode={select}
          onAction={activate}
          containerProps={{ 'aria-label': 'Layers (DOM)' }}
          {...cutProps}
        />
      </div>
    </div>
  );
}

const meta: Meta<typeof ListWidget> = {
  title: 'hud/ListWidget',
  component: ListWidget,
  args: { selectionMode: 'single', rowCount: 5, width: 200, cuts: false },
  argTypes: {
    selectionMode: { control: 'inline-radio', options: ['none', 'single', 'multiple'] },
    rowCount: { control: { type: 'range', min: 0, max: LABELS.length, step: 1 } },
    width: { control: { type: 'range', min: 120, max: 320, step: 10 } },
  },
};
export default meta;
type Story = StoryObj<typeof ListWidget>;

export const Selectable: Story = {};
export const Plain: Story = { args: { selectionMode: 'none' } };
export const Empty: Story = { args: { rowCount: 0 } };
/** A cut splits both lists from one model: drag its bar, or Tab to it and move it with Up and Down, Home and End
 *  (below the last row too, since `minGroup` is 0), and Delete it; Mod+Enter on a row cuts above it. */
export const Cuts: Story = { args: { cuts: true } };
