import { useMemo } from 'react';
import { taggedActionItems } from '@weasel-js/routing';
import type { IconSpec } from '@weasel-js/icons';
import type { PrefActions, PrefGroup } from '@weasel-js/prefs';
import { PrefsBar } from '../PrefsBar/PrefsBar';
import { ActionsLeaf } from '../Prefs/leafKinds/ActionsLeaf';
import type { Orientation } from '../Run';
import type { ControlSizeProps } from '../ControlSize';
import type { LeafRenderer } from '../PanelCells/renderContext';
import type { DisableableProps } from '../Disabled';

/** Which actions an {@link ActionBar} draws: one group's, or every one carrying a tag. */
export type ActionBarSource =
  | {
    /** Group key — only actions with `action.group === group` are rendered. */
    group: string;
    tag?: never;
  }
  | {
    /** Only the entries carrying this tag are rendered, from any group: an
     *  action's own, or one variant's. See `taggedActionItems`. */
    tag: string;
    group?: never;
  };

/** Props for {@link ActionBar}. */
export type ActionBarProps = ActionBarSource & ActionBarOptions;

/** What an {@link ActionBar} takes besides its {@link ActionBarSource}. */
export interface ActionBarOptions extends ControlSizeProps, DisableableProps {
  /** Layout direction. Defaults to the way the run the bar sits in goes, else `'horizontal'`. */
  orientation?: Orientation;
  /**
   * Per-entry icon overrides, keyed by `ActionItem.key` — the action id, or
   * `id:variant` for one variant of a parametric action. Each names a glyph
   * in the icon registry, as a leaf's `icon` does, and replaces the action's
   * own `icon` for this bar only.
   */
  icons?: Record<string, IconSpec>;
  /**
   * Per-entry label overrides, keyed like `icons`. Drives `aria-label`, and
   * the tooltip of an action with no `description`. When omitted, the
   * entry's own `label` is used.
   */
  labels?: Record<string, string>;
  /** Only these of the entries `group` or `tag` picks, each an action id — every variant of
   *  it — or an `id:variant` key. Absent, all of them. */
  only?: readonly string[];
  /** Additional class for the toolbar root. */
  className?: string;
}

/**
 * Generic action toolbar: a {@link Bar} over one `actions` leaf for `group`,
 * so it draws one icon button per action in that group — or per variant, for
 * an action that declares `variants` — in registry order. `tag`, `only`,
 * `icons`, and `labels` have no form in a schema, and reach the leaf's
 * buttons as a filter over what it expands to. A button whose action's
 * `enabled` predicate fails grays out and swallows clicks, and its keybinding,
 * if any, is refused by the same predicate. Its buttons keep plain tab order:
 * the arrow keys do not move between them.
 */
export function ActionBar(props: ActionBarProps) {
  const { group, tag, orientation, icons, labels, only, size, className } = props;
  const schema = useMemo((): PrefGroup => {
    const leaf: PrefActions = { kind: 'actions', name: '', description: '', default: undefined, group: group ?? '' };
    return { name: '', children: { actions: leaf } };
  }, [group]);
  const renderers = useMemo((): Record<string, LeafRenderer> | undefined => {
    if (tag === undefined && !only && !icons && !labels) return undefined;
    const pick = tag === undefined ? undefined : (all: Parameters<typeof taggedActionItems>[0]) => taggedActionItems(all, tag);
    return {
      actions: (ctx) => (
        <ActionsLeaf leaf={ctx.pref as PrefActions} path={ctx.path} disabled={ctx.disabled} pick={pick} only={only} icons={icons} labels={labels} />
      ),
    };
  }, [tag, only, icons, labels]);

  return (
    <PrefsBar
      schema={schema}
      renderers={renderers}
      orientation={orientation}
      label={`${tag ?? group} actions`}
      framed="segmented"
      size={size}
      className={className}
      disabled={props.disabled}
      disabledReason={props.disabledReason}
    />
  );
}
