import { useActiveToolContext } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import { useEffect, useRef } from 'react';
import { annotationToolFor } from './toolMap';

/** Props for `ToolBridge`. */
export interface ToolBridgeProps {
  /** The weasel tool the trial's tool drives. */
  toolId: string;
  /** Told the annotation tool the pane's canvas switched to by itself, a key of its own keymap. */
  onActivate?: (annotationTool: string) => void;
}

/** Keeps the trial's tool and the weasel scope this pane owns one tool: pushes the trial's in, and hands a tool the
 *  canvas activates itself back out, so the rail and the insert factory follow it. Its own component because the
 *  context only exists below `<WeaselProvider>`. */
export function ToolBridge({ toolId, onActivate }: ToolBridgeProps) {
  const { active, setActive } = useActiveToolContext();
  const tell = useLatest(onActivate);
  const set = useLatest(setActive);
  const now = useLatest(active);
  // The tool last pushed in, and whether the canvas has held it since.
  const asked = useRef<string | null>(null);
  const caught = useRef(false);
  useEffect(() => {
    asked.current = toolId;
    caught.current = now.current === toolId;
    set.current(toolId);
  }, [toolId, now, set]);
  const last = useRef(active);
  useEffect(() => {
    const before = last.current;
    last.current = active;
    if (active === before) return;
    if (active === asked.current) {
      caught.current = true;
      return;
    }
    // Until the canvas holds the pushed tool, a move is it settling (its opening tool, or one pushed earlier that
    // the trial has since left), not a pick: handing that back would undo the trial's tool, which pushes it again.
    if (!caught.current) {
      if (asked.current !== null) set.current(asked.current);
      return;
    }
    const tool = active === null ? undefined : annotationToolFor(active);
    if (tool) tell.current?.(tool);
  }, [active, set, tell]);
  return null;
}
