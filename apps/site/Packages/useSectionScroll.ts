import { useEffect } from 'react';

/**
 * Scrolls to the heading whose id is `id` once the prose holding it has loaded. A section
 * the prose lacks leaves the page at its top.
 *
 * @param id the heading's id, which is its section's address; empty for no section
 */
export function useSectionScroll(id: string, loaded: boolean): void {
  useEffect(() => {
    if (loaded && id) document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }, [id, loaded]);
}
