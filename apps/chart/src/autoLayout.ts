import { useAction, type Action } from '@weasel-js/core';
import { createLayoutAction, type DiagramType, type ParticipantSource } from '@weasel-js/diagram';
import { useMemo } from 'react';
import { CHART_ACTIONS } from './chartCommands';
import type { ChartPose } from './chartDocument';
import { icon } from './icons.gen';
import { can } from './menuBar';

/** Arrange › Auto layout: `type`'s layout over the chart, as one undo entry. Off while the layout would move nothing, and
 *  for a type with no layout. */
export function autoLayoutAction(type: DiagramType, participants: ParticipantSource<ChartPose>): Action {
  const look = { id: CHART_ACTIONS.autoLayout, label: 'Auto layout' };
  if (type.layout === undefined) {
    return { ...look, icon: icon('autoLayout'), invoker: { timing: 'immediate', run: () => {} }, enabled: () => can(false) };
  }
  return { ...createLayoutAction({ ...look, source: participants, algorithm: type.layout }), icon: icon('autoLayout') };
}

/** Registers {@link autoLayoutAction}. */
export function useAutoLayoutCommand(type: DiagramType, participants: ParticipantSource<ChartPose>): void {
  useAction(useMemo(() => autoLayoutAction(type, participants), [type, participants]));
}
