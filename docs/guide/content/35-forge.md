# 35. Forge: a workshop for components

Stoat's inspector has only been seen inside Stoat, over whatever the canvas has selected. This chapter renders it
alone, in three named states anyone can open, adjust, and test: nothing selected, one box, and two boxes that
disagree. The tool for that is `@weasel-js/forge`, a component workshop built on labkit, and apps/forge is the
repository's own workshop, where the kit's components keep their stories. Stoat looks the same as in Chapter 32. What
changed is underneath: the inspector is now a component that takes everything it reads as props, so it can render
with no Stoat around it.

```weasel-embed
chapter: 35
width: 832
height: 756
```

Open the Boxes tab in the sidebar, press Start, and press Work with Cmd or Ctrl held. Back under Inspector the
panel says "2 selected", X and Y read Mixed, and so do both paints under Style. In a checkout of the repository,
`npm run dev:forge` serves the workshop: the stories are under boxes, then Inspector. Open Mixed Selection there,
set "Start's fill" in the trial's sidebar to anything else, and the Fill row turns Mixed as well.

## Stories as trials

A **story** is a component rendered alone with fixed inputs, under a name. A story file follows Component Story
Format (CSF), the convention a Storybook project writes its stories in: the default export is a **meta**, what the
file's stories share, and each named export is one story, whose **args** are the inputs it fixes. forge reads such
a file unchanged. Its plugin resolves `storybook/test` and `storybook/preview-api` to stand-ins of its own, and its
`Meta` and `StoryObj` types say which fields it reads. forge also has a form of its own, `meta(spec)` and
`story(spec)`, in which a story declares its controls as Chapter 33's `f.schema` and can open on a state. Stoat's
stories are CSF, the form most stories in the repository take.

The workshop is a `<Lab>` (Chapter 33), and each story is an instrument in it. A story is shown in a trial: its
args become the trial's config, drawn as levers in the trial's sidebar, each edit to them an undo step by labkit's
rule, and the trial keeps snapshots as any lab trial does. A click on a story in the sidebar shows it in the focused
trial, and Shift-click opens a second trial beside it, so two settings of one component can be compared.

A story renders one component, so the component has to render with nothing but its props. Stoat's inspector was
markup inside `Panels.tsx`, reading the scene and the selection Stoat passed down. It is now a component of its own:

```tsx
--8<-- "stoat/src/steps/35-forge/Inspector.tsx"
```

Three things make it storyable. It takes the selection as `Pick<SelectionApi, 'current'>`, the only part of a
selection it reads, so a story hands it `{ current: [...] }` and needs no selection model; `SelectionPanel` already
took that much, and `StylePanel` now does too:

```tsx
--8<-- "stoat/src/steps/35-forge/StylePanel.tsx:style-panel"
```

It subscribes to the scene itself, where `StylePanel` had relied on `StoatEditor` rendering again after each change.
And its two style rules moved out of `Stoat.css` into `Inspector.css`, which it imports, so it is styled wherever it
renders. The sidebar mounts it in place of the old markup:

```tsx
--8<-- "stoat/src/steps/35-forge/Panels.tsx:tab-panel"
```

The property rows write the story's own scene, as they write Stoat's (Chapter 21). The Style rows edit through the
kit's `setFill` and `setStroke` actions (Chapter 22), which a canvas registers. A story mounts no canvas, so those
rows draw the paints and change nothing: with no action in reach, the hook behind them does nothing at all.

The story file builds what the inspector reads from its args. The scene is Stoat's first document, made by the same
`createFirstScene` the app uses, with one write for Start's fill; the features are Stoat's preset, which names the
property schema a box gets:

```tsx
--8<-- "stoat/src/steps/35-forge/Inspector.stories.tsx:inspector-args"
```

`InspectorStory` is the story file's own component, a wrapper that turns args into props. The inspector is still
the subject: the index page below documents `Inspector`, not the wrapper.

## The index

The workshop's sidebar lists every story without running a single file. forge's Vite plugin parses each file and
reads what it needs from the source: a meta's `title`, `id`, `tags`, `isolate`, `includeStories`, and
`excludeStories`, each a literal or a `const` of the same file, and the stories it exports. A title it cannot read
there is passed over for one made from the file's path, and a meta re-exported from another module is not read at
all. So the meta stays in the story file, with its title written out:

```tsx
--8<-- "stoat/src/steps/35-forge/Inspector.stories.tsx:meta"
```

A story's name comes from its export, `MixedSelection` reading as Mixed Selection, and its id from the title and the
name: `stoat-inspector--mixed-selection`. The doc comment above an export becomes the story's description. While
the dev server runs, an edit to the story file re-reads only that file, and an edit to a module a story imports, such
as `Inspector.tsx`, reloads that story in every trial showing it, keeping each trial's config and state.
[The index](reference/13-app-frames/03-the-component-workshop.md#the-index) has every rule.

## Knobs

A story's **knobs** are its args as controls: the levers in its trial's sidebar. forge builds each from the arg's
value and its `argTypes` entry. `control: 'color'` makes "Start's fill" a color field, labeled by the entry's
`name`. `control: false` keeps `selected` out of the sidebar; a list of ids has no control to draw it, and each
story fixes its own. With no entry, an arg's value picks its control: a number, a string, or a boolean gets one, and
a list or an object gets none. forge also reads the props of the meta's `component` through the project's
TypeScript and adds a control for each, which the story's args and `argTypes` refine.

Knobs are kept in the URL. A story's route is the hash `#/` and its id, and each knob not at its default follows as
a param, so Mixed Selection with a darker fill is `#/stoat-inspector--mixed-selection?startFill=%23fd8d3c`. Opening
that address shows the story with that fill. A changed control rewrites the address in place, with no entry in the
browser's history, and moving to another story starts with no knobs. A knob inside a group is named by its dotted
path. `storyHref(id, knobs)`, `parseRoute`, and `knobsToParams` read and write the same form for a page that builds
its own links. [Knobs in the URL](reference/13-app-frames/03-the-component-workshop.md#knobs-in-the-url) lists them.

The fill is the story's input, not its state. A new fill makes a new document, so an X typed into the inspector
lasts until the knob next moves.

## Where a story renders

Every story renders inside a **host**, an element of the workshop's own document, one per trial. The host carries
the theme the workshop's toolbar picks: apps/forge declares Theme, Mode, and Density as **globals**, values the
toolbar sets for every story and a trial may pin for its own. Stoat's theme (Chapter 31) pins the workspace's color and
two tokens of its own chrome, none of which the inspector reads, so the story leaves the theme to the host and is
seen in every mode and density the workshop offers. The host is also where the kit's overlays portal: press Fill
under Style in a story, and the paint editor opens inside that trial's host, not over the whole workshop. It
contains its fixed-position descendants too. `vw`, `vh`, and media queries still read the workshop's page.

Glyphs are the other half of what Chapter 31 said a host must provide. The workshop's root and a story
test's both mount `kitIcons` and the tables the frame config lists, and the inspector draws only the kit's glyphs. A
story whose component draws its app's own mounts those tables in a **decorator**, which wraps a story; the story's own
run innermost, then the meta's, then the frame config's. Stoat's tables are one list now, ready to import there:

```ts
--8<-- "stoat/src/steps/35-forge/icons.ts"
```

A story that needs a document of its own, to test placement against the window's edge for instance, says why with
`parameters.forge.isolate` (natively, `isolate`), a string literal, and renders in an iframe of `/frame.html`
instead. The count of isolated stories is held by a check and only goes down. The workshop's two config modules,
`defineFrameConfig` for what wraps every story and `defineShellConfig` for the workshop's own chrome and globals, are
in [Config modules](reference/13-app-frames/03-the-component-workshop.md#config-modules).

## Timelines and lenses

A story that declares a **timeline**, `{ duration, start, loop, rate }` in milliseconds, gets a playhead of its
own, and its trial a transport in the status bar. `usePlayhead()` hands a component the time, and `useTimeline()`
the whole clock with play, pause, and seek. The clock is the trial's and runs only while the story is on screen,
and while it is paused off the span's start the URL holds the time as `t`. The inspector has nothing that moves, so
its stories declare none.

**Lenses** are the workshop's loupe, its own rather than the lab lens of Chapter 34. Alt+L opens the Loupe keymap,
and `l` adds a lens over the story. A Live lens renders the story a second time inside it; a Pixels lens shows a
capture the dev server takes in headless Chromium, which needs the optional `playwright` peer. `o` compares with
the opposite color mode, which is how the inspector's Mixed placeholder can be read in dark mode while the trial
stays light, and `t` and `c` read the token behind a color and its contrast ratio.
[The loupe](reference/13-app-frames/03-the-component-workshop.md#the-loupe) lists every key.

## Index pages, galleries, and labs

Every title has an **index page**, opened from its row in the sidebar and routed at `#/stoat-inspector:index`. It
shows each story at its defaults, then once more for each value of each boolean or enum control. Stoat's stories have
neither, so each appears once. Above them it lists the components this one uses and the ones that use it, read from
source, and when its file was created and last changed, read from git. Beside them is its API: each prop with its
type, its default, and its doc comment. Since the meta's `component` is the story file's own wrapper, forge documents
the import the title's last segment names, which is `Inspector`, so the comments on `InspectorProps` are what a
reader of the page sees. A meta's `parameters.forge.index` replaces the page with one of its own.

Two tags change how a story is listed. `'gallery'` marks a file cataloging many components or every permutation of
one: it lists under the sidebar's Gallery view and stays out of other components' dependency lists. `'lab'` marks a
whole screen for exercising a component: its index entry embeds no copy of it. The inspector's stories are
specimens, and carry neither.

## Tests

`forgeTest`, from `@weasel-js/forge/vite`, is a Vite plugin for vitest's browser mode that turns every story into a
test. Each matching story file becomes a test file, and each story one test: rendered at its args, in a host as the
workshop renders it, then played, and failed on a fault in any of the three. A story tagged `'!test'` is skipped, and
so is an isolated one. In this repository the `forge-stories` vitest project runs it, over the same globs the
workshop lists, so Stoat's stories run in `npm test` beside every kit component's.

A story's **play** is a function run after it renders, handed the element it rendered into. Each of the inspector's
stories asserts what its state shows. A play cannot import vitest, so `@weasel-js/forge/play` gives it `expect` and
Testing Library's `within`, and a Storybook file importing `storybook/test` gets the same module through the
plugin's stand-in. The workshop never runs a play; a story test does.

```tsx
--8<-- "stoat/src/steps/35-forge/Inspector.stories.tsx:stories"
```

`runStory(module, exportName, file, title)` from `@weasel-js/forge/test` is what each generated test calls, and a
test of the app's own can call it too.
[Story tests](reference/13-app-frames/03-the-component-workshop.md#story-tests) has its options.

## The example

| File | Change |
|---|---|
| `Inspector.tsx`, `Inspector.css` | New: the inspector as a component, taking the scene, the selection's ids, and the presets as props. Its two rules moved out of `Stoat.css`. |
| `Inspector.stories.tsx`, `Inspector.stories.css` | New: the meta, the wrapper that builds a document from args, and three stories with their plays. |
| `icons.ts` | New: the icon tables, moved out of `Stoat.tsx` so a story can mount the same list. |
| `Panels.tsx` | The Inspector tab holds `<Inspector>`. |
| `sideFit.ts` | Fits the sidebar into the frame beside the canvas, or under it where there is no room, as in Chapter 30, and measures the canvas for the frame's page hooks. |
| `StylePanel.tsx` | Takes the selection's ids alone. |
| `Stoat.tsx`, `Stoat.css` | Import the tables, and lose the two rules. |
| `document.ts` | The session's keys carry this chapter's number. |

## Testing the step

```tsx
--8<-- "stoat/src/steps/35-forge/Stoat.browser.test.tsx"
```

The first three tests run each story through `runStory`, as `forge-stories` does: rendered at its args in a host,
then played, so each story's play is the assertion on what it shows. The last mounts Stoat, finds both empty lines
in the Inspector tab, selects Start and Work in the list, and finds the same "2 selected", the Mixed placeholder on
X, and Mixed on both paints, since in the app the two boxes' fills differ. Every test removes Stoat's preference
records and session keys before it runs and after. They run in a real browser because forge's story tests run in
vitest's browser mode, and the step runs its stories the same way, in a document where the host and the kit's
fields behave as they do in the workshop.
