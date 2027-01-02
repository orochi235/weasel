import { getOwn } from '@weasel-js/registry';
import { useLayoutEffect, useRef } from 'react';
import { resolveCursor, type CursorSink, type ResolvedCursor } from '@weasel-js/cursor';
import type { ToolsApi } from '../../tools/overlayBinding';

function resolveToolsCursor(tools: ToolsApi): ResolvedCursor | undefined {
  // The tool input routes to, so a tool the mode bars shows no cursor of its own.
  const id = tools.routed;
  const tool = id === null ? undefined : getOwn(tools.registry, id);
  if (!tool?.cursor) return undefined;
  try {
    return resolveCursor(typeof tool.cursor === 'function' ? tool.cursor() : tool.cursor);
  } catch (err) {
    if (!reported.has(tool)) {
      reported.add(tool);
      console.error(`[weasel] tool "${id}" has a cursor that cannot be shown; it shows no cursor of its own until that is fixed.`, err);
    }
    return undefined;
  }
}

const reported = new WeakSet<object>();

/**
 * Writes the active tool's cursor to `sink` as its base, and `rest` (the
 * element's own cursor) for when the tool declares none. A null rest leaves the element's
 * cursor to its owner whenever the tool supplies none. Releases the base on unmount.
 *
 * The element and painted tier are read after refs attach, including after a surface swap.
 */
export function useToolCursor(
  sink: CursorSink,
  tools: ToolsApi | undefined,
  element: { readonly current: HTMLElement | null } | null,
  rest: string | null | undefined,
  painted = true,
): void {
  const tier = tools ? resolveToolsCursor(tools) : undefined;
  // Keyed on the value, not the object: the tier is rebuilt every render.
  const key = tier === undefined
    ? ''
    : tier.kind === 'css'
      ? `css|${tier.css}`
      : `${tier.glyph}|${tier.mark}|${tier.angle}|${tier.size}|${tier.worldRadius}|${tier.fallback}`;
  const previous = useRef<{ key: string; element: HTMLElement | null; rest: string | null | undefined; painted: boolean } | null>(null);
  useLayoutEffect(() => () => {
    previous.current = null;
    sink.release?.();
  }, [sink]);
  useLayoutEffect(() => {
    const input = element?.current ?? null;
    const last = previous.current;
    if (last?.key === key && last.element === input && last.rest === rest && last.painted === painted) return;
    previous.current = { key, element: input, rest, painted };
    if (rest === null && tier === undefined) sink.release?.();
    else sink.setBase(tier ?? null, rest ?? '');
  });
}
