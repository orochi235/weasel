# weasel

A 2D scene-graph engine for React, rendered on WebGL2. Bring your own node data and pose shape; weasel owns the scene tree, the viewport math, pointer and keyboard input, layered rendering, and op-based undo/redo — plus a standard set of editing actions (select, move, resize, rotate, delete, duplicate, nudge, group, align, clipboard, …) bound to the keys and gestures an editor user expects.

Built for diagram editors, sketch tools, schematic editors, scene composers — anything where "objects on a canvas the user can grab, move, and arrange" is the substrate.

## Features

- Pointer interactions: move, resize, rotate, insert, clone, area-select, lasso, path-anchor editing
- Op-based scene mutation with undo/redo and coalescing
- A registry of actions with default key and gesture bindings, each one overridable by id
- Layered canvas rendering with debug overlays
- Rect, rotated and path poses; first-class compound paths; nested containers
- Viewport with zoom/pan tools, momentum, and boundary clamping
- Detached read-only scene views (`<SceneViewCanvas>`), which `@weasel-js/minimap`'s `<MinimapCanvas>` is built on
- WebGL2 renderer with MSDF text, gradients, patterns, and per-vertex colors
- Custom fragment shaders via `registerProgram`

## Install

```sh
npm install @weasel-js/core @weasel-js/editing @weasel-js/guides react
```

Core alone is enough for a bare canvas. `@weasel-js/editing` and `@weasel-js/guides` supply the presets and the grid the example below uses.

`react` (>=18), `@weasel-js/font`, `@msb235/blits` and, for editing and guides, `@weasel-js/geom` are peer dependencies. npm and pnpm install them for you; with Yarn, add them to the install.

Import core's stylesheet once. It styles the canvas's debug overlays
(`cursorCoordsHud`, `pickHud`, `modalityHud`) and the tag that says why a
gesture cannot land where the pointer is. A canvas sizes itself without it:

```ts
import '@weasel-js/core/style.css';
```

## How it fits together

`useScene` holds the scene: a tree of leaf and container nodes, each carrying your data and a pose. Every change to it is an **op**, which is what makes it undoable. `<SceneCanvas>` renders a scene and routes input to it.

A bare `<SceneCanvas>` only renders. It keeps a selection that nothing sets from input, routes any bindings you add, and undoes and redoes whatever changed its scene (Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z), but it has no tools, no other standard actions and no selection chrome. Behavior comes from the preset objects passed in `features`, each independent of the others, and only the presets you import reach your bundle. `@weasel-js/editing/presets` holds them all, `import * as presets from '@weasel-js/editing/presets'`; core's own view presets are also on `@weasel-js/core/presets`:

| Preset | Turns on |
|---|---|
| `presets.view` | wheel pan and zoom, pinch, the zoom keys, edge pan, the hand tool (H, or hold Space). Mounting the hand tool alone also enables drag panning. The `viewport` prop configures the preset. |
| `presets.select` | the select tool, active from the start: click to pick, drag on empty to marquee, click on empty to clear |
| `presets.outline` | the selection outline, whichever tool sets the selection |
| `presets.pick` | `presets.select` and `presets.outline` |
| `presets.move` | drag a body to move it, Alt-drag to clone — under any tool that leaves the drag unclaimed |
| `presets.resize` | resize handles |
| `presets.rotate` | the rotation handle |
| `presets.transform` | `presets.resize` and `presets.rotate` |
| `presets.edit` | delete, duplicate, group/ungroup, nudge, select-all, Escape, the context menu, cut/copy/paste, fill and stroke, and their keys; Cmd/Ctrl+V pastes nodes a kit canvas copied, and nothing else |
| `presets.arrange` | align, distribute, reorder, flip |
| `presets.pathfinder` | the pathfinder booleans and the live boolean group |
| `presets.ingest` | dropped and pasted content: images, SVG, files, and consumer content handlers, on Cmd/Ctrl+V or an OS drop |
| `presets.draw` | every preset above |

Path editing, the pen, pencil and knife, the path commands and Create Outlines are `@weasel-js/path-tools`': `features={[presets.draw, pathTools.pathTools]}` with `tools={usePathToolsTools()}`.

`defaultTools` mounts tools by id on top, and each brings the actions it binds: `defaultTools={['hand']}` drags the view without `presets.view`, and `defaultTools={['rect']}` brings `insert` wherever a preset offers the rect (editing's `presets.draw` or `presets.shapeToolsOffered`).

Interactions are **actions** — descriptors registered into an actions registry — reached by **gesture bindings**. A tool is a list of `{ spec, actionId }` pairs and nothing more; the kit's own select, shape and viewport tools are built that way.

```tsx
import { SceneCanvas, useScene } from '@weasel-js/core';
import { KIT_TOOL_IDS, useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { createGridPreset } from '@weasel-js/guides';

const grid = createGridPreset({ spacing: 20 });

export function Editor() {
  const scene = useScene({ systemLayers: [{ id: 'default' }], initial: [] });
  const selection = useSelection({ mode: 'multiple' });

  // Click to select, drag to move, handles to resize and rotate, the shape
  // tools, and the
  // standard keyboard actions (Cmd+A, Cmd+Z, Delete, …), all snapping to the grid:
  return (
    <SceneCanvas
      width={800}
      height={600}
      scene={scene}
      selection={selection}
      features={[presets.draw, grid]}
      defaultTools={KIT_TOOL_IDS}
    />
  );
}
```

To change a behavior you override the descriptor by id, bind a different gesture to it, or register your own — you don't call a hook per interaction. [docs/hooks.md](https://github.com/orochi235/weasel/blob/main/docs/hooks.md) has the full action table.

Lower-level surfaces take a narrow **adapter** instead of a scene — a few methods that read your state and apply ops back — so they work over state weasel doesn't own. See [docs/adapters.md](https://github.com/orochi235/weasel/blob/main/docs/adapters.md).

## Demo

<https://orochi235.github.io/weasel/> — every kit feature as a small runnable demo, plus the release history for every published version.

## Actions registry

An `Action` is a named operation — `delete`, `duplicate`, `group`, `insert`, `viewport.dragPan` — paired with the input that triggers it. `<ActionsProvider>` holds the registered descriptors, and the gesture dispatcher matches live input against each one's `defaultBinding` and the active tool's bindings. Keystrokes and pointer gestures take the same path, so a keyboard shortcut and a drag are two bindings on one action rather than two mechanisms.

`<SceneCanvas>` mounts a provider when none is above it and registers undo and redo, and the kit-standard actions its `features` presets carry — under `presets.draw`, all of them: escape, select-all, delete, duplicate, group and ungroup, flip, nudge, reorder, align, distribute, the pathfinder booleans, fill and stroke, clipboard, and the pointer-driven move, resize, rotate, clone, area-select and lasso. `BASELINE_ACTION_IDS` lists the ones every canvas registers. A preset can include others: `presets.edit` is `presets.clipboard`, `presets.nudge`, `presets.group`, and the rest, each of which can be passed alone, and `presets.pick`, `presets.transform`, and `presets.draw` are presets of that kind. `insert` comes with the shape tools that bind it, which `presets.shapeTools` mounts. `features` takes a package's preset object the same way. Where presets are picked by name, `namedFeatures('pick', 'move')` from `@weasel-js/editing` returns the objects, `FEATURE_NAMES` lists the names, and `FEATURE_ACTION_IDS` says which preset registers which action; that entry loads every core preset.

### Tuning an action

`tune` changes a built-in action on one canvas without restating it. Each entry, keyed by action id, can carry:

| Field | What it does |
|---|---|
| `params` | Params every invocation of the action starts from. Whatever a binding or a `trigger(id, params)` call passes is laid over them, so these fill in only what the call leaves out. A thunk is read on every call, so a value that changes mid-drag reaches an ongoing action the next time it reads its params. |
| `bindings` | Gestures added beside the action's own `defaultBinding`, each a `GestureSpec` or `{ spec, opts: { params } }`. |

A tuning applies to whichever descriptor holds the id, whether a preset or a tool registered it, and whether it registered before the tuning or after. Changing `params` never requires knowing what gesture reaches the action.

```tsx
import { useMemo, useRef } from 'react';
import { SceneCanvas } from '@weasel-js/core';
import type { ActionTunings } from '@weasel-js/routing';
import * as pathTools from '@weasel-js/path-tools/presets';

const radius = useRef(8);
const tune = useMemo<ActionTunings>(() => ({
  sand: { params: () => ({ radiusPx: radius.current }) },
  cycleFillet: { bindings: [{ kind: 'key', key: 'k' }] },
}), []);

<SceneCanvas scene={scene} features={[pathTools.paths, pathTools.sand, pathTools.fillet]} tune={tune} />
```

`ActionParamSchema` types `params` for the kit actions that read them (`flip`, `align.*`, `insert`, `move`, `viewport.dragPan`, `editAnchors` and the rest), here and in bindings, `trigger` and `defineAction`; an id it does not name takes none except as `dynamicActionId(id)`. `editAnchors` takes `handleLock` (`'angle'` or `'length'`, held without the Shift or Mod modifier). An action of your own declares its params the way `DepSchema` takes deps, against `@weasel-js/routing`, the package that declares both:

```ts
declare module '@weasel-js/routing' {
  interface ActionParamSchema { 'app.stamp': { size: number } }
}
```

Pass `tune` a stable object — a module constant or a `useMemo` — since a new one re-applies every tuning. The registry underneath is `ActionsRegistry.tune(id, tuning)`, which returns its release.

### Replacing actions

```tsx
<SceneCanvas
  width={W}
  height={H}
  scene={scene}
  selection={selection}
  features={[presets.draw]}
  actions={{
    duplicate: null,                  // drop the default
    'app.publish': {                  // add your own
      id: 'app.publish',
      label: 'Publish',
      defaultBinding: { kind: 'key', key: 'p', mods: { mod: true } },
      requires: ['selection'],
      invoker: {
        timing: 'immediate',
        run: (deps) => publish(deps.selection?.get() ?? []),
      },
    },
  }}
/>
```

The `actions` prop applies on top of what the presets registered. It takes `null` to unregister every default, or a record keyed by action id. Each value is `null` to drop that one id, a partial `Action` to merge onto the default of the same id, or a complete `Action` to register a new one.

An action does its work through `invoker`, not a bare callback. `{ timing: 'immediate' }` runs once; `{ timing: 'ongoing' }` returns a handle so a drag can preview while it moves and commit at the end. The deps an invoker reads (`selection`, `scene`, `applyOps`, …) are declared in `requires` and resolved at invocation time, which is what lets a consumer swap one — see `useDepSource`. To fire an action yourself, wrap the canvas in your own `<ActionsProvider>` and call `trigger(id, params)` on the registry `useActionsRegistry()` returns.

## Text rendering

Text is rendered via MSDF atlases. Register fonts before the first paint:

```tsx
import { registerFont } from '@weasel-js/font';

await registerFont('Inter', { weight: 400 }, '/fonts/Inter-400.json', '/fonts/Inter-400.png');
```

Core doesn't ship a prebuilt atlas — bake one from a weasel checkout with `npm run gen:font -- <font.ttf> --name Inter-400 --out public/fonts` (see [`packages/font/scripts/gen-font.ts`](https://github.com/orochi235/weasel/blob/main/packages/font/scripts/gen-font.ts)) and serve the resulting `.json`/`.png` pair. `@weasel-js/hud` bundles its own Inter atlas for its widgets.

An unregistered family renders in the default family with a one-time warning — see `@weasel-js/font`'s README for `setFontFallbackPolicy`.

## Custom shaders

A render layer can draw with its own fragment shader. Register the program once, then return a `kind: 'shader'` draw command with its uniforms and bounds:

```tsx
import { registerProgram } from '@weasel-js/renderer';
import * as presets from '@weasel-js/editing/presets';

const stripes = registerProgram('stripes', { glsl: { frag: `#version 300 es
precision highp float;
in vec2 v_uv;
uniform float u_time;
out vec4 outColor;
void main() {
  float v = 0.5 + 0.5 * sin(v_uv.x * 40.0 + u_time);
  outColor = vec4(vec3(v), 1.0);
}` } });

// Inside a RenderLayer's draw:
return [{
  kind: 'shader',
  program: stripes,
  uniforms: { u_time: performance.now() / 1000 },
  bounds: { x: 0, y: 0, width: 256, height: 256 },
}];
```

`glsl` is the program's GLSL and `wgsl` its WGSL, written as `@weasel-js/renderer`'s README ("Writing WGSL") describes; a canvas draws with whichever its backend reads. A canvas's `backend` prop (`'webgl2'`, the default, `'webgpu'` or `'auto'`) is fixed at its first paint; `'auto'` takes WebGPU when a device is ready and every program registered so far has WGSL. A program with no source for the canvas's backend draws nothing there and is reported once. Leaving out `vert` selects the kit's vertex shader, which provides the `v_uv`, `v_screen`, `v_world` and `v_worldLocal` varyings and sets `u_bounds`, `u_view`, `u_proj` and `u_worldOrigin` itself. Far from the origin `v_world` is as coarse as any float32 that size; `v_worldLocal` is the same point measured from `u_worldOrigin`, a world point near the bounds, and stays exact, so a periodic pattern reads `mod(u_worldOrigin, P) + v_worldLocal`. Uniforms take a number, a 2–4 element tuple, a `Float32Array`, or a `TextureHandle` from `registerTexture`. Output **premultiplied** alpha — `vec4(rgb * a, a)` — or translucent pixels come out too bright. `bounds` is in CSS pixels.

## Exporting

Regions of a scene written to PNG, SVG or PDF live in
[`@weasel-js/export`](../export/README.md).

## Subpath imports

Core's main entry carries core's own surface, and a name another package owns is imported from that package:
`defineTool` from `@weasel-js/routing`, `rectPath` from `@weasel-js/geom`, `registerProgram` from
`@weasel-js/renderer`. Narrower parts of core have their own entries:

| Import | Holds |
|---|---|
| `@weasel-js/core/engine` | the part of core a host of any dimension binds, without the 2D drawing stack |
| `@weasel-js/core/presets` | core's two feature presets, `view` and `viewTools` |
| `@weasel-js/core/ops` | the op factories under short names, for `import * as ops` |
| `@weasel-js/core/groups` | the action group names, for gathering actions into a bar or a menu |
| `@weasel-js/core/json` | the snapshot codec and `stableStringify`, with no React and no DOM |
| `@weasel-js/core/math` | pose-descriptor and pixel-size helpers, with no React and no DOM |
| `@weasel-js/core/render-worker` | what a render worker's module imports |
| `@weasel-js/core/icons` | core's glyph table |
| `@weasel-js/core/test-seams` | fixtures and reset hooks for tests |
| `@weasel-js/core/style.css` | the stylesheet |

## Packages

Every package is published under `@weasel-js` and released together at one version. The [repository README](https://github.com/orochi235/weasel#packages) lists them, with what each needs: React, a browser, WebGL2 or Web Audio.

## Documentation

- [Concepts](https://github.com/orochi235/weasel/blob/main/docs/concepts.md)
- [Hooks](https://github.com/orochi235/weasel/blob/main/docs/hooks.md)
- [Adapters](https://github.com/orochi235/weasel/blob/main/docs/adapters.md)
- [Extending](https://github.com/orochi235/weasel/blob/main/docs/extending.md)
- [Scene serialization](https://github.com/orochi235/weasel/blob/main/docs/scene-serialization.md)

## License

MIT.
