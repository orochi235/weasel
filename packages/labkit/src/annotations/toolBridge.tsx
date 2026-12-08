import { useActiveToolContext, useLatest } from '@weasel-js/core';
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
  useEffect(() => {
    setActive(toolId);
  }, [toolId, setActive]);
  const tell = useLatest(onActivate);
  const pushed = useLatest(toolId);
  const last = useRef(active);
  useEffect(() => {
    const before = last.current;
    last.current = active;
    // Only a change of the canvas's own: the first answer, and one matching what was pushed in, are the trial's.
    if (active === before || active === null || active === pushed.current) return;
    const tool = annotationToolFor(active);
    if (tool) tell.current?.(tool);
  }, [active, pushed, tell]);
  return null;
}
