import { SceneCanvas, asNodeId, useCanvasSize, useScene, type Tool, type ToolsApi } from '@weasel-js/core';
import { createToolOptionValues, isToolSet, type ToolOptionValues } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import { isTextData } from '@weasel-js/text';
import { TEXT_TOOLS, useSceneTextEdit } from '@weasel-js/text-tools';
import {
  commitSequence, createSequenceDeleteAction, diagramLabelOf, diagramResizable, foldSequenceText, isSequenceText,
  offPageTagOf, rendererMeasure, SEQUENCE_TOOLS, sequenceLocked, sequencePartOf, STENCIL_TOOLS,
} from '@weasel-js/diagram';
import { commitPlotDelete, foldPlotText, isPlotText, createPlotEditingContribution, plotMarkOf, plotResizable, replacePlotData } from '@weasel-js/plot';
import { Sidebar } from '@weasel-js/ui/components/Sidebar';
import { usePublishEditorTools, usePaperLayer, useSessionPersistence } from '@weasel-js/editor';
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { useChartCommands } from './chartCommands';
import { useExportCommands } from './exportCommands';
import { ImportExportCommands } from './importExport';
import {
  CHART_LAYERS, CHART_PAGE, CHART_REGISTRY, type ChartData, type ChartLayer, type ChartPose, type ChartScene,
} from './chartDocument';
import { CHART_SESSION, loadChartSession } from './chartPersistence';
import { useReplacedCount } from './useReplacedCount';
import { reportChartSave } from './reportFailure';
import { NewChart } from './NewChartDialog';
import { PlotDataSection } from './PlotDataSection';
import { ChartPageStrip } from './pages/ChartPageStrip';
import { useChartPages } from './pages/useChartPages';
import { useFittedView, useViewPlace, type ViewPlace } from './pages/useFittedView';
import { isSequenceTool, SequencePanel } from './SequencePanel';
import { isStencilTool, StencilPanel } from './StencilPanel';
import { StylePanel } from './theme/StylePanel';
import { ChartToolbar } from './toolbar/ChartToolbar';
import { chartThemeOf, ThemeCommands } from './theme/themeCommands';
import { useShownChartTheme } from './theme/themePreview';
import { ThemePanel } from './theme/ThemePanel';
import {
  AvoidRoutingPublisher, BodyFollowerPublisher, ContainerDropPublisher, HopsPublisher, StencilInsertPublisher, useChartDiagram,
  WaypointFollowerPublisher,
} from './useChartDiagram';
import { useChartSnap } from './useChartSnap';
import './workspace.css';
import { KIT_TOOL_GROUPS, useSelection } from '@weasel-js/editing';

// Module consts: SceneCanvas keys its wiring off these props' identity.
const FALLBACK_PAGE = { x: 0, y: 0, ...CHART_PAGE };
// --8<-- [start:delete-and-text]
/** Delete takes a selected sequence part out of its sequence's data, a chart's mark out of its chart's, and anything
 *  else out of the scene. */
const ACTIONS = { delete: createSequenceDeleteAction({ measure: rendererMeasure, others: (ids, deps) => commitPlotDelete(ids, deps) }) };

/** Text a double-click edits: an off-page tag's is the pass's to write, and a sequence's or a chart's only where its
 *  data holds it. */
function editableSequenceText(scene: ChartScene, data: ChartData): boolean {
  const part = sequencePartOf({ data });
  return part === null || (isSequenceText(data) && !sequenceLocked(scene as never, part.root));
}

const isEditableText = (scene: ChartScene, data: ChartData): boolean =>
  isTextData(data) && offPageTagOf({ data }) === null && editableSequenceText(scene, data)
  && (plotMarkOf({ data }) === null || isPlotText(data));

/** A sequence and a chart hold their text as strings, which keep no styling. */
const isPlainText = (data: ChartData): boolean => isSequenceText(data) || isPlotText(data);

/** An edge label left empty when its edit ends is removed; the double-click adds one before its text is typed. */
const isEdgeLabel = (node: { data: unknown }): boolean => diagramLabelOf(node) !== null;

/** What closing a text edit writes besides the text: a sequence's or a chart's text folded into its data. */
function endTextEdit(scene: ChartScene, id: string, wrote: boolean): void {
  const loose = scene as never;
  foldSequenceText(loose, id, wrote, (edit) => commitSequence(loose, edit.id, edit.data, edit.label, { measure: rendererMeasure }));
  foldPlotText(loose, id, wrote, (edit) => replacePlotData(scene, edit.rootId, edit.data, { label: edit.label }));
}
// --8<-- [end:delete-and-text]

function useChartTextEdit(scene: ChartScene, host: HTMLDivElement | null, replaced: number): void {
  const editRevision = useRef(replaced);
  const { editingId, cancelEdit } = useSceneTextEdit(scene, host, {
    escape: 'commit', isText: (data) => isEditableText(scene, data), isPlain: isPlainText,
    dropEmpty: (node) => editRevision.current === replaced && isEdgeLabel(node),
    onEnd: (id, wrote) => {
      if (editRevision.current === replaced) endTextEdit(scene, id, wrote);
    },
  });
  useLayoutEffect(() => {
    if (editRevision.current === replaced) return;
    cancelEdit();
    editRevision.current = replaced;
  }, [replaced, cancelEdit]);
  useLayoutEffect(() => {
    if (editingId === null) return undefined;
    const check = () => {
      const node = scene.get(asNodeId(editingId));
      if (node !== undefined && !editableSequenceText(scene, node.data)) cancelEdit();
    };
    check();
    return scene.subscribe(check);
  }, [scene, editingId, cancelEdit]);
}

/** The palette's tools: select, hand and the connector; the stencils have the Shapes panel, the sequence tools the
 *  Sequence panel. */
const isPaletteTool = (tool: Tool): boolean => !isStencilTool(tool) && !isSequenceTool(tool);

/** What the shortcut sheet groups the tools by: core's sets, the sequence tools, then each stencil group. */
const SHEET_TOOL_SETS = [...KIT_TOOL_GROUPS, TEXT_TOOLS, SEQUENCE_TOOLS, ...STENCIL_TOOLS.members.filter(isToolSet)];

/** What chart mode edits, held above the mode switch so a visit to another mode keeps it: the scene, which holds its
 *  undo stack and selection, where its view is, and the sequence tools' option values. */
export interface ChartDoc {
  scene: ChartScene;
  /** How many times the whole chart was replaced (`useReplacedCount`). */
  replaced: number;
  place: ViewPlace;
  toolOptionValues: ToolOptionValues;
}

/** The chart, loaded once from the last session and saved as it changes. */
export function useChartDoc(): ChartDoc {
  const [initial] = useState(loadChartSession);
  const scene = useScene<ChartData, ChartLayer, ChartPose>({
    systemLayers: CHART_LAYERS, registry: CHART_REGISTRY, initial: initial.specs, doc: initial.doc,
  });
  useSessionPersistence(scene, { ...CHART_SESSION, onSaved: reportChartSave });
  const [toolOptionValues] = useState(createToolOptionValues);
  const replaced = useReplacedCount(scene);
  const place = useViewPlace(scene, replaced);
  return useMemo(() => ({ scene, replaced, place, toolOptionValues }), [scene, replaced, place, toolOptionValues]);
}

/** Chart mode: the scene is the document — stencil bodies joined by edges, on a page. */
export function ChartWorkspace({ chart }: { chart: ChartDoc }): ReactElement {
  const { scene, replaced, place, toolOptionValues } = chart;
  const selection = useSelection({ mode: 'multiple', scene });
  const theme = chartThemeOf(scene);
  const diagram = useChartDiagram(scene, selection, theme);
  const plot = useMemo(() => createPlotEditingContribution({ scene: scene as never }), [scene]);
  // The plot's handles first, so a diagram handle beside one is hit over it.
  const ambient = useMemo(() => [plot, ...diagram.ambient], [diagram.ambient, plot]);
  const selectTool = useMemo(() => {
    const diagramAllows = diagramResizable(scene);
    const plotAllows = plotResizable(scene);
    return { resize: { resizable: (id: string) => diagramAllows(id) && plotAllows(id) } };
  }, [scene]);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const attachHost = useCallback((el: HTMLDivElement | null) => { hostRef.current = el; setHost(el); }, []);
  const dims = useCanvasSize(hostRef);
  const { view, setView, fitTo } = useFittedView(scene, dims, place);
  const pages = useChartPages(scene, view, dims, setView, fitTo, place.moved !== null);
  useChartCommands(scene);
  useExportCommands(scene, pages);
  const shownRef = useLatest(pages.shown);
  const recenter = useCallback(() => fitTo(shownRef.current?.id ?? null), [fitTo, shownRef]);
  // The page follows a Theme panel gesture's preview, which writes nothing to the document.
  const page = useShownChartTheme(scene).page;
  const paperLayer = usePaperLayer(pages.visible, page);
  const { gridLayer, snap, features } = useChartSnap(pages.shown ?? FALLBACK_PAGE, pages.placed, page);
  const layers = useMemo(() => ({
    paper: { layer: paperLayer, before: 'grid' },
    ...(gridLayer ? { grid: { layer: gridLayer } } : {}),
  }), [paperLayer, gridLayer]);
  const [tools, setTools] = useState<ToolsApi | null>(null);
  usePublishEditorTools(tools, SHEET_TOOL_SETS);
  const [themeOpen, setThemeOpen] = useState(false);

  useChartTextEdit(scene, host, replaced);

  return (
    <div className="wc-workspace">
      <ChartToolbar tools={tools} include={isPaletteTool} view={view} setView={setView} dims={dims} />
      <div className="wc-body">
        <Sidebar side="left" className="wc-sidebar" aria-label="Shapes">
          {tools && <StencilPanel tools={tools} scene={scene} theme={theme} scale={Math.abs(view.scale.x)} />}
          {tools && (
            <SequencePanel key={replaced} tools={tools} scene={scene} selected={selection.current} values={toolOptionValues} />
          )}
        </Sidebar>
        <div className="wc-stage">
          <div className="wc-host" ref={attachHost}>
            {dims.width > 0 && dims.height > 0 && (
              <SceneCanvas<ChartData, ChartLayer, ChartPose>
                aria-label="Chart"
                features={features}
                snap={snap}
                claimKeys
                scene={scene}
                selection={selection}
                width={dims.width}
                height={dims.height}
                view={view}
                onViewChange={setView}
                viewport={{ recenter }}
                tools={diagram.tools}
                selectTool={selectTool}
                ambient={ambient}
                actions={ACTIONS}
                onToolsCreated={setTools}
                layers={layers}
                toolOptionValues={toolOptionValues}
              >
                <StencilInsertPublisher theme={theme} />
                <WaypointFollowerPublisher scene={scene} />
                <BodyFollowerPublisher scene={scene} />
                <AvoidRoutingPublisher scene={scene} />
                <HopsPublisher scene={scene} />
                <ContainerDropPublisher scene={scene} />
              </SceneCanvas>
            )}
          </div>
          <ChartPageStrip key={replaced} scene={scene} pages={pages} theme={theme} />
        </div>
        <Sidebar side="right" className="wc-sidebar wc-format" aria-label="Format">
          <PlotDataSection scene={scene} selected={selection.current} />
          <StylePanel scene={scene} selected={selection.current} theme={theme} />
          {themeOpen && <ThemePanel scene={scene} onClose={() => setThemeOpen(false)} />}
        </Sidebar>
        <ThemeCommands scene={scene} onEdit={() => setThemeOpen(true)} />
        <ImportExportCommands scene={scene} pages={pages} />
        <NewChart scene={scene} />
      </div>
    </div>
  );
}
