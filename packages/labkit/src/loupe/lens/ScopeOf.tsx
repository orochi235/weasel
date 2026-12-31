import type { ActionsRegistry } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { useEffect } from 'react';

/** Hands `onScope` the actions scope it renders in, a canvas's own when it is that canvas's child. */
export function ScopeOf({
  onScope,
}: {
  onScope: (registry: ActionsRegistry | null) => void;
}): null {
  const registry = useActionsRegistry();
  useEffect(() => {
    onScope(registry);
    return () => onScope(null);
  }, [onScope, registry]);
  return null;
}
