import type { MouseEvent, ReactNode } from 'react';
import { formatRoute } from '../../route/url';
import { useEnv } from './envContext';

/** A link to `id` in the workshop. A plain click opens it in place; a modified one is left to the browser. */
export function OpenLink({ id, className, children }: { id: string; className: string; children: ReactNode }) {
  const env = useEnv();
  const follow = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    env.open(id);
  };
  return (
    <a className={className} href={env.href?.(id) ?? formatRoute({ story: id, params: {} })} onClick={follow}>
      {children}
    </a>
  );
}
