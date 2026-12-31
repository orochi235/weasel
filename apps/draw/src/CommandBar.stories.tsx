import { createContext, useContext, useEffect, useReducer, useState, type ComponentType, type ReactElement, type ReactNode } from 'react';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { asNodeId, createScene, placedPagesOf } from '@weasel-js/core';
import {
  ActionsProvider, DepRegistryProvider, useActionsRegistry, useCommand, useDepSource,
} from '@weasel-js/routing/react';
import { rectPath } from '@weasel-js/geom';
import type { SelectionApi } from '@weasel-js/routing';
import { solid } from '@weasel-js/paint';
import type { CommandBarProps } from './CommandBar';
import { CommandBar } from './CommandBar';
import { StripDock } from './surfaces/StripSurfaces';
import { EDITOR_ACTIONS, EDITOR_PREFS_KEY } from '@weasel-js/editor';
import { appActions, DRAW_PREFERENCES_COMMAND, type AppCommands } from './appCommands/actions';
import { DRAW_LAYERS, type DrawScene, type WeaselDrawData, type WeaselDrawLayer, type WeaselDrawPose } from './drawDocument';
import { SurfaceFixture, useFixtureSurfaceHost } from './surfaces/surfaceHost.fixture';
import { Toolbar } from './Toolbar';
import './app.css';
import { useStandardActions, useSelection } from '@weasel-js/editing';

const noop = () => {};

/** A document of `shapes` squares, each story mount its own. */
function storyScene(shapes: number): DrawScene {
  const scene = createScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({ systemLayers: DRAW_LAYERS });
  for (let i = 0; i < shapes; i++) {
    scene.add({
      id: asNodeId(`n${i}`), kind: 'mark', layer: 'default', pose: { x: i * 40, y: 0, width: 30, height: 30 },
      data: { path: rectPath(0, 0, 30, 30), fill: { paint: solid('#4080ff') } },
    });
  }
  return scene;
}

function useAppCommands(): void {
  const [gridVisible, setGrid] = useState(false);
  const [snapToGrid, setSnap] = useState(false);
  const [symmetryOn, setSymmetry] = useState(false);
  const commands: AppCommands = {
    gridVisible,
    toggleGrid: () => setGrid((v) => !v),
    snapToGrid,
    toggleSnap: () => setSnap((v) => !v),
    snapping: true,
    toggleSnapping: noop,
    rulersVisible: false,
    toggleRulers: noop,
    boundToContent: true,
    toggleBoundToContent: noop,
    symmetryOn,
    toggleSymmetry: () => setSymmetry((v) => !v),
    openPalette: noop,
    chromeHidden: () => false,
    toggleChrome: noop,
  };
  useDepSource('appCommands', () => commands);
  const registry = useActionsRegistry();
  useEffect(() => {
    const releases = registry ? appActions.map((action) => registry.register(action)) : [];
    return () => { for (const release of releases) release(); };
  }, [registry]);
  const { label, ...preferences } = DRAW_PREFERENCES_COMMAND;
  useCommand(EDITOR_ACTIONS.preferences, label, noop, { ...preferences, keys: EDITOR_PREFS_KEY });
}

const StoryDocument = createContext<{ scene: DrawScene; selection: SelectionApi } | null>(null);

// The editor around the bar, as `Editor` builds it: a document of its own, with `shapes` squares selected, the kit
// actions and the app's own over it, the surface host its assets read, and the menu host their menus open in. No
// canvas is mounted, so what reads a view or a pointer (paste at the pointer, zoom) has none.
function StoryEditor({ shapes, children }: { shapes: number; children: ReactNode }): ReactElement {
  const [scene] = useState(() => storyScene(shapes));
  const selection = useSelection({ mode: 'multiple', scene, initial: Array.from({ length: shapes }, (_, i) => asNodeId(`n${i}`)) });
  useStandardActions({ selection, scene });
  useAppCommands();
  const host = useFixtureSurfaceHost(scene, selection);
  return (
    <StoryDocument.Provider value={{ scene, selection }}>
      <SurfaceFixture host={host}>{children}</SurfaceFixture>
    </StoryDocument.Provider>
  );
}

/** The command bar as the editor draws it: through `Toolbar`, which publishes the clipboard and the file commands
 *  over the story's document, with the shown page read from the document on each change, then the toolbar dock. */
function StoryBar(args: CommandBarProps): ReactElement {
  const doc = useContext(StoryDocument);
  if (!doc) throw new Error('StoryBar: no story document above it');
  const { scene, selection } = doc;
  const [, changed] = useReducer((n: number) => n + 1, 0);
  useEffect(() => scene.subscribe(changed), [scene]);
  const [filename, setFilename] = useState('story');
  return (
    <>
      <Toolbar
        {...args}
        scene={scene}
        selection={selection}
        paperSize="letter"
        showFirstPage={noop}
        leaveMode={noop}
        page={placedPagesOf(scene)[0] ?? null}
        filename={filename}
        setFilename={setFilename}
      />
      <StripDock />
    </>
  );
}

const baseArgs: CommandBarProps = {};

// The dep registry outside the actions registry, so the actions read the deps the editor publishes, as they do under
// the app's canvas.
const withEditor = (shapes: number) => (Story: ComponentType) => (
  <DepRegistryProvider>
    <ActionsProvider>
      <StoryEditor shapes={shapes}>
        <Story />
      </StoryEditor>
    </ActionsProvider>
  </DepRegistryProvider>
);

const meta: Meta<typeof CommandBar> = {
  title: 'draw/CommandBar',
  component: CommandBar,
  parameters: { layout: 'fullscreen' },
  // The strip's toolbars sit in their own dock row under the command bar, as in the app.
  render: (args) => <StoryBar {...args} />,
};
export default meta;

type Story = StoryObj<typeof CommandBar>;

// Grid and snap toggle in every story: their state lives in the decorator.
export const EmptyDocument: Story = {
  args: baseArgs,
  decorators: [withEditor(0)],
};

export const WithSelection: Story = {
  args: baseArgs,
  decorators: [withEditor(3)],
};
