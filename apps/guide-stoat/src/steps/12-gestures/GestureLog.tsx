import { useEffect, useRef, useState } from 'react';
import type { SceneCanvasApi } from '@weasel-js/core';
import {
  describeRoute, formatRoute, inputRouteOf, matchSpec, parseRoute, routeToSpec, specificity, type GestureSpec,
  type InputEvent,
} from '@weasel-js/gestures';
import { Input } from '@weasel-js/ui/components/Input';
import { watchGestures } from './watchGestures';

/** How many rows the log keeps. An older one drops off the bottom. */
const LOG_LIMIT = 12;

/** One row: a route, the latest event written as it, and how many came in a row. */
interface Logged {
  key: number;
  route: string;
  sentence: string;
  event: InputEvent;
  count: number;
}

/** The physical key a key event came from, which a typed route can name and the route written for the event leaves
 *  out. */
const keyCodeOf = (e: InputEvent) => (e.kind === 'key' || e.kind === 'keyHeld' ? e.code : undefined);

/** A typed route read as a spec, or why it is not one. */
// --8<-- [start:read-route]
type Typed = { spec: GestureSpec; sentence: string } | { error: string };

function readRoute(text: string): Typed | null {
  if (text.trim() === '') return null;
  try {
    const parsed = parseRoute(text);
    return { spec: routeToSpec(parsed), sentence: describeRoute(parsed) };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}
// --8<-- [end:read-route]

/** Every gesture the canvas sees, newest first, as a route; and a field that marks the rows a typed route matches. */
export function GestureLog({ canvas }: { canvas: SceneCanvasApi | null }) {
  const [log, setLog] = useState<readonly Logged[]>([]);
  const [text, setText] = useState('');
  const nextKey = useRef(0);
  // --8<-- [start:watch-gestures]
  useEffect(() => {
    const element = canvas?.element;
    if (!canvas || !element) return;
    const toWorld = (clientX: number, clientY: number) => {
      const at = canvas.clientToWorld(clientX, clientY);
      return at && { x: at[0], y: at[1] };
    };
    return watchGestures(element, toWorld, (event) => {
      const parsed = inputRouteOf(event);
      if (!parsed) return;
      const row = { key: nextKey.current++, route: formatRoute(parsed), sentence: describeRoute(parsed), event, count: 1 };
      setLog((rows) => {
        const [top, ...rest] = rows;
        // The same input again, as a wheel's turns are, counts on the row it already has: the same route, and for a key
        // the same physical key too, so Option+E and Option+U, both `keyDown(Dead) +alt`, keep a row each.
        if (top?.route === row.route && keyCodeOf(top.event) === keyCodeOf(event)) {
          return [{ ...top, event, count: top.count + 1 }, ...rest];
        }
        return [row, ...rows].slice(0, LOG_LIMIT);
      });
    });
  }, [canvas]);
  // --8<-- [end:watch-gestures]
  // --8<-- [start:route-input]
  const typed = readRoute(text);
  const spec = typed && 'spec' in typed ? typed.spec : null;
  return (
    <div className="stoat-gestures">
      <Input
        label="Match route" orientation="row" placeholder="[*:*] click +shift"
        value={text} onChange={setText} invalid={typed !== null && 'error' in typed}
      />
      <output aria-label="Route meaning">
        {typed === null ? '' : 'error' in typed ? typed.error : `${typed.sentence} Specificity ${specificity(typed.spec).join(', ')}.`}
      </output>
      <ol aria-label="Gestures">
        {log.map((row) => (
          <li key={row.key} title={row.sentence} data-match={spec && matchSpec(row.event, spec) ? '' : undefined}>
            <code>{row.route}</code>
            {row.count > 1 ? ` ×${row.count}` : ''}
          </li>
        ))}
      </ol>
    </div>
    // --8<-- [end:route-input]
  );
}
