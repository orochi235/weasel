import { useLayoutEffect, useMemo, useReducer, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { historyKey } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import { isPrefLeaf, prefObjectWithField, prefStoredReset, repairPrefValue, type PrefObject } from '@weasel-js/prefs';
import {
  benchKinds, benchSchemas, choiceOf, differingValue, type CustomKinds, nodeAt, NO_TYPES, type PrefTypes, SAMPLE_KEY,
  sampleLeafOf, type SchemaRoot,
} from '@weasel-js/prefs/edit';
import { ActionButton, Icon, type LeafRenderer, ResizeHandle, ToggleChips, ToolGroup, useControlAccess } from '@weasel-js/ui';
import { AttributesPane } from '../PrefSchemaEditor/attributes/AttributesPane';
import { EditorPrefsProvider, useEditorPrefs, useEditorSize, type PrefSchemaEditorPrefs } from '../PrefSchemaEditor/editorPrefs';
import { useFittedPanes } from '../PrefSchemaEditor/paneWidths';
import { useFieldDraft } from '../PrefSchemaEditor/useFieldDraft';
import { icon } from '../icons.gen';
import { KindList } from './KindList';
import { Surfaces, type BenchSurface } from './Surfaces';
import { useBench, type BenchHold } from './useBench';
import s from './KindEditor.module.css';

/** Props for {@link KindEditor}. */
export interface KindEditorProps {
  /** Attribute schemas for the host's own kinds, by kind: each is offered beside the built-in ones. */
  kinds?: CustomKinds;
  /** Types to offer beside the kinds: leaves made with `namedPrefType`. */
  types?: PrefTypes;
  /** Renderers for the host's kinds, drawn on every surface. A key naming a built-in kind replaces its control there too. */
  renderers?: Record<string, LeafRenderer>;
  /** The kind, or a type's picker value, shown when the editor mounts. Default: `number`. */
  startOn?: string;
  /** Surfaces of the host's own, drawn after the kit's. */
  surfaces?: readonly BenchSurface[];
  /** Where the panes' widths are kept: the store a schema editor keeps its settings in. */
  prefs?: PrefSchemaEditorPrefs;
  /** The host's own controls, set first in the bar across the editor's top. */
  bar?: ReactNode;
  className?: string;
}

const HOLDS: ReadonlyArray<{ value: BenchHold; label: string; tooltip: string }> = [
  { value: 'disabled', label: 'Disabled', tooltip: 'Every surface held disabled' },
  { value: 'readOnly', label: 'Read-only', tooltip: 'Every surface held read-only' },
  { value: 'mixed', label: 'Mixed', tooltip: 'The value differs across what the surfaces edit' },
  { value: 'error', label: 'Error', tooltip: 'The form shows an error under the row' },
  { value: 'changed', label: 'Changed', tooltip: 'The form marks the row changed' },
];

const PANE_RANGE = { list: { min: 140, max: 400 }, attributes: { min: 220, max: 720 } } as const;

const NO_KINDS: CustomKinds = {};
const ignore = (): void => {};

/**
 * A bench for one leaf kind: pick a kind, built-in or the host's own, or a type, and a sample leaf of it is drawn on
 * every surface a schema draws a leaf on at once — a preferences form, a node's properties, a bar, tool options, a
 * popover, a menu, and the ghost a schema editor drags — all holding one value, so an edit on any of them shows on the
 * rest. The sample's attributes are edited beside them, and a strip of states (disabled, read-only, mixed, error,
 * changed) holds every surface at once. Each change is a step that Undo and Redo, or Mod+Z and Shift+Mod+Z, take back,
 * but for a text field holding typing the bench has not taken, which undoes that itself.
 */
export function KindEditor({ kinds = NO_KINDS, types = NO_TYPES, renderers, startOn = 'number', surfaces, prefs, bar, className }: KindEditorProps) {
  const doc = useBench(() => ({ leaf: sampleLeafOf(startOn, types, kinds), sample: {}, stored: undefined, holds: [] }));
  const { leaf, holds, sample } = doc.bench;
  // The stored value is left as it was, so widening an attribute again brings it back.
  const value = useMemo(() => repairPrefValue(leaf, doc.bench.stored ? doc.bench.stored.value : prefStoredReset(leaf)), [leaf, doc.bench.stored]);
  // The inspector's field redraws a pass after `value` changes, once its scene holds it, so typing settles on that pass.
  const [drawn, redraw] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => { redraw(); }, [value]);
  const fieldDraft = useFieldDraft(leaf, drawn);
  const editorPrefs = useEditorPrefs(prefs);
  const { ref: fitted, widths, restMin } = useFittedPanes({
    list: { size: useEditorSize('kindListWidth', editorPrefs, PANE_RANGE.list), range: PANE_RANGE.list },
    attributes: { size: useEditorSize('kindAttributesWidth', editorPrefs, PANE_RANGE.attributes), range: PANE_RANGE.attributes },
  });
  const runs = useMemo(() => {
    const k = benchKinds(kinds, types);
    return [{ title: 'Built in', choices: k.builtin }, { title: 'This app’s', choices: k.custom }, { title: 'Types', choices: k.types }];
  }, [kinds, types]);
  const kindList = useMemo(() => runs.slice(0, 2).flatMap(({ choices }) => choices.map(({ value }) => value)), [runs]);
  const canMix = useMemo(() => differingValue(leaf, value) !== undefined, [leaf, value]);
  const held = useMemo(() => new Set(canMix ? holds : holds.filter((hold) => hold !== 'mixed')), [canMix, holds]);
  const holdItems = useMemo(() => HOLDS.map((item) =>
    item.value === 'mixed' ? { ...item, disabled: !canMix, disabledReason: 'This sample has no alternate value' } : item), [canMix]);
  const attributeRoot = useMemo(() => benchSchemas(leaf).form, [leaf]);

  const pick = (choice: string) => {
    if (choice !== choiceOf(leaf)) doc.commit({ leaf: sampleLeafOf(choice, types, kinds), sample: {}, stored: undefined });
  };
  const editLeaf = (next: SchemaRoot) => {
    const made = nodeAt(next, SAMPLE_KEY);
    if (!made || !isPrefLeaf(made)) return;
    const changedKind = made.kind !== leaf.kind || choiceOf(made) !== choiceOf(leaf);
    doc.commit((before) => before.sample !== sample ? undefined : changedKind
      ? { leaf: made, sample: {}, stored: undefined }
      : { leaf: made }, changedKind ? undefined : 'attr');
  };
  const access = useLatest(useControlAccess().state);
  const setValue = (v: unknown, field?: string) => doc.commit((before) => {
    if (before.sample !== sample || access.current !== 'enabled'
      || before.holds.includes('disabled') || before.holds.includes('readOnly')) return;
    if (field === undefined) return { stored: { value: v } };
    if (before.leaf.kind !== 'object') return;
    const current = before.stored ? before.stored.value : prefStoredReset(before.leaf);
    return { stored: { value: prefObjectWithField(before.leaf as PrefObject, current, field, v) } };
  }, 'value');
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const to = historyKey(e);
    if (!to || e.defaultPrevented || fieldDraft.in(e.target)) return;
    e.preventDefault();
    doc.step(to);
  };
  const style = {
    '--kind-list-w': `${widths.list.value}px`, '--kind-attributes-w': `${widths.attributes.value}px`, '--rest-min': restMin,
  } as CSSProperties;

  return (
    <EditorPrefsProvider value={editorPrefs}>
      <div ref={fitted} className={[s.editor, className].filter(Boolean).join(' ')} style={style} onFocusCapture={fieldDraft.onFocus} onKeyDown={onKey}>
        <div className={s.bar} role="group" aria-label="Kind tools">
          <div className={s.barLead}>{bar}</div>
          <ToggleChips aria-label="States" items={holdItems} value={canMix ? holds : holds.filter((hold) => hold !== 'mixed')} onChange={(next) => doc.commit((before) => ({
            holds: !canMix && before.holds.includes('mixed') ? [...next, 'mixed'] : next,
          }))} />
          <div className={s.barEnd}>
            <ToolGroup aria-label="Value and history">
              <ActionButton icon={<Icon name={icon('ui:reset')} />} label="Reset value" tooltip="Every surface back to the sample's default"
                disabled={doc.bench.stored === undefined} onPress={() => doc.commit({ stored: undefined })} />
              <ActionButton icon={<Icon name={icon('core:undo')} />} label="Undo" disabled={!doc.canUndo} onPress={() => doc.step('undo')} />
              <ActionButton icon={<Icon name={icon('core:redo')} />} label="Redo" disabled={!doc.canRedo} onPress={() => doc.step('redo')} />
            </ToolGroup>
          </div>
        </div>
        <KindList runs={runs} selected={choiceOf(leaf)} onSelect={pick} />
        <ResizeHandle className={s.listHandle} {...widths.list} aria-label="Resize kinds" />
        <div className={s.attributes}>
          <AttributesPane schema={attributeRoot} paths={[SAMPLE_KEY]} onChange={editLeaf} onNotice={ignore}
            kinds={kindList} custom={kinds} types={types} renderers={renderers} />
        </div>
        <ResizeHandle className={s.attributesHandle} {...widths.attributes} aria-label="Resize attributes" />
        <div className={s.surfacesPane}>
          <Surfaces leaf={leaf} value={value} setValue={setValue} holds={held} renderers={renderers} extra={surfaces} />
        </div>
      </div>
    </EditorPrefsProvider>
  );
}
