import { useRef, useState, type ReactNode } from 'react';
import type { ControlDrag } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import type { PrefGroup, PrefSection } from '@weasel-js/prefs';
import { useLatest } from '@weasel-js/react';
import type { IconRef } from '@weasel-js/icons';
import { ActionButton, DragGhost, Icon, ToolGroup } from '@weasel-js/ui';
import { icon } from '../../icons.gen';
import { blankLeaf, type SchemaNode } from '@weasel-js/prefs/edit';
import { GHOST_WIDTH, NodeGhost, nodeIsPage } from '../structure/NodeGhost';
import s from '../PrefSchemaEditor.module.css';

/** Something the palette makes: a kind of group, a label, or a separator. */
export interface PaletteItem {
  id: string;
  label: string;
  icon: IconRef;
  /** What the new node's key starts as; a number is added when a sibling holds it. */
  key: string;
  make(): SchemaNode;
}

/** The glyph for each way a group is drawn, on the palette's tools and beside a group in the tree. */
export const GROUP_ICON: Record<NonNullable<PrefGroup['as']>, IconRef> = {
  page: icon('ui:formPage'),
  tab: icon('ui:formTab'),
  panel: icon('ui:formPanel'),
  section: icon('ui:formSection'),
  fragment: icon('ui:code'),
  bar: icon('ui:formBar'),
  menu: icon('ui:menu'),
};

const group = (name: string, as: PrefGroup['as']): PrefGroup => ({ name, description: '', as, children: {} });

const section = (name: string, as: PrefSection['as']): PrefSection => ({ name, description: '', as, members: {} });
const LABEL: PaletteItem = { id: 'label', label: 'Label', icon: icon('ui:formLabel'), key: 'label', make: () => blankLeaf('label') };
const SEPARATOR: PaletteItem = { id: 'separator', label: 'Separator', icon: icon('ui:formSeparator'), key: 'separator', make: () => blankLeaf('separator') };

/** What a section root takes: the same, less the page, each a section. */
export const SECTION_PALETTE: readonly PaletteItem[] = [
  { id: 'tab', label: 'Tab', icon: GROUP_ICON.tab, key: 'tab', make: () => section('New tab', 'tab') },
  { id: 'panel', label: 'Panel', icon: GROUP_ICON.panel, key: 'panel', make: () => section('New panel', 'panel') },
  { id: 'section', label: 'Section', icon: GROUP_ICON.section, key: 'section', make: () => section('New section', 'section') },
  { id: 'fragment', label: 'Group', icon: GROUP_ICON.fragment, key: 'group', make: () => section('New group', 'fragment') },
  { id: 'bar', label: 'Bar', icon: GROUP_ICON.bar, key: 'bar', make: () => section('New bar', 'bar') },
  LABEL,
  SEPARATOR,
];

export const PALETTE: readonly PaletteItem[] = [
  { id: 'page', label: 'Page', icon: GROUP_ICON.page, key: 'page', make: () => group('New page', 'page') },
  { id: 'tab', label: 'Tab', icon: GROUP_ICON.tab, key: 'tab', make: () => group('New tab', 'tab') },
  { id: 'panel', label: 'Panel', icon: GROUP_ICON.panel, key: 'panel', make: () => group('New panel', 'panel') },
  { id: 'section', label: 'Section', icon: GROUP_ICON.section, key: 'section', make: () => group('New section', 'section') },
  { id: 'fragment', label: 'Group', icon: GROUP_ICON.fragment, key: 'group', make: () => group('New group', 'fragment') },
  { id: 'bar', label: 'Bar', icon: GROUP_ICON.bar, key: 'bar', make: () => group('New bar', 'bar') },
  LABEL,
  SEPARATOR,
];

export interface PaletteDrag {
  item: PaletteItem;
  node: SchemaNode;
  /** The tree paths of what the drag carries, for nodes the schema holds already: the drop moves them and adds
   *  nothing. `node` is the first of them. */
  from?: readonly string[];
  x: number;
  y: number;
}

/** The attribute naming the item a tool of the palette makes. */
const TOOL_ATTR = 'data-palette-tool';

/** The palette as last rendered, as a drag out of it reads it. */
interface PaletteNow {
  offered: readonly PaletteItem[];
  off(item: PaletteItem): boolean;
  onDrag(drag: PaletteDrag | null): void;
  onDrop(drag: PaletteDrag): void;
}

/** The drag of a tool out of the palette, one at a time, making its node at the press. `show` draws it. */
function toolDrag(now: () => PaletteNow, show: (drag: PaletteDrag | null) => void): ControlDrag {
  let held = false;
  return {
    id: 'palette.tool.carry',
    label: 'Add',
    opens: 'travel',
    begin({ element }) {
      const id = element.closest(`[${TOOL_ATTR}]`)?.getAttribute(TOOL_ATTR);
      const item = now().offered.find((o) => o.id === id);
      if (held || !item || now().off(item)) return null;
      held = true;
      const node = item.make();
      let carried = false;
      const at = ({ x, y }: { x: number; y: number }): PaletteDrag => ({ item, node, x, y });
      const move = (next: PaletteDrag | null): void => {
        carried = next !== null;
        show(next);
        now().onDrag(next);
      };
      return {
        move: (to) => { move(at(to)); },
        end(_, release) {
          held = false;
          if (release) {
            show(null);
            now().onDrop(at(release.at));
            now().onDrag(null);
          } else if (carried) move(null);
        },
      };
    },
  };
}

/**
 * Tool buttons to drag into the tree, or the live preview of a form or a bar, each making one new node where it is
 * dropped. The drag is the palette's own, and what it is over is the owner's to work out.
 */
export function Palette({ items, sections = false, ghost = true, disabled = false, pages = true, onDrag, onDrop, children }: {
  /** What it makes, in place of the groups a form is laid out with. */
  items?: readonly PaletteItem[];
  /** The schema's root is a section, so what it makes are sections. */
  sections?: boolean;
  /** Draw the dragged node beside the pointer. Off while something else draws it where it would land. */
  ghost?: boolean;
  /** Nothing can be added: no tool is picked up. */
  disabled?: boolean;
  /** Whether the root holds pages. One that holds none, as a layout, a bar, or a menu, has its page tool disabled,
   *  and a group made with no `as` is drawn as no page. */
  pages?: boolean;
  /** The drag moved, or ended (`null`) without a drop. */
  onDrag(drag: PaletteDrag | null): void;
  onDrop(drag: PaletteDrag): void;
  /** Tools that act on a press, set after a rule at the palette's end. */
  children?: ReactNode;
}) {
  const [drag, setDrag] = useState<PaletteDrag | null>(null);
  const root = useRef<HTMLDivElement | null>(null);
  const offered = items ?? (sections ? SECTION_PALETTE : PALETTE);
  const off = (item: PaletteItem): boolean => disabled || (!pages && item.id === 'page');
  const latest = useLatest({ offered, off, onDrag, onDrop });
  // The palette's, not a button's: the tree redraws around a drag, which must outlast that.
  const [drags] = useState(() => [toolDrag(() => latest.current, setDrag)]);
  useControlDrags(root, drags);
  return (
    <div className={s.palette} ref={root}>
      <ToolGroup aria-label="Drag to add">
        {offered.map((item) => (
          // The drag finds its tool by a wrapper: an ActionButton takes a press and nothing else.
          <span key={item.id} className={s.paletteTool} {...{ [TOOL_ATTR]: item.id }}>
            <ActionButton icon={<Icon name={item.icon} />} label={item.label} tooltip={`Drag to add a ${item.label.toLowerCase()}`} disabled={off(item)} onPress={() => {}} />
          </span>
        ))}
      </ToolGroup>
      {children != null && (
        <>
          <span className={s.paletteRule} role="separator" aria-orientation="vertical" />
          <ToolGroup aria-label="Add or remove">{children}</ToolGroup>
        </>
      )}
      {drag && ghost && root.current && (
        // Offset from the pointer so what is under it stays visible.
        <DragGhost at={{ left: drag.x + 10, top: drag.y + 10, width: GHOST_WIDTH[nodeIsPage(drag.node, pages) ? 'page' : 'node'] }} from={root.current}>
          <NodeGhost node={drag.node} topLevel={pages} />
        </DragGhost>
      )}
    </div>
  );
}
