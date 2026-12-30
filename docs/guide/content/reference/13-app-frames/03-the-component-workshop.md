---
packages: [forge]
---

# 13.3 The component workshop

`@weasel-js/forge` is a component workshop on labkit. A Vite plugin reads a project's story files without running
them, serves a workshop page that is a `<Lab>` ([§13.2](02-labs.md)), and opens each story as a **trial** of that lab:
the story's controls, state, undo, and snapshots live in the trial, so two settings of one component sit side by side.
Story files are written either in forge's own form (`meta` and `story`) or in Component Story Format (CSF), the
plain-module convention of a default-exported meta and one named export per story.

| Import | Carries |
|---|---|
| `@weasel-js/forge` | `meta`, `story`, `f` (labkit's), `defineFrameConfig`, `defineShellConfig`, `usePlayhead`, `useTimeline`, the route functions (`storyHref`, `parseRoute`, `formatRoute`, `knobsToParams`, `paramsToKnobs`, `encodeKnob`, `decodeKnob`, `knobPaths`, `knobParams`, `reservedParams`, `RESERVED_PARAMS`), `GALLERY_TAG`, `LAB_TAG`, `FOLLOW_APP`, and the story, CSF, and config types. |
| `/vite` | `forge`, the plugin; `forgeTest`, the story-test plugin; `watchProbe` and `watchRecovery`. Node only, under Vite. |
| `/shell` | The workshop page's own pieces: `Workshop`, `mountWorkshop`, `followEdits`, `StoryTrial`, `TrialHost`, `useStoryRegistry`, `A11yPanel`. Imports `shell.css`. |
| `/frame` | The frame document for an isolated story: `mountFrame`, `startFrame`, `reportImportFault`, `mountCapture`. Imports `frame.css`. |
| `/preview-api` | `useArgs`, standing in for Storybook's `storybook/preview-api`. |
| `/test` | `runStory`, `loadStories`, and `runAxe`: one story rendered and played outside the workshop. |
| `/play` | `expect`, `screen`, `waitFor`, `within`, and `userEvent`, for a CSF `play` function, standing in for `storybook/test`. |
| `/shell.css`, `/frame.css` | The workshop's and the frame document's stylesheets. |

The package also installs a `weaselforge` command ([The CLI](#the-cli)). Its peers are `@weasel-js/core` and
`@weasel-js/labkit` (pinned to the same version), `react` and `react-dom` (`^19.0.0`), `vite` (`^8.0.0`), and two
optional ones: `vitest` (`^4.0.0 || ^5.0.0`) for story tests, and `playwright` for the loupe's Pixels lenses. The tier
is `other`, and [§1.2](../01-orientation/02-packages.md)'s map gives it as React and a browser.

Neighbors: labs, instruments, and trials are [§13.2](02-labs.md); the lens models are
[§11.8](../11-app-chrome/08-the-loupe.md); themes, [§11.3](../11-app-chrome/03-themes.md); icon tables and
`kitIcons`, [§11.4](../11-app-chrome/04-icons.md); clocks behind a timeline,
[§8.4](../08-motion/04-timelines-and-clips.md); testing in general,
[§14.4](../14-tooling/04-testing.md); devtools, [§14.1](../14-tooling/01-devtools.md).

## Stories as trials

A native story file default-exports `meta(spec)` and exports each story as `story(spec)`. Both return a copy of
`spec` tagged with a symbol, which is how the loader tells a native module from a CSF one: a module whose default
export is a forge `meta` is native, and anything else is read as CSF.

```tsx
import { f, meta, story } from '@weasel-js/forge';
import { Button } from './Button';

export default meta({ title: 'ui/Button', layout: 'centered', tags: ['gallery'] });

export const Primary = story({
  config: f.schema({ label: f.string('Save'), disabled: f.boolean(false) }),
  render: ({ config }) => <Button disabled={config.disabled}>{config.label}</Button>,
});
```

| `MetaSpec` field | Meaning |
|---|---|
| `title` | The sidebar path, `/`-separated. Omitted, it comes from the file's path ([The index](#the-index)). |
| `id` | What the file's story ids, and its index page's, are made from in place of `title`. A string literal, inline or in a top-level `const`. |
| `component` | The component the stories show, whose dependencies, history, and API its [index page](#index-pages) lists. Omitted, the import the title's last segment names stands in. |
| `decorators` | `Decorator[]`, around every story of the file, inside the story's own. |
| `layout` | `'centered'`, `'padded'` (default, `DEFAULT_LAYOUT`), or `'fullscreen'`. |
| `isolate` | A reason, as a string literal: every story of the file renders in a frame document of its own ([Where a story renders](#where-a-story-renders)). |
| `index` | An `IndexRender` replacing the generated index page. |
| `tags` | String literals; `'gallery'` and `'lab'` are read ([Galleries and labs](#galleries-and-labs)). |
| `timeline` | A `TimelineSpec`, or a function of the config returning one, for every story that declares none. |

| `StorySpec<C, S>` field | Meaning |
|---|---|
| `name` | Overrides the name made from the export's identifier (`PrimaryButton` → `Primary Button`). |
| `config` | An `f.schema(...)`: the story's controls, drawn in the trial's settings panel. `C` is inferred from it. Required where `C` has a required field. Its top level may not declare `$globals` or `$playhead`, which forge keeps for itself: the types refuse one, and so does loading the file. |
| `initialState(config)` | The state a trial opens on; `S` is inferred from it. Without it the state is `null`, so it is required where `S` does not admit `null`. |
| `render(ctx)` | Required. Handed a `StoryContext`. |
| `decorators`, `layout`, `isolate`, `tags`, `timeline` | As on the meta; the story's win, and its `tags` add to the meta's, `'!tag'` dropping one. |
| `viewport` | `{ width, height }` in CSS px: the story renders as a box of that size, which the trial pans and zooms. |
| `play(ctx)` | Runs after the story renders, handed a `PlayContext`: `canvasElement` (the element the story rendered into), `config`, `globals`. Only a story test calls it (`runStory`); the workshop renders a story without playing it. |

`StoryContext<C, S>` holds `config`, `setConfig(path, value)`, `state`, `setState(next | prev => next)`, `globals`,
`title`, and `name`. A `Decorator` is `(story: () => ReactNode, ctx: StoryContext) => ReactNode`. Decorators nest
innermost first: the story's, the meta's, then the frame config's, outermost.

**CSF.** forge reads CSF itself; `Meta<T>` and `StoryObj<T>` type a CSF file by what forge reads, which is narrower than
the format. Both take `args`, `argTypes`, `parameters`, `globals`, `decorators` (`CsfDecorator`, handed `Story` and a
`CsfStoryContext`), `render(args, context)`, `play` (handed a `CsfPlayContext`: the context plus `canvasElement` and
`step`), and `tags`. A meta adds `title`, `id`, `component`, `includeStories`, and `excludeStories`; a story adds
`name` and the older `storyName`. Each `argTypes` entry (`ArgType`) becomes a config leaf from its `type`
(`ArgShape`: `boolean`, `string`, `number`, `enum`, `array`, `object`, `union`), `control` (a type name, `false`, or
`{ type, min, max, step, icons }`, `icons` being forge's own, a qualified icon ref per option), `options`, and `if`
(`ArgCondition`: `arg` or `global`, with `truthy`, `exists`, `eq`, or `neq`). `parameters.layout` sets the layout;
`parameters.forge.isolate`, `parameters.forge.timeline`, and `parameters.forge.index` are the native fields' CSF
spellings. A story's `viewport` comes from `globals.viewport` naming one of `parameters.viewport.options`, whose
`styles` must give both sides in `px`; `isRotated` swaps them.

**Prop controls.** With the plugin's `propControls` on (the default), a CSF story gains a control for each prop of its
meta's `component`, read from the component's types through the project's TypeScript; the story's `args` and
`argTypes` refine them. It needs `typescript` installed, and TypeScript 7, which has no compiler API, reads none.

**`useArgs()`** from `/preview-api` returns `[args, updateArgs(patch), resetArgs(argNames?)]`, writing through the
trial's config. A value a `MessagePort` would not carry intact (a function, a React element, a class instance), an
`undefined`, and a key under `$globals` stay in the story instead of reaching the config. It throws outside a CSF
story forge loaded. A Live lens shares a story's args but not its React state, so a story whose pan and zoom a lens
should follow keeps them in an arg through `useArgs`.

## The index

The plugin builds the story list from each file's source, parsed and never run, and a loaded story takes its title
from that list. So what the index reads has to be readable there:

- A meta's `title`, `id`, `includeStories`, and `excludeStories`: a string (for the filters, an array of strings or a
  regex), a template with no expression, or a `const` of the same file holding one. Any other title is passed over
  for the one the path gives.
- `tags` and `isolate`: string literals, inline or in a top-level `const`.
- A meta re-exported from another module (`export { default } from './settings'`) is not read, and the plugin warns.
  Stories an `export *` re-exports are not listed either, with a warning.
- In a native file, a story is an export that calls `story`, directly or through a function returning the call; an
  import or re-export is followed to its declaration. Anything else the file exports is not listed.

**Titles and ids.** A file with no readable title is titled from its path under the directory of the first `stories`
glob that matches it (`autoTitle`): the extension and a `.stories` or `.story` suffix are dropped, `Button/Button`
collapses to `Button`, and an `index` file takes its directory's name. A story's id is
`<sanitized title>--<sanitized name>`: lowercased, with each run of spaces and punctuation one dash, so `LoggedIn`
under `Example/Page` is `example-page--logged-in`. A title or name with no alphanumeric character throws. Both rules
are ports of the CSF reference implementation's, so ids and links agree with it.

| `IndexEntry` field | Read from the source |
|---|---|
| `id`, `title`, `name`, `exportName`, `file` | The story's identity; `file` is absolute. |
| `metaId` | The meta's own `id`. |
| `description`, `componentDescription` | The JSDoc above the story's export, and above the meta. |
| `componentName` | The identifier the meta's `component` names. |
| `isolate` | The isolate reason. |
| `viewport` | A native story's `viewport`, when both sides are number literals. |
| `tags` | The meta's and the story's own. |

While the dev server runs, an edit to a story file re-reads only that file and pushes the new list to the open page
(the `forge:index` event); an edit to anything a story imports reloads that story in every trial showing it, keeping
the trial's config and state (`forge:story`), and the page itself stays.

### The plugin

`forge(options)` returns the plugins to add to a Vite config. It serves the workshop at `/` and the frame document at
`/frame.html`, and a build writes both pages.

| `ForgeOptions` | Default | Meaning |
|---|---|---|
| `stories` | required | Globs of story files, relative to the Vite root. A glob's directory outside the root is watched too. |
| `frameConfig` | none | Path to the frame config module. The workshop page and every frame document import it. |
| `shellConfig` | none | Path to the shell config module. Only the workshop page imports it. |
| `frameStyles` | none | Stylesheets only frame documents load, such as a page background on `html, body`. |
| `storybookShims` | `true` | Resolves `storybook/preview-api` and `storybook/test` (with or without `@`) to `/preview-api` and `/play`. |
| `propControls` | `true` | [Prop controls](#stories-as-trials); `{ skip(declaredIn) }` (`PropControlsOptions`) leaves out props declared in a file it answers true for. |
| `api` | `true` | Each component's API on its index page. |
| `typedoc` | `{ json: 'dist/typedoc.json' }` | TypeDoc JSON, read in preference to the types where it documents the component and is newer than its files; `href` gives the page of each export, namespace, and module (`TypedocTarget`, by its `kind`). `false` reads none. |

`watchProbe({ probe? })` gives any dev server the warning forge's own gives when the OS reports no file changes; the
default probe writes a file in the server's cache directory, or its root where that is read-only or on another filesystem, and waits five seconds.
A `probe` of your own is given `{ in, signal }`: a directory on the sources' filesystem to write under, and a signal that aborts when the server closes. `watchRecovery({ quietMs? })` (default `2000`) stamps each
served file with its modification time and replays, through Vite's watcher, a change the OS never reported, found
when the module is requested, when a request names no client module (for the modules only a server-rendered page
loads), or when the watcher has been quiet for `quietMs`; it throws a `RangeError` for a value
not above 0. `forge` includes a recovery of its own.

## Where a story renders

A story renders inside a host element in the workshop document. The host carries the theme attributes the globals
resolve to, keeps its CSS variable overrides on itself, contains its fixed-position descendants, and is where weasel
overlays portal, so a Dialog opened in one trial stays in that trial. `vw`, `vh`, and media queries read the
workshop page, not the host.

A story that needs a document of its own says why with `isolate: '<reason>'` (CSF: `parameters.forge.isolate`) and
renders in an iframe of `/frame.html`, which talks to the workshop over a `MessagePort`. The value must be a string
literal. The component's index page, a custom one included, shows the reason and a link to the story rather than a
specimen. The frame path gains no new features: `npm run check:forge-isolate` fails when the number of isolated stories
rises above the one the script holds, so the count only goes down.

### Config modules

**`defineFrameConfig(setup)`** returns `setup` unchanged; the frame config module default-exports it. The workshop page
imports it as well as every frame document, so a stylesheet it imports styles the workshop too.

| `FrameSetup` | Meaning |
|---|---|
| `decorators` | Around every story, outermost; handed the globals in the context. |
| `applyGlobals(globals, target)` | Applies globals (theme mode, fonts) to a `GlobalsTarget`: one story's host in the workshop, or a frame document's root. |
| `cssVarsScope` | The selector a CSS variable override is declared on. Default `:root`; it has to be the element declaring the token, such as a theme wrapper, or that element's own value wins. |
| `parameters` | Project-wide CSF parameters, under each meta's and story's. |
| `prepare(story)` | Awaited once a story is loaded and before it first renders: where to import what only some stories need. |
| `icons` | Icon tables registered beside the kit's (`kitIcons`) in every story's React root. |
| `devtools` | Registers each story's canvases with the devtools hook, as `<Lab devtools>` does: in development builds by default; `false` withholds it, `true` keeps it in production. |

A `GlobalsTarget` has `root`, `scope` (a selector matching `root` alone), `style(css)` (replaces the one stylesheet
forge keeps for the target, removed when forge is done with it), and `onDispose(undo)` (run at that point, for what
`applyGlobals` did to `root` itself).

**`defineShellConfig(config)`** returns `config` after checking it: it throws on a global whose `default` no option
offers, whose `under` names no top-level global, or that offers the value `lab`, and on a `loupe.modeGlobal` naming no
global.

| `ShellConfig` | Default | Meaning |
|---|---|---|
| `title` | `'weaselforge'` (`DEFAULT_TITLE`) | The workshop's header and document title. Read from the module's source for the served page, so write a string or a `const`. |
| `cssVars` | `true` | Offers the CSS Vars panel and its header toggle; the panel starts hidden and the lab remembers the toggle. |
| `labChrome` | none | Contributions to the lab's chrome after the workshop's: `<Lab labChrome>`. |
| `renderers` | none | Control rows by config path or leaf kind: `<Lab renderers>`. |
| `globals` | none | `GlobalDeclarations`: the globals the header sets for every story. |
| `labTheme(globals)` | labkit's | The theme the workshop's own chrome takes, so a global can restyle the workshop too. |
| `useLabTheme(globals)` | none | A hook returning `{ theme?, density? }` for the workshop's own chrome, called as the workshop renders, so the chrome follows a store the hook reads. Its theme wins over `labTheme`'s; a density left out is `'roomy'`. |
| `trialTheme(globals)` | `weasel` | The name of the theme a trial shows. The CSS Vars panel saves only into that theme's definition, and offers no save for a theme with no definition file. |
| `libraries` | none | `Library[]`: `{ path, label, tint? }`. A story file whose path holds `path` (`'/packages/ui/'`) carries `label` in the tree's package filter, on index pages, and in Get Info; one under none takes its title's first segment. |
| `pages`, `path` | none | The project's other labs, in the title menu, and which of them this is: `<Lab pages path>`. |
| `capture.allowOrigins` | none | Origins a Pixels capture may load besides the dev server's, such as a web-font service's. Read from source: write each as a string. |
| `loupe.modeGlobal` | `'mode'` | The global holding the color mode, which a lens's opposite-mode comparison flips. |

### Globals

A global is a value the workshop's toolbar sets for every story and a trial may pin for its own. Each trial's schema
gains a `$globals` group of pins, which the story never sees.

| `GlobalDeclaration` | Meaning |
|---|---|
| `label`, `options`, `default` | `options` are `GlobalOption`s: `value`, `label`, and optionally `icon` (drawn before the label), `disabled` with its `disabledReason`, and `description`. |
| `under` | Another global's key: this one shows in a popover beside that one. |
| `section` | The subpanel of a trial's Globals its pin sits in. |
| `icon` | The glyph on the button opening the globals declared `under` this one. Default `core:tune`. |
| `shows(value, globals)` | Whether the toolbar offers `value` given the other values; a hidden or disabled value falls back to the nearest shown, enabled option. |
| `follows(chrome)` | What the global reads from the lab's chrome (`LabChrome`, its `mode`). Given, the lab may set it to `App` (`FOLLOW_APP`, value `'app'`) and it follows. A trial's pin cannot follow the app on its own. |
| `opposite(value, globals)` | The value a lens's opposite-mode comparison flips to. Absent, `light` and `dark` swap. |

## Knobs in the URL

A story's route is the hash `#/<story id>`, and its **knobs**, the trial's control values, follow as params:
`#/ui-button--primary?label=Save&look.px=8&disabled=true`. Opening that URL shows the story with those values and
every other knob at its default. Changing a control rewrites the URL in place, with no history entry, and a value back
at its default leaves it. Moving to another story starts with no knobs. Only one trial holds the URL: the focused
trial when it shows the routed story, else the first that does.

A knob in a group is named by its dotted path (`look.px`). A value reads as its leaf's type, or its default's: a
number (held to the leaf's range), `true`/`false` (also `1`/`0`, or a bare `?disabled`), an enum option, a string, or
JSON for a list or object. A param that does not parse, or names no knob, is ignored. `t` is reserved
(`RESERVED_PARAMS`); so are params under `$globals.`, which pin a trial's globals once as the story opens.

| Function | Returns |
|---|---|
| `parseRoute(hash)` | `ForgeRoute`: `{ story, params }`; `story` is `null` for anything not in the `#/<id>` form. Takes the hash with or without `#`. |
| `formatRoute(route)` | The hash, with `#`; the inverse of `parseRoute`. A colon stays readable. |
| `storyHref(story, knobs?, params?)` | A link for a host with no schema: each knob a dotted path and a value encoded by its own type; `params` adds workshop params such as `t`. |
| `knobsToParams(schema, config)` | One param per leaf whose value differs from its default, in schema order; a clear uses an empty param unless an enum offers the empty string as a choice. |
| `paramsToKnobs(schema, params)` | The values `params` sets, by dotted path, coerced; what fails to parse is left out. |
| `encodeKnob(value)`, `decodeKnob(raw, leaf)` | One value as a param (`undefined` for one no param carries); one param read as a `KnobLeaf`, `{ value }` or `undefined`. |
| `knobPaths(schema)` | Every `KnobPath` (`path`, `leaf`) a URL can address, branches flattened. |
| `knobParams(params)`, `reservedParams(params)` | The params that are knobs, and those that are not. |

`storyHref('ui-button--primary', { label: 'Save', 'look.px': 8 })` returns `'#/ui-button--primary?label=Save&look.px=8'`.
Strings that parse as JSON, start like a JSON object, array, string, or marker, or are empty use `~` followed by
a JSON string. For example, the string `'5'` uses the parameter value `~"5"`. JSON and encoded knobs also read
bare strings such as `italic` as literal values.

## Timelines

A story that declares `timeline` gets a playhead, and its trial a transport in the status bar: a scrub bar, play and
pause, loop, and rate. Times are in ms.

| `TimelineSpec` | Default | Meaning |
|---|---|---|
| `duration` | required | How long the span runs. |
| `start` | `0` | Where the span begins; below zero is a lead-in. A fresh trial opens here. |
| `loop` | `true` | Wraps back to `start`; `false` plays one pass, a number that many. |
| `rate` | `1` | Speed multiplier. |

A function in place of the object is handed the trial's config, or a CSF story's args, so the span follows a control.
`usePlayhead()` returns the time and re-renders only its caller, every move. `useTimeline()` returns a `StoryTimeline`:
`time` (always inside `span`), `playing`, `loop`, `rate`, `span` (`TimelineSpan`, `{ start, end }`), and `play`,
`pause`, `seek(time)` (clamped to the span, within the current pass), `setLoop`, `setRate`, and `setSpan(span | null)`
(a `SpanOverride` of `duration` and `start` learned at run time; `null` returns to the declared span). Both throw in a
story that declares no timeline.

The clock belongs to the trial, so two trials of one story play independently. It runs only while the story's box is
on screen and the page is visible. Its paused time is saved with the trial when the clock stops or moves while
stopped, never on a playing frame. While paused off the span's start, the URL holds the playhead in seconds
(`#/<story>?t=1.5`); opening that URL starts paused there, and playing drops `t`. An index page, an isolated story's
frame, and a story test show the story paused at its span's start, with no transport.

## The loupe

The workshop mounts its lab with `loupe={false}` and draws its own lenses on labkit's `/loupe` overlay. Lenses float
over the whole workshop, last for the session, are not saved with a trial, and keep an undo history of their own.
Alt+L opens the Loupe keymap (held, it stays open); each key acts on the selected lens, or the last one added.

| Key | Does | Key | Does |
|---|---|---|---|
| `l` | add a lens | `Shift+L` | close the lens |
| `p` | pin the reticle | `f` | the reticle follows the pointer |
| `v` | Live source | `x` | Pixels source |
| `r` | Pixels at 1×, 2×, or both | `=` / `-` | zoom in / out |
| `o` | compare with the opposite mode | `k` | choose a comparison |
| `Shift+O` | clear the comparison | `s` / `\` / `d` | Swap / Split / Difference |
| `t` | Token readout | `c` | Contrast readout |
| `g` | pixel grid | `b` | Glass: the reticle under the lens body |

Each binding's id is its action id (`loupe.add`, `loupe.view.split`, …), so a binding override rebinds it; Alt+Slash
lists every binding the workshop registers. **Live** renders the story a second time in the lens, with the
comparison's globals or args laid over the trial's; it takes no clicks. **Pixels** asks the dev server for a PNG of the
story rendered in headless Chromium at a chosen DPR, reproducing its args, globals, trial state, playhead, CSS variable
overrides, scroll position, the lab's theme, and the OS color scheme, one capture behind the live story. Difference
always compares two Pixels captures. Token shows the `--wzl-*` token chain behind the color at the aim; Contrast, the
WCAG ratio there with AA and AAA marks.

Pixels needs the optional `playwright` peer and its Chromium; without them a lens offers Live only. The endpoint is
`<base>__forge/capture`, on the dev server only: a GET says whether captures are available, a POST of JSON answers with
the PNG. A POST from another `Origin` is refused, a body past 16 MB is answered 413, an override must be a custom
property name with no `{`, `}`, or `;` in its value, and the capture page loads nothing but the dev server's origin and
`capture.allowOrigins`. Captures are cached in the server process (at most 64 entries and 64 MB, least recently used
out first), cleared on any client module update. One Chromium starts on the first miss and closes after 120 s idle.

## Index pages

Every title has an index page, opened from the component's row in the sidebar and routed at `#/<id>:index`, the id
being the one its story ids start with: its meta's `id`, else its title, sanitized. Titles share a page only where
those ids match. It renders all of the component's stories in one trial: each at its defaults, then once per value of each of
its boolean and enum controls, one control at a time. A story that fails to load shows its error in its place, or
ahead of a custom page. Above the stories it lists the components this one uses and
those that use it, and when its source file was created and last changed, each with the release that shipped it; beside
them, the component's API.

- **Dependencies** come from source. A component is the binding the meta's `component` names, followed through imports
  and barrels to its declaring file; when the story file declares it or names none, the import named by the title's
  last segment stands in. It uses every listed component its declaration reaches through that file's local helpers
  and the relative imports in its own directory.
- **History** comes from git: the file's first and latest commits, followed through renames, and for each the nearest
  tag after it among the package's own (`@scope/pkg@1.2.0`) and unscoped ones (`v1.2.0`), else `unreleased`. A
  `ComponentHistory` holds `created`, `modified`, `introduced`, and `modifiedIn`.
- **API**: each prop with its type as written, whether it is required, its default (from the component's destructuring,
  else `@default`), and its JSDoc, then what its `ref` takes. Props from React's or TypeScript's own types, or from a
  file `propControls.skip` matches, are counted instead of listed. Below 560 px of page width the API moves above the
  stories. `api: false` turns it off.

A custom page is a native meta's `index` or a CSF meta's `parameters.forge.index`, an `IndexRender` handed an
`IndexContext`:

| `IndexContext` | Meaning |
|---|---|
| `title`, `description`, `globals` | The component's title, the JSDoc above its meta, and the globals in force. |
| `stories` | `LoadedStory[]`, in file order. |
| `Story` | One story, interactive: `IndexStoryProps` `{ story, config?, label? }`, `config` merged over the defaults with groups merging. |
| `Variants` | One story once per value of each boolean and enum control. |
| `DefaultIndex` | The whole generated page. |
| `Dependencies`, `History`, `Api` | The generated page's parts. |
| `gallery` | Whether every story of the component is tagged `gallery`, by its meta or itself. |
| `open(id)` | Shows story `id` in this page's trial. |

## Galleries and labs

`GALLERY_TAG` (`'gallery'`) marks a file that catalogs many components, or every permutation of one; `LAB_TAG`
(`'lab'`) marks a file that is a whole screen for exercising a component rather than a specimen of it. Either goes in a
meta's or a story's `tags`; a story's tags are its meta's plus its own, and `'!gallery'` drops the meta's. Galleries list
in the sidebar's Gallery view and carry a Gallery badge; a component all of whose stories are galleries is left out of
the dependency lists. A lab story carries a Lab badge, and on an index page keeps its title link and description but
embeds no example and no variants.

## Story tests

`forgeTest(options)` from `/vite` is a plugin for vitest's browser mode: each matching story file becomes a test file,
each story one test, rendered in the test page through the same host the workshop uses, at its defaults, then played.
It needs vitest 4 or 5 in browser mode with a provider such as `@vitest/browser-playwright`.

| `ForgeTestOptions` | Default | Meaning |
|---|---|---|
| `stories` | required | Globs of story files, relative to the Vite root. |
| `frameConfig` | none | The frame config; pass the workshop's. |
| `storybookShims` | `true` | As for `forge`. |

Every story carries the tag `test`; a `'!test'` tag skips it, and so does `isolate`, the test page not being a document
of its own, each with the reason in the skipped test's name. Each test times out after 15 s. A file with no stories
registers one skipped test, `no stories`. In this repository the `forge-stories` vitest project runs them, through
`npm run test:stories:forge`, in CI.

`runStory(mod, exportName, file, title, options?)` from `/test` is what each test calls. It renders the story with its
defaults and initial state under `globals`, plays it, runs `check(host)`, and unmounts; it throws on a load fault, a
render the story's boundary caught, or a failing `play`, each message prefixed with its phase (`load fault: …`). Starting another run in the same document stops the earlier run and rejects its promise. Its
`RunStoryOptions` are `setup`, `globals` (default none), `check`, and `metaId`. `loadStories(mod, title, parameters?,
metaId?)` returns a module's `LoadedStory[]`. `runAxe(element, { page?, off? })` runs axe over an element (`page`,
default `true`, keeps the whole-page rules; `off` lists rule ids to skip), one run at a time per document.

`/play` gives a CSF `play` what it asserts with, since a play runs in the test page and cannot import `vitest`:
`expect`, chai with vitest's jest-style matchers, and `screen`, `waitFor`, `within`, and `userEvent` from Testing
Library. It has no jest-dom matchers: assert on the DOM directly, `expect(el.textContent).toBe(…)` for
`toHaveTextContent`.

## The CLI

`weaselforge` runs a Vite config holding the `forge` plugin.

| Command | Does |
|---|---|
| `weaselforge dev [--config <vite config>]` | Starts the dev server and prints its URLs. |
| `weaselforge build [--config <vite config>] [--out <dir>]` | Builds the workshop. |
| `weaselforge --help`, `-h` | Prints the usage and exits 0, on either command. |

`--config` defaults to `vite.config.ts` in the current directory; a missing file exits 1. An unknown command or flag, a
second positional, no command, or `--out` on `dev` prints the usage and exits 2. `--out` is refused (exit 2) when it is,
or contains, the current directory or the Vite root; the build empties it first as the config's own
`build.emptyOutDir` says, else only when it sits strictly inside the root. An error prints one line, plus its stack
when `WEASELFORGE_DEBUG` is set, and exits 1.

## What needs React and a DOM

Every entry point but `/vite` loads React and expects a browser: the root's timeline hooks are React, and the root
imports `@weasel-js/core`'s, which needs React too. `/play` needs a DOM and no React. `/vite` and the CLI run in Node,
under Vite. Some root exports call no React and take plain data: `meta`, `story`, `f`, `defineFrameConfig`,
`defineShellConfig`, and the route functions.

## Read from

`packages/forge/package.json`, `tsup.config.ts`, and `README.md`; in `packages/forge/src/`: `index.ts`, `config.ts`,
`title.ts`, `play.ts`, `story/define.ts`, `story/types.ts`, `story/load.ts`, `story/ids.ts`, `story/indexPages.ts`,
`story/tags.ts`, `story/library.ts`, `csf/types.ts`, `csf/argsToSchema.ts`, `csf/loadCsfModule.tsx`,
`csf/shims/preview-api.ts`, `vite/index.ts`, `vite/plugin.ts`, `vite/forgeTest.ts`, `vite/autoTitle.ts`,
`vite/storybookShims.ts`, `vite/propTypes.ts`, `vite/propControls.ts`, `vite/watchProbe.ts`, `vite/watchRecovery.ts`,
`vite/virtualModules.ts`, `vite/servePages.ts`, `vite/capture/payload.ts`, `vite/capture/endpoint.ts`,
`vite/capture/cache.ts`, `vite/capture/browser.ts`, `frame/index.ts`, `frame/FrameController.tsx`,
`frame/globalsTarget.ts`, `frame/mountFrame.tsx`, `frame/a11y.ts`, `shell/index.ts`, `shell/globals.ts`,
`shell/Workshop.tsx`, `shell/mountWorkshop.tsx`, `protocol/messages.ts`, `route/url.ts`, `timeline/types.ts`,
`timeline/context.ts`, `test/index.ts`, `test/play.ts`, `test/runStory.tsx`, `cli/cli.ts`, `cli/parse.ts`, and
`cli/policy.ts`; and `vitest.config.ts`, `apps/forge/viteShared.ts`, and `.github/workflows/ci.yml` (the
`forge-stories` project) (2026-12-13).

Not yet covered here, and still to be read from the source: the `/shell` and `/frame` exports in full (`Workshop`'s
props, `MountedWorkshop`, `followEdits`, `useStoryRegistry`, `TrialFrames`, the frame protocol's messages); the
accessibility panel and its axe sweep; the Issues panel and its endpoint; the CSS Vars panel; Get Info and the sidebar's
views; the component graph's reader (`componentGraph.ts`, `componentReach.ts`) and the TypeDoc reader in full; and how
an `argTypes` entry maps to each config leaf (`argsToSchema`).
