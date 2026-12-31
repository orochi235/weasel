import {
  SceneCanvas, type SceneCanvasApi, type PlacedPage, type ToolsApi, PATH_GEOMETRY_PROJECTION, type RenderLayer,
  createWorkspaceTintLayer,
} from '@weasel-js/core';
import type { SelectionApi } from '@weasel-js/routing';
import type { View } from '@weasel-js/geom';
import {
  type Measurements, createMeasurementsContribution, measureEndSource, MeasureReadout, useMeasureTool,
} from '@weasel-js/measure';
import { type UseSceneTextEditReturn } from '@weasel-js/text-tools';
import { usePathToolsTools } from '@weasel-js/path-tools';
import { useTextToolsTools } from '@weasel-js/text-tools';
import { unpackSvgFiles } from '@weasel-js/svg';
import { SceneGradientHandles } from '@weasel-js/ui-canvas/components/SceneGradientHandles';
import { Rulers } from '@weasel-js/ui-canvas/components/Rulers';
import { ToastRegion } from '@weasel-js/ui/components/Toast';
import { type ReactElement, type RefObject, useMemo } from 'react';
import { NoticesPublisher } from './NoticesPublisher';
import { drawToolOptionValues } from './toolOptions';
import type { DrawScene, WeaselDrawData, WeaselDrawLayer, WeaselDrawPose } from './drawDocument';
import { ModeBreadcrumb } from './modality/chrome/ModeBreadcrumb';
import { canvasAlphaFor, useEnteredGroupLabel, type DrawEnteredGroup } from './modality/enteredGroup';
import { useCanvasModes, useModeTargetLabel } from './modality/useCanvasModes';
import type { UseModalityReturn } from './modality/useModality';
import { useModeId } from '@weasel-js/modes/react';
import { OpacityHud } from './opacityScrub/OpacityHud';
import { type DocPages, PageStrip, reportPasteOmissions, usePaperLayer } from '@weasel-js/editor';
import { clipboardJsonReviver } from './persistence';
import { usePickColor } from './usePickColor';
import { DRAW_FEATURES } from './drawFeatures';
import { LastOperation } from './ui/LastOperation';
import { DRAW_TUNE } from './constraintKeys';
import { useEditorAmbient } from './useEditorAmbient';
import { useViewBounds } from './useViewBounds';
import { useGrid } from './useGrid';
import { useRulers } from './useRulers';
import { DRAW_NODE_ROUTING } from './nodeKinds';
import { usePathOverlays } from './usePathOverlays';
import { useSymmetry } from './useSymmetry';
import { useSpacingHints } from './useSpacingHints';
import { KIT_TOOLS, useActivePaints, useEyedropperTool, useOpacityScrubTool } from '@weasel-js/editing';

const DRAW_TOOLS = [KIT_TOOLS];

// OS-dropped and pasted SVG files unpack into real scene nodes rather than one embedded-image
// node. `clipboard.reviver` revives typed-array node data carried by weasel-JSON clipboard
// payloads. Module const: SceneCanvas keys its dep wiring off the prop identity.
const DRAW_INGESTION = {
  svg: { unpack: unpackSvgFiles },
  clipboard: { reviver: clipboardJsonReviver, onOmitted: reportPasteOmissions },
};

export interface WorkspaceProps {
  scene: DrawScene;
  selection: SelectionApi;
  /** Which measurement is picked; the measurements are nodes on the annotation layer. */
  measurements: Measurements;
  modality: UseModalityReturn;
  /** The entered group, which the loupe's source shares. */
  group: DrawEnteredGroup;
  /** The `.wd-canvas-host` element, which the text-edit overlay and the toasts mount in. */
  hostRef: RefObject<HTMLDivElement | null>;
  textEdit: UseSceneTextEditReturn;
  view: View;
  onViewChange: (view: View) => void;
  /** The workspace's measured size, which the canvas fills. */
  hostDims: { width: number; height: number };
  pages: DocPages;
  /** The page the grid, the symmetry center and the mode tint's strips go by: the one in view, or the last that was.
   *  The tint leaves every page in `pages` uncovered. */
  shownPage: Pick<PlacedPage, 'x' | 'y' | 'width' | 'height'> & { id?: string };
  /** Fits the view to the shown page, for `viewport.recenter`. */
  recenter: () => void;
  backgroundColor: string;
  onToolsCreated: (tools: ToolsApi) => void;
  /** The tools `onToolsCreated` handed over, or null before then. */
  tools: ToolsApi | null;
  /** What the eyedropper samples: the layers the loupe re-renders, so both read the same picture. */
  sampleLayers: readonly RenderLayer<unknown>[];
  onCanvas: (api: SceneCanvasApi | null) => void;
  openPalette: () => void;
  /** Holds the drawing's autosave while a replay shows; returns the release. */
  holdSave: () => () => void;
}

/**
 * The workspace: the striped area holding the canvas, which fills it, with the document's pages
 * drawn on the canvas as a world-space layer, over the page tabs.
 */
export function Workspace(props: WorkspaceProps): ReactElement {
  const { scene, selection, modality, hostRef, textEdit, view, onViewChange, backgroundColor, hostDims, recenter } = props;
  const { machine } = modality;
  const page = props.shownPage;

  const paperLayer = usePaperLayer(props.pages.visible, backgroundColor);
  const grid = useGrid(page, props.pages.placed, backgroundColor);
  const rulers = useRulers();
  const bounds = useViewBounds(props.pages.placed);
  const spacingHints = useSpacingHints();
  const pathOverlays = usePathOverlays();
  const symmetry = useSymmetry(scene, page);
  const { group } = props;
  const groupLabel = useEnteredGroupLabel(group, scene);
  const leaveAll = group.entered.leaveAll;
  const groupCrumb = useMemo(
    () => (groupLabel === null ? null : { label: groupLabel, onExit: leaveAll }),
    [groupLabel, leaveAll],
  );
  // The mode tint covers the workspace around the pages, not the pages themselves.
  // Bolder than the modes' own 0.12 so it reads through the stripes.
  const placedPages = props.pages.visible;
  const workspaceTint = useMemo(() => createWorkspaceTintLayer({
    registry: machine.registry,
    page: () => ({ x: page.x, y: page.y, width: page.width, height: page.height }),
    pages: () => placedPages,
    intensity: 0.4,
    fallback: group.tint,
  }), [machine, page.x, page.y, page.width, page.height, placedPages, group.tint]);

  const modeId = useModeId(machine);
  const targetLabel = useModeTargetLabel(machine, scene);
  const modes = useCanvasModes(machine, scene, selection, modality.pathEdit);
  const ambient = useEditorAmbient({
    scene,
    modes: modes.ambient,
    grid: grid.commands,
    rulers: rulers.commands,
    bounds: bounds.commands,
    pathOverlays: pathOverlays.contribution,
    symmetry,
    entered: group.entered,
    pathEdit: modality.pathEdit,
    guides: rulers.guides,
    view,
    setView: onViewChange,
    tools: props.tools,
    machine,
    holdSave: props.holdSave,
    openPalette: props.openPalette,
  });
  const pathToolsTools = usePathToolsTools();
  const textTools = useTextToolsTools();
  const { measurements } = props;
  const measureTool = useMeasureTool({ measurements });
  const pickColor = usePickColor();
  const eyedropperTool = useEyedropperTool({ onPick: (hex) => { if (hex) pickColor(hex); } });
  const measureEntry = useMemo(
    () => createMeasurementsContribution(scene as never, measurements),
    [scene, measurements],
  );
  const rulersEntry = rulers.rulers?.contribution;
  const ambientEntries = useMemo(
    () => [...ambient, measureEntry, ...(rulersEntry ? [rulersEntry] : [])],
    [ambient, measureEntry, rulersEntry],
  );
  // Measurement ends, and the canvas's default path anchors, snap a gesture
  // within a few screen pixels; past them it takes the guides, then the grid.
  const gridSource = grid.snapSource;
  const guideSource = rulers.snapSource;
  const snapping = grid.commands.snapping;
  const snap = useMemo(
    () => ({ sources: [...(gridSource ? [gridSource] : []), guideSource, measureEndSource()], enabled: snapping }),
    [gridSource, guideSource, snapping],
  );
  const { tool: opacityScrubTool, percent: opacityScrubPercent } = useOpacityScrubTool({ scene: scene as never, selection });

  const scopingAlphaFor = modality.scopingDim.alphaFor;
  const groupScope = group.scope;
  const editingId = textEdit.editingId;
  const alphaFor = useMemo(
    () => canvasAlphaFor(scopingAlphaFor, groupScope, editingId),
    [editingId, scopingAlphaFor, groupScope],
  );
  const redrawOnScoping = useMemo(
    () => [modality.scopingDim, groupScope],
    [modality.scopingDim, groupScope],
  );

  // On-canvas gradient handles edit one node's one paint; which paint is the side the swatches
  // have focus on.
  // Kept across renders: a new slot rebuilds the selection overlay, which traces every selected shape's outline again.
  const layers = useMemo(() => ({
    paper: { layer: paperLayer, before: 'grid' },
    ...(grid.layer ? { grid: { layer: grid.layer } } : {}),
    guides: { layer: rulers.layer, after: 'scene' },
    modeTint: { layer: workspaceTint, after: 'grid' },
    selectionOverlay: { outline: { follow: 'shape' } },
  } as const), [paperLayer, grid.layer, rulers.layer, workspaceTint]);
  const colors = useActivePaints();
  const selectedIds = selection.get();
  const soleSelectedId = selectedIds.length === 1 ? selectedIds[0] : null;

  return (
    <div className="wd-stage">
      <div
        className="wd-canvas-host"
        ref={hostRef}
        data-mode={modeId}
      >
        <OpacityHud percent={opacityScrubPercent} />
        <MeasureReadout scene={scene as never} measurements={measurements} />
        <ModeBreadcrumb
          mode={machine.registry.byId(modeId)}
          targetLabel={targetLabel}
          group={groupCrumb}
          onExit={() => machine.exitMode()}
          onCommit={() => machine.commitMode()}
          onCancel={() => machine.cancelMode()}
        />
        {hostDims.width > 0 && hostDims.height > 0 && (
          // --8<-- [start:scene-canvas]
          <SceneCanvas<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose> features={[...DRAW_FEATURES, ...(spacingHints ? [spacingHints] : [])]}
            claimKeys
            aria-label="Drawing"
            ref={props.onCanvas}
            ambient={ambientEntries}
            width={hostDims.width}
            height={hostDims.height}
            view={view}
            onViewChange={onViewChange}
            viewBounds={bounds.viewBounds}
            scene={scene}
            routing={DRAW_NODE_ROUTING}
            selection={selection}
            defaultTools={DRAW_TOOLS}
            tools={{ ...pathToolsTools, ...textTools, measure: measureTool, opacityScrub: opacityScrubTool, eyedropper: eyedropperTool }}
            sampleLayers={props.sampleLayers}
            ingestion={DRAW_INGESTION}
            tune={DRAW_TUNE}
            toolOptionValues={drawToolOptionValues()}
            // Pick on the drawn shape, not the bounding box: clicking the blank right half of a
            // text box, or the notch of a star, should reach whatever is behind it.
            geometry={{ picking: 'shape' }}
            // --8<-- [end:scene-canvas]
            viewport={{ touchZoom: true, recenter }}
            cursorCoordsHud
            pickHud
            modalityHud
            onToolsCreated={props.onToolsCreated}
            snap={snap}
            layers={layers}
            decorationLayer={modality.decorationLayer}
            alphaFor={alphaFor}
            redrawOn={redrawOnScoping}
            isPointerInteractive={modality.scopingDim.isPointerInteractive}
            enteredGroup={group.entered}
            modes={machine.registry}
            pathEdit={modes.pathEdit}
            chromeVisibility={pathOverlays.chromeVisibility}
            geometryProjection={PATH_GEOMETRY_PROJECTION}
          >
            <NoticesPublisher />
          </SceneCanvas>
        )}
        {rulers.rulers && <Rulers rulers={rulers.rulers} />}
        {/* In the workspace, not the viewport: a fixed region sits outside the theme and over the status bar. */}
        {hostRef.current && <ToastRegion portalContainer={hostRef.current} />}
        <LastOperation />
        <SceneGradientHandles
          scene={scene}
          containerRef={hostRef}
          nodeId={soleSelectedId}
          slot={colors.focused}
          view={view}
        />
      </div>
      {/* Delete Page leaves the open mode first, keeping its work, as New and Open do, so no mode stays open on a shape the delete took. */}
      <PageStrip className="wd-pages" pages={props.pages} beforeRemove={machine.leaveMode} />
    </div>
  );
}
