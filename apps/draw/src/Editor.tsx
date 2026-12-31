import { type SceneCanvasApi, VIEW_TOOLS, type ToolsApi, useCanvasSize } from '@weasel-js/core';
import { withoutTools, type SelectionApi } from '@weasel-js/routing';
import type { View } from '@weasel-js/geom';
import { createMeasurements } from '@weasel-js/measure';
import type { ReadonlyModeRegistry } from '@weasel-js/modes';
import {
  DRAW_TOOLS, PATH_EDIT_TOOLS, PATH_TOOLS_TOOLS, RESHAPE_TOOLS, SLICE_TOOLS, WARP_TOOLS,
} from '@weasel-js/path-tools';
import { TEXT_TOOLS } from '@weasel-js/text-tools';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { CharacterOptions } from '@weasel-js/ui-canvas/components/inspector/CharacterOptions';
import { ActiveToolOptionsBar } from '@weasel-js/ui/components/ToolOptionsBar';
import { drawToolOptionValues } from './toolOptions';
import { CommandPalette } from '@weasel-js/ui/components/CommandPalette';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { Sidebar } from '@weasel-js/ui/components/Sidebar';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { type CSSProperties, type ReactElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActiveSwatches } from './ActiveSwatches';
import {
  DEFAULT_PAPER, EditorShell, paperSize, PublishEditorTools, useHoldContentUnderChrome, useMachineFontOutlines, usePageFit,
  usePages, visiblePagesOf,
} from '@weasel-js/editor';
import { DRAW_PREFERENCES_COMMAND } from './appCommands/actions';
import { ANNOTATION_LAYER, type DrawScene } from './drawDocument';
import { EditorStatusBar } from './EditorStatusBar';
import { showFirstRunNotice } from './firstRunNotice';
import { LoupeProvider } from './LoupeProvider';
import { DRAW_MENU_CONTRIBUTIONS, DRAW_MENU_TITLES } from './menuBar';
import type { UseModalityReturn } from './modality/useModality';
import { useModeId } from '@weasel-js/modes/react';
import { useLoupeSource } from './pageLayers';
import { useDrawEnteredGroup } from './modality/enteredGroup';
import { useDrawPrefsDialog } from './drawPrefsDialog';
import { drawPrefs, usePref } from './prefs';
import { RegistryEnumSourcesContext } from './registry/RegistrySelect';
import { toolEnumSources } from './registry/toolEnumSource';
import { RightSidebar } from './RightSidebar';
import { FIXED_CHROME, ShowChrome } from './surfaces/chrome';
import { SurfaceHostContext } from './surfaces/hostContext';
import { StripDock } from './surfaces/StripSurfaces';
import { useEditorSurfaceHost } from './surfaces/useEditorSurfaceHost';
import { Toolbar } from './Toolbar';
import { useDocumentState } from './useDocumentState';
import { useLastTool } from './useLastTool';
import { useRightSidebarWidth } from './useRightSidebarWidth';
import { useTextEditSession } from './useTextEditSession';
import { Workspace } from './Workspace';
import { SELECT_TOOLS, SHAPE_TOOLS } from '@weasel-js/editing';
import { getOwn } from '@weasel-js/registry';
import * as pathToolsGroups from '@weasel-js/path-tools/groups';

/** Core's tool sets and path-tools' path-edit, drawing, and knife sets, in palette order. */
const TOOL_SETS = [SELECT_TOOLS, PATH_EDIT_TOOLS, VIEW_TOOLS, SHAPE_TOOLS, DRAW_TOOLS, TEXT_TOOLS, SLICE_TOOLS];
/** The palette's groups: those sets', then path-tools' reshaping tools and its warps. */
const TOOL_GROUPS = [...TOOL_SETS.map((set) => set.id), 'path', 'warp'];
const TOOL_STACKS = [withoutTools(SHAPE_TOOLS, 'line'), ['pen', 'spiro', 'pencil'], ['snip', 'reach'], WARP_TOOLS];
/** What the shortcut sheet groups the tools by: those sets, then path-tools' reshaping tools and the rest. */
const SHEET_TOOL_SETS = [...TOOL_SETS, RESHAPE_TOOLS, PATH_TOOLS_TOOLS];
/** What the view fits before the scene has a page to fit. */
const FALLBACK_PAGE = { x: 0, y: 0, ...paperSize(DEFAULT_PAPER) };

export interface EditorProps {
  scene: DrawScene;
  selection: SelectionApi;
  modality: UseModalityReturn;
  /** Holds the drawing's autosave while a replay shows; returns the release. */
  holdSave: () => () => void;
}

/** The editor's chrome around the workspace, in `<EditorShell>`: the command bar led by the menu bar, the toolbar
 *  dock under it, the tool-options strip, the two sidebars, and the status bar. */
export function Editor({ scene, selection, modality, holdSave }: EditorProps): ReactElement {
  const [tools, setTools] = useState<ToolsApi | null>(null);
  useLastTool(tools, modality.machine.registry);
  const prefSources = useMemo(() => toolEnumSources(tools), [tools]);
  const prefsDialog = useDrawPrefsDialog();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const openPalette = useCallback(() => setPaletteOpen(true), []);
  useEffect(() => showFirstRunNotice(), []);
  const [machineOutlines, setMachineOutlines] = usePref('text.machineFontOutlines');
  useMachineFontOutlines({ enabled: machineOutlines, onRefused: () => setMachineOutlines(false) });

  const rightSidebar = useRightSidebarWidth();
  const [view, setView] = useState<View>({ x: 0, y: 0, scale: { x: 1, y: 1 } });
  // `hostRef.current` is null on the first render and populated by the time the canvas mounts,
  // which re-renders this component, so the overlay always has a container before an edit can
  // start.
  const hostRef = useRef<HTMLDivElement | null>(null);
  const hostDims = useCanvasSize(hostRef);
  const pages = usePages(scene, view, hostDims, setView);
  const shownPage = pages.shown ?? FALLBACK_PAGE;
  const recenter = usePageFit(hostDims, 'draw', shownPage, setView);
  const { goTo } = pages;
  const showFirstPage = useCallback(() => {
    const first = visiblePagesOf(scene)[0];
    if (first) goTo(first.id);
  }, [scene, goTo]);
  const doc = useDocumentState(scene, pages, selection.current.length > 0);
  // Measurements are nodes on the annotation layer; this is which one is picked.
  const [measurements] = useState(() => createMeasurements({ layer: ANNOTATION_LAYER }));

  // `useHud` and `createLoupe` both read the canvas handle in a mount effect
  // and neither retries, so the loupe's lens can only mount once the handle
  // exists — which is a render later than this component's first, because
  // `<SceneCanvas>` waits on the host's measured size.
  const canvasRef = useRef<SceneCanvasApi | null>(null);
  const [canvasReady, setCanvasReady] = useState(false);
  const attachCanvas = useCallback((api: SceneCanvasApi | null) => {
    canvasRef.current = api;
    setCanvasReady(api !== null);
  }, []);
  // One entered group, shared: the workspace dims and exits it, and the loupe and eyedropper draw under its dim.
  const group = useDrawEnteredGroup(scene);
  const loupeScopes = useMemo(() => ({ scoping: modality.scopingDim, group: group.scope }), [modality.scopingDim, group.scope]);
  const loupeSource = useLoupeSource(scene, pages.visible, doc.backgroundColor, loupeScopes);

  const surfaceHost = useEditorSurfaceHost({ scene, selection, measurements, doc, filletSelection: modality.pathEdit });

  const textEdit = useTextEditSession(scene, hostRef.current, modality.machine);
  const inPathEdit = useModeId(modality.machine) === 'path-edit';
  // The character strip shows only during a text edit, and moves the workspace as it comes and goes.
  const optionsRef = useRef<HTMLDivElement | null>(null);
  const activeTool = tools?.active ? getOwn(tools.registry, tools.active) : undefined;
  const toolOptions = useMemo(() => drawToolOptionValues(), []);
  const optionRows = `${textEdit.effectiveStyle != null ? 'character' : ''} ${activeTool?.options !== undefined ? tools?.active : ''}`;
  useHoldContentUnderChrome(optionsRef, setView, optionRows);

  return (
    <SurfaceHostContext.Provider value={surfaceHost}>
      <RegistryEnumSourcesContext.Provider value={prefSources}>
        <div className="wd-app">
          <EditorShell
            prefs={drawPrefs()}
            prefsDialog={prefsDialog}
            preferences={DRAW_PREFERENCES_COMMAND}
            menus={DRAW_MENU_CONTRIBUTIONS}
            menuTitles={DRAW_MENU_TITLES}
            menuBar="inline"
            menuBarClassName="wd-menubar"
            topbar={(menuBar) => (
              <Toolbar
                menus={menuBar}
                scene={scene}
                selection={selection}
                paperSize={doc.paperSize}
                showFirstPage={showFirstPage}
                leaveMode={modality.machine.leaveMode}
                page={pages.shown}
                filename={doc.filename}
                setFilename={doc.setFilename}
              />
            )}
          >
            <LoupeProvider canvasRef={canvasRef} ready={canvasReady} source={loupeSource}>
              <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
              <PublishEditorTools tools={tools} toolSets={SHEET_TOOL_SETS} />
              <StripDock className="wd-dock">
                <div className="wd-dock-main">
                  <div ref={optionsRef}>
                    <CharacterOptions owner={textEdit.characterOwner} value={textEdit.effectiveStyle} onChange={textEdit.applyStyleToSelection} />
                    <ActiveToolOptionsBar tool={activeTool} values={toolOptions} />
                  </div>
                  <div className="wd-body">
                    <ShowChrome id={FIXED_CHROME.tools.id}>
                      <Sidebar side="left" className="wd-sidebar left" aria-label={FIXED_CHROME.tools.label}>
                        {tools && <DrawToolPalette tools={tools} modeRegistry={modality.machine.registry} />}
                        {inPathEdit && <ActionBar group={pathToolsGroups.pathOverlays} orientation="vertical" className="wd-path-overlays" />}
                        <ActiveSwatches scene={scene} />
                      </Sidebar>
                    </ShowChrome>
                    <Workspace
                      scene={scene}
                      selection={selection}
                      measurements={measurements}
                      modality={modality}
                      group={group}
                      hostRef={hostRef}
                      textEdit={textEdit}
                      view={view}
                      onViewChange={setView}
                      hostDims={hostDims}
                      pages={pages}
                      shownPage={shownPage}
                      recenter={recenter}
                      backgroundColor={doc.backgroundColor}
                      onToolsCreated={setTools}
                      tools={tools}
                      sampleLayers={loupeSource}
                      onCanvas={attachCanvas}
                      openPalette={openPalette}
                      holdSave={holdSave}
                    />
                    <ResizeHandle
                      value={rightSidebar.width}
                      min={rightSidebar.min}
                      max={rightSidebar.max}
                      invert
                      onInput={rightSidebar.onInput}
                      onChange={rightSidebar.onChange}
                      onCancel={rightSidebar.onCancel}
                      aria-label="Resize properties sidebar"
                    />
                    <Sidebar
                      side="right"
                      className="wd-sidebar right"
                      aria-label="Properties"
                      // Width lives in a custom property so app.css keeps ownership of the
                      // clamp; only the number crosses the boundary.
                      style={{ '--wd-right-width': `${rightSidebar.width}px` } as CSSProperties}
                    >
                      <RightSidebar />
                    </Sidebar>
                  </div>
                </div>
              </StripDock>
              <ShowChrome id={FIXED_CHROME.statusBar.id}>
                <EditorStatusBar scene={scene} selection={selection} view={view} machine={modality.machine} />
              </ShowChrome>
            </LoupeProvider>
          </EditorShell>
        </div>
      </RegistryEnumSourcesContext.Provider>
    </SurfaceHostContext.Provider>
  );
}

function DrawToolPalette({ tools, modeRegistry }: { tools: ToolsApi; modeRegistry: ReadonlyModeRegistry }): ReactElement {
  return (
    <ToolPalette
      tools={tools}
      groupOrder={TOOL_GROUPS}
      stacks={TOOL_STACKS}
      orientation="vertical"
      modeRegistry={modeRegistry}
      ineligible="hide"
    />
  );
}
