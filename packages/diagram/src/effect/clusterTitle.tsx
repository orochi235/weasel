/** The field a cluster's title is renamed in, held over the title on the canvas. */
import { adoptCssOnce, useLatest } from '@weasel-js/react';
import { imeKey } from '@weasel-js/ui-input';
import { useMemo, useRef, useState, type ReactElement } from 'react';
import { titleIdOf } from '../containers/trait';
import { clusterLabelIdOf } from '../dataClusters';
import type { DiagramOverlay } from '../overlays';
import type { EditorLook } from './editorMapping';
import { renameCluster } from './clusterEdit';
import type { EffectDoc } from './types';

const FIELD_RULE = ':where([data-wzl-cluster-title]) { width: 16ch; font: inherit; font-weight: 700; text-align: center; }';

const TOP = { side: 'top', align: 'center' } as const;

const adoptFieldRule = (el: HTMLInputElement | null) => {
  if (el === null) return;
  adoptCssOnce(el, FIELD_RULE);
  el.focus();
  el.select();
};

/**
 * The overlay renaming cluster `renaming`, held over its title, or above its box
 * where it has none, or `null` for none. A new name is reported as
 * 'Rename group'; Escape, or the name it had, reports nothing.
 */
export function useClusterTitle(
  doc: EffectDoc,
  look: EditorLook,
  renaming: string | null,
  setRenaming: (id: string | null) => void,
  onChange: (next: EffectDoc, label: string) => void,
): readonly DiagramOverlay[] | null {
  const latest = useLatest({ doc, onChange });
  const cluster = renaming === null ? undefined : doc.pipeline.clusters?.find((g) => g.id === renaming);
  const id = cluster?.id;
  const was = cluster?.label ?? '';
  const over = id === undefined ? undefined : look === 'nodeGraph' ? titleIdOf(id) : was ? clusterLabelIdOf(id) : id;
  return useMemo(() => {
    if (id === undefined || over === undefined) return null;
    const done = (text: string | null) => {
      setRenaming(null);
      if (text === null) return;
      const current = latest.current;
      const title = current.doc.pipeline.clusters?.find((g) => g.id === id)?.label ?? '';
      if (text !== title.trim()) current.onChange(renameCluster(current.doc, id, text), 'Rename group');
    };
    const placement = over === id ? TOP : 'center';
    // Keyed by the cluster: what it is held over differs by look, and a new field would lose what was typed.
    return [{ key: id, target: over, placement, content: <ClusterTitleField key={id} initial={was} onDone={done} /> }];
  }, [id, was, over, setRenaming, latest]);
}

/** A text field holding `initial`: Enter or blur hands `onDone` edited text. Escape or unchanged text hands it `null`. */
export function ClusterTitleField({ initial, onDone }: { initial: string; onDone: (text: string | null) => void }): ReactElement {
  const [text, setText] = useState(initial);
  const [original] = useState(() => initial.trim());
  const done = useRef(false);
  const finish = (value: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(value === original ? null : value);
  };
  return (
    <input
      ref={adoptFieldRule}
      data-wzl-cluster-title=""
      aria-label="Group name"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (imeKey(e.nativeEvent)) return;
        if (e.key === 'Enter') finish(text.trim());
        else if (e.key === 'Escape') finish(null);
      }}
      onBlur={() => finish(text.trim())}
    />
  );
}
