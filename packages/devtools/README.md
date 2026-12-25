# @weasel-js/devtools

A devtools panel for weasel canvases, and the hook a page installs for it. Each
`<SceneCanvas>` that takes the `devtools` contribution registers with the hook,
and the panel reads and steers it: it never edits a scene.

Part of [weasel](https://github.com/orochi235/weasel), a domain-agnostic
scene-graph engine for React. See the
[API reference](https://orochi235.github.io/weasel/#pkg/devtools).

```sh
npm install @weasel-js/devtools
```

```tsx
import { AmbientContributionsProvider } from '@weasel-js/core';
import { DevtoolsPanel, createInPagePanelTransport } from '@weasel-js/devtools';
import { devtools } from '@weasel-js/devtools/hook';
import '@weasel-js/devtools/style.css';

const transport = createInPagePanelTransport();

<AmbientContributionsProvider contributions={[devtools]}>
  <App />
  <div className="devtools-dock">
    <DevtoolsPanel transport={transport} />
  </div>
</AmbientContributionsProvider>;
```

A canvas that does not take `devtools` is not listed, and pays nothing for it.
`<SceneCanvas ambient={[devtools]}>` hands it to one canvas.

Kit shells (`<Lab>`, `EditorShell`, forge's frames) take it by default in a
development build, through `ShellDevtools` from `@weasel-js/devtools/mount`,
which loads the hook only when a canvas attaches. `devtools={false}` on a shell
turns it off; `devtoolsOff` provided above them turns it off for all of them.
`DEV_DEVTOOLS` is the same default for an app's own provider over bare canvases.

The panel fills its container, so give the container a size.

| Tab | Shows | Steers |
|---|---|---|
| Scene | the node tree, loaded a level at a time; a node's parent, pose and data | `select` the picked node; hovering a row outlines it on the canvas |
| State | selection, view, active tool, overlay flags, probes | the active tool; each debug overlay flag |
| Registry | the canvas's registered tools, actions and deps, filtered by name, beside the entry picked | — |
| Dispatch | every resolved input and mode switch, newest first, under what a press at the pointer would do; coord records behind a toggle | — |
| History | each step the scene's history took, newest first, and where it stands; every entry on its stacks behind a toggle | — |
| Frame | the last paint's CPU time and draw calls, per render layer, while the `fps` overlay is on | the `fps` overlay |

`tabs={['dispatch']}` shows only the tabs named, and drops the tab bar when
one is left.

## Entries

| Entry | Holds |
|---|---|
| `@weasel-js/devtools` | the panel, its protocol client, `createInPagePanelTransport` |
| `@weasel-js/devtools/hook` | the page's side: the `devtools` contribution, the hook on `window.__weaselDevtools__`, roots |
| `@weasel-js/devtools/mount` | `lazyDevtools`, `DEV_DEVTOOLS`, `devtoolsOff`, and `ShellDevtools`, the default kit shells mount |
| `@weasel-js/devtools/protocol` | the messages, transports and serializer; no React and no core, for an extension's scripts |

## Toolkit views

Views over a canvas held in the same page, rather than one reached over a
transport, for a page that assembles a canvas and inspects what it built.
`useToolReflection` follows the canvas's tool set through
`<SceneCanvas onToolsCreated>`, and the views take what it reads:

| View | Shows |
|---|---|
| `ToolTable` | each mounted tool, and each entry a preset brings beside them: its id, hook, slot and switch key |
| `ActionTable` | each registered action: its bindings, required deps, and whether it is enabled now |
| `RouteTable` | every route those bind, with its owner's slot, modifiers and specificity |
| `ConflictTable` | the routes more than one binding claims, as a tie or a hotkey action's shadow |
| `ResolutionView` | every binding a picked input matches, in dispatch order, the winner marked and each loser's reason |

```tsx
import { useRegisteredActions } from '@weasel-js/ui/components/Prefs';
import { ResolutionView, RouteTable, useToolReflection } from '@weasel-js/devtools';

const actions = useRegisteredActions();
const reflection = useToolReflection({ actions });

<SceneCanvas scene={scene} onToolsCreated={reflection.onToolsCreated} />
<RouteTable routes={reflection.routes} slots={reflection.slots} />
<ResolutionView tools={reflection.bindingTools} actions={actions} activeToolId={reflection.activeToolId} />
```

`ResolutionView` resolves a synthesized input against a stub dep registry, so a
row whose target is a predicate, or whose verdict is a `disabled` reason, carries
a `?`: the live canvas may differ. The dispatch trace is the panel's Dispatch
tab, `<DevtoolsPanel tabs={['dispatch']}>`.

## Transports

`DevtoolsPanel` takes any `PanelTransport` (`{ send, onMessage }`).
`createInPagePanelTransport()` reaches this page's own hook, opening a fresh
session on each `yo`, so a panel that remounts reconnects. An extension passes
the panel end of whatever bridge carries messages to the page.

## Without React

`connectDevtools(transport)` is the protocol client the panel is built on: the
handshake, numbered requests and their replies, the roots the page reports, and
its change notices. `followTrace(client, rootId)` reads a canvas's dispatch
trace a slice at a time through its cursors.
