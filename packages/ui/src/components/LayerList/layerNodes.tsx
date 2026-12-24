import { Button, CLOSE_BUTTON_PROPS } from '../Button';
import { useControlAccess } from '../Disabled';
import { useNativeHold } from '../Disabled/nativeHold';
import type { TreeNode } from '../Tree';
import { icon } from '../../icons.gen';
import { Icon } from '../Icon/Icon';
import type { LayerListItem, LayerListProps } from './layerListProps';
import s from './LayerList.module.css';
import { soloLayer } from './layerSolo';
import { LockToggle, RowLabel } from './RowParts';

/** Which row, if any, has its rename field open, and how to open or close one. */
export interface Renaming {
  id: string | null;
  set(id: string | null): void;
}

/**
 * The tree `LayerList` draws for `items`: a node per layer, its toggles as the row's controls. A list that renames
 * is a treegrid from the start, even with no toggles, since its rename field is interactive content a treeitem may
 * not hold; switching only while a field is open would remount every row.
 */
export function layerNodes(items: readonly LayerListItem[], props: LayerListProps, renaming: Renaming): TreeNode[] {
  const withControls = !!(props.onVisibilityChange || props.onLockChange || props.onRemove || props.onRename);
  const node = (item: LayerListItem, inLocked: boolean): TreeNode => {
    const locked = inLocked || item.locked === true;
    return {
      id: item.id,
      label: (
        <RowLabel
          item={item} props={props} locked={locked} renaming={renaming.id === item.id}
          setRenaming={(on) => renaming.set(on ? item.id : null)}
        />
      ),
      textValue: item.label,
      leading: item.leading,
      trailing: item.nonPrinting || item.fixed ? <Marks item={item} /> : undefined,
      controls: withControls ? <Controls item={item} props={props} locked={locked} /> : undefined,
      muted: item.nonPrinting,
      immovable: item.fixed || locked,
      selectsAlone: item.fixed,
        ...(item.children ? { children: item.children.map((kid) => node(kid, locked)) } : {}),
    };
  };
  return items.map((item) => node(item, false));
}

/** What the row says of itself after its label: left out of export, or fixed in place. */
function Marks({ item }: { item: LayerListItem }) {
  return (
    <>
      {item.nonPrinting && <span className={s.nonPrintingMark}>Not printed</span>}
      {item.fixed && (
        <span className={s.lock} role="img" aria-label="Locked">
          <Icon name={icon('lock')} size={12} />
        </span>
      )}
    </>
  );
}

/** A row's toggles. A column the list has but this row lacks holds its width, so the columns line up. */
function Controls({ item, props, locked }: { item: LayerListItem; props: LayerListProps; locked: boolean }) {
  const { onVisibilityChange, onRemove } = props;
  // A read-only scope holds no action button of its own accord, and removing a layer changes the list.
  const access = useControlAccess();
  return (
    <>
      {onVisibilityChange &&
        (item.fixed || item.hideable === false ? (
          <span className={s.check} />
        ) : (
          <VisibilityCheck item={item} items={props.items} onChange={onVisibilityChange} />
        ))}
      <LockToggle item={item} props={props} />
      {onRemove &&
        (item.fixed || locked || item.removable === false ? (
          <span className={s.removeSlot} />
        ) : (
          <Button {...CLOSE_BUTTON_PROPS}
            aria-label={`Remove ${item.label}`}
            disabled={access.state !== 'enabled'}
            disabledReason={access.reason}
            onClick={() => onRemove(item.id)}
          />
        ))}
    </>
  );
}

function VisibilityCheck({ item, items, onChange }: {
  item: LayerListItem;
  items: readonly LayerListItem[];
  onChange: NonNullable<LayerListProps['onVisibilityChange']>;
}) {
  const hold = useNativeHold({});
  const report = hold.callbacks({ onChange }).onChange;
  return hold.wrap(
    <input
      className={s.check}
      type="checkbox"
      checked={item.visible !== false}
      {...hold.attrs}
      onChange={(e) => {
        // A checkbox's change comes from its click, so the event carries the click's modifiers.
        const alt = (e.nativeEvent as MouseEvent).altKey === true;
        const changes = alt ? soloLayer(items, item.id, 'visible') : { [item.id]: e.target.checked };
        // It receives the layers that change, so a solo that can change none reports nothing.
        if (Object.keys(changes).length > 0) report(changes);
      }}
      aria-label={`Show ${item.label}`}
    />,
  );
}
