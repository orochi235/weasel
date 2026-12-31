import { AmbientContributionsBoundary } from '@weasel-js/core';
import {
  ActionsProvider,
  ActiveToolContextProvider,
  DepRegistryProvider,
  PointerBoundary,
} from '@weasel-js/routing/react';
import { ThemeContext } from '@weasel-js/theme/react';
import { type Context, createElement, type ReactNode } from 'react';
import { AnnotationsContext } from '../annotations/controls/AnnotationsContext';
import { LabMarkStoresContext } from '../annotations/records/labMarkStores';
import { AnnotationPreloadContext } from '../annotations/records/preload';
import { CameraContext } from '../canvas/CameraInput';
import { CameraWheelContext } from '../canvas/CameraWheelContext';
import { CanvasStackContext } from '../canvas/CanvasStackContext';
import { CameraContributionsContext } from '../canvas/cameraContributions';
import { CameraGesturesContext } from '../canvas/cameraGestures';
import { CameraPublishContext, CameraRegistryContext } from '../canvas/cameraRegistry';
import { TransformChangesContext } from '../canvas/transformChanges';
import { DockFocusContext } from '../chrome/regions/dockFocus';
import {
  ClockRegistryContext,
  HeldClockContext,
  TrialClockContext,
  TrialRootContext,
} from '../clock/contexts';
import { TransportKeysContext } from '../clock/useTransportKeys';
import { LabOverContext, PendingOverContext } from '../config/over';
import { FieldChoicesContext } from '../controls/fieldChoices';
import { LightboxContext } from '../lightbox/LightboxContext';
import { LightboxLayersContext } from '../lightbox/LightboxLayers';
import { ReasonHostContext } from '../loupe/lens/LensNotes';
import { LensCellsContext } from '../loupe/lens/lensCells';
import { LabOwnedLiteContext } from '../loupe/lite/secondLoupe';
import { LensRegionsContext } from '../loupe/regions/lensRegionContext';
import { TrialGuidesContext } from '../rulers/trialGuides';
import { LabStoreContext, TrialIdContext, TrialWritersContext } from '../state/context';
import { PersistenceContext } from '../state/Persistence';
import { SurfaceCanvasContext, SurfaceContext } from '../surface/SurfaceContext';
import { FloatSidebarContext } from '../trial/FloatSidebar';
import { LabLoupeSwitchContext, LoupeSwitchContext } from '../trial/loupeSwitch';
import { TrialDragContext } from '../trial/TrialDragContext';
import { TrialConfigChangeContext } from '../trial/trialConfigChange';
import { TrialHistoryContext } from '../trial/trialHistory';
import { TrialResetsContext } from '../trial/trialResets';
import { TrialTitleContext } from '../trial/trialTitle';
import { CameraMissingContext, OrbitViewContext } from '../trial/useOrbitView';
import { TrialOrbitContext } from '../trial/useTrialOrbit';
import { LabActionsContext } from './LabActions';
import { LabCommandsContext, LabContext } from './LabContext';
import { LabAmbientContext, LabEntriesContext } from './labAmbient';
import { LabChordsContext } from './labChords';
import { LabContextMenusContext } from './labContextMenus';
import { PanelHostContext, ShownPanelsContext } from './panelHost';
import { PresentationContext } from './presentation';

type Absent = readonly [Context<never>, unknown];
const absent = <T,>(ctx: Context<T>, value: T): Absent => [ctx as unknown as Context<never>, value];

const TRIAL_ABSENT: readonly Absent[] = [
  absent(TrialGuidesContext, null),
  absent(TrialIdContext, null),
  absent(TrialClockContext, null),
  absent(TrialRootContext, null),
  absent(TrialHistoryContext, null),
  absent(TrialTitleContext, null),
  absent(TrialOrbitContext, null),
  absent(OrbitViewContext, null),
  absent(CameraMissingContext, null),
  absent(LoupeSwitchContext, null),
  absent(TrialDragContext, null),
  absent(HeldClockContext, null),
  absent(TrialWritersContext, null),
  absent(TrialConfigChangeContext, null),
  absent(FloatSidebarContext, null),
  absent(DockFocusContext, null),
  absent(FieldChoicesContext, []),
  absent(TrialResetsContext, 0),
];

function withoutContexts(children: ReactNode, contexts: readonly Absent[]): ReactNode {
  return contexts.reduceRight<ReactNode>(
    (inner, [ctx, value]) => createElement(ctx.Provider, { value: value as never }, inner),
    children,
  );
}

export function TrialContextBoundary({ children }: { children: ReactNode }) {
  return withoutContexts(children, TRIAL_ABSENT);
}

/** Each context labkit defines, with what it reads as on a bare page. `LabBoundary.test.tsx` fails on one
 *  missing. */
const ABSENT: readonly Absent[] = [
  absent(LabStoreContext, null),
  absent(LabOwnedLiteContext, null),
  absent(PersistenceContext, null),
  absent(AnnotationPreloadContext, null),
  absent(LabContext, null),
  absent(LabCommandsContext, null),
  absent(LabOverContext, null),
  absent(PendingOverContext, null),
  absent(LabActionsContext, false),
  absent(LabAmbientContext, null),
  absent(LabEntriesContext, new Map()),
  absent(LabContextMenusContext, null),
  absent(PresentationContext, null),
  absent(PanelHostContext, null),
  absent(ShownPanelsContext, null),
  absent(SurfaceContext, null),
  absent(SurfaceCanvasContext, { over: null, under: null }),
  absent(LightboxContext, null),
  absent(LightboxLayersContext, { below: [], above: [] }),
  absent(ClockRegistryContext, null),
  absent(CameraRegistryContext, null),
  absent(CameraGesturesContext, null),
  absent(LensCellsContext, null),
  absent(ReasonHostContext, null),
  absent(LensRegionsContext, null),
  absent(LabLoupeSwitchContext, null),
  absent(AnnotationsContext, null),
  absent(CameraPublishContext, null),
  absent(CameraWheelContext, null),
  absent(CameraContext, null),
  absent(CameraContributionsContext, []),
  absent(CanvasStackContext, null),
  absent(TransformChangesContext, null),
  absent(ThemeContext, null),
  absent(LabMarkStoresContext, null),
  absent(TransportKeysContext, null),
  absent(LabChordsContext, null),
];

/** Props for `<LabBoundary>`. */
export interface LabBoundaryProps {
  children: ReactNode;
}

/**
 * Renders its children as though no lab, trial or theme were above them: every context a `<Lab>` or a
 * `<Trial>` publishes reads as absent below it, so a labkit piece mounted inside a trial behaves the way it
 * does on a bare page. The theme is hidden from context readers only: it adds no element, so CSS below still
 * inherits the outer theme's custom properties until something applies a theme of its own. A `<LabRoot>`
 * under it applies its own theme instead of deferring to the lab's, and a
 * `usePersistedState` under it keeps local state instead of writing into the enclosing lab's records. Its
 * children get an actions registry, dep registry and active tool of their own, which the enclosing lab's key
 * dispatcher never runs, and a canvas under it installs none of the ambient contributions (devtools' among them)
 * provided above it.
 *
 * For a host that shows arbitrary content inside a trial, such as a component workshop; a lab's own chrome
 * never needs it.
 */
export function LabBoundary({ children }: LabBoundaryProps) {
  return withoutContexts(
    <AmbientContributionsBoundary>
      <DepRegistryProvider>
        <ActionsProvider>
          <ActiveToolContextProvider>
            <PointerBoundary>
              <TrialContextBoundary>{children}</TrialContextBoundary>
            </PointerBoundary>
          </ActiveToolContextProvider>
        </ActionsProvider>
      </DepRegistryProvider>
    </AmbientContributionsBoundary>,
    ABSENT,
  );
}
