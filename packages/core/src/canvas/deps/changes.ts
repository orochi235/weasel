/**
 * `useDepChangeNotices` — tells the dep registry when path-edit state, its host, or the active mode changes. Sources are thunks, so nothing else lets chrome showing an
 * action's `enabled`, `active` or mode eligibility know to read them again. The
 * scene, history and selection are watched where they are published, by `useStandardDeps`.
 */
import { useEffect } from 'react';
import { useDepRegistry } from '@weasel-js/routing/react';

type Changes = { subscribe?(listener: () => void): () => void } | undefined;

export function useDepChangeNotices(pathEdit?: Changes, modes?: Changes, pathEditHost?: Changes): void {
  const registry = useDepRegistry();
  useEffect(() => pathEdit?.subscribe?.(() => registry.changed?.()), [pathEdit, registry]);
  useEffect(() => pathEditHost?.subscribe?.(() => registry.changed?.()), [pathEditHost, registry]);
  useEffect(() => modes?.subscribe?.(() => registry.changed?.()), [modes, registry]);
}
