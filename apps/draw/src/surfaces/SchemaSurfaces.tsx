import { useMemo } from 'react';
import { nestPrefValues, orderPrefGroup, type PrefGroup, type PrefOrder } from '@weasel-js/prefs';
import { BarMenu } from '@weasel-js/ui/components/Bar';
import { PrefsBar } from '@weasel-js/ui/components/PrefsBar';
import { useContextMenu } from '@weasel-js/ui/components/Menu';
import { resolveIcon } from '@weasel-js/ui/components/Icon';
import { PrefsForm } from '@weasel-js/ui/components/Prefs';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { useSurfaceFocus } from './surfaceFocus';
import { switchMenuId, switchSchema, SurfaceSwitchButton } from './surfaceSwitch';
import type { PanelChrome, SurfaceAsset, SchemaBinding } from './types';
import s from './SchemaSurfaces.module.css';
import { getOwn } from '@weasel-js/registry';

const ignore = (): void => {};

/** In a panel's header, its surface switch; in a menu's slot, its menu button. */
const switchButton = (root: Element): HTMLElement | null => root.querySelector<HTMLElement>('button[aria-haspopup]');

const UNBOUND: SchemaBinding = {};
const useUnbound = (): SchemaBinding => UNBOUND;

/** What `asset`'s leaves are bound to, from its own binding hook. Each surface asks, so moving an asset between
 *  surfaces keeps what it shows. */
export function useAssetBinding(asset: SurfaceAsset): SchemaBinding {
  const useBinding = asset.useBinding ?? useUnbound;
  return useBinding();
}

/** Where the menu surface puts its switch among the asset's own children: a key no asset uses. */
const SWITCH_KEY = '$surface';

/** A schema asset drawn as a right-sidebar panel, its header offering the other surfaces. A command-row asset's
 *  panel has no hide button: the View menu lists none of the command row (`CHROME_ITEMS`), so only Preferences could
 *  show it again. */
export function SchemaPanel({ asset, chrome, order }: { asset: SurfaceAsset; chrome: PanelChrome; order?: PrefOrder }) {
  const { values, onChange, title } = useAssetBinding(asset);
  const tree = useMemo(() => nestPrefValues(values), [values]);
  const schema = useMemo(() => orderPrefGroup(asset.schema, order), [asset.schema, order]);
  const header = useSurfaceFocus<HTMLDivElement>(asset.id, undefined, switchButton);
  return (
    <SidebarPanel
      headerRef={header}
      title={title ?? asset.label}
      collapsed={chrome.collapsed}
      onCollapsedChange={chrome.onToggleCollapse}
      {...(asset.row === 'command' ? {} : { onHide: chrome.onHide })}
      actions={<SurfaceSwitchButton asset={asset} current="panel" />}
    >
      <PrefsForm schema={schema} layout="list" values={tree} onChange={onChange ?? ignore} renderers={asset.renderers?.panel} />
    </SidebarPanel>
  );
}

/** A schema asset drawn as a labeled bar in the command strip; its context menu offers the other surfaces. */
export function SchemaBar({ asset, order, onReorder }: { asset: SurfaceAsset; order?: PrefOrder; onReorder?: (order: PrefOrder) => void }) {
  const { values, onChange } = useAssetBinding(asset);
  const { ref, onContextMenu } = useContextMenu(switchMenuId(asset.id));
  const slot = useSurfaceFocus(asset.id, ref);
  return (
    <div className={s.slot} ref={slot} onContextMenu={onContextMenu}>
      <PrefsBar
        schema={asset.schema} label={asset.label} values={values} onChange={onChange} renderers={asset.renderers?.bar}
        framed="segmented" overflow="menu"
        {...(order ? { order } : {})} {...(onReorder ? { onReorder } : {})}
      />
    </div>
  );
}

/** A schema asset drawn as a menu button in the command strip, the other surfaces offered at the menu's end and
 *  from the button's context menu. */
export function SchemaMenu({ asset, order }: { asset: SurfaceAsset; order?: PrefOrder }) {
  const { values, onChange } = useAssetBinding(asset);
  const { ref, onContextMenu } = useContextMenu(switchMenuId(asset.id));
  const schema = useMemo(
    (): PrefGroup => {
      const ordered = orderPrefGroup(asset.schema, order);
      return { ...ordered, children: { ...ordered.children, [SWITCH_KEY]: switchSchema(asset, 'menu') } };
    },
    [asset, order],
  );
  const slot = useSurfaceFocus(asset.id, ref, switchButton);
  return (
    <div className={s.slot} ref={slot} onContextMenu={onContextMenu}>
      <BarMenu label={asset.label} icon={resolveIcon(asset.schema.icon)} schema={schema} values={(path) => (values ? getOwn(values, path) : undefined)} {...(onChange ? { onChange } : {})} />
    </div>
  );
}
