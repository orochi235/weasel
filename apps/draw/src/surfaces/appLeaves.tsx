import type { ComponentType } from 'react';
import type { PrefValueBase } from '@weasel-js/prefs';
import { BarPopover } from '@weasel-js/ui/components/Bar';
import type { AssetLeafRenderer } from './types';

/** A leaf its asset's own renderers draw, holding nothing of its own. */
type AppLeaf<K extends AppLeafKind> = PrefValueBase<K, undefined>;
type AppLeafKind =
  | 'draw.fillets' | 'draw.history' | 'draw.layers' | 'draw.offset' | 'draw.selection' | 'draw.simplify' | 'draw.swatches';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds {
    'draw.fillets': AppLeaf<'draw.fillets'>;
    'draw.history': AppLeaf<'draw.history'>;
    'draw.layers': AppLeaf<'draw.layers'>;
    'draw.offset': AppLeaf<'draw.offset'>;
    'draw.selection': AppLeaf<'draw.selection'>;
    'draw.simplify': AppLeaf<'draw.simplify'>;
    'draw.swatches': AppLeaf<'draw.swatches'>;
  }
}

type AppLeafRest = Partial<Omit<AppLeaf<AppLeafKind>, 'kind' | 'name'>>;

/** An app-defined leaf, drawn by its asset's renderers. A form gives it a row labeled `name`. */
export const appLeaf = <K extends AppLeafKind>(kind: K, name: string, rest?: AppLeafRest): AppLeaf<K> =>
  ({ kind, name, description: '', default: undefined, ...rest });

/** An app-defined leaf that brings its own chrome, drawn full width without a label row. */
export const blockLeaf = <K extends AppLeafKind>(kind: K, name: string, rest?: AppLeafRest): AppLeaf<K> =>
  appLeaf(kind, name, { block: true, ...rest });

/** Draws a leaf's control in a bar as a button named `label` opening it. */
export const inPopover = (label: string, Content: ComponentType): AssetLeafRenderer => () => (
  <BarPopover label={label}><Content /></BarPopover>
);
