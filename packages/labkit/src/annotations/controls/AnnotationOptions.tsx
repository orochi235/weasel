import { setToolOption } from '@weasel-js/routing';
import { useToolOptionParams } from '@weasel-js/routing/react';
import { ToolOptionsBar } from '@weasel-js/ui/components/ToolOptionsBar';
import { useDeferredValue } from 'react';
import { useLabChromeContext } from '../../chrome/LabChrome';
import { useLabCommandsOptional } from '../../lab/LabContext';
import { PersistedFloatingPanel } from '../../primitives/PersistedFloatingPanel';
import type { TrialTool } from '../../tools/types';
import { useLabMarkStores } from '../records/labMarkStores';
import { useMarkGesture } from '../markModel/markGesture';
import { selectionBar, selectionToRestyle } from './paletteSelection';
import { useLabToolOptionValues } from './useLabToolOptions';

/** Props for `<AnnotationOptions>`. */
export interface AnnotationOptionsProps {
  /** The lab's tools, annotation tools included: the active one's options are drawn. */
  tools: readonly TrialTool[];
}

/**
 * The lab's floating options palette. With a tool that declares options, it draws them: the style the next mark is
 * drawn in. With Select and marks selected, it draws their style and restyles them: in one trial, the focused one
 * where several have a selection. Otherwise it is not there.
 */
export function AnnotationOptions({ tools }: AnnotationOptionsProps) {
  const { activeToolId } = useLabChromeContext();
  const values = useLabToolOptionValues();
  const stores = useLabMarkStores();
  const focusedTrialId = useLabCommandsOptional()?.focusedTrialId ?? null;
  const tool = tools.find((t) => t.id === activeToolId);
  const options = tool?.options;
  const params = useToolOptionParams(options && tool, values);
  // One undo step per burst of edits to one field of one selection, as a trial's config writes are.
  const gesture = useMarkGesture('restyle');

  const bar =
    tool && options && params
      ? {
          label: tool.label,
          schema: options.prefs,
          values: params,
          onChange: (path: string, value: unknown) =>
            setToolOption(tool.id, options, values, path, value),
        }
      : selectionBar(
          activeToolId === 'select' ? selectionToRestyle(stores, focusedTrialId) : null,
          gesture,
        );
  // Mounted a render late: a tool or a selection set while a trial lays out arrives inside that layout's
  // ResizeObserver callback, and the panel's own observer begun there is reported as a loop.
  const shown = useDeferredValue(bar !== null);
  if (!bar || !shown) return null;
  return (
    <PersistedFloatingPanel
      className="lk-annotation-options"
      anchor="bottom-right"
      persist="annotation-options"
    >
      <ToolOptionsBar {...bar} />
    </PersistedFloatingPanel>
  );
}
