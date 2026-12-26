import type { Meta, StoryObj } from '@weasel-js/forge';
import { useMemo, useRef, useState } from 'react';
import { isContextPress } from '@weasel-js/gestures';
import { useControlDrags } from '@weasel-js/routing/react';
import { Badge } from '@weasel-js/ui/components/Badge';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { Input } from '@weasel-js/ui/components/Input';
import type { TreeDropHandle } from '@weasel-js/ui/components/Tree';
import { Tree, type TreeNode, filterTree, treeBranchIds } from '@weasel-js/ui/components/Tree';
import { applyCopy, applyMove, insertAt } from './Tree.fixtures';
import css from './Tree.stories.module.css';

const meta: Meta<typeof Tree> = {
  title: 'ui/Tree',
  component: Tree,
};
export default meta;
type Story = StoryObj<typeof Tree>;

const FILES: readonly TreeNode[] = [
  {
    id: 'src',
    label: 'src',
    children: [
      {
        id: 'components',
        label: 'components',
        children: [
          { id: 'Button.tsx', label: 'Button.tsx' },
          { id: 'Tree.tsx', label: 'Tree.tsx' },
          { id: 'Legacy.tsx', label: 'Legacy.tsx', muted: true },
        ],
      },
      { id: 'index.ts', label: 'index.ts' },
    ],
  },
  { id: 'docs', label: 'docs', children: [{ id: 'README.md', label: 'README.md' }] },
  { id: 'empty', label: 'empty', children: [] },
  { id: 'package.json', label: 'package.json' },
  { id: 'locked', label: 'locked.bin', disabled: true },
];

export const Basic: Story = {
  args: {
    'aria-label': 'Files',
    nodes: FILES,
    defaultExpandedIds: ['src'],
  },
};

/** Click, Enter or Space selects. `selectionMode="multiple"` adds Cmd/Ctrl to
 *  toggle a row, Shift to extend over the visible rows between, and Cmd/Ctrl+A
 *  to select every visible row. */
export const Selectable: Story = {
  render: function Render(args) {
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set(['Tree.tsx']));
    return (
      <div className={css.column}>
        <Tree {...args}
          aria-label="Files"
          nodes={FILES}
          defaultExpandedIds={['src', 'components']}
          selectionMode="multiple"
          selectedIds={selected}
          onSelectionChange={setSelected}
        />
        <p>Selected: {[...selected].join(', ') || 'nothing'}</p>
      </div>
    );
  },
};

const REGISTRY: readonly TreeNode[] = [
  ['Actions', ['Delete', 'Duplicate', 'Group', 'Ungroup']],
  ['Gestures', ['click', 'drag', 'wheel']],
  ['Tools', ['Ellipse', 'Pen', 'Rectangle', 'Select']],
].map(([label, leaves]) => ({
  id: label as string,
  label: label as string,
  trailing: <Badge shape="pill" size="sm" variant="solid">{leaves.length}</Badge>,
  children: (leaves as string[]).map((leaf, i) => ({
    id: `${label}/${leaf}`,
    label: leaf,
    trailing: <Badge shape="pill" size="sm" variant="subtle">{(i * 7) % 11}</Badge>,
  })),
}));

/** `trailing` is decoration — a count here. It is read as part of the row's
 *  name, so a screen reader hears "drag 7". */
export const WithCounts: Story = {
  args: { 'aria-label': 'Registry', nodes: REGISTRY, defaultExpandedIds: ['Gestures'], selectionMode: 'single' },
  render: (args) => (
    <div className={css.column}>
      <Tree {...args} />
    </div>
  ),
};

/** The consumer filters: `filterTree` keeps the matches and their ancestors,
 *  and `treeBranchIds` of the result opens every branch that holds one. With
 *  no filter the tree goes back to the rows the user had open. */
export const Filtered: Story = {
  render: function Render(args) {
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
    const q = query.trim().toLowerCase();
    const nodes = useMemo(
      () => (q ? filterTree(REGISTRY, (n) => !n.children && String(n.label).toLowerCase().includes(q)) : REGISTRY),
      [q],
    );
    return (
      <div className={css.column}>
        <Input aria-label="Filter" placeholder="Filter…" value={query} onChange={setQuery} />
        <Tree {...args}
          aria-label="Registry"
          nodes={nodes}
          empty="No matches"
          expandedIds={q ? treeBranchIds(nodes) : open}
          onExpandedChange={q ? undefined : setOpen}
        />
      </div>
    );
  },
};

/** Tab in, then: Up/Down between visible rows, Right to open or step in, Left
 *  to close or step out, Home/End, Enter/Space to activate, and type a name's
 *  first letters to jump to it. */
export const Keyboard: Story = {
  render: function Render(args) {
    const [last, setLast] = useState<string | null>(null);
    return (
      <div className={css.column}>
        <Tree {...args} aria-label="Files" nodes={FILES} selectionMode="single" onAction={setLast} />
        <p>Last activated: {last ?? 'nothing'}</p>
      </div>
    );
  },
};

/** Pass `onMove` and rows drag to reorder, or move with Alt+arrows. A line marks
 *  where the drop lands; moving the pointer left or right of it changes the
 *  level. `selectionMode="multiple"` drags every selected row together. */
export const Reorderable: Story = {
  render: function Render(args) {
    const [nodes, setNodes] = useState<readonly TreeNode[]>(FILES);
    return (
      <div className={css.column}>
        <Tree {...args}
          aria-label="Files"
          nodes={nodes}
          defaultExpandedIds={['src', 'components']}
          selectionMode="multiple"
          onMove={(ids, target) => setNodes((n) => applyMove(n, ids, target))}
        />
      </div>
    );
  },
};

/** A node with `controls` makes the tree a treegrid: each row ends in its toggles, which Right reaches from the row
 *  and Left or Escape leaves. A click on one is the toggle's own, not the row's. */
export const WithControls: Story = {
  render: function Render(args) {
    const [starred, setStarred] = useState<ReadonlySet<string>>(new Set(['index.ts']));
    const withStar = (list: readonly TreeNode[]): TreeNode[] => list.map((n) => ({
      ...n,
      controls: (
        <Checkbox
          aria-label={`Star ${n.id}`} isSelected={starred.has(n.id)}
          onChange={(on) => setStarred((prev) => {
            const next = new Set(prev);
            if (on) next.add(n.id);
            else next.delete(n.id);
            return next;
          })}
        />
      ),
      ...(n.children ? { children: withStar(n.children) } : {}),
    }));
    return (
      <div className={css.column}>
        <Tree {...args} aria-label="Files" nodes={withStar(FILES)} defaultExpandedIds={['src']} selectionMode="single" />
      </div>
    );
  },
};

/** With `onCopy` too, a drag with Alt held leaves the rows where they are and lands copies of them. The rows
 *  are not dimmed while it is held, and the ghost carries a plus. */
export const Copyable: Story = {
  render: function Render(args) {
    const [nodes, setNodes] = useState<readonly TreeNode[]>(FILES);
    const made = useRef(0);
    return (
      <div className={css.column}>
        <Tree {...args}
          aria-label="Files"
          nodes={nodes}
          defaultExpandedIds={['src', 'components']}
          selectionMode="multiple"
          onMove={(ids, target) => setNodes((n) => applyMove(n, ids, target))}
          onCopy={(ids, target) => {
            const stamp = `copy${++made.current}`;
            setNodes((n) => applyCopy(n, ids, target, stamp));
          }}
        />
      </div>
    );
  },
};

const NEW_FILES = ['Dialog.tsx', 'Menu.tsx', 'Tabs.tsx'];

/** Something dragged in from outside the tree. While it is carried, `externalDrag` holds the pointer and the tree
 *  marks where a drop would land. At the release the drop asks `dropRef` where that point lands: the mark follows
 *  the pointer a render behind it, and the answer is read from the rows as they lie. */
export const DropFromOutside: Story = {
  render: function Render(args) {
    const [nodes, setNodes] = useState<readonly TreeNode[]>(FILES);
    const [at, setAt] = useState<{ x: number; y: number } | null>(null);
    const drop = useRef<TreeDropHandle>(null);
    const made = useRef(0);
    const shelf = useRef<HTMLUListElement>(null);
    useControlDrags(shelf, [{
      id: 'shelf.file.drag',
      label: 'Drag file',
      opens: 'travel',
      begin({ element, event }) {
        const label = element.closest('li')?.textContent;
        if (!label || isContextPress(event)) return null;
        return {
          move: setAt,
          end(_, release) {
            setAt(null);
            const target = release && drop.current?.targetAt(release.at);
            if (!target) return;
            const added = { id: `new${++made.current}`, label };
            setNodes((n) => insertAt(n, [added], target));
          },
        };
      },
    }]);
    return (
      <div className={css.outside}>
        <ul ref={shelf} className={css.shelf} aria-label="New files">
          {NEW_FILES.map((label) => <li key={label}>{label}</li>)}
        </ul>
        <Tree {...args} aria-label="Files" nodes={nodes} defaultExpandedIds={['src', 'components']} externalDrag={at} dropRef={drop} />
      </div>
    );
  },
};

/** A row with a `tooltip` shows it beside the row once the pointer, or keyboard focus, has rested there. */
export const Tooltips: Story = {
  args: {
    'aria-label': 'Preferences',
    nodes: [
      { id: 'grid', label: 'Show grid', tooltip: 'Draw the grid behind the page.' },
      { id: 'snap', label: 'Snap', tooltip: 'Snap what is dragged to the grid.' },
      { id: 'dock', label: 'Dock' },
    ],
  },
};
