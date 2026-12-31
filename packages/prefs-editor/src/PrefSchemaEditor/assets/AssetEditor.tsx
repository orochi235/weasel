import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { historyKey } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { ResizeHandle } from '@weasel-js/ui';
import { useKindsAnnex } from '../../KindEditor/useKindsAnnex';
import { AssetSidebar } from './AssetSidebar';
import { attrKeyOf, createAssetEdits } from './assetEdits';
import { AttributesPane } from '../attributes/AttributesPane';
import { useEditorActions } from '../palette/editorActions';
import { EditorBar } from '../EditorBar';
import { EmptyAssetEditor } from './EmptyAssetEditor';
import { DRAFT_NOTICE, EditorNotice } from '../EditorNotice';
import { type EditorPrefs, EditorPrefsButton, EditorPrefsProvider, useEditorPrefs } from '../editorPrefs';
import {
  type Asset, BUILTIN_KINDS, BUNDLE_LINKS, catalogOf, changedAttributes, changedPaths, type CustomKinds, type DocumentCodec, LAYOUT_LINKS, type LinkRule, type ListedAsset,
  NO_TYPES, overOf, type PrefTypes, sameRoots, type SchemaRoot, type ShownAsset, shownAssets, VALUE_LINKS, withRoots, type AssetSet,
} from '@weasel-js/prefs/edit';
import { ExportPanel, type SubmitChanges } from '../ExportPanel';
import { PANE_RANGE, usePaneWidths } from '../paneWidths';
import { Shelf } from '../palette/Shelf';
import { PreviewPane } from '../preview/PreviewPane';
import type { PrefSchemaEditorProps } from '../PrefSchemaEditor';
import { drawsNode } from '../preview/previewDrop';
import { usePreviewDrag } from '../preview/usePreviewDrag';
import { usePreviewDropZone } from '../preview/usePreviewDropZone';
import { useRowMarks } from '../structure/useRowMarks';
import { StructurePane } from '../structure/StructurePane';
import { useDocument, type EditorDocument } from '../useDocument';
import { useAssetChanges, type SubmitAssets, type AssetSetChanges } from './useAssetChanges';
import { useActionCatalog } from '../palette/useActionCatalog';
import { useBundleView } from './useBundleView';
import { useFieldDraft } from '../useFieldDraft';
import { useAssetView } from './useAssetView';
import s from '../PrefSchemaEditor.module.css';

const NO_KINDS: CustomKinds = {};

/** What a link drag sets down in each kind of asset. */
const LINKS: Record<ShownAsset['kind'], LinkRule> = { schema: VALUE_LINKS, layout: LAYOUT_LINKS, bundles: BUNDLE_LINKS };

/** What a value set in a layout's preview does: a pointer has no default of its own. */
const ignore = (): void => {};

/** Where Delete and Backspace belong to the control and not to the selection. */
const TEXT_ENTRY = 'input, textarea, select, [contenteditable]';

/** A key pressed in the editor: a history key steps, but for one in a field `drafts` says holds typing of its own to
 *  undo, and Delete or Backspace calls `remove`, given while anything is selected. */
function onEditorKey(e: KeyboardEvent<HTMLDivElement>, drafts: (target: EventTarget) => boolean, step: (to: 'undo' | 'redo') => void, remove: (() => void) | null): void {
  // A key pressed in a dialog of the editor's reaches here through React's tree, and is the dialog's.
  if (!e.currentTarget.contains(e.target as Node)) return;
  const to = historyKey(e);
  if (to) {
    if (drafts(e.target)) return;
    e.preventDefault();
    step(to);
    return;
  }
  // In a field the key edits the text; anywhere else it removes what is selected.
  if ((e.key === 'Delete' || e.key === 'Backspace') && remove && !(e.target as HTMLElement).closest(TEXT_ENTRY)) {
    e.preventDefault();
    remove();
  }
}

/** A step back or forward through `doc` that shows the asset it changed. */
function createStepper(doc: EditorDocument<AssetSet>, view: { stepped(before: AssetSet, after: AssetSet): void }): (to: 'undo' | 'redo') => void {
  return (to) => {
    const before = doc.current();
    doc.step(to);
    view.stepped(before, doc.current());
  };
}

/** Props for {@link AssetEditor}: {@link PrefSchemaEditorProps} over an asset set in place of one schema. */
export interface AssetEditorProps extends Omit<PrefSchemaEditorProps<PrefGroup>, 'schema' | 'onChange' | 'original' | 'onSubmit' | 'actionCatalog' | 'onActionCatalogChange'> {
  /** The assets edited. A set with none to show, empty or holding only a catalog of actions, is drawn as a message in
   *  the panes' place until it has one, and the history starts over then. */
  assetSet: AssetSet;
  onChange(next: AssetSet): void;
  /** Baseline for the change list. Default: the first `assetSet` seen with an asset to show. */
  original?: AssetSet;
  codec: DocumentCodec<AssetSet>;
  /** Whether two asset sets are one: the editor's own from a host's, and the baseline from an edit. Default: they hold the same
   *  roots under the same ids, which is all a draft keeps, so a host may make its asset set anew each time it draws. */
  same?: (a: AssetSet, b: AssetSet) => boolean;
  /** List the assets in a pane at the editor's far edge, to pick the one shown. Left out, the editor shows the first. */
  list?: boolean;
  /** Assets another editor holds, listed after this one's under the same headings. */
  elsewhere?: readonly ListedAsset[];
  /** Asset ids in the order the list shows them under each heading, this editor's and `elsewhere`'s alike, so two
   *  editors that list each other's show one order. Left out, each heading's are sorted by name. */
  order?: readonly string[];
  /** The reader picked one of `elsewhere`; the host shows it, in whatever holds it. */
  onElsewhere?(id: string): void;
  /** Called with the ids of the assets that differ from the baseline, when the editor mounts and whenever the set
   *  changes: what a host needs to mark them `changed` in the `elsewhere` of another editor. */
  onChangedAssets?(ids: ReadonlySet<string>): void;
  /** The asset shown when the editor mounts. Default: the first. */
  startOn?: string;
  /** Draws the preview of an asset in place of the editor's own: a panel as the host's own panel, a toolbar as its
   *  bar. `over` is the dialog a layout's pointers name settings in. Nothing returned leaves the editor's preview. */
  preview?(asset: Asset, over: SchemaRoot | undefined): ReactNode;
  /** Somewhere to send the changes: given, the Changes pane draws a Submit button that hands over every changed asset. */
  onSubmit?: SubmitAssets;
  /** Whether an asset's changes are listed in the Changes pane and handed over by Submit. Default: every asset's. */
  sends?(asset: Asset): boolean;
}

/** What the shown asset exports and has changed since its baseline: every change, the paths they touch, and the
 *  attributes changed on the row `lead`. */
function useShownChanges(changedAssets: AssetSetChanges, assetId: string, types: PrefTypes | undefined, lead: string | null) {
  const exported = changedAssets.exported(assetId, types);
  const changes = changedAssets.of(assetId);
  const changed = useMemo(() => changedPaths(changes), [changes]);
  const changedAttrs = useMemo(() => changedAttributes(changes, lead), [changes, lead]);
  return { exported, changes, changed, changedAttrs };
}

/**
 * The editor {@link PrefSchemaEditorProps} describes, over an asset set: it shows and edits one asset's root, and its
 * history and draft are the asset set's. With `list` its far pane lists the assets, to pick the one shown; picking is
 * not an edit, and an undo or a redo shows the asset it changed. A setting re-keyed, moved, or removed in a dialog
 * takes the pointers of every layout over that dialog with it, in the same step. A read-only asset takes no edit.
 *
 * An asset set's `actions` asset is the catalog its Actions pane lists: the reader drags its rows to sort and group
 * them, and a row picked there shows its attributes, where what a pref dragged out of it carries is edited. Start
 * one from `actionCatalog`. With none the pane lists the host's actions by their keys, and nothing sorts them.
 */
export function AssetEditor(props: AssetEditorProps) {
  const { assetSet, original, prefs } = props;
  const editorPrefs = useEditorPrefs(prefs);
  const empty = shownAssets(assetSet).length === 0;
  const [first, setFirst] = useState(assetSet);
  const seen = shownAssets(first).length > 0;
  if (!seen && !empty) setFirst(assetSet);
  const shared = { ...props, base: original ?? first, editorPrefs };
  return (
    <EditorPrefsProvider value={editorPrefs}>
      {empty ? <EmptyAssetEditor {...shared} emptied={seen} /> : <ShownAssetEditor {...shared} />}
    </EditorPrefsProvider>
  );
}

/** The editor over a set that holds an asset to show. */
function ShownAssetEditor(
  { assetSet, onChange, base, editorPrefs, codec, same = sameRoots, list = false, elsewhere, order, onElsewhere, onChangedAssets, startOn, preview, kinds = NO_KINDS, types = NO_TYPES, renderers, unplaced, actions, draftKey, draftStorage, onSubmit, sends, taken = false, prefs, bar, maxDepth = 2, rowMark, className }: AssetEditorProps & { base: AssetSet; editorPrefs: EditorPrefs },
) {
  const [opened] = useState(() => (draftKey === undefined ? null : codec.openDraft(draftKey, base, draftStorage)));
  const [notice, setNotice] = useState<string | null>(() => (opened ? DRAFT_NOTICE[opened.met] : null));
  const view = useAssetView(assetSet, opened?.value, draftKey, startOn);
  const { asset, expanded, setExpanded, selection } = view;
  const assetId = asset.id;
  const schema = asset.root;
  const readOnly = asset.readOnly === true;
  const pageless = asset.kind === 'layout' || asset.kind === 'bundles';
  const links = LINKS[asset.kind];
  const over = overOf(assetSet, asset);
  const bundles = useBundleView(asset, kinds);
  const kindsShown = bundles?.kinds ?? kinds;
  const [toolSlot, setToolSlot] = useState<HTMLDivElement | null>(null);
  const [shelfSlot, setShelfSlot] = useState<HTMLDivElement | null>(null);

  const latest = useLatest({ assetSet, schema, paths: selection.paths });
  // The actions selected when a drag opened a page, whose group's selection takes over from theirs.
  const actionsBefore = useRef<readonly string[]>([]);
  const { stage, drop, outside, dropping, beforeOpening } = usePreviewDropZone({
    assetId, schema: () => latest.current.schema, selected: () => latest.current.paths, maxDepth, pageless, locked: readOnly,
    onOpen: (paths, first) => {
      if (first) actionsBefore.current = ofActions ? catalog.selected : [];
      select(paths);
    },
    keeps: () => !editorPrefs.selectDropped, restore: (paths) => {
      selection.set(paths);
      if (paths.length === 0) catalog?.pick(actionsBefore.current);
    },
  });
  const doc = useDocument<AssetSet>({
    value: assetSet, onChange: (next) => onChange(withRoots(latest.current.assetSet, next)), base, same, codec, opened, draftKey, draftStorage, taken, onCommit: (before, after) => changedAssets.follow(before, after),
    selection: { get: () => [...view.recorded(beforeOpening.current ?? latest.current.paths), ...(catalog?.recorded() ?? [])], set: (ids) => { view.restore(ids); catalog?.restore(ids); } },
  });
  const step = createStepper(doc, view);

  const changedAssets = useAssetChanges(base, assetSet, same, onChangedAssets, sends);
  const { exported, changes, changed, changedAttrs } = useShownChanges(changedAssets, assetId, types, selection.lead);
  // Every changed asset `sends` takes is handed over, whichever is shown, and only those are recorded as sent.
  const carried = sends && ((set: AssetSet): AssetSet => ({ ...set, assets: set.assets.filter(sends) }));
  const submit: SubmitChanges | undefined = onSubmit && (() => doc.send(() => onSubmit(changedAssets.sent(types)), carried));
  const actionList = useEditorActions(actions);
  const catalog = useActionCatalog({ assetSet, current: () => latest.current.assetSet, actions: actionList, write: doc.commit, onPick: () => { selection.set([]); setNotice(null); } });
  // A row picked among the actions is what the attributes show, until one of the structure's is.
  const ofActions = catalog !== null && catalog.selected.length > 0;
  const picked = () => { catalog?.clear(); setNotice(null); };
  const treeMark = useRowMarks({ schema, over, changes, actions: actionList, bundles: bundles !== null, rowMark });
  const kindList = useMemo(() => [...BUILTIN_KINDS, ...Object.keys(kindsShown)], [kindsShown]);
  const widths = usePaneWidths(editorPrefs);
  const keepsSelection = () => dropping.current && !editorPrefs.selectDropped;
  const select = (paths: readonly string[]) => {
    if (keepsSelection()) return;
    selection.set(paths);
    picked();
  };
  const pick = (ids: Iterable<string>) => { selection.pick(ids); picked(); };
  /** Select nodes picked outside the tree, opening the branches above them so the tree shows them. */
  const reveal = (paths: readonly string[]) => {
    if (keepsSelection()) return;
    selection.reveal(paths);
    picked();
  };
  const filtered = useRef<ReadonlySet<string> | null>(null);
  const onFiltered = useCallback((rows: ReadonlySet<string> | null) => { filtered.current = rows; }, []);
  const { commit, moveTo, copyTo, aliasTo, setDefaultsFrom, remove, rename } = createAssetEdits(
    assetId, () => latest.current, doc.commit, links, expanded, pageless,
    { selection, setExpanded, filtered: () => filtered.current, keepsSelection, select, reveal },
  );
  // What was selected before a press in the preview, which selects the row pressed.
  const beforePress = useRef<readonly string[]>([]);
  const previewDrag = usePreviewDrag({
    stage, schema: () => latest.current.schema, pageless, links, place: outside,
    selected: () => latest.current.paths, onPick: (path) => reveal([path]),
    onMove: (paths, target) => moveTo(paths, target, beforePress.current),
    onCopy: (paths, target) => copyTo(paths, target, beforePress.current),
    onAlias: (paths, target) => aliasTo(paths, target, beforePress.current),
  });
  const fieldDraft = useFieldDraft(schema, catalogOf(assetSet)?.root);
  const attrKey = attrKeyOf(selection.paths);
  const annex = useKindsAnnex({ bar, kinds: kindsShown, types, renderers, prefs, className });

  // Capture: React Aria's fields and tree stop a keydown from bubbling past them.
  return annex.editor ?? (
    <div className={[s.editor, list && s.listed, className].filter(Boolean).join(' ')}
      style={widths.style}
      onFocusCapture={fieldDraft.onFocus}
      onKeyDownCapture={(e) => onEditorKey(e, fieldDraft.in, step, ofActions ? catalog.remove : selection.paths.length > 0 ? remove : null)}>
      <EditorBar lead={annex.lead} toolSlot={setToolSlot} canUndo={doc.canUndo} canRedo={doc.canRedo} onStep={step}
        draftSavedAt={doc.draftSavedAt} onDiscard={() => { doc.commit(base); select([]); }} prefs={<EditorPrefsButton prefs={editorPrefs} />} />
      <StructurePane schema={schema} onChange={commit} selected={selection.paths} lead={selection.lead} onPick={pick} onSelect={select} changed={changed} kinds={kindList} custom={kindsShown} renderers={renderers} types={types}
        expanded={expanded} onExpandedChange={setExpanded} unplaced={over || bundles ? undefined : unplaced} {...bundles?.structure} links={links} actions={catalog ?? undefined} outside={outside} outsideDraws={drawsNode(drop)} onMove={moveTo} onCopy={copyTo} onAlias={aliasTo} onRemove={remove} onFiltered={onFiltered}
        toolSlot={toolSlot} shelfSlot={shelfSlot} maxDepth={maxDepth} rowMark={treeMark} readOnly={readOnly} over={over} />
      <ResizeHandle className={s.structureHandle} {...widths.structure} {...PANE_RANGE.structure} aria-label="Resize structure" />
      <div className={s.middle}>
        <EditorNotice notice={notice} onDismiss={() => setNotice(null)} />
        {ofActions ? (
          <AttributesPane key="actions" catalog schema={catalog.root} paths={catalog.selected} onRename={ignore} onChange={(next) => catalog.commit(next, `attr:${catalog.selected.join(',')}`)}
            kinds={kindList} custom={kinds} types={types} renderers={renderers} actions={catalog.actions} readOnly={!catalog.editable} onNotice={setNotice} />
        ) : <AttributesPane key={`asset:${assetId}`} schema={schema} paths={selection.paths} onRename={rename}
          onChange={(next) => commit(next, attrKey)}
          added={selection.paths.length === 1 && changes.some((c) => c.op === 'add' && c.path === selection.lead)}
          changed={selection.paths.length > 1 ? undefined : changedAttrs}
          kinds={kindList} custom={kindsShown} types={types} renderers={renderers} actions={actionList ?? undefined} over={over} readOnly={readOnly || bundles?.locked(selection.paths)} onNotice={setNotice} />}
      </div>
      <ResizeHandle {...widths.attributes} {...PANE_RANGE.attributes} aria-label="Resize attributes" />
      <PreviewPane assetId={assetId} schema={schema} renderers={renderers} selected={selection.paths}
        onSelect={(path, how) => {
          // The root's own entry names no node to add to a selection.
          if (how.toggle && path !== null) { selection.toggle(path); picked(); }
          else reveal(how.range ?? (path === null ? [] : [path]));
        }} onDefaults={over ? ignore : setDefaultsFrom} stageRef={stage} drop={drop} onStagePointerDown={(e) => { beforePress.current = latest.current.paths; previewDrag.onPointerDown(e); }} ghost={previewDrag.ghost} pageless={pageless} over={over} readOnly={readOnly} hosted={preview?.(asset, over) ?? bundles?.preview(selection.lead)} />
      <Shelf slot={setShelfSlot}><ExportPanel schema={schema} types={types} exported={exported} changes={changedAssets.all} changesText={changedAssets.text} onSubmit={submit} /></Shelf>
      {list && <AssetSidebar width={widths.aside} assets={shownAssets(assetSet)} elsewhere={elsewhere} order={order} onElsewhere={onElsewhere} selected={assetId} changed={changedAssets.ids} onSelect={(id) => { view.show(id); picked(); }} />}
    </div>
  );
}
