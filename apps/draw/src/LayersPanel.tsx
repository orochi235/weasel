import { inheritedPaintIn, withInheritedPaint } from '@weasel-js/core';
import type { SelectionApi } from '@weasel-js/routing';
import { type Measurements, measurementOf } from '@weasel-js/measure';
import { paintChipColor, resolveFill } from '@weasel-js/paint';
import { decimal, qty } from '@weasel-js/quantity';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { useContextMenu } from '@weasel-js/ui/components/Menu';
import { ANNOTATION_LAYER_ROW, useSceneLayerList } from '@weasel-js/ui-canvas/components/SceneLayerList';
import { LayerList, type LayerListItem } from '@weasel-js/ui/components/LayerList';
import { type CSSProperties, type MouseEvent, type ReactElement, useSyncExternalStore } from 'react';
import type { DrawScene, WeaselDrawData } from './drawDocument';
import { effectNodeName } from './nodeKinds';
import { usePref } from './prefs';

/** The id of the fixed "Background" row in the Layers panel: `__background__`, or with a suffix where a node of
 *  `scene` already holds that id, since a row id shares the scene's ids. Selecting this row surfaces the Document
 *  properties branch in the Properties panel; clicking any real node clears it. */
export function backgroundRowIdIn(scene: Pick<DrawScene, 'get'>): string {
  let id = '__background__';
  for (let k = 1; scene.get(id as never) !== undefined; k++) id = `__background__${k}`;
  return id;
}

const AT = decimal({ places: 1, grouping: false });

/**
 * The color chip on a layer row. Every node kind keeps its paint in
 * `data.fill`, text included; a node with no fill shows no chip.
 */
export function LayerSwatch({ color }: { color: string | undefined }): ReactElement | null {
  if (color === undefined) return null;
  // A custom property rather than a class: the chip's color is the node's data.
  return <span className="wd-layer-swatch" style={{ '--wd-swatch': color } as CSSProperties} aria-hidden="true" />;
}

export function layerSwatch(data: Pick<WeaselDrawData, 'fill'>): string | undefined {
  const fill = resolveFill(data.fill);
  return fill ? paintChipColor(fill.paint) : undefined;
}

/** `text` as a row's name, or undefined when it shows nothing: an empty sticky note's text, a cleared label. */
function named(text: string | undefined): string | undefined {
  return text === undefined || text.trim() === '' ? undefined : text;
}

/** Whether `id` is a fixed row of `items` (a page, the Background), which has no row menu. */
function isFixedRow(items: readonly LayerListItem[], id: string): boolean {
  return items.some((it) => (it.id === id ? it.fixed === true : isFixedRow(it.children ?? [], id)));
}

export interface LayersContentProps {
  scene: DrawScene;
  selection: SelectionApi;
  measurements: Measurements;
  backgroundColor: string;
  docSelected: boolean;
  setDocSelected: (v: boolean) => void;
}

/**
 * What the Layers asset shows: a row per node, front to back, and a fixed Background
 * row last. Each row hides, locks and renames its node; a name is
 * `data.label`, shown in place of a text node's text or an effect's name. With
 * `ui.showAnnotations` on, the annotation layer — the measurements — and each
 * measurement are listed too, marked not printed; picking one there picks the
 * measurement, as a click on it does.
 */
export function LayersContent(props: LayersContentProps): ReactElement {
  const { scene, selection, measurements: ms, docSelected, setDocSelected } = props;
  const [showAnnotations, setShowAnnotations] = usePref('ui.showAnnotations');
  const picked = useSyncExternalStore(ms.picked.subscribe, ms.picked.get, ms.picked.get);
  const base = useSceneLayerList({
    scene,
    selection,
    itemFor: (node) => {
      const m = measurementOf(node);
      if (m) return { label: named(node.data.label) ?? `Measurement ${qty(m.distance, AT).text}` };
      const data = node.data;
      const shown = withInheritedPaint(data, inheritedPaintIn(scene, node));
      return { label: named(data.label) ?? named(data.text) ?? effectNodeName(data) ?? node.id, leading: <LayerSwatch color={layerSwatch(shown)} /> };
    },
    rename: (node, label) => ({ ...node.data, label }),
    ...(showAnnotations
      ? { annotations: { picked, pick: (id: string | null) => ms.picked.set(id as never), labelOf: () => 'Measurements' } }
      : {}),
  });

  // A pinned, fixed virtual "Background" row. Selecting it routes to the
  // Document properties branch instead of the kit `SelectionApi` (the
  // synthetic id is not a real NodeId and would corrupt scene queries).
  const backgroundId = backgroundRowIdIn(scene);
  const backgroundRow: LayerListItem = {
    id: backgroundId,
    label: 'Background',
    leading: <LayerSwatch color={props.backgroundColor} />,
    fixed: true,
  };
  const onSelect = (ids: string[]): void => {
    if (ids.includes(backgroundId)) {
      setDocSelected(true);
      base.onSelectionChange([]);
    } else {
      setDocSelected(false);
      base.onSelectionChange(ids);
    }
  };
  const selectedIds = docSelected ? [backgroundId] : base.selectedIds;
  const { ref, onContextMenu: openRowMenu } = useContextMenu('draw.layerRow');
  const { onContextMenu: openMeasureMenu } = useContextMenu('draw.measureRow');
  const items = [...base.items, backgroundRow];
  // A row's menu acts on what the row stands for: a measurement's on that measurement, never on the content
  // selection its pick leaves alone; the annotation layer's row, which is no node, has none.
  const onRowContextMenu = (id: string, e: MouseEvent): void => {
    if (isFixedRow(items, id) || id.startsWith(ANNOTATION_LAYER_ROW)) return;
    if (!selectedIds.includes(id)) onSelect([id]);
    const node = scene.get(id as never);
    if (node?.layer === ms.layer && measurementOf(node) !== null) openMeasureMenu(e, { id });
    else openRowMenu(e);
  };

  return (
    <>
      <Checkbox isSelected={showAnnotations} onChange={setShowAnnotations}>Show annotations</Checkbox>
      <div ref={ref} style={{ display: 'contents' }}>
        <LayerList
          {...base}
          items={items}
          selectedIds={selectedIds}
          onSelectionChange={onSelect}
          onRowContextMenu={onRowContextMenu}
          empty="No nodes"
        />
      </div>
    </>
  );
}
