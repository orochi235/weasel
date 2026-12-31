import { useEffect } from 'react';
import { multiplier, present } from '@weasel-js/quantity';
import { isDev } from '@weasel-js/registry';
import type { Scene } from 'core/scene/types';
import { undeclaredMagnifications } from 'interactions/actions/transforms/magnification';

const SETTLE_MS = 250;
const times = (n: number): string => present(n, multiplier({ places: 3 })).text;

/**
 * In development, warns when `scene` starts drawing a container's children at
 * a magnification its unit scopes do not declare in `drawnAt`, or at a new
 * one: what silently turned a 20″ cabinet into 30″ of board. Checks after
 * edits settle rather than on every frame of a drag.
 */
export function useMagnificationCheck(scene: Scene<unknown, string, unknown>): void {
  useEffect(() => {
    if (!isDev()) return;
    // Only the containers offending now, so a resize settling at size after size holds one entry.
    let warned = new Map<string, string>();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const check = (): void => {
      timer = null;
      const now = new Map<string, string>();
      for (const { id, drawn, declared } of undeclaredMagnifications(scene)) {
        const size = drawn.x === drawn.y ? times(drawn.x) : `${times(drawn.x)} by ${times(drawn.y)}`;
        const key = `${size}:${declared}`;
        now.set(id, key);
        if (warned.get(id) === key) continue;
        console.warn(
          `weasel: node "${id}" draws its children at ${size}, but its unit scopes declare ${times(declared)}. `
          + 'Set `units.drawnAt` on the node whose transform scales them, or correct the transform.',
        );
      }
      warned = now;
    };
    check();
    const unsubscribe = scene.subscribe(() => {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(check, SETTLE_MS);
    });
    return () => {
      unsubscribe();
      if (timer !== null) clearTimeout(timer);
    };
  }, [scene]);
}
