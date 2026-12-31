import { useAction } from '@weasel-js/routing/react';
import type { Action } from '@weasel-js/routing';
import { createLayoutAction, type ParticipantSource } from '@weasel-js/diagram';
import { useMemo } from 'react';
import { CHART_ACTIONS } from './chartCommands';
import type { ChartPose, ChartScene } from './chartDocument';
import { icon } from './icons.gen';
import { chartPageTypeOf } from './pages/chartPageType';

/** Arrange › Auto layout lays out each page according to its diagram type, in one undo entry. */
export function autoLayoutAction(scene: ChartScene, participants: ParticipantSource<ChartPose>): Action {
  const action = createLayoutAction({
    id: CHART_ACTIONS.autoLayout,
    label: 'Auto layout',
    source: participants,
    algorithmForPage: (page) => chartPageTypeOf(scene, page).layout ?? null,
  });
  return { ...action, icon: icon('autoLayout') };
}

/** Registers {@link autoLayoutAction}. */
export function useAutoLayoutCommand(scene: ChartScene, participants: ParticipantSource<ChartPose>): void {
  useAction(useMemo(() => autoLayoutAction(scene, participants), [scene, participants]));
}
