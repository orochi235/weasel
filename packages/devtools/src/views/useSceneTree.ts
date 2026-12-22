/** A root's scene tree, loaded a level at a time as branches open, and reloaded where it is open when the scene changes. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { DevtoolsNodeSummary } from '../protocol';
import { useLatest } from '@weasel-js/react';
import type { DevtoolsClient } from '../client';
import { coalesced } from './coalesced';

/** The key the top level is held under. */
const TOP = '';

export interface SceneTree {
  /** Each loaded level, by parent id; the top level under `''`. */
  levels: ReadonlyMap<string, readonly DevtoolsNodeSummary[]>;
  expanded: ReadonlySet<string>;
  setExpanded(ids: Set<string>): void;
  /** Why the top level could not be read, such as a scene not mounted yet. */
  error: string | null;
}

export function useSceneTree(client: DevtoolsClient, rootId: string): SceneTree {
  const [levels, setLevels] = useState<ReadonlyMap<string, readonly DevtoolsNodeSummary[]>>(new Map());
  const [expanded, setExpandedState] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [owner, setOwner] = useState({ client, rootId });
  if (owner.client !== client || owner.rootId !== rootId) {
    setOwner({ client, rootId });
    setLevels(new Map());
    setExpandedState(new Set());
    setError(null);
  }
  const expandedRef = useLatest(expanded);
  const readers = useRef(new Map<string, () => void>());
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    const activeReaders = readers.current;
    return () => { alive.current = false; activeReaders.clear(); };
  }, [client, rootId]);

  const load = useCallback((parent: string): void => {
    const pending = readers.current.get(parent);
    if (pending) return pending();
    const body = parent === TOP ? { type: 'get-children' as const } : { type: 'get-children' as const, nodeId: parent };
    const current = (): boolean => alive.current && readers.current.get(parent) === read;
    const read = coalesced(async () => {
      if (!current()) return;
      await client.request(rootId, body).then(
        (rows) => {
          if (!current()) return;
          setLevels((prev) => new Map(prev).set(parent, rows));
          if (parent === TOP) setError(null);
        },
        (err: Error) => {
          if (!current()) return;
          if (parent === TOP) setError(err.message);
          else {
            readers.current.delete(parent);
            setExpandedState((prev) => {
              if (!prev.has(parent)) return prev;
              const next = new Set(prev);
              next.delete(parent);
              return next;
            });
          }
          setLevels((prev) => {
            const next = new Map(prev);
            next.delete(parent);
            return next;
          });
        },
      );
    });
    readers.current.set(parent, read);
    read();
  }, [client, rootId]);

  useEffect(() => {
    load(TOP);
    return client.onChanged((id, areas) => {
      if (id !== rootId || !areas.includes('scene')) return;
      const open = expandedRef.current;
      setLevels((prev) => new Map([...prev].filter(([parent]) => parent === TOP || open.has(parent))));
      load(TOP);
      for (const id of open) load(id);
    });
  }, [client, rootId, load, expandedRef]);

  const setExpanded = useCallback((ids: Set<string>): void => {
    for (const id of expandedRef.current) if (!ids.has(id)) readers.current.delete(id);
    for (const id of ids) if (!expandedRef.current.has(id)) load(id);
    setLevels((prev) => new Map([...prev].filter(([parent]) => parent === TOP || ids.has(parent))));
    setExpandedState(ids);
  }, [load, expandedRef]);

  return { levels, expanded, setExpanded, error };
}
