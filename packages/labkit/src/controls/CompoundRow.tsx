import type { PrefGroup, PrefLeaf, PrefList, PrefSection } from '@weasel-js/prefs';
import { ReadOnly } from '@weasel-js/ui/components/Disabled';
import { PrefControl } from '@weasel-js/ui/components/Prefs';
import { withConfigValueAt } from '../config/path';
import type { LeafRenderer, ResolvedConfig } from '../config/types';
import { aliasTargetsOf, conditionedLeaf } from '../config/visible';
import { DraftDialogRow, type DraftDialogRowProps } from './DraftDialogRow';
import { useFieldChoices } from './fieldChoices';
import { extra, isReadoutLeaf } from './fields';

/** What a compound leaf's dialog holds: the leaf's control, with the conditions inside it applied. */
function CompoundControl({
  path,
  leaf,
  resolved,
  config,
  value,
  onChange,
  renderers,
  over,
  external,
}: {
  path: string;
  leaf: PrefLeaf;
  resolved: ResolvedConfig;
  /** The values in effect, an auto setting's resolved one rather than the one pinned under it: what the leaf's
   *  conditions read, with the draft laid over it at `path`. */
  config: Record<string, unknown>;
  over?: PrefGroup | PrefSection;

  /** The leaf is one of `over`, another schema an alias points into, which `resolved` holds no conditions for. */
  external: boolean;
  value: unknown;
  onChange: (value: unknown) => void;
  renderers: Record<string, LeafRenderer> | undefined;
}) {
  const choices = useFieldChoices();
  const inside = external
    ? externalLeaf(resolved, path, leaf, config, over)
    : conditionedLeaf(resolved, path, leaf, config, over);
  // A list's placeholder is its entries': handed to the item, over the item's own, as the list's control reads it.
  const placeholder = leaf.kind === 'list' ? extra<string>(leaf, 'placeholder') : undefined;
  const pref =
    placeholder === undefined
      ? inside.leaf
      : { ...inside.leaf, item: { ...(inside.leaf as PrefList).item, placeholder } };
  return (
    <PrefControl
      pref={pref as PrefLeaf}
      path={path}
      value={value}
      values={config}
      onChange={onChange}
      renderers={renderers}
      fields={choices}
      disabledAt={inside.disabledAt}
      entryAt={inside.entryAt}
    />
  );
}

/** `leaf`, at `path` of the schema an alias points into, with its conditions applied to `config` as it is now: the
 *  draft, while a dialog edits one. Under the alias's own name and description, as the alias draws it. */
function externalLeaf(
  resolved: ResolvedConfig,
  path: string,
  leaf: PrefLeaf,
  config: Record<string, unknown>,
  over: PrefGroup | PrefSection | undefined,
) {
  const targets = aliasTargetsOf(resolved, config, over);
  const now = targets.leafAt(path);
  return {
    ...targets,
    leaf: now ? { ...now, name: leaf.name, description: leaf.description } : leaf,
  };
}

type CompoundControlProps = Parameters<typeof CompoundControl>[0];

/** A compound leaf's row: a dialog whose control edits a draft of the value. */
export function CompoundRow({
  dialog,
  control,
  value,
  setValue,
}: {
  dialog: Omit<DraftDialogRowProps, 'value' | 'setValue' | 'children'>;
  control: Omit<CompoundControlProps, 'value' | 'onChange'>;
  value: unknown;
  setValue: (value: unknown) => void;
}) {
  // A readout's dialog shows its value: every control in it is read-only, and Done writes nothing.
  const readOnly = isReadoutLeaf(control.leaf);
  return (
    <DraftDialogRow {...dialog} value={value} setValue={setValue} readOnly={readOnly}>
      {(draft, setDraft) => (
        <ReadOnly when={readOnly}>
          <CompoundControl
            {...control}
            // A condition inside the leaf reads the value being edited, not the one stored.
            config={withConfigValueAt(control.config, control.path, draft)}
            value={draft}
            onChange={setDraft}
          />
        </ReadOnly>
      )}
    </DraftDialogRow>
  );
}
