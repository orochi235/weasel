import type { PrefOrder } from '@weasel-js/prefs';
import { BarGroup } from '@weasel-js/ui/components/Bar';
import { PrefsBar } from '@weasel-js/ui/components/PrefsBar';
import { useContextMenu } from '@weasel-js/ui/components/Menu';
import { SchemaMenu, useAssetBinding } from './SchemaSurfaces';
import { useSurfaceFocus } from './surfaceFocus';
import { switchMenuId } from './surfaceSwitch';
import { useSurfaces } from './surfaceState';
import type { SurfaceAsset } from './types';
import s from './SchemaSurfaces.module.css';

/** How a command-row asset's bar is drawn in its slot. */
export interface CommandBarLook {
  /** What names the bar to assistive tech. */
  label?: string;
  /** Draw the bar as one framed strip of segments. */
  segmented?: boolean;
  /** Set the bar off in a group of its own, ruled from its neighbors. */
  group?: boolean;
}

/**
 * A command-row asset in its slot: as a bar, drawn unlabeled like the row's other buttons; as a menu, its menu
 * button. Hidden or shown as a panel, nothing. Its context menu offers the other surfaces.
 */
export function CommandSlot({ id, ...look }: CommandBarLook & { id: string }) {
  const binding = useSurfaces().find((b) => b.asset.id === id);
  if (!binding || binding.chrome.hidden) return null;
  const { asset, surface, order } = binding;
  if (surface === 'menu') return <SchemaMenu asset={asset} order={order} />;
  if (surface !== 'bar') return null;
  return <CommandBarSurface asset={asset} order={order} look={look} />;
}

function CommandBarSurface({ asset, order, look }: { asset: SurfaceAsset; order: PrefOrder | undefined; look: CommandBarLook }) {
  const { ref, onContextMenu } = useContextMenu(switchMenuId(asset.id));
  const slot = useSurfaceFocus(asset.id, ref);
  const { values, onChange } = useAssetBinding(asset);
  const bar = (
    <PrefsBar
      schema={asset.schema} values={values} onChange={onChange} renderers={asset.renderers?.bar}
      {...(order ? { order } : {})}
      {...(look.label !== undefined ? { label: look.label } : {})}
      {...(look.segmented ? { framed: 'segmented' as const } : {})}
    />
  );
  return (
    <div className={s.contents} ref={slot} onContextMenu={onContextMenu}>
      {look.group ? <BarGroup className="wd-commandbar-group">{bar}</BarGroup> : bar}
    </div>
  );
}
