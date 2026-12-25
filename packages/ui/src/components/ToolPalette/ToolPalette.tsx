import { useEffect, useLayoutEffect, useState, useSyncExternalStore, type DragEvent, type ReactNode } from 'react';
import { useScopedTools, type ToolsApi } from '@weasel-js/routing/react';
import { toolIdsOf, toolSetHas, toolStacksOf, type CarryPayload, type ToolSet, type Tool } from '@weasel-js/routing';
import { isContributionEligible, type ReadonlyModeRegistry } from '@weasel-js/modes';
import { getOwn } from '@weasel-js/registry';
import type { Orientation } from '../Run';
import { ToolRail, type StackCycleModifier, type ToolRailButton, type ToolRailItem } from '../ToolRail';
import s from './ToolPalette.module.css';
import { useDisabled, type DisableableProps } from '../Disabled';
import { icon } from '../../icons.gen';
import { groupTools } from './order';
import { placeSlots, stackIndex, unplacedStacks, warnStacks } from './stacks';
import { useToolCarry } from './useToolCarry';

/** Props for {@link ToolPalette}. */
export interface ToolPaletteProps extends DisableableProps {
  /** The tools to draw. Omitted, the tools of the canvas the palette sits in, or beside under a shared
   *  `WeaselProvider` (`useScopedTools`); the palette draws nothing until that canvas mounts. */
  tools?: ToolsApi;
  orientation?: Orientation;
  className?: string;
  /**
   * Optional mode registry. When provided, tools whose
   * `eligibility.capabilities` do not match the current mode are shown as
   * `ineligible` says. When omitted, all tools are treated as eligible.
   */
  modeRegistry?: ReadonlyModeRegistry;
  /** What a tool the current mode does not allow looks like: `'dim'`, the
   *  default, greys it out, aria-disabled and inert; `'hide'` leaves it out, so
   *  the palette holds only the tools the mode allows. */
  ineligible?: 'dim' | 'hide';
  /**
   * Presentation-group display order. Groups not listed keep their registry
   * insertion order after the listed ones; `misc` always renders last.
   * Defaults to the order of the sets inside an `include` set, else none.
   */
  groupOrder?: readonly string[];
  /** Tool display order within each group, by id. Tools not listed keep their
   *  registry insertion order after the listed ones. Defaults to an `include`
   *  set's order, else none. */
  toolOrder?: readonly string[];
  /** Which of the registered tools this palette shows: a tool set, or a test of
   *  each tool; all of them when omitted. Two palettes over one `tools` with
   *  complementary filters split a canvas's tools between two toolbars. */
  include?: ToolSet | ((tool: Tool) => boolean);
  /** The toolbar's accessible name. Default `"Tools"`. */
  'aria-label'?: string;
  /**
   * Tools that share one button, each stack a list of tool ids in menu order. The button shows
   * the stack's tool in use, or the one last used from it; a click opens a menu of the stack, and
   * a click with `stackCycle` held makes the next one active instead. The stack sits where the
   * first of its tools the palette shows would. Tools named in no stack get buttons of their own.
   * A tool named in two stacks throws; an id no registered tool has is left out, with a warning in
   * development.
   * A set given here is one stack of every id it names. Defaults to the sets marked `stack` inside
   * an `include` set (`toolStacksOf`); given, it replaces them.
   */
  stacks?: ReadonlyArray<readonly string[] | ToolSet>;
  /** The modifier that makes a click on a stack step through it. Default `'alt'`. */
  stackCycle?: StackCycleModifier;
  /** Lays each group out as a grid this many buttons across, the groups stacked; `orientation`
   *  then says nothing. */
  columns?: number;
  /** Makes each tool's button a drag source, so dragging one out can do what clicking it would
   *  then do on the canvas (drop a node, say). Called as a drag starts; set the drag's data here.
   *  A tool that is a carry source (`carryTool`, `carriesTool`) is carried instead, and its button is not natively
   *  draggable. */
  onToolDragStart?: (tool: Tool, e: DragEvent<HTMLButtonElement>) => void;
  /** Makes each tool's button the source of an in-app carry (`startCarry`): a press carries what
   *  this returns for the tool over the page, to a canvas whose bindings take its `type`. A press
   *  that moves less than a click's slop still picks the tool; one that moves further carries and
   *  picks nothing. Called once per press, never while rendering, so it may mint ids or read live state; `null`
   *  carries nothing from that press, which stays a click. Which buttons are carry sources is `carriesTool`'s. */
  carryTool?: (tool: Tool) => CarryPayload | null;
  /** Which enabled tools `carryTool` carries from: a carry source's button takes no native drag and no touch
   *  scrolling. Asked while rendering, so it must be pure. Default: every enabled tool, when `carryTool` is given. */
  carriesTool?: (tool: Tool) => boolean;
  /** What follows the pointer, centered on it, while a tool `carryTool` carries is on the move: the
   *  thing it drops, at the size it lands. Unset, nothing follows it. */
  carryGhost?: (tool: Tool) => ReactNode;
}

const NO_ORDER: readonly string[] = [];
const noSubscribe = (): (() => void) => () => {};
const noVersion = (): number => 0;

/** An `include` set's own order: the ids of the sets it holds, or of every tool in it. */
function setOrder(include: ToolPaletteProps['include'], of: 'groups' | 'tools'): readonly string[] {
  if (!include || typeof include === 'function') return NO_ORDER;
  return of === 'tools' ? toolIdsOf([include]) : include.members.flatMap((m) => (typeof m === 'string' ? [] : [m.id]));
}

function paletteStacks(stacks: ToolPaletteProps['stacks'], include: ToolPaletteProps['include']): (readonly string[])[] {
  if (stacks) return stacks.map((stack) => ('members' in stack ? toolIdsOf([stack]) : [...new Set(stack)]));
  return include !== undefined && typeof include !== 'function' ? toolStacksOf([include]) : [];
}

/**
 * A {@link ToolRail} of the registered tools, split into rule-divided groups by
 * each tool's presentation group and navigable by arrow keys. Clicking a
 * button makes that tool active. Each button's chip and tooltip show the key
 * that activates its tool now (`tools.shortcuts`), so a rebound key shows rebound. A tool whose presentation sets `hide`, or
 * that `include` turns down, is left out. Tools listed together in `stacks`
 * share one button, which opens a menu of them.
 *
 * Given a `modeRegistry`, tools whose capabilities the current mode does not
 * allow render greyed out and inert, or with `ineligible="hide"` not at all.
 * With no tool to show, it draws nothing, though it stays mounted and keeps the
 * tool each stack last used for when its tools come back.
 */
export function ToolPalette(props: ToolPaletteProps) {
  const scoped = useScopedTools();
  const tools = props.tools ?? scoped;
  return tools ? <ToolPaletteRail {...props} tools={tools} /> : null;
}

function ToolPaletteRail(props: ToolPaletteProps & { tools: ToolsApi }) {
  const {
    tools, orientation = 'vertical', className, modeRegistry, ineligible = 'dim',
    include, groupOrder = setOrder(include, 'groups'), toolOrder = setOrder(include, 'tools'), 'aria-label': ariaLabel = 'Tools', stacks, stackCycle = 'alt',
    columns, onToolDragStart, carryTool, carriesTool, carryGhost, disabled, disabledReason: ownReason,
  } = props;
  const carry = useToolCarry(carryTool, carryGhost);
  useSyncExternalStore(modeRegistry?.subscribe ?? noSubscribe, modeRegistry?.getVersion ?? noVersion, modeRegistry?.getVersion ?? noVersion);
  const shows = include === undefined ? () => true
    : typeof include === 'function' ? include : (t: Tool) => toolSetHas(include, t.id);
  const allowed = (t: Tool): boolean => !modeRegistry || isContributionEligible(modeRegistry, t);
  const list = Object.values(tools.registry)
    .filter((t) => !t.presentation?.hide && shows(t) && (ineligible === 'dim' || allowed(t)));
  const shown = new Map(list.map((t) => [t.id, t]));
  const stacked = paletteStacks(stacks, include);
  const stackOf = stackIndex(stacked);
  const [warned] = useState(() => new Set<string>());
  useEffect(() => warnStacks(stacked, tools.registry, warned));
  // A carry whose tool the palette stops offering mid-press, by a filter, the mode, or a hold on the palette, is
  // canceled as Escape would cancel it. The mode registry re-renders the palette, so each render is the time to ask.
  const { disabled: held } = useDisabled({ disabled, disabledReason: ownReason });
  const offered = new Set(held ? [] : list.filter(allowed).map((t) => t.id));
  useLayoutEffect(() => { carry.withdraw((id) => offered.has(id)); });
  const placed = new Set<readonly string[]>();
  const disabledReason = modeRegistry ? `disabled in ${modeRegistry.current().id} mode` : undefined;

  const button = (tool: Tool, group: string): ToolRailButton => {
    const enabled = allowed(tool);
    const carries = enabled && carryTool !== undefined && (carriesTool?.(tool) ?? true);
    return {
      id: tool.id,
      group,
      icon: tool.presentation?.icon ?? icon('unknown'),
      label: tool.presentation?.label ?? tool.id,
      description: tool.presentation?.description,
      shortcut: getOwn(tools.shortcuts, tool.id)?.[0],
      active: tools.active === tool.id,
      ...(enabled ? {} : { disabled: true, disabledReason }),
      onPress: () => { tools.setActive(tool.id); },
      // One drag per button: a native drag starting would cancel the carry the same press opened.
      onPointerDown: carries ? (e) => carry.press(tool, e) : undefined,
      onDragStart: onToolDragStart && enabled && !carries ? (e) => onToolDragStart(tool, e) : undefined,
      className: carries ? s.carrySource : undefined,
    };
  };
  const items = groupTools(list, groupOrder, toolOrder).flatMap(({ key, tools: group }) =>
    placeSlots(group, shown, stackOf, placed).map((slot): ToolRailItem => (slot.kind === 'tool'
      ? button(slot.tool, key)
      : { id: slot.key, group: key, members: slot.members.map((t) => button(t, key)) })));
  // A stack with no tool shown now still goes to the rail, empty, so the rail keeps the member last used from it.
  for (const id of unplacedStacks(stacked, placed)) items.push({ id, members: [] });

  return (
    <>
      <ToolRail
        items={items}
        orientation={orientation}
        columns={columns}
        stackCycle={stackCycle}
        aria-label={ariaLabel}
        className={className}
        disabled={disabled}
        disabledReason={ownReason}
      />
      {carry.ghost}
    </>
  );
}
