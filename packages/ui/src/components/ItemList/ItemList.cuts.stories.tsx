import type { Meta, StoryObj } from '@weasel-js/forge';
import { useState } from 'react';
import { useReorderDragList, type ReorderItem } from '@weasel-js/ui';
import { ItemList } from '@weasel-js/ui/components/ItemList';
import s from './ItemList.stories.module.css';

const meta: Meta<typeof ItemList> = {
  title: 'ui/ItemList',
  component: ItemList,
};
export default meta;
type Story = StoryObj<typeof ItemList>;

const TASKS = ['Draft', 'Outline', 'Sketch', 'Ink', 'Color', 'Letter', 'Proof', 'Ship'];
const rowsOf = (labels: readonly string[]) => labels.map((label) => ({ id: label.toLowerCase(), label }));

/** Two cuts split eight rows into three groups. Drag a cut's grip gap to gap, or Tab to it and move it with the
 *  arrows, Home and End; Delete removes it, and Mod+Enter on a row cuts above it. */
export const Cuts: Story = {
  render: function Render(args) {
    const [cuts, setCuts] = useState<string[]>(['sketch', 'letter']);
    return (
      <div className={s.list}>
        <ItemList {...args}
          rows={rowsOf(TASKS)}
          selectionMode="single"
          onAction={() => {}}
          containerProps={{ 'aria-label': 'Tasks' }}
          cuts={cuts}
          onCutsChange={setCuts}
        />
      </div>
    );
  },
};

/** `cutLabel` draws text over a cut's line, and names the cut to assistive tech. */
export const CutLabels: Story = {
  render: function Render(args) {
    const [cuts, setCuts] = useState<string[]>(['sketch', 'letter']);
    return (
      <div className={s.list}>
        <ItemList {...args}
          rows={rowsOf(TASKS)}
          selectionMode="single"
          onAction={() => {}}
          containerProps={{ 'aria-label': 'Tasks' }}
          cuts={cuts}
          onCutsChange={setCuts}
          cutLabel={(group) => ['Today', 'This week', 'Later'][group.index - 1] ?? 'Later'}
        />
      </div>
    );
  },
};

/** `renderGroup` heads each group, the first included, and is handed its rows, so a head can count them. */
export const GroupHeaders: Story = {
  render: function Render(args) {
    const [cuts, setCuts] = useState<string[]>(['sketch', 'letter']);
    return (
      <div className={s.list}>
        <ItemList {...args}
          rows={rowsOf(TASKS)}
          selectionMode="single"
          onAction={() => {}}
          containerProps={{ 'aria-label': 'Tasks' }}
          cuts={cuts}
          onCutsChange={setCuts}
          renderGroup={(group) => `Stage ${group.index + 1} · ${group.ids.length}`}
        />
      </div>
    );
  },
};

/** A cut names the first row of the group below it, so dragging that row (or nudging it with Alt+Up/Down) carries
 *  the boundary with it, and rows moving elsewhere leave the groups alone. */
export const ReorderAcrossCuts: Story = {
  render: function Render(args) {
    const [items, setItems] = useState<ReorderItem[]>(rowsOf(TASKS));
    const [cuts, setCuts] = useState<string[]>(['sketch', 'letter']);
    const [selected, setSelected] = useState<string[]>(['ink']);
    const drag = useReorderDragList({
      items,
      selectedIds: selected,
      onPress: (id) => setSelected([id]),
      onReorder: (ids, target) => {
        setItems((cur) => {
          const moving = cur.filter((it) => ids.includes(it.id));
          const before = cur.slice(0, target).filter((it) => !ids.includes(it.id));
          const after = cur.slice(target).filter((it) => !ids.includes(it.id));
          return [...before, ...moving, ...after];
        });
      },
    });
    return (
      <div className={s.list}>
        <ItemList {...args}
          ref={drag.containerProps.ref}
          selectionMode="single"
          containerProps={{ 'aria-label': 'Tasks' }}
          onAction={(id) => setSelected([id])}
          onNudge={drag.nudge}
          dropIndex={drag.state.targetIndex}
          ghost={drag.state.ghost}
          cuts={cuts}
          onCutsChange={setCuts}
          rows={items.map((it, i) => ({
            id: it.id,
            label: it.label,
            selected: selected.includes(it.id),
            dragging: drag.state.draggedIds?.includes(it.id),
            rowProps: drag.rowProps(it.id, i),
          }))}
        />
      </div>
    );
  },
};

/** `axis="x"` lays the rows in a line: Left and Right move between them, and each cut stands upright and drags
 *  sideways. */
export const Horizontal: Story = {
  render: function Render(args) {
    const [cuts, setCuts] = useState<string[]>(['ink']);
    return (
      <div className={s.strip}>
        <ItemList {...args}
          axis="x"
          rows={rowsOf(TASKS.slice(0, 6))}
          selectionMode="single"
          onAction={() => {}}
          containerProps={{ 'aria-label': 'Stages' }}
          cuts={cuts}
          onCutsChange={setCuts}
        />
      </div>
    );
  },
};

/** `minGroup={3}`: a dragged cut stops three rows short of its neighbor, and Mod+Enter refuses a cut that would
 *  leave a group under three. */
export const MinGroup: Story = {
  render: function Render(args) {
    const [cuts, setCuts] = useState<string[]>(['color']);
    return (
      <div className={s.list}>
        <ItemList {...args}
          rows={rowsOf(TASKS)}
          selectionMode="single"
          onAction={() => {}}
          containerProps={{ 'aria-label': 'Tasks' }}
          cuts={cuts}
          onCutsChange={setCuts}
          minGroup={3}
        />
      </div>
    );
  },
};

/** Cuts sit beside the list's own selection, and its hold: read-only, a cut neither drags nor moves by key; disabled,
 *  it leaves the tab order with the rows. */
export const SelectionAndHold: Story = {
  render: function Render(args) {
    const [cuts, setCuts] = useState<string[]>(['sketch', 'letter']);
    const [selected, setSelected] = useState<string[]>(['outline', 'ink']);
    return (
      <div className={s.list}>
        <ItemList {...args}
          rows={rowsOf(TASKS).map((row) => ({ ...row, selected: selected.includes(row.id) }))}
          selectionMode="multiple"
          onAction={(id) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))}
          containerProps={{ 'aria-label': 'Tasks' }}
          cuts={cuts}
          onCutsChange={setCuts}
          readOnly
        />
      </div>
    );
  },
};
