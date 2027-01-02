import {
  useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type RefObject,
} from 'react';
import { IDENTITY_POSE_COMPOSITION, asNodeId, createScene, type NodeRoutingEntry, type Scene } from '@weasel-js/core';
import {
  isPrefLeaf, isPrefSection, prefAliasTarget, prefLeafAt, prefReader, prefSectionLeaves, prefValueAt, type PrefAlias, type PrefGroup,
  type PrefSection,
} from '@weasel-js/prefs';
import { SelectionPanel } from '@weasel-js/ui-canvas';
import {
  BarMenu,
  type BarMenuSources,
  DragGhost,
  InlineRange,
  type LeafRenderer,
  type PrefDrop,
  PrefsDialog,
  type PrefSelectHow,
  PrefsForm,
  ReadOnly,
  ResizeHandle,
  resolveIcon,
  setAtPath,
  SidebarPanel,
  Switch,
  useBarMenuResolver,
  useRegisteredActions,
} from '@weasel-js/ui';
import type { DefaultEdit } from '../attributes/defaults';
import { useEditorSize } from '../editorPrefs';
import { useHeldPlace } from './useHeldPlace';
import { DraggedNodes } from '../structure/NodeGhost';
import { childrenOf, placedOnly, sharedLeafKeys, type SchemaNode, type SchemaRoot, treePathOf, valuePathOf } from '@weasel-js/prefs/edit';
import { qty, zoom as zoomDisplay } from '@weasel-js/quantity';
import { drawsNode } from './previewDrop';
import { PaneHeader } from '../PaneHeader';
import { panelPathOf, treePathOfPanel } from './panelPaths';
import type { PreviewGhost } from './usePreviewDrag';
import s from '../PrefSchemaEditor.module.css';

export interface PreviewPaneProps {
  schema: SchemaRoot;
  renderers?: Record<string, LeafRenderer>;
  /** Tree path of the node to mark and bring into view. */
  selected?: readonly string[];
  /** The reader picked a node in the preview; its tree path, or `null` for the root. */
  onSelect?: (path: string | null, how: PrefSelectHow) => void;
  /** The reader set values in the preview; each becomes its leaf's default. */
  onDefaults(edits: readonly DefaultEdit[]): void;
  /** Set to the element the preferences form or the bar is drawn in, for a drag to be hit-tested against. A properties
   *  panel and a menu leave it unset, and take no drag. */
  stageRef?: RefObject<HTMLDivElement | null>;
  /** A drag over the form, which draws what is dragged where it would land. */
  drop?: PrefDrop | null;
  /** A press on the form, which may pick up what is under it. */
  onStagePointerDown?(e: PointerEvent): void;
  /** What follows the pointer while something from the form is dragged. */
  ghost?: PreviewGhost | null;
  /** The root files nothing onto pages, as a layout's does not: what sits directly under it is drawn, not left out as unplaced. */
  pageless?: boolean;
  /** The schema an alias is of a leaf in, where that is not `schema`: a layout's pointers name settings in its dialog. */
  over?: SchemaRoot;
  /** The host's own drawing of the schema, shown in place of the editor's. It takes no drop and marks no selection. */
  hosted?: ReactNode;
  /** The schema takes no edit: every control shows its default and changes nothing, and what is drawn can still be picked. */
  readOnly?: boolean;
  /** Names what is drawn, so a menu the reader closed stays closed through its edits and another one starts open. */
  assetId?: string;
}

/**
 * The schema drawn the way its reader draws it: a preferences form for a group, a properties panel for a section,
 * and a toolbar for a group drawn as a bar.
 */
export function PreviewPane({ schema, renderers, selected, onSelect, onDefaults, stageRef, drop, onStagePointerDown, ghost, pageless, over, hosted, readOnly = false, assetId }: PreviewPaneProps) {
  const shared = useMemo(() => [...sharedLeafKeys(schema), ...(over ? sharedLeafKeys(over) : [])], [schema, over]);
  if (hosted !== undefined && hosted !== null && hosted !== false) {
    return (
      <section className={`${s.pane} ${s.previewPane}`} aria-label="Live preview">
        <PaneHeader title="Live preview" />
        <div className={s.previewHosted}>{hosted}</div>
      </section>
    );
  }
  if (shared.length > 0) {
    return (
      <section className={`${s.pane} ${s.previewPane}`} aria-label="Live preview">
        <PaneHeader title="Live preview" />
        <div className={s.previewStage}>
          <p className={s.storedEmpty}>{`Two prefs share the key "${shared[0]}". Rename one in Structure to see the preview.`}</p>
        </div>
      </section>
    );
  }
  if (isPrefSection(schema)) return <SectionPreview schema={schema} renderers={renderers} selected={selected ?? NO_SELECTION} onSelect={onSelect} onDefaults={onDefaults} over={over} readOnly={readOnly} />;
  if (schema.as === 'menu') return <MenuPreview key={assetId} schema={schema} onDefaults={onDefaults} over={over} readOnly={readOnly} />;
  if (schema.as === 'bar') return <BarPreview schema={schema} renderers={renderers} selected={selected ?? NO_SELECTION} onSelect={onSelect} onDefaults={onDefaults} stageRef={stageRef} drop={drop} onStagePointerDown={onStagePointerDown} ghost={ghost} over={over} readOnly={readOnly} />;
  return <GroupPreview schema={schema} renderers={renderers} selected={selected ?? NO_SELECTION} onSelect={onSelect} onDefaults={onDefaults} stageRef={stageRef} drop={drop} onStagePointerDown={onStagePointerDown} ghost={ghost} pageless={pageless} over={over} readOnly={readOnly} />;
}

/** What a menu's schema holds to make rows of. */
interface MenuHolds {
  /** The kinds of its leaves, less the separators. */
  kinds: ReadonlySet<string>;
  /** A node of it, the root included, has a `showIf`. */
  conditional: boolean;
}

function menuHolds(root: PrefGroup): MenuHolds {
  const kinds = new Set<string>();
  let conditional = false;
  const walk = (node: SchemaNode): void => {
    conditional ||= node.showIf !== undefined;
    if (isPrefLeaf(node)) {
      if (node.kind !== 'separator') kinds.add(node.kind);
    } else Object.values(childrenOf(node) ?? {}).forEach(walk);
  };
  walk(root);
  return { kinds, conditional };
}

const ACTION_KINDS: ReadonlySet<string> = new Set(['action', 'actions']);

/** Why a menu holding `holds` draws no row. */
function whyNoRows({ kinds, conditional }: MenuHolds): string {
  if (kinds.size === 0) return 'This menu is empty. Drag an action from Actions onto it in Structure, or add a pref or a group to it there.';
  const none = 'None of this menu’s rows can be drawn: ';
  const acts = [...kinds].some((kind) => ACTION_KINDS.has(kind));
  const values = [...kinds].some((kind) => !ACTION_KINDS.has(kind) && kind !== 'alias');
  if (!values && !kinds.has('alias') && !conditional) return `${none}no action they name is registered here.`;
  const why = [
    ...(conditional ? ['is hidden by a condition'] : []),
    ...(kinds.has('alias') ? ['points at a setting that is hidden or missing'] : []),
    ...(acts ? ['names an action that is not registered here'] : []),
    ...(values ? ['is of a kind a menu does not draw'] : []),
  ];
  return `${none}each ${new Intl.ListFormat('en-US', { type: 'disjunction' }).format(why)}.`;
}

/** A root drawn as a menu: its button, with the menu open on each setting's default, or why it cannot open. */
function MenuPreview({ schema, onDefaults, over, readOnly }: Pick<GroupPreviewProps, 'schema' | 'onDefaults' | 'over' | 'readOnly'>) {
  const sources = useMemo<BarMenuSources>(() => ({
    values: prefReader(schema, NO_VALUES, over),
    onChange: (path, value) => onDefaults([[path.split('.'), value]]),
    ...(over ? { over } : {}),
  }), [schema, onDefaults, over]);
  useRegisteredActions();
  const resolve = useBarMenuResolver();
  const drawn = resolve(schema, sources).length > 0;
  return (
    <section className={`${s.pane} ${s.previewPane}`} aria-label="Live preview">
      <PaneHeader title="Live preview" />
      <div className={s.previewStage}>
        <ReadOnly when={readOnly}>
          <BarMenu label={schema.name || 'Menu'} icon={resolveIcon(schema.icon)} schema={schema} defaultOpen {...sources} />
        </ReadOnly>
        {!drawn && <p className={s.storedEmpty}>{whyNoRows(menuHolds(schema))}</p>}
      </div>
    </section>
  );
}

/** `how` with its range named as the editor names nodes, less any path that names none. */
function rangeIn(how: PrefSelectHow, treePath: (path: string) => string | null | undefined): PrefSelectHow {
  return how.range ? { ...how, range: how.range.flatMap((path) => treePath(path) ?? []) } : how;
}

/** A form's report of a pick, by value path, as one of a node of `schema`. */
const selectIn = (schema: PrefGroup, onSelect: NonNullable<PreviewPaneProps['onSelect']>) => (path: string, how: PrefSelectHow): void => {
  const at = path === '' ? null : treePathOf(schema, path);
  if (at !== undefined) onSelect(at, rangeIn(how, (row) => treePathOf(schema, row)));
};

function BarPreview({ schema, renderers, selected, onSelect, onDefaults, stageRef, drop, onStagePointerDown, ghost, over, readOnly }: GroupPreviewProps) {
  const [vertical, setVertical] = useState(false);
  const [zoom, setZoom] = useState(1);
  const own = useRef<HTMLDivElement | null>(null);
  const stage = stageRef ?? own;
  const { style: heldAt, ...held } = useHeldPlace(stage, !!drop);
  // A section inside an object is named by its object, whose row is the one that draws it.
  const marked = useMemo(() => selected.map((p) => valuePathOf(schema, p)), [schema, selected]);
  return (
    <section className={`${s.pane} ${s.previewPane}`} aria-label="Live preview">
      <PaneHeader title="Live preview">
        <Switch isSelected={vertical} onChange={setVertical}>Vertical</Switch>
        <label className={s.zoom}>
          <InlineRange aria-label="Zoom" min={1} max={4} step={0.25} value={zoom} onChange={(e) => setZoom(Number(e.currentTarget.value))} />
          <span className={s.zoomReadout}>{qty(zoom, zoomDisplay()).text}</span>
        </label>
      </PaneHeader>
      <div className={s.previewStage} ref={stage} onPointerDown={onStagePointerDown} {...held} style={{ '--preview-zoom': zoom, ...heldAt } as CSSProperties}>
        <PrefsForm className={s.previewBar} schema={schema} values={NO_VALUES} renderers={renderers} orientation={vertical ? 'vertical' : 'horizontal'}
          showHidden showEmpty markHidden drop={drop} selected={marked} over={over} readOnly={readOnly}
          onSelect={onSelect && selectIn(schema, onSelect)}
          onChange={(path, v) => onDefaults([[path.split('.'), v]])} />
        <PreviewDragGhost ghost={ghost} stageRef={stageRef} drop={drop} renderers={renderers} over={over ?? schema} />
      </div>
    </section>
  );
}

interface GroupPreviewProps {
  schema: PrefGroup;
  renderers?: Record<string, LeafRenderer>;
  selected: readonly string[];
  onSelect?: (path: string | null, how: PrefSelectHow) => void;
  onDefaults(edits: readonly DefaultEdit[]): void;
  stageRef?: RefObject<HTMLDivElement | null>;
  drop?: PrefDrop | null;
  onStagePointerDown?(e: PointerEvent): void;
  ghost?: PreviewGhost | null;
  pageless?: boolean;
  over?: SchemaRoot;
  readOnly: boolean;
}

/** What follows the pointer while the form draws the dragged node nowhere. */
function PreviewDragGhost({ ghost, stageRef, drop, renderers, over }: Pick<GroupPreviewProps, 'ghost' | 'stageRef' | 'drop' | 'renderers' | 'over'>) {
  if (!ghost || !stageRef?.current || drawsNode(drop)) return null;
  return (
    <DragGhost at={ghost} from={stageRef.current}><DraggedNodes node={ghost.node} topLevel={ghost.topLevel} count={ghost.count} renderers={renderers} over={over} /></DragGhost>
  );
}

function GroupPreview({ schema, renderers, selected, onSelect, onDefaults, stageRef, drop, onStagePointerDown, ghost, pageless = false, over, readOnly }: GroupPreviewProps) {

  const [showHidden, setShowHidden] = useState(true);
  const size = useEditorSize('previewWidth');
  const rail = useEditorSize('previewRailWidth');
  const own = useRef<HTMLDivElement | null>(null);
  const stage = stageRef ?? own;
  const { style: heldAt, ...held } = useHeldPlace(stage, !!drop);
  // What sits on no page is listed as unplaced, and the form would file it under a page of its own.
  const placed = useMemo(() => (pageless ? schema : placedOnly(schema)), [schema, pageless]);
  // A section inside an object is named by its object, whose row is the one that draws it.
  const marked = useMemo(() => selected.map((p) => valuePathOf(schema, p)), [schema, selected]);
  return (
    <section className={`${s.pane} ${s.previewPane}`} aria-label="Live preview">
      <PaneHeader title="Live preview">
        <Switch isSelected={showHidden} onChange={setShowHidden}>Show hidden</Switch>
      </PaneHeader>
      <div className={s.previewStage} ref={stage} onPointerDown={onStagePointerDown} {...held} style={{ '--preview-w': `${size.value}px`, ...heldAt } as CSSProperties}>
      <PrefsDialog inline onOpenChange={() => {}} layout="rail" rowsAcross={2} resizableRail railWidth={rail.value} onRailWidthChange={rail.onChange} dialogClassName={s.previewDialog}
        schema={placed} values={NO_VALUES} renderers={renderers} showHidden={showHidden} over={over} readOnly={readOnly}
        // An empty group is drawn too: it is somewhere to drop into.
        showEmpty markHidden drop={drop}
        selected={marked}
        onSelect={onSelect && selectIn(schema, onSelect)}
        onChange={(path, v) => onDefaults([[path.split('.'), v]])} />
      <ResizeHandle {...size} min={360} max={900} aria-label="Resize preview" />
      <PreviewDragGhost ghost={ghost} stageRef={stageRef} drop={drop} renderers={renderers} over={over ?? schema} />
      </div>
    </section>
  );
}

const NO_SELECTION: readonly string[] = [];

/** The form holds no values of its own, so every row shows its default. */
const NO_VALUES = {};

const KIND = 'preview';
const NODE = asNodeId('preview');
const ROUTING: readonly NodeRoutingEntry[] = [{ name: KIND, matches: () => true }];
const SELECTION = { current: [NODE] };

type PreviewScene = Scene<unknown, 'default', unknown>;

/**
 * A scene of one node holding each leaf's default at the node path its key names, and for a pointer into `over`
 * the default of the leaf it shows, at that leaf's path.
 */
function createPreviewScene(schema: PrefSection, over: SchemaRoot | undefined): PreviewScene {
  let node: { pose?: unknown; data?: unknown } = {};
  for (const [key, leaf] of prefSectionLeaves(schema.members)) {
    const shown = leaf.kind === 'alias' && over ? prefAliasTarget(leaf as PrefAlias, (at) => prefLeafAt(over, at)) : { path: key, leaf };
    if (shown && shown.leaf.default !== undefined) node = setAtPath(node, shown.path.split('.'), shown.leaf.default) as typeof node;
  }
  const scene: PreviewScene = createScene<unknown, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
  scene.add({ id: NODE, kind: 'mark', layer: 'default', pose: node.pose ?? {}, data: node.data ?? {} });
  return scene;
}

function SectionPreview({ schema, renderers, selected, onSelect, onDefaults, over, readOnly }: {
  schema: PrefSection;
  renderers?: Record<string, LeafRenderer>;
  selected: readonly string[];
  onSelect?: (path: string | null, how: PrefSelectHow) => void;
  onDefaults(edits: readonly DefaultEdit[]): void;
  over?: SchemaRoot;
  readOnly: boolean;
}) {
  // Each leaf's value as the node was seeded, which is no value for a key outside `pose` and `data`: only what an edit changed is a new default.
  const [scene, seeded] = useMemo(() => {
    const made = createPreviewScene(schema, over);
    const node = made.get(NODE);
    return [made, new Map(prefSectionLeaves(schema.members).map(([key]) => [key, JSON.stringify(prefValueAt(node, key))]))] as const;
  }, [schema, over]);
  useEffect(() => scene.subscribe(() => {
    const node = scene.get(NODE);
    const edits = [...seeded].flatMap(([key, was]): DefaultEdit[] => {
      const value = prefValueAt(node, key);
      return JSON.stringify(value) === was ? [] : [[key.split('.'), value]];
    });
    if (edits.length > 0) onDefaults(edits);
  }), [scene, seeded, onDefaults]);
  const marked = useMemo(() => selected.flatMap((path) => panelPathOf(schema, path) ?? []), [schema, selected]);
  return (
    <section className={`${s.pane} ${s.previewPane}`} aria-label="Live preview">
      <PaneHeader title="Live preview" />
      <div className={s.previewStage}>
        <SidebarPanel className={s.previewPanel}>
        <SelectionPanel scene={scene} selection={SELECTION} properties={[{ name: KIND, schema }]} routing={ROUTING}
          renderers={renderers} kindLabel={() => schema.name} marked={marked} markHidden over={over} readOnly={readOnly}
          onMark={onSelect && ((path, how) => {
            const at = treePathOfPanel(schema, path);
            if (at !== null) onSelect(at, rangeIn(how, (row) => treePathOfPanel(schema, row)));
          })} />
        </SidebarPanel>
      </div>
    </section>
  );
}
