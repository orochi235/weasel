# Calls made without a ruling

For the owner, when ruling, and for anyone about to build on one of these. Each line is a behavior
or API change that an agent or a session made on its own judgment and that nobody has confirmed.
All of it is on `main`, each change is one commit with a changeset that says so, and each is
reversible. A date is the day the call was made. When a call is ruled on, delete its line; a
ruling that leaves work becomes a `docs/TODO.md` entry.

Either/ors an agent settled on 2026-10-11, one commit each: `9dfd8a5aa`, `d3635ee3f`, `87f162fec`,
`e023a51e7`, `d16306d2e`, `cf170b8ea`, `3dff419d8`, and `8261c9c44`.

## Audit scour fix 2364 (2026-12-27): forge's CSS Vars panel

- 2026-12-27 (the ruling's direction, scour fix 2364): the CSS Vars panel saves into win9x, platinum, mac-classic, and
  interstellar, whose definitions it takes from the dev server's theme store once a trial shows a theme the page was
  not built with. Until the store answers, or with none, such a theme has no file to save to. Listing them in forge
  was the alternative (`forge.shell.cssVars_2~b1` D33).
- 2026-12-27 (the fixer's call, scour fix 2364): the panel's save messages name the theme ("Saved to the weasel theme.")
  rather than its file, since the desktop themes' files are elsewhere. Having the store send each path was the
  alternative (`forge.shell.cssVars_2~b1` D33).
- 2026-12-27 (the fixer's call, scour fix 2364): a step a theme adds to a scale is listed in the panel's Theme tab,
  though weasel's manifest lacks it, so its scale can be edited whole (`forge.shell.cssVars_2~b1` D49).

- 2026-12-27 (the ruling's direction, scour fix 2364): a CSS Vars save that lands after its trial moved to another theme, or
  to other axis values, keeps the saved edits in the trial and says so once it shows the saved theme again, since what it
  shows now does not carry them. Clearing them, as a save landing on an unchanged trial does, was the alternative
  (`forge.shell.cssVars_2~b2` D53).
- 2026-12-27 (the fixer's call, scour fix 2364): that save keeps the edits too where neither its trial nor the panel is
  mounted to say what it shows (`forge.shell.cssVars_2~b2` D53).
## Audit scour fix 2365 (2026-12-27): icons-plugin

- 2026-12-27 (the fixer's call, scour fix 2365): a virtual module (an id starting with NUL) that re-exports `icon`, or takes
  it by a namespace or default import, raises no "not followed" warning, since bundler helpers such as the commonjs plugin's
  proxies do so for every module. A computed name in one still warns (`icons-plugin` D45).
- 2026-12-27 (the ruling's direction, scour fix 2365): in dev, a table file regenerated under another namespace leaves its
  old one at once, glyphs and all, so another package can take that name. The glyphs a regenerated table drops still stay
  until a restart while its namespace is the same (2026-11-20). Keeping both was the alternative, and refused a valid
  project (`icons-plugin` D57).

## Audit scour fix 2347 (2026-12-27): SVG gradients and markers

- 2026-12-27 (the ruling's direction, scour fix 2347): an imported radial gradient with a negative `r` reads it as SVG's default 50%,
  with a warning, as a negative `markerWidth` reads as its default. Dropping the gradient for the fill's fallback color was the
  alternative (`svg.paint~b1` D39).
- 2026-12-27 (the ruling's direction, scour fix 2347): SVG blends a stop's color and opacity apart and the kit weighs a color
  by its alpha, so export and import convert between the two with added stops, marked `wzl:added` on export so a weasel file
  reads back unchanged. Copying the stops across, and documenting the shift, was the alternative. A weasel file from before
  this, holding an `rgb` ramp between stops that differ in both, is read as other viewers drew it (`svg.paint~b1` D30, D32).
- 2026-12-27 (the ruling's direction, scour fix 2347): where a paint kind overrides a built-in gradient and writes its own def, a
  document-space paint under a frame is that def with the frame's transform added to its opening tag, outside any of its own; an
  element that takes no transform warns and is stretched. Writing the kit's own gradient there was the alternative (`svg.paint~b1` D28).
- 2026-12-27 (the ruling's direction, scour fix 2347): `MarkerRef` takes an `opacity`, which multiplies the marker's own paints and
  never the line's, and an element's opacity reaches a registered marker through it. Baking the registered marker into the stroke
  as a drawing was the alternative, and cuts it off from the registry (`svg.paint~b1` D27).
- 2026-12-27 (the fixer's call, scour fix 2347): a fill or stroke naming a paint in another file warns even where it takes its
  written fallback color, since the file may hold the paint, and `@supports` does not honor it. Taking the fallback in silence, as
  for an id the document lacks, was the alternative (`svg.paint~b2` D37).
## Audit scour fix 2358 (2026-12-27): SVG geometry

- 2026-12-27 (the ruling's direction, scour fix 2358): `parseSvg` leaves out a text or an image under a transform with no
  inverse, or marks it `hidden` under `keepHidden`, and warns. By the fixer's call, one under an animated transform holds
  its uncollapsed box in a new public field, `unbaked`. Keeping it at its full size was the alternative
  (`svg.geometry~b1` D31).
- 2026-12-27 (the fixer's call, scour fix 2358): a `userSpaceOnUse` marker on a `non-scaling-stroke` line gets a numeric
  size, so it zooms with the drawing. Sizing it by the stroke's screen width was the alternative (`svg.geometry~b1` D39).
- 2026-12-27 (the ruling's direction, scour fix 2358): a framed path states the stroke width, dash, and markers its frame
  changes and takes the rest of its group's stroke, so an animated stroke color on the group reaches it and an animated
  width does not. Converting the group's width track into the frame was the alternative (`svg.geometry~b1` D33).

## Audit scour fix 2331 (2026-12-27): effect pipelines

- 2026-12-27 (the ruling's direction, scour fix 2331): `checkPipeline` reports `bad-split` for a `split` on a stage that
  is not a decision, and for one comparing a `many` input, whose decision then draws as a diamond. Combining the many
  values into one was the alternative, by a rule nobody stated (`diagram.effect.chart~b1` D23, D33).
- 2026-12-27 (the fixer's call, scour fix 2331): the effect editor's rack options type refuses a `chain`, so a variable
  typed `RackOptions` no longer passes. Dropping the chain at run time was the alternative (`diagram.effect.chart~b1` D25).
- 2026-12-27 (the ruling's direction, scour fix 2331): `checkPipeline` reports `reserved-id` for a stage, cluster, or wire
  id that is another's followed by `/`, whether or not a look draws a part with that id, and a wire is drawn without such
  an id. Predicting which look draws which part was the alternative (`diagram.effect.chart~b1` D30, D34).
- 2026-12-27 (the fixer's call, scour fix 2331): a stage added in the effect editor from a type named `fx/blur` gets the
  id `fx-blur` where something is called `fx`. Adding it under the reported id was the alternative
  (`diagram.effect.chart~b1` D34).
- 2026-12-27 (the ruling's direction, scour fix 2331): `DiagramView`'s `pickEdges` also takes a function of the edge id,
  and the effect editor's `rack` look picks no edge that stands in for several wires, so a collapsed skip's edges take
  no edits; `collapseSkips: false` draws their wires. Inventing what an edit of one means was the alternative
  (`diagram.effect.chart~b1` D42).
- 2026-12-27 (the ruling's direction, scour fix 2331): `EffectChart` and `EffectEditor` keep one view through a new
  pipeline or look, so a pick and a title being typed outlast it, and each still opens fitted. By the fixer's call, a
  stage the host's `selected` still names when the pipeline drops it is reported to `EffectChart`'s `onSelect` as `null`,
  and is picked again if it returns (`diagram.effect.chart~b1` D22, D27, D31).
- 2026-12-27 (the ruling's direction, scour fix 2331): `checkPipeline` reports a `wire-loop` problem once per loop of
  wires, control wires included, and `moveInChain` returns `null` where the rewired pipeline would put a stage on a loop
  that was on none. Leaving loops to `runOrder`'s `cyclic` was the alternative (`diagram.effect.chart~b2` D29, D39).
- 2026-12-27 (the ruling's direction, scour fix 2331): dragging a cluster under `nodeGraph` stores a box for it and each
  cluster inside it that holds no stage at any depth and had none, so an empty cluster once dragged no longer fits a
  stage put in it later. A cluster that holds stages gets none (`diagram.effect.chart~b2` D38).
- 2026-12-27 (the fixer's call, scour fix 2331): a stage added in the effect editor from a type named `~vendor/blur` gets
  the id `vendor/blur` and keeps its type. Refusing the type was the alternative (`diagram.effect.chart~b2` D28).

## Audit scour fix 2321 (2026-12-27): ui's `Bar`

- 2026-12-27 (the ruling's direction, scour fix 2321): a boolean `BarField` with `onClear` and no `control` draws a
  checkbox, and so does a clearable flag in a `PrefsBar`, since a toggle cannot show not set. Keeping the toggle and
  dropping the clear was the alternative (`ui.components.Bar` D114).
- 2026-12-27 (the ruling's direction, scour fix 2321): a `Bar` with `overflow="menu"` draws its cells only on the
  client, as a `ToolbarDock` does its bars, since each lives in an element the bar moves. Drawing them inline on the
  server and again once hydrated was the alternative, and mounted every cell twice (`ui.components.Bar` D103).
- 2026-12-27 (the fixer's call, scour fix 2321): a cell's own popover or menu closes when the cell folds into More, its
  button being out of sight. Leaving it open, anchored to a hidden button, was the alternative
  (`ui.components.Bar` D103).
## Audit scour fix 2323 (2026-12-27): forge's sidebar and story captures

- 2026-12-27 (the ruling's direction, scour fix 2323): a breadcrumb's reveal goes to the row its own story sits in,
  even where that switches the sidebar's view or turns a package back on while the current view has another row at the
  same path. Staying in the current view was the alternative (`forge.shell.tree~b1` D99, D79, D80).
- 2026-12-27 (the ruling's direction, scour fix 2323): opening an index page that several titles share opens each of
  their folders in the sidebar, as each of their rows is already marked current. Opening only the one clicked was the
  alternative, and would have needed the title in the URL (`forge.shell.tree~b1` D87, D92, D81).
- 2026-12-27 (the ruling's direction, scour fix 2323): a story capture writes on every element what it computes live,
  where it wrote the document's stylesheets beside a copy of the story and its ancestors' tags. Of the rules it keeps
  only those for parts no script can read (slider thumbs, scrollbars), each naming the elements it matches live, and
  the ones computed values name (fonts, counter styles). The markup grows with the story in place of with the page's
  stylesheets, and 876 elements took 1.6 s to capture. Patching the copied rules (the root, sibling stubs) was the
  alternative. By the fixer's call `@keyframes` are left out, since an animation would start over in the picture, so an
  animated part of a control is pictured without its animation (`forge.shell.tree~b1` D94, D77).
- 2026-12-27 (the ruling's direction, scour fix 2323): a story capture fetches again the images, fonts, and sprites the
  story names by URL and writes them into the picture, so exporting marks makes requests, and waits up to 15 s for one
  that does not answer. One that cannot be read keeps its URL and does not show. Only fonts the page has loaded are
  written in, and one a script added with no `@font-face` rule is not, since nothing says where it came from
  (`forge.shell.tree~b1` D97, D93, D100).
## Audit scour fix 2309 (2026-12-27): an imported SVG's CSS animation

- 2026-12-27 (the fixer's call, scour fix 2309): a query's calculation and a property's share one reader, which knows every CSS
  math function and divides one dimension by another of its type, so `@media (min-width: calc(1px * sin(1)))` in an
  imported SVG is now answered. A calculation that multiplies two dimensions is still rejected, even where a later
  division would undo it. Keeping to `calc()`, `min()`, `max()`, and `clamp()` was the alternative, and dropped
  declarations a browser takes (`svg.cssAnimation~b2` D73, D94).
- 2026-12-27 (the fixer's call, scour fix 2309): `width` and `height` take `calc-size()` and `anchor-size()` with whatever
  is inside, and `d` takes `shape()` the same way, each reported as unread. Checking their arguments was the
  alternative (`svg.cssAnimation~b2` D73, D98).
- 2026-12-27 (the fixer's call, scour fix 2309): a `<use>` inside a `<clipPath>`, `<mask>`, `<pattern>`, or `<marker>` counts as
  drawing its target whether or not anything references that element, so an endless animation behind an unused one
  still makes the clip loop. Following every `url()` was the alternative (`svg.cssAnimation~b2` D77).

## Audit scour fix 2303 (2026-12-27): forge's vite plugin

- 2026-12-27 (the ruling's direction, scour fix 2303): forge's component graph takes the last write to a statically named
  member of a compound component as the one that decides, even where the value is no name it can follow
  (`Object.assign(Root, { Panel: Old }, { Panel: () => null })`), so that member then links to nothing. Keeping the last
  link it could follow was the alternative, and pointed at a component no longer there. A spread or a source it cannot
  read still sets nothing (`forge.vite.modules` D56).
- 2026-12-27 (the ruling's direction, scour fix 2303): forge's index lists a native file's export read off an object at a
  key that a spread, a computed key, a base class, or code below the top level may have set, since the value may then be
  a story, so one that is not shows as an entry the loader refuses. Taking the value written out for it was the
  alternative, and dropped real stories (`forge.vite.modules` D65, D73, D76).
- 2026-12-27 (the fixer's call, scour fix 2303): forge's index reads a story copied onto an object only from a top-level
  statement or a `const`'s own value. An `Object.assign` in a function, in an `if`, or inside another expression does not
  make its target a story, so such an export is left out; counting each would list plain settings a file merges into
  (`forge.vite.modules` D58).
- 2026-12-27 (the ruling's direction, scour fix 2303): forge's array `ArgShape` carries `min` and `max` in place of
  `length`, and a tuple prop's control holds between the fewest and the most items its type admits. A rest element
  leaves the most open, and a tuple spreading one it cannot read gets no control. Keeping `length` beside them was the
  alternative, and gave a fixed tuple two spellings (`forge.vite.modules` D59).
- 2026-12-27 (the ruling's direction, scour fix 2303): a prop every member of a union of prop types has gets a control
  only where the members type it alike, or where each pins it to a single literal, as a discriminant does; choosing that
  one is how a story switches member. A discriminant one member pins to two values gets none. By the fixer's call, a
  member typing the prop `never` (`href?: never`) is read as not having it, so the others' type decides. Offering the
  merged options, as before, was the alternative, and offered values the story's member refuses (`forge.vite.modules`
  D66).
## Audit scour fix 2311 (2026-12-27): font's registry and glyph coverage

- 2026-12-27 (the fixer's call, scour fix 2311): `registerFont` rejects an atlas image whose size is not its metrics'
  `scaleW` × `scaleH`. Accepting one of the same proportions, which samples correctly at another resolution, was the
  alternative, and could not tell a rescaled bake from another one (`font.registry` D41).
- 2026-12-27 (the fixer's call, scour fix 2311): a stretched glyph's area taps take their ramp along the edge's normal too,
  and where the field is nearly flat the band eases back to the mean of the two axes. The mean for the taps throughout was
  the alternative, and doubled the ink of a thin stem on the stretched axis (`font.registry` D45).

## Audit scour fix 2286 (2026-12-27): core's geometry and the insert and delete ops

- 2026-12-27 (the ruling's direction, scour fix 2286): a Path pose that draws before its first `M` animates its implicit
  start as a point: `pathPoseDescriptor.axes` answers two more numbers for it, last, and `lerp` interpolates it.
  Inserting an `M` was the alternative, and would add an anchor and shift corner indexes (`core.core.geometry` D13).
- 2026-12-27 (the ruling's direction, scour fix 2286): a marquee, or a lasso in `'intersect'` mode, takes a node whose
  painted stroke it touches, as a click on that stroke does; `'enclosed'` still reads the outline and `'centers'` the box.
  Reading the outline alone in every mode was the alternative (`core.core.geometry` D19).
- 2026-12-27 (scour fix 2286): undoing an insert removes the nodes the insert added and leaves every other one
  untouched, in one `kit:remove` edit, through a `keep` option on `scene.removeMany` and `scene.removalClosure`, and an
  optional `removeNodes(ids, keep)` on an adapter. An adapter without it still takes the kept nodes and puts them back.
  Removing the kept nodes and adding them again on every adapter was the alternative, and made them new nodes that
  lost their selection and overrides and met their locks (`core.core.ops_1` D28, D31, D30, D24, D29).
- 2026-12-27 (scour fix 2286): a removal that would leave a kept node under a parent that goes throws and changes
  nothing, so undoing an insert is refused while a node added since sits inside what it inserted. Taking the child too,
  or lifting it to a root, were the alternatives (`core.core.ops_1` D28).
## Audit scour fix 2295 (2026-12-27): labkit's transports and held clocks

- 2026-12-27 (the ruling's direction, scour fix 2295): a clock that is not seekable and stands at its run's end stays at
  the end of that pass when its loop grows, as a seekable one does, however it got there. Reading it as the next pass's
  start was what it did unless `runTo` had asked for the `'end'` (`labkit.clock.transport` D57).
- 2026-12-27 (the ruling's direction, scour fix 2295): `Clock.horizon` reports the earliest time a clock can go back to.
  A run played backward to it counts as played out, and starts over from its end, or its first pass's end for an endless
  loop, with the mix made again where its history does not reach there, through `ClockHandle.restart`'s new `from`.
  Playing on from the end of the history with a mix made again there was the alternative (`labkit.clock.transport` D54).
- 2026-12-27 (the ruling's direction, scour fix 2295): a trial's clock replaced by one that differs in `seekable` is
  placed as a declaration would have moved the clock replaced: one that was not seekable keeps its `elapsed`, one that
  was keeps its pass and the time in it. Going by the new clock's `seekable` was the alternative
  (`labkit.clock.transport` D49). One waiting for a stored position goes on waiting only for an `elapsed` past the new
  run, since that is all a clock that is not seekable can wait for (the fixer's call).
- 2026-12-27 (the ruling's direction, scour fix 2295): `useClockFrame` inside a `<HeldClock>` hears each held moment
  once: none of the frames a clock that is not seekable runs through to get there, and the moment it stands at for a
  listener that mounts later. Hearing every simulated frame, and nothing until the next `at`, was what it did
  (`labkit.clock.transport` D39, D53).
- 2026-12-27 (the ruling's direction, scour fix 2295): the run a `<HeldClock>` reads its mix off, where it never ends,
  keeps the history a clock does by default, or the declared `keep` where longer, and is played again from its start for
  a time before that. Keeping all of it, so no time costs a second pass, was what it did (`labkit.clock.transport` D42).

## Audit scour fix 2264 (2026-12-27): quantity's calendars and ranges

- 2026-12-27 (the fixer's call, scour fix 2264): localized `instant` text that shows no month keeps the origin's month by
  its name in the calendar, not its place in the year. A leap month the year lacks is the ordinary month it doubles
  (Adar I and Adar II are Adar), and Adar in a leap year is Adar II, the month its feasts fall in; Adar I was the
  alternative. A month an era's year does not reach is the first it has after it, else its last: March in Reiwa 1 is May
  (`quantity.catalog` D56).
- 2026-12-27 (the fixer's call, scour fix 2264): Gregorian `instant` text that shows a year and no era takes the origin's
  era, so from an origin in 100 BC `January 1, 2026` is 2026 BC; type the ISO form for the other era. A two-digit year
  stays the one nearest now, which is AD. AD for every such year was what it did (`quantity.catalog` D65).
## Audit scour fix 2274 (2026-12-27): labkit's specimen and lite loupe

- 2026-12-27 (the ruling's direction, scour fix 2274): the `Specimen`'s demo toast shows in a box in its own cell. The viewport's corner, where
  any other placement could still meet the host app's region or a second specimen's, was the alternative
  (`labkit.specimen` D24).
- 2026-12-27 (the ruling's direction, scour fix 2274): a `Sidebar`'s `side` names its edge in a left-to-right row, and its border mirrors
  under right to left with the row. New `start` and `end` values were the alternative (`labkit.specimen` D21).
- 2026-12-27 (the ruling's direction, scour fix 2274): outside a lab, a lite lens stays in its nearest portal host and is
  shown in the browser's top layer, so no overflow, containment, `clip-path`, or transform around it reaches it. This
  replaces the 2026-12-23 call on which overflow sends the lens to an outer host. Teaching that walk more CSS properties
  was the alternative (`labkit.loupe.lite` D43, D47, D48, and D51).
- 2026-12-27 (the ruling's direction, scour fix 2274): a themed canvas, or any other element that draws no HTML children,
  is no portal host. A lite lens over one carries its `data-wzl-*` attributes; a drag ghost, a menu, or a popover does
  not, and takes the theme of the host it lands in (`labkit.loupe.lite` D47).
- 2026-12-27 (the ruling's direction, scour fix 2274): a lens shows the page the way round the page shows it. Where only
  one of the source and the lens's own element is reflected, the source draws mirrored about the lens's middle, and
  `slotScale` carries its sign to say so. Drawing in the source's own orientation, which a pick then read backward, was
  the alternative (`labkit.loupe.lite` D44).
- 2026-12-27 (the ruling's direction, scour fix 2274): a pick at a square lite lens's corner goes by the corner radius the
  bubble is drawn with, read off the bubble, an ellipse where the host and the bubble are scaled unevenly. `useLoupe`
  takes it as `cornerRadius`, and keeps reading the host's `--wzl-radius-sm` only for a caller that gives none. Scaling
  that token by the host's scale was the alternative (`labkit.loupe.lite` D41).

## Audit scour fix 2236 (2026-12-27): the HUD's focus and inset shadows

- 2026-12-27 (the ruling's direction, scour fix 2236): a press that is not the primary one leaves HUD focus as it is,
  neither focusing the widget under it nor blurring the focused one. Focusing on every press, as a browser does, was
  the alternative (`hud.host` D27).
- 2026-12-27 (scour fix 2236): `hud.unbind()` blurs, where only `attachHud`'s detach did, and nothing takes focus while
  it does. A HUD on a host of its own loses focus with it too (`hud.host` D31).
- 2026-12-27 (the ruling's direction, scour fix 2236): a HUD the canvas does not paint gives up its focus for good, so
  showing it again does not bring focus back (`hud.host` D18).
- 2026-12-27 (scour fix 2236): a press that a layer over the HUD takes blurs the HUD, as a press on the scene does.
  Leaving focus alone was the alternative, and with two HUDs on a canvas left a focused widget in each (`hud.host` D18).
- 2026-12-27 (scour fix 2236): Tab steps from a widget that was hidden while focused however long ago that was, until
  something else takes focus, a press lands, or the canvas loses DOM focus. A widget removed while focused leaves no
  place to step from, so Tab starts from the first, as before (`hud.host` D26).
- 2026-12-27 (the ruling's direction, scour fix 2236): a HUD's blurred inset shadow is drawn with a falloff, a stack of
  hard-edged rings as an outer one is, where every inset layer was hard-edged whatever its blur. The renderer exports
  the two parts of that stack, `shadowReaches` and `shadowStackCommand` (`hud.host` D24).

## Audit scour fix 2188 (2026-12-27): the theme editor's rule fields and sliders

- 2026-12-27 (the ruling's direction, scour fix 2188): the semantic drawer lists a ramp or an offset origin the rule
  cannot use as disabled, with a reason, and the rule's own value always enabled. An origin is judged at offset 0.
  Leaving the unusable ones out was the alternative (`apps.theme-editor.src.layers` D12, D24).
- 2026-12-27 (the ruling's direction, scour fix 2188): a theme editor slider's readout shows up to four places, trailing
  zeros dropped, so a gate of 3 reads `3` rather than `3.0`. The lightness ramps' sliders, which fixed their places per
  parameter, follow the same rule, which the ruling did not name (`apps.theme-editor.src.layers` D21, D20).
- 2026-12-27 (scour fix 2188): a slider drag that ends on a state equal to the one it began on leaves no undo step, in
  the theme editor and the palette lab. Only the very same state object was dropped before
  (`apps.theme-editor.src.layers` D28).
## Audit scour fix 2195 (2026-12-27): the loupe's surface

- 2026-12-27 (the ruling's direction, scour fix 2195): `LoupeSurface` has a required `inLens(p)`, whether the lens shows
  something at `p` by its real outline, which is breaking. `pick(p)` answers `null` where it is false, in place of the
  test against the box `lens()` gives, and so does `sourceAt(p)` where the lens covers such a point. An optional member
  falling back to the box was the alternative, and left a round lens's corners picking what it magnifies (`loupe` D14).
- 2026-12-27 (the ruling's direction, scour fix 2195): `LoupeSurface` holds `worldAt` and `pointFor` in one optional
  `content`, which is breaking, so the type refuses one without the other. It replaces the `TypeError`
  `createLoupeModel` threw for that, a call of 2026-11-23. A union of both or neither was the alternative, which no
  interface can extend and no class implement (`loupe` D25).

## Audit scour fix 2153 (2026-12-27): Select in a form, and its list's direction

- 2026-12-27 (the ruling's direction, scour fix 2153): a `Select`'s list reads in its trigger's text direction, wherever
  it is portaled, for `popup='over'` and `'below'` alike. Leaving it in the direction of React Aria's locale was the
  alternative, and put the icons and labels in the opposite order from the trigger's (`ui.components.Select` D42).
- 2026-12-27 (the ruling's direction, scour fix 2153): a `Select` that refuses changes, read-only included, does not
  block its form's submit, whether it is required and blank, `invalid`, or failing its `validate`. It is still marked
  required. A read-only field of the browser's own is let through the same way (`ui.components.Select` D43).
- 2026-12-27 (the ruling's direction, scour fix 2153): a form's reset gives a `Select` back its `defaultSelectedKey`,
  else the `selectedKey` it mounted with, and reports that through `onSelectionChange`, `null` for one that started
  blank. The callback's type becomes `(key: T | null) => void`, as `ComboBox`'s is, which is breaking; clearing without
  a report was the alternative and left a controlled owner holding the old key (`ui.components.Select` D44).
- 2026-12-27 (the ruling's direction, scour fix 2153): a reset returns a `Select` to a default whose row is disabled,
  since that is what it mounted with; a held `Select` refuses the reset (`ui.components.Select` D39).
## Audit scour fix 2159 (2026-12-27): the loupe's readouts

- 2026-12-27 (the ruling's direction, scour fix 2159): Contrast on a Pixels lens gives the ratio of the pixel at the aim
  to the most different color within two pixels of it, with no AA or AAA verdict and no large-text claim, and says there
  is no second color where those pixels are all one. A bitmap does not say whether there is text there, how large it is,
  or whether the patch reached its background. A Live lens keeps its verdicts (`forge.shell.loupe.pixels` D34, D42).
## Audit scour fix 2151 (2026-12-27): move and clone drops

- 2026-12-27 (the ruling's direction, scour fix 2151): a release after a move always runs one last frame, the pointer
  still or not, on move, clone, rotate, resize, and insert, so constraints and behaviors get an `onMove` more than
  there were pointer moves. A layout drop whose container stopped taking it since the last move lands as it would with
  no container there; sending the drag home was the alternative, and what the unreleased fix before this did
  (`editing.actions.move.behaviors` D31, D33).
- 2026-12-27 (the ruling's direction, scour fix 2151): `snapToContainer` drops only into a container `childVerdict`
  admits, on a move and on a clone. So a mark needs a `canDropInto` dep that takes the drop, where any node took one
  before. A clone asks with no ids, as an insert does (`editing.actions.move.behaviors` D27).
- 2026-12-27 (the ruling's direction, scour fix 2151): with a `canDropInto` dep registered, a move asks the source
  layouts' `releaseDrop` on every frame outside a layout container, to draw the refusal the release would meet. So
  `releaseDrop` must only compute an answer (`editing.actions.move.behaviors` D30, D39).
- 2026-12-27 (scour fix 2151): when a reflow transition's `settle` throws, the move calls its `stop` for that node, so
  the node jumps to its document pose rather than staying held at its preview. The error is still thrown once every
  other glide has settled (`editing.actions.move.behaviors` D38).

## Audit scour fix 2106 (2026-12-26): the image cache and stroke crossings

- 2026-12-26 (the ruling's direction, scour fix 2106): `adoptBitmapSrc` throws for a `src` that is not a `bitmapSrc`
  name, as it does for a name minted in the same realm. Taking a URL would leave an SVG at the adopted bitmap's size
  (`renderer.images` D58).
- 2026-12-26 (the ruling's direction, scour fix 2106): where an SVG loader answers a size other than the one asked for,
  sharpness decides before memory. An answer that covers the size asked for beats a raster that falls short of it, the
  smaller of two that cover it wins, and the larger of two that fall short. So 100 px held, 200 asked, and 800 answered
  takes the 800, and 800 held, 200 asked, and 100 answered keeps the 800 (`renderer.images` D55).
- 2026-12-26 (the ruling's direction, scour fix 2106): the image cache remembers 256 failed loads as a target, not a
  limit: one read within a live renderer's last two frames is kept, so a scene of more broken images than that does not
  reload them. With no renderer live, one read since the last failure is kept (`renderer.images` D56).
- 2026-12-26 (the ruling's direction, scour fix 2106): a path's stroke paints each pixel once, however it runs over
  itself. One that is see-through, vertex-colored, or in a gradient or pattern, and whose ribbon covers some ground
  twice, is marked in the stencil and painted there, whatever its size and whatever was drawn before it, so it leaves
  the batch. Blending twice at a crossing was the alternative, which is what a small stroke did only after another
  draw. Where vertex colors cross, the earlier part of the stroke shows, in small strokes as in large ones
  (`renderer.draw.batching` D7).

## Audit scour fix 2033 (2026-12-26): the renderer's test stand-ins and parity harness

- 2026-12-26 (the ruling's direction, scour fix 2033): the GL recorder gives a draw every uploaded float with at least
  one byte not written over, at its uploaded value, so a float partly written over is listed as it was sent rather than
  as the buffer now holds it (`renderer.testing.parity` D80).
- 2026-12-26 (the ruling's direction, scour fix 2033): the parity harness's `closeBackends` returns a promise that
  settles once the frames in flight have, dropping their errors; a caller awaits it (D87). `releaseDevice` also closes
  every open pair and cancels every setup (D89).
- 2026-12-26 (the ruling's direction, scour fix 2033): `report()` with no errors given reads only those of the device
  its comparison drew on, or of the shared device last opened where the comparison names none (D81). `takeErrors()`
  still takes every device's.
- 2026-12-26 (the ruling's direction, scour fix 2033): on a lost context the GL recorder logs a call and does nothing
  else. A `create…` still answers a handle, dead from birth as the WebGL spec has it, and the other queries answer as
  the spec says, `getContextAttributes()` `null` among them (`renderer.testing.parity` D86).
## Audit scour fix 2039 (2026-12-26): storage

- 2026-12-26 (the ruling's direction, scour fix 2039): a `RecordEdit` whose `onto` throws while a late first read makes
  it again is reported as an uncaught error and skipped: the record keeps what storage held with the writes before the
  edit, and that is written in place of the partial value queued. Failing the read was the alternative; every retry
  would meet the same throw (`storage` D131).
- 2026-12-26 (the ruling's direction, scour fix 2039): URL fragment storage treats every edit as one the events of
  earlier navigations may still change, for 250 ms after its fragment was first seen; an event later than that is an
  ordinary navigation. A timer with no delay was the alternative, but nothing promises it runs after a `hashchange`
  already queued (`storage` D126, D127).
- 2026-12-26 (the ruling's direction, scour fix 2039): when the browser refuses to write records that a `hashchange`
  changed, URL fragment storage keeps them, tells its subscribers, warns once, and tries again at the next edit, the
  next event, and on a backoff from 1 s to 30 s. An edit the browser refuses still rejects and changes nothing
  (`storage` D136).
- 2026-12-26 (the ruling's direction, scour fix 2039): with no window, URL fragment storage rejects every read, and
  every delete, as it has every set since 2026-12-22, so a cache opened in a server render stays unread and holds its
  writes. Reading as an empty store was the alternative (`storage` D125).
- 2026-12-26 (the ruling's direction, scour fix 2039): `createIndexedDbAdapter` returns an `IndexedDbAdapter`, whose
  `close()` closes its connection; whoever created the adapter calls it. A record cache does not, since caches may
  share an adapter, and `StorageAdapter` does not name it. Using the adapter again opens a new connection. Closing one
  left idle was the alternative, but nobody has said how long is idle (`storage` D128).
- 2026-12-26 (the fixer's call, scour fix 2039): `downloadBlob` cuts a name past 239 bytes of UTF-8 before its
  extension: the 255 a file system takes, less the 16 Chromium keeps free on Windows. An ending longer than 32 bytes
  counts as part of the name. Leaving each browser to cut or refuse the name was the alternative (`storage` D117).
## Audit scour fix 2038 (2026-12-26): renderer GPU backends

- 2026-12-26 (the ruling's direction, scour fix 2038): a whole or partial write to an opaque WebGL target's color works
  and drops the alpha it is given, rather than being refused, so the target's alpha still reads 1
  (`renderer.gpu.webgl` D33, D34).
- 2026-12-26 (the ruling's direction, scour fix 2038): a registered image past the context's texture limit throws a
  `RangeError` on WebGL when a draw uploads it, as it does on WebGPU, rather than leaving the old image drawing
  (`renderer.gpu.webgl` D44).
- 2026-12-26 (the ruling's direction, scour fix 2038): a GLSL program using an integer, shadow, 3D, cube or array sampler
  fails its link with a `ShaderCompileError`, rather than the texture formats growing to feed one
  (`renderer.gpu.webgl` D39).
- 2026-12-26 (the ruling's direction, scour fix 2038): `uint16` indices address vertices 0 to 65534 on both backends, and
  an index buffer given a `Uint16Array` holding 65535 throws a `RangeError`, rather than WebGL widening the buffer to
  uint32 (`renderer.gpu.webgl` D46).
- 2026-12-26 (the ruling's direction, scour fix 2038): a fractional viewport is truncated toward zero on WebGPU, as GL
  does and as scissors already were, which moves what WebGPU draws under one (`renderer.gpu.webgl` D45).
- 2026-12-26 (the ruling's direction, scour fix 2038): `WeaselRenderer` refuses a WebGL2 context made with
  `premultipliedAlpha: false`, unless it has no alpha, rather than converting its pixels (`renderer.gpu.webgl` D36).
## Audit scour fix 1996 (2026-12-26): the coverage sweeps

- 2026-12-26 (the ruling's direction, scour fix 1996): for a field or key declared `'kept'`, `'warned'`, or `'read'`, the
  coverage sweeps count only a warning a value adds. One it takes away proves nothing, since a codec that drops the
  value in silence looks the same. `inert`, excused, and `same` values must still leave the warnings exactly as they
  were. Lottie's `hasMask`, whose `false` only takes the masks warning away, is left out of its layer sweep and has a
  test of its own (the fixer's call) (`registry` D74).
- 2026-12-26 (the ruling's direction, scour fix 1996): `sweepVocabulary` holds a `'read'` key its `base` or `given`
  already sets to two files, the one with that value and the one without the key. A value that comes out as either does,
  with no warning of its own, is lost; a file that cannot be read without the key counts as different. A `same` value
  is still compared with the base. `sweepCoverage` is unchanged, since its base is a `T` whose required fields cannot be
  unset. The Lottie samples that meant what leaving the key out does were corrected: a trim's `m` of 1, an `ind` and a
  precomposition's `id` nothing names, and a null layer, which draws nothing, as one of no type does (`registry` D71).
- 2026-12-26 (the ruling's direction, scour fix 1996): a `lost` rule takes a second predicate, `carries`, for a value the
  codec does write or read, and `unless` means only that a value says nothing. Both keep the loss from being reported.
  The sweeps hold a value `unless` excuses to leaving the output and the warnings as they were, and one the codec
  `carries` to changing the output with no warning. Moved to `carries`: svg's `color-interpolation: linearRGB`, the
  `note` outline in a Mermaid class diagram, a Mermaid block diagram's grid with cells placed, and the colors of a
  Mermaid sequence region, whose own table reports those it loses. Dismissing the finding, with `unless` covering
  both, was the alternative (`registry` D84).
## Audit scour fix 2060 (2026-12-26): fitting and fading an imported SVG

- 2026-12-26 (the ruling's direction, scour fix 2060): a group draft from `svgNodesToKitDrafts` carries `fade` where an
  animated opacity reaches the background or border it paints, which only a leaf's did (`svg.unpack~b1` D38).
- 2026-12-26 (the ruling's direction, scour fix 2060): opening an SVG drops a group that held only path effects with
  nothing left to show, and keeps one that was empty in the file (`svg.unpack~b1` D32, D36).
- 2026-12-26 (the fixer's call, scour fix 2060): `unpackSvgFiles` fits a shape with a fill that shows and a transparent
  stroke by its fill alone. Counting the stroke's width was the alternative (`svg.unpack~b1` D37).
- 2026-12-26 (the ruling's direction, scour fix 2060): where a dropped file's pixel-wide strokes cannot fit 90% of the
  view by themselves, `unpackSvgFiles` fits the rest and lets them run past it (`svg.unpack~b1` D27, D40).
- 2026-12-26 (the ruling's direction, scour fix 2060): `parseSvg` gives a `<g>` that turns its stroke off a `stroke` of paint `none`, and an absent `fill` or
  `stroke` on an `SvgGroupNode` means only that it states nothing (`svg.unpack~b2` D29, D39).
- 2026-12-26 (the fixer's call, scour fix 2060): a `<g>` that would be a mark or a boolean opens as a plain group where its own element is hidden
  and something after it shows, since hiding a mark hides what it holds. Keeping the mark and moving its children out
  from under it was the alternative (`svg.unpack~b2` D41).
- 2026-12-26 (the ruling's direction, scour fix 2060): a clipping group whose clip is not the box its file states takes its box from the clip and keeps
  the stated turn, and one that also paints its box opens as a box beside a clipped group (`svg.unpack~b2` D35).
- 2026-12-26 (the ruling's direction, scour fix 2060): a page of a dropped file arrives as a group clipped to the page, through `svgNodesToKitDrafts`' new
  `pageGroups`; loose content running past the page was the alternative. WeaselDraw's Import SVG does the same
  (the fixer's call) (`svg.unpack~b2` D28).
## Audit scour fix 2053 (2026-12-26): CSS animations in `parseSvg`

- 2026-12-26 (the fixer's call, scour fix 2053): `parseSvg` keeps the CSS animation of an element inside `display: none`
  where a `<use>` names that element or one around it below the hidden one, since the copy is drawn and CSS animates it.
  A `<use>` that is itself hidden counts too (`svg.cssAnimation` D51).
- 2026-12-26 (the fixer's call, scour fix 2053): `transform-origin: initial` and `unset` on an SVG element are the center
  of its reference box, as Chromium computes them, not the `0 0` an undeclared one has (`svg.cssAnimation` D43).
- 2026-12-26 (the fixer's call, scour fix 2053): a keyframe keyword that comes to `auto`, such as `width: initial`, is
  reported and its property not imported, as a written `auto` is, rather than read as 0 (`svg.cssAnimation` D58).
- 2026-12-26 (the ruling's direction, scour fix 2053): `transform-box: fill-box` and `stroke-box` in `parseSvg` are SVG 2's
  tight boxes, of the transformed shapes and of the outline each stroke covers, dashes and markers left out. Chromium may
  answer a looser box for a container with rotated children and for some strokes (`svg.cssAnimation` D31, D32, D62, D52).
- 2026-12-26 (the fixer's call, scour fix 2053): the outermost `<svg>`'s `transform` attribute turns about the center of its
  box in `parseSvg`, as its CSS `transform` does, and its reference box is that box whatever its `transform-box` says
  (`svg.cssAnimation` D36, D60).
- 2026-12-26 (the fixer's call, scour fix 2053): `animation-composition: accumulate` in `parseSvg` sums two transform lists
  whose functions differ as matrices from the first pair that does, as CSS Transforms 2 says, where they were imported
  as `add` with a warning. Only a matrix with no inverse still is (`svg.cssAnimation` D68).
- 2026-12-26 (the fixer's call, scour fix 2053): a CSS `transform` animation in `parseSvg` that composites, or gives no
  value at 0% or 100%, over an `<animateTransform>` takes up the `transform` attribute as written and is reported; CSS
  takes up what SMIL shows at each moment (`svg.cssAnimation` D50).
- 2026-12-26 (the fixer's call, scour fix 2053): a property a keyframe holds at the value its element already has, such as
  the `font-style` a `font` shorthand resets, is not reported where the import does not carry it (`svg.cssAnimation` D65).
- 2026-12-26 (the fixer's call, scour fix 2053): the data in a CSS `path()` is not checked, so one CSS rejects for its
  path syntax still wins the cascade and is drawn up to its error (`svg.cssAnimation` D30).
## Audit scour fix 2064 (2026-12-26): the SVG cascade

- 2026-12-26 (the ruling's direction, scour fix 2064): in `parseSvg`, an `!important` `revert-layer` rolls back its
  layer's normal and `!important` declarations alike, to what the layers below give. A normal unlayered rule over that
  layer does not come back, and one in a `style` attribute leaves `!important` rules standing (svg.cascade D20).
- 2026-12-26 (the ruling's direction, scour fix 2064): `revert` on `transform` or a geometry property in `parseSvg`
  rolls back the attribute too, and on the root's `width` leaves that side unsized (svg.cascade D37).
- 2026-12-26 (the fixer's call, scour fix 2064): a function in a `font` shorthand before its size is the weight where a
  size follows it, and the size otherwise, since `calc()` is not worked out here (svg.cascade D35).

## Audit scour fix 1991 (2026-12-26): Stoat steps 20 and 23

- 2026-12-26 (the ruling's direction, scour fix 1991): unticking "To other boxes" in Stoat (steps 20 to 47) turns off
  only the spacing hints' snap sources, alignment and equal spacing; the Alt-hover distance readout stays. The preset
  was removed from `features` whole before (`20-schemas` D16). Chapter 30 keeps the readout in a preset of its own.
- 2026-12-26 (the ruling's direction, scour fix 1991): Stoat's connect drag in step 20 links what its line
  shows. Without Shift, an end snapped onto a box's center links that box; otherwise the box under the pointer comes
  first, then the one under the snapped end (`20-schemas` D20). Under Shift only the line's end picks, and only a box
  whose center lies on the held ray, within floating-point error, so a link never leaves the held angle (D15). Two
  boxes with one center are not linked, silently (D17). A source moved mid-drag is linked from where it is now, and its
  snap session starts again from the new center.
- 2026-12-26 (the ruling's direction, scour fix 1991): Stoat's Box tool draws nothing on a hidden boxes layer, as on a
  locked one, rather than follow the insert site to another layer (steps 23, 25, 26, 36, 40; `23-containers` D20).
- 2026-12-26 (the ruling's direction, scour fix 1991): the color slider and Paint change a box fill's color and keep its
  opacity, and the slider announces the opacity beside the swatch, in every step with a color slider or Paint from
  Chapter 9 on that replaced the whole fill (09, 16, 18, 23, 25, 26, 27, 40, 47), as Chapter 36 had it
  (`23-containers` D25).
- 2026-12-26 (the ruling's direction, scour fix 1991): with the pasteboard on, `takingPage` answers only the page
  under the point; when that page refuses the insert or paste (locked, hidden, or `canDropInto`), the content goes
  at the top of the tree with its world pose unchanged, as a point off every page already does. Moving it onto the
  next page that admits it was the alternative; it would move content in the mode whose point is that content stays
  where it is put, and keeping the world pose there clipped it away. The pasteboard-off fallback (2026-11-03,
  ccbaee3338) is unchanged (`23-containers` D16).
- 2026-12-26 (the ruling's direction, scour fix 1991): Chapter 23's links paint above the page content, no longer
  at index 0 under every page, and run between the two boxes' rounded, possibly turned or skewed, outlines
  (`linkEnds` in `23-containers/outline.ts`, which 25-followers/link.ts re-exports); boxes that touch or overlap along
  the line between their centers get no link and no history entry. Leaving links under everything was the
  alternative; it let the lane's opaque body hide a committed link the preview had shown (`23-containers` D28).

## Audit scour fix 1993 (2026-12-26): Stoat's followers and surfaces

- 2026-12-26 (the ruling's direction, scour fix 1993): a swap between a full container and a node outside it is
  allowed when the result keeps the container's rule. `CanDropIntoDep` takes an optional `leaving`, the ids leaving the
  parent in the same edit, and `swappable` passes the node each side trades away; Stoat's lanes in Chapters 23, 25 and
  46 count it out, so a full lane trades one box for another. Refusing any arrival into a full container, a swap
  included, was the alternative (`apps.guide-stoat.src.steps.25-followers_2` D20).
## Audit scour fix 1992 (2026-12-26): PNG export past the drawing buffer

- 2026-12-26 (the ruling's direction, scour fix 1992): a PNG export larger than the WebGL context's drawing buffer is
  drawn in tiles, in `@weasel-js/export`, rather than at a lower scale: each tile is the largest the buffer holds,
  drawn from the one captured plan through `renderCommands`' `window`, and stitched before encoding, and a plan that
  fits is still one render. The limit comes from the context through a new `RasterSession.bufferSize`, not a
  constant. `renderSceneToPixels` and a session's renders still throw. `rasterToPng` now rejects a raster past the 2D
  canvas with an error naming its size (the fixer's call on the message). A group effect whose offscreen window would
  pass the GPU's largest texture is still cut to the frame's start rather than the tile being drawn: it needs a frame
  past that texture side (16,384 on most GPUs), which this page does not reach (apps.guide-stoat.src.steps.40-export
  D9).

## Audit scour fix 1981 (2026-12-26): the guide's routing lab

- 2026-12-26 (the ruling's direction, scour fix 1981): an elbow's automatic stub that would run into the second box
  from outside, as into a box touching the first or a turned box whose corner stands ahead of its side, is shortened to
  half the clear run from the first anchor to where it meets the box, rounded down. Every other automatic stub stays as
  scour fix 1677 recorded it, 24 between boxes that overlap included, and a pinned stub is kept as pinned. Boxes that
  touch there get a stub of 0: coincident anchors make a route of one point and no length, and anchors apart on a
  shared edge make the one leg along that edge, which counts as coming in by that side. Repairing the detours, which
  all inherit the stub's first leg, was the alternative (apps.guide-stoat.src.steps.34-lab-pages D19, D22).

- 2026-12-26 (the ruling's direction, scour fix 1981): an elbow's corner radius is a maximum that is also cut, corner
  by corner, so a rounded turn keeps out of each box its two legs keep clear of: past a + b + √(2ab) for a box corner
  `a` and `b` in from the turn along its legs, turned boxes included. The turns stay put, so marks on the route keep
  their places as the radius changes. Widening the stand-off or moving the turns was the alternative
  (apps.guide-stoat.src.steps.34-lab-pages D18).

- 2026-12-26 (the ruling's direction, scour fix 1981, after scour fix 1706's path edit drags): a box drag in the
  guide's routing lab that has drafted ends, writing nothing more, once anything but the drags changes the trial's boxes
  or settings. After an undo or redo the boxes stay where it put them; after a settings write the box stays where it
  was at that write, the step labkit closed there, and later moves, the release, and Escape write nothing. A change
  before the first draft does not end the drag. Rolling the box back as a further step was the alternative
  (apps.guide-stoat.src.steps.34-lab-pages D15, D16).
## Audit scour fix 1983 (2026-12-26): Stoat's connect drag

- 2026-12-26 (the ruling's direction, scour fix 1983): Stoat's connect drag (steps 19 and 22) draws its line to the
  center of the box a release would link whenever there is one, Shift-constrained or not, so the line shown is the
  link made; under Shift only a box the constrained line's end lands on is a target. The alternative, leaving the
  preview at the constrained ray's end while the link goes to the box's center, was not taken
  (`apps.guide-stoat.src.steps.part3_1` D25).
- 2026-12-26 (the ruling's direction, scour fix 1983): in steps 20 to 28, the panels' width preference and the seam
  mean the room the panels get inside the sidebar's border and scrollbar, and the least of it is the overview's 240px
  (`SIDE.min = OVERVIEW.width`, one constant Stoat.tsx also reads), as steps 30, 36, and 46 already did. `useSideFit`
  adds the measured chrome only to the sidebar's CSS width and to the room it computes. A narrower stored width reads
  as 240 and is not rewritten (`apps.guide-stoat.src.steps.part3_1` D44).
- 2026-12-26 (the ruling's direction, scour fix 1983): the routing lab's straight route (steps 33 and 34), and a curve
  at tension 0, which is the same segment, keeps a pinned Leaves by side only while the segment from it stays out of
  both boxes as drawn. Otherwise it leaves by the first side whose segment does, the side facing the second box
  first, and reports that side in `Route.side`; where no side is clear, as with overlapping boxes, it keeps the pin.
  An elbow still keeps a pinned side (scour fix 1677), since it can go around. The alternatives, drawing the segment
  through its own box and hiding Leaves by for Straight, were not taken (`apps.guide-stoat.src.steps.part3_2` D18).
## Audit scour fix 1975 (2026-12-26): the prefs store

- 2026-12-26 (the ruling's direction, scour fix 1975): an option of a scoped pref that Auto, a default, or an empty pin
  held empty is stored as `null` once a write or a pin copies it into the record, so it stays empty after a reload
  (`prefs.store` D97, D103). Writing one option of a pref pinned empty now leaves its others empty, where they took the
  default (the fixer's call). A kind that counts `null` as a value, a paint, stores one as `{ $empty: true }` instead
  (scour fix 2059, `prefs.store` D116). `null` in an option of an unclearable pref whose default
  is `undefined` now reads as empty, whatever its kind or `encoding`.
- 2026-12-26 (the fixer's call, scour fix 1975): `PrefsStore.set` given a whole `PrefScope` split by a selector the schema
  does not have, or by one twice, warns and ignores the write. Storing it, as before, lost the value held for one that
  reads as nothing stored (`prefs.store` D112).
- 2026-12-26 (the fixer's call, scour fix 1975): a value a closed list proposes that is split by the selector it is
  proposed for, or by one the pref lists outside it, reads as the pref's default, since following it would never end
  (`prefs.store` D93).
- 2026-12-26 (the ruling's direction, scour fix 1975): under `weights`, a selector whose own stored value is still split
  gives what it splits the one option it reads under those weights, its heaviest, rather than a mix in proportion. A
  selector `weights` names still splits by exactly those weights (`prefs.store` D100, D107).
- 2026-12-26 (the ruling's direction, scour fix 1975): `usePrefChoice` deselecting a scoped clearable pref holds it empty
  for the selectors' current option, where `set(path, undefined)` still takes that option's value away and lets the
  shared or proposed one through (`prefs.store` D104).
- 2026-12-26 (the ruling's direction, scour fix 1975): `weaselPrefsCss` loads schemas under exactly the app's client
  conditions, in a Vite environment of its own rather than through `runnerImport`, which always adds `node`. A schema's
  packages are inlined and give their `browser` export, and one that cannot be evaluated in Node fails the build. Node
  itself loads a CommonJS package, so what that package requires still resolves under Node's conditions (the fixer's
  call: `prefs.store` D102).

## Audit scour fix 2059 (2026-12-26): the prefs store

- 2026-12-26 (the ruling's direction, scour fix 2059): a prefs store reads a leaf with an `encoding` that holds nothing as
  `undefined`, its stored form at its default, where it handed out the `default` its control shows. `PrefValueOf` of one
  includes `undefined`, and writing `undefined` to one pins it empty. Typing the raw default instead, and storing
  `encoding.write(default)`, were the alternatives; both disagree with what a reset writes (`prefs.store` D130).
- 2026-12-26 (the ruling's direction, scour fix 2059): `weaselPrefsCss` loads schemas through the app's own Vite plugins,
  those that apply to its client, where it ran none. Only their `resolveId`, `load`, and `transform` run, on the app's
  own instances, so nothing is configured, started, or ended twice; a plugin still sees an environment named `inline`
  with a `server` consumer there (the fixer's call), since the schema is evaluated in Node. Documenting that a schema
  cannot import what a plugin serves was the alternative (`prefs.store` D114).

## Audit scour fix 1979 (2026-12-26): replay records pastes

- 2026-12-26 (the ruling's direction, scour fix 1979): a recording keeps a `paste` the canvas's dispatcher took, with
  its clipboard's string flavors and files copied during the event, heard on the window in the capture phase. A paste
  into an editable field or a modal is left out, as the paste channel leaves it, and one whose default no binding
  prevented by the end of its dispatch is dropped, so a recording never keeps clipboard content the canvas did not
  use. Replay sends it as a bubbling, cancelable `ClipboardEvent` with a `DataTransfer` of those items. A recording
  holds a pasted file as the `Blob` in memory; `serializeRecording` writes its bytes as base64 and
  `deserializeRecording` makes it a `File` again. Older versions refuse a file holding a paste. OS drops stay out
  (`apps.guide-stoat.src.steps.part4_2` D18).

## Audit scour fix 1979 (2026-12-26): replay holds live input

- 2026-12-26 (the ruling's direction, scour fix 1979): `replayRecording` holds live input off its canvas from before
  `beforeFirstEvent` until its last cancel and release, rather than letting a live press stop the replay: pointer,
  wheel, menu, drop and pinch events aimed at the canvas, a move anywhere of a pointer the replay holds, a paste the
  canvas's dispatcher would take, and every key but one a focused control, a menu or a field owns. It tells its own
  events apart by dispatching them inside a flag, not by `isTrusted`, so synthetic test input is held too. It starts by
  dispatching a `blur` at the canvas's window, which ends a live gesture or key held as Replay was pressed, before the
  baseline loads. A live release off the canvas still reaches the page, so a click on a Stop button works mid-drag, and
  the dispatcher's window-capture modifier listeners, added before the hold, still hear a live modifier key
  (`apps.guide-stoat.src.steps.part4_2` D13).
## Audit scour fix 1978 (2026-12-26): guide-stoat's sound example

- 2026-12-26 (the ruling's direction, scour fix 1978): step 44's Booked log and the lab's readout show a pattern step
  at the time its note really starts, `max(step time, now)` read once as the step is booked, with ahead measured
  from that `now`, so a step fired late but less than a step late shows nothing ahead rather than a negative lead.
  The audio package's `onStep` still hands the step's own time, which keeps the pattern's phase
  (`apps.guide-stoat.src.steps.44-sound` D15).
- 2026-12-26 (the ruling's direction, scour fix 1978): step 44's pattern lab holds one trial: it passes
  `addTrial={false}` and suppresses the trial's `clone`, rather than labelling the log's rows by trial. A clone a
  reader stored under `stoat.lab.44` before still opens, and can be closed from its title bar
  (`apps.guide-stoat.src.steps.44-sound` D14).
## Audit scour fix 1977 (2026-12-26): useAvoidRouting on more than one canvas

- 2026-12-26 (the ruling's direction, scour fix 1977): every `useAvoidRouting` mounted on one scene shares one edit pass
  and router, removed with the last to unmount, and each gets a follower of its own with its own canvas's `pixelSize`.
  The caller that installs it, the first to mount while none is, makes the router with its options and its scene
  options read the scene for every commit and preview; the router stays as made until the last caller goes, even when
  that first one unmounts. Another caller's options reach only its own follower (`pixelSize`, `frameBudgetMs`). Two
  drags at once on two canvases share the router's preview state (`apps.guide-stoat.src.steps.47-diagram_2` D23).

## Audit scour fix 1977 (2026-12-26): Chapter 47's page commands and older files

- 2026-12-26 (the ruling's direction, scour fix 1977): Chapter 47's Page as SVG, Page as PNG, Add chart, and Auto
  layout act on the page in view (`pages.current`, then `pages.shown`) and refuse "No page is in view" while the canvas
  shows only the pasteboard; Fit page still goes back to the last page seen from there. Pages as PDF and Fit page
  refuse "The document has no pages" in a document with none (`apps.guide-stoat.src.steps.47-diagram_2` D14, D15, D16).
- 2026-12-26 (the ruling's direction, scour fix 1977): opening a Chapter 46 file in Chapter 47 makes each box with no
  diagram trait a participant (`diagram: {}`), except the large document's boxes, told apart by `isLargeBoxId`, which
  keep none; each link becomes a connector with no ports named (`apps.guide-stoat.src.steps.47-diagram_2` D22, D24).
## Audit scour fix 1980 (2026-12-26): the guide's stencil palettes settle each press once

- 2026-12-26 (the ruling's direction, scour fix 1980): the stencil palettes of guide steps 27, 28, 30, 31, 32 and 35
  settle a pointer press from its own carry: a press that never passed the slop and is let go inside the cell or
  button it began on adds a box, and nothing else does. The browser's click after a pointer release is ignored, and
  `onClick` answers only a click no pointer made (`event.detail === 0`), so the palettes no longer call
  `swallowNextClick` or open a second pointer session after Escape (`apps.guide-stoat.src.steps.31-themes_1` D10, D11,
  D16).

## Audit scour fix 1950 (2026-12-26): animator's end delivery

- 2026-12-26 (the ruling's direction, scour fix 1950): a tween's, a spring's, a coast's or a handed-off run's `onDone`
  runs once every animation has ticked that frame, right after its `end`, where it used to run inside its own last
  tick, ahead of the frame's later ticks. One whose tick finished it and that a later callback that frame cancels
  ends, `end` and `onDone`, rather than being canceled; `isActive` and `live()` leave it out from its last tick on. A
  throwing `onDone` gives `end` then `error` from the table's finish, inside the frame or out (`animator.colors` D34).

## Audit scour fix 1950 (2026-12-26): animator's loops and target axis names

- 2026-12-26 (the ruling's direction, scour fix 1950): a loop pass skipped by a `next` called before it ended plays on
  rather than being canceled, and goes with the loop: cancel, pause, resume and time scale reach it until it ends. A
  `next` called from inside a factory starts the following pass once that factory returns, so a pass started that way
  throws to whoever began the run of passes, the caller of `animator.loop` or the `next` called from outside a factory,
  not to the factory that called `next` (`animator.colors` D32, D45).
- 2026-12-26 (the ruling's direction, scour fix 1950): `Target`, `TargetAxes`, `TargetOptions`, `HoldOptions` and
  `SampledTrack` take a second type parameter, the names a target's axes answer to; `createTarget` infers it from
  `axes.names` and their dotted paths, so custom names replace the ones the value's shape would give
  (`animator.colors` D47, D44).
## Audit scour fix 1959 (2026-12-26): CommandPalette and CycleButton

- 2026-12-26 (the ruling's direction, scour fix 1959): `ActionItem.key` keeps its format, under which a plain action
  registered as `align:left` and `align`'s variant `left` share a key, as 2026-11-29's call keeps for menu names. The
  command palette stops using it as identity: its enabled and tag maps, its rows, and its picked row key by
  `paletteRowKey`, which names a plain action apart from a variant (`ui.components.part2_2` D55). The ruling said the
  entry object for the maps; a string lets an equal entry another read of the registry built find its state.
- 2026-12-26 (the ruling's direction, scour fix 1959): `CycleButton` references its hidden state text after a caller's
  `aria-labelledby` only while one of the caller's ids names an element in the button's document or shadow root,
  followed as elements come, go, or change id. While none does, `aria-labelledby` is left off and the full
  `aria-label` (`Theme: Auto — click for Light`) names it, the fallback every other button has. It never references
  itself, which would double the name in the usual case (`ui.components.part2_2` D42).

## Audit scour fix 1959 (2026-12-26): marker heads as commands

- 2026-12-26 (the ruling's direction, scour fix 1959): `markerDrawCommands` and `placedMarkerCommands` take a
  `ResolvedCommandStroke`, the stroke `resolveStrokeLengths` returns beside its spaces, so a marker `size: { px }` can
  no longer reach them unresolved and be drawn as that many world units; p-touch's `drawsOnlyHeads` resolves its
  stroke against the draw state's transform first. Resolving inside the helpers was the alternative, but they have no
  transform to resolve against. `markerPlacements` in `@weasel-js/stroke` keeps its signature
  (`renderer.part1_5` D4).
- 2026-12-26 (the ruling's direction, scour fix 1959): `placedMarkerCommands(…, 'own')` no longer means "the draws in
  a head's own paint". It gives the heads `headDrawnApart` (now exported from `@weasel-js/stroke`, shared with
  `headParts`) names, those with a fill or an outline in a paint of their own, each whole, its line-paint draws
  included, in the renderer's order; every other head is left out. The PDF writer builds its outline from
  `withoutHeadsApart(stroke)`, so a head with its own fill and a line-paint outline is painted fill then outline,
  as the renderer and the SVG writer paint it, rather than its fill over the inner half of an outline inside the
  stroke's. p-touch's `drawsOnlyHeads` passes an unpainted stroke, whose line-paint draws are empty, so its answer
  is unchanged (`renderer.part1_5` D2).

## Audit scour fix 1904 (2026-12-25): forge's font globals and accessibility sweep

- 2026-12-25 (the ruling's direction, scour fix 1904): forge's Font globals set the story scope's own font tokens and
  no longer reach a box a story themes explicitly with a nested `ThemeProvider`, such as Interstellar's `Page`: that
  box keeps the theme its provider publishes, so its CSS and its `useTheme` agree. The trial's own providers still
  get the chosen faces, through the `fontTheme` the frame publishes (`apps.forge` D44).
- 2026-12-25 (the ruling's direction, scour fix 1904): forge's focus-ring sweep counts a stop ringed only where a part
  that may draw its ring (the stop, what it holds, or an ancestor up to its portal's root, each with `::before` and
  `::after`) is drawn differently focused, or a text-free decoration mounts on focus, and the pictures of those parts
  differ too. Keeping 2026-12-24's call that a style change alone is never a ring, a pixel change alone is not one
  either: selected text, an animation or a tooltip appearing on focus is none. Pictures that differ by themselves are
  taken again with the page's animations held still, and a stop still moving is reported as not compared
  (`apps.forge` D30, D35, D40, D42, D49).
## Audit scour fix 1920 (2026-12-26): labkit's auto config

- 2026-12-26 (the ruling's direction, scour fix 1920): the config an auto resolver reads keeps its null prototype, and
  its type, `AutoResolverConfig`, says so: `Object.prototype`'s names are declared `unknown`, so `c.hasOwnProperty('x')`
  is a compile error while `Object.hasOwn`, `in` and reads work; a resolver typed `Record<string, unknown>` is still
  accepted (`labkit.config.auto` D38).
- 2026-12-26 (the ruling's direction, scour fix 1920): `applyConfigWrite` reads an ignored `AUTO` as the value not
  mentioning it. An `AUTO` entry of a written list takes the entry held at its index, and where the held list has no
  such index the entry is left out, so neither a symbol nor `undefined` lands in the list; a record's key with nothing
  held stays absent; and a value holding nothing but sentinels pins nothing and writes nothing, as `AUTO` at each leaf
  would (D25, D28, D29, D35).
- 2026-12-26 (the ruling's direction, scour fix 1920): a leaf that can be auto with no resolver is typed `T | undefined`
  in the config `InferConfig` gives, and one with `.auto(fn)` keeps `T`. The type comes from a type-only marker,
  `autoReads`, that `.auto()`, `.auto(fn)`, `.initial(AUTO)` and `.quote()` leave and the latest call decides, so the
  order of calls does not matter and `.auto(fn).auto()` brings the `undefined` back; `defaults()` is typed the same
  though it still holds the default (D36).
## Audit scour fix 1917 (2026-12-26): scene recording

- 2026-12-26 (the ruling's direction, scour fix 1917): every verb that changes a stack beneath a collecting
  `scene.batch` throws, as the verbs that step one already did: `restoreHistory`, `history.clear`, `prune`,
  `dropRedo`, `switchBranch`, `dropBranch` and `restore`, and a scene journal's `dropRedo`. A throwing batch reverts
  its edits and could not put such a change back (`core.core.scene.recording` D44).
- 2026-12-26 (the ruling's direction, scour fix 1917): a scene adopts the journal its active-journal accessor answers
  when it was not opened on `scene.history`, and tracks it until it closes: `openJournals()` keeps it while it is
  suspended (so `loadState` refuses), journals opened inside it close with it, and the scene's subscribers hear when
  any tracked journal's lifecycle moves by a step that is not the scene's own. `@weasel-js/history` says closed from
  suspended through the internal `_journalUnclosedInternal` (`core.core.scene.recording` D41, D46).
- 2026-12-26 (the ruling's direction, scour fix 1917): a listener added through `scene.history.subscribe` or
  `observe`, or a scene journal's, is held back while an engine applies or replays ops (an undo, redo, jump, cancel,
  discard, replay, or apply) and hears each notice once that step has closed, in order, before the scene's own
  subscribers; so a write it makes is an ordinary, undoable edit on the stack current then, as `loadState`'s already
  was. One that throws is logged (`core.core.scene.recording` D48).
- 2026-12-26 (the ruling's direction, scour fix 1917): a refused replay (a peer's ops, or an own undo, redo or jump)
  takes each kit op back to what this scene held just before the op ran, read from the live scene then, rather than
  to the other half of its payload: a field, a node's parent and index, a layer, a layer record, a document value, and
  the receiver's own copies of the nodes a removal took. Each op has one owner taking it back, the applied log for the
  scene's own kinds. A peer op whose `from` differs from the receiver's value is not refused: a replay that lands
  still writes last. A consumer's registered kind is taken back by its own `revert` over its payload, which the scene
  cannot read a preimage for (`core.core.scene.recording` D33, D40).

## Audit scour fix 1917 (2026-12-26): history replay

- 2026-12-26 (the ruling's direction, scour fix 1917): `RestoreOptions.onSkip` is delivered once the undo, redo, goto,
  journal cancel or session discard that met the skip has finished and its step has been heard, in the order met, a
  step that threw included, rather than from inside the op as the step reached it; a throw from it is logged. The
  rejected alternative was refusing stack changes made during a step (`history_2` D25).

## Audit scour fix 1866 (2026-12-25): the outline parser and machine fonts

- 2026-12-25 (the ruling's direction, scour fix 1866): an outline face applies `GSUB`'s required variation feature,
  `rvrn`, at its instance's coordinates (all zeros for the stored font) wherever a code point becomes a glyph, so the
  outline, the advance, kerning and the embedding use one glyph. Only `rvrn`'s single substitutions (type 1, and type 1
  behind an Extension) apply, in LookupList order, with no lookup flags read; optional and contextual features stay
  with the shaper (`font.outline.parser` D41).
- 2026-12-25 (the ruling's direction, scour fix 1866): machine-font outlines put a family's plain Heavy at 800 beside a
  plain Black at 900 of the same slant when nothing else holds 800 there; otherwise Black keeps 900 over Heavy in any
  enumeration order, and a lone Heavy stays at 900 (D47).
- 2026-12-25 (the ruling's direction, scour fix 1866): a weight or slant a machine font's style string does not state
  comes from its PostScript name's part after the last hyphen, by the same word tables; what the style states wins, and
  an unrecognized word still counts as a qualifier, so such a face loses the 400 slot to a plain one (D44).
- 2026-12-25 (scour fix 1866): at an equal qualifier count, a true Italic takes a machine font's italic slot over an
  Oblique (D42).
## Audit scour fix 1875 (2026-12-25): DataGrid groups and drags

- 2026-12-25 (the ruling's direction, scour fix 1875): a grouped, reorderable `DataGrid` moves a row only within its own
  group, where `groupOf` would draw it anyway, and reports the drop as an index into `rows`, a gap at a group's end one
  past that group's last row there. Where groups interleave in `rows`, moving a group's first row can change which group
  is drawn first. The alternative was refusing reorder while grouped (`ui.components.part2_2` D43).
- 2026-12-25 (the ruling's direction, scour fix 1875): a `DataGrid`'s drag ghost is a static copy of the dragged rows'
  live `<tr>`s, taken again when the columns change, not a second rendering of their cells: a cell's component mounts
  once, the copy carries no `id`, `name`, or `form`, and its fields show their values as they stood when the copy was
  taken (D46, D50, D54, D61).
## Audit scour fix 1885 (2026-12-25): animated SVG export

- 2026-12-25 (the ruling's direction, scour fix 1885): SMIL and Lottie export write steps out as points only up to
  `KEY_BUDGET` (10,000 keys, two a step); past it the span is written as a linear tween, off by at most about one step,
  with a warning. CSS keeps writing `steps(n)`, and a cut keeps steps as runs of whole steps rather than a key each
  (svg.animate D52).
- 2026-12-25 (the ruling's direction, scour fix 1885): a clip whose duration is null is written as one pass to its last
  key, holding its last value, whatever its `loop` says (svg.animate D79).
- 2026-12-25 (the ruling's direction, scour fix 1885): where a node's trim is drawn as a dash, its own
  stroke-dasharray and stroke-dashoffset tracks are skipped with a warning, as its static dash is; where the trim is
  refused or starts after the pass, they stay (svg.animate D60).
- 2026-12-25 (the ruling's direction, scour fix 1885): a paint property animated on a group does not reach a child
  that does not take its group's paint (`inherits`): that child states its own value, or SVG's initial one, as it
  does for what the group sets statically, rather than the frame widening to the cascade (svg.animate D59).
- 2026-12-25 (the ruling's direction, scour fix 1885): a sampled track that adds (`composite: 'add'`) is written with
  CSS's `animation-composition: add` or SMIL's additive="sum", for the kinds that sum (`STACKS`); for any other
  property, and in Lottie, it is skipped with a warning. One that never moves is written as an animation holding its
  value. Under reduced motion, a node with one is shown its end by running its animations to the end of one pass
  (`animation-delay`), since an amount added is no value by itself (svg.animate D55).
## Audit scour fix 1887 (2026-12-25): labkit's scene trials

- 2026-12-25 (the ruling's direction, scour fix 1887): a trial's reported tool keys are held per owner, the newest
  owner's showing: `setToolShortcuts` takes an optional `owner`, and each `TrialSceneCanvas` reports as its own, so
  closing one of two canvases leaves the other's keys on the rail (`labkit.scene` D39).
- 2026-12-25 (the ruling's direction, scour fix 1887): `Journal.dropRedo` runs on a suspended journal, since it applies
  nothing, and throws only once the journal is closed; a trial's new mark drops every open journal's redo, suspended
  and nested ones included, so resuming one brings back no redo over the later change (`labkit.scene` D27).
- 2026-12-25 (the ruling's direction, scour fix 1887): a scene trial saved mid-journal keeps the journal's edits in its
  saved scene, beside the undo that holds them as one step, so the two always describe the live document: every step
  inside an open journal writes `state.scene`, and a cancel writes its edits back out. Saving only committed edits was
  the alternative, which a scene cannot produce with a suspended journal beneath later edits (`labkit.scene` D26, D42).
- 2026-12-25 (the ruling's direction, scour fix 1887): a scene trial's saved undo arriving alone (another tab's
  settings-only edit) while a journal is open waits for every journal to close, and runs then only if nothing was
  recorded on the scene's history meanwhile; a commit, or an edit over a suspended journal, drops it and keeps the local
  history. Reloading the stored scene to match the undo was the alternative, which would discard the finished edit
  (`labkit.scene` D37).
## Audit scour fix 1880 (2026-12-25): input

- 2026-12-25 (the ruling's direction, scour fix 1880): a key poll attached to an element finds that the element was
  adopted into another document when it is next read (`isDown`, `isKeyDown`, `take`, `codes`, `modifiers`), releases at
  once, and tells its subscribers in a microtask. A subscriber that never reads hears of it at the next read or key
  event. Weakening the documented promise to "at the next key event" was the alternative (`core.input~b1` D35).
- 2026-12-25 (the ruling's direction, scour fix 1880): `snapBackOrDelete` takes a `Path` pose with no `origin`, as its
  runtime default already reads one; any other pose without `x` and `y` still has to give one. Changing the overview to
  say a `Path` needs an `origin` was the alternative (`core.input~b2` D48).
- 2026-12-25 (scour fix 1880): `scrollRange` reads an extent past the container's bounds by no more than rounding (one
  part in 10^12 of the container's position and size) as no overhang, since a strategy now measures away from the
  origin and a container whose content fits would otherwise take the wheel (`core.input~b2` D40).
## Audit scour fix 1886 (2026-12-25): reorder predicates

- 2026-12-25 (the ruling's direction, scour fix 1886): `canBringForward` and `canSendBackward` take an optional
  `layerOf` and then answer for the layer-aware reorder op, from the same per-layer partition (`perLayer`); without it
  they keep answering for the flat `bringForward` and `sendBackward`, rather than changing what the two-argument form
  means (`core.core.ops` D34).
## Audit scour fix 1879 (2026-12-25): the image cache

- 2026-12-25 (scour fix 1879): an SVG shrunk after its loader answered a size short grows back by asking for the size
  that answer came to, so 800×400 answered at 400×200 is asked for once and 400×200 after each shrink. The ruling's
  direction was only to keep the missed size, which would leave the picture at its shrunk raster (`renderer.images~b1`
  D41).
- 2026-12-25 (the ruling's direction, scour fix 1879): an `ImageLoader` answers a bitmap or `{ bitmap, natural }`, and
  `loadImageBitmap` answers the second for an SVG, which breaks code that reads its result as a bitmap. `natural` is
  kept for a raster source too, where the direction named only SVGs (D40).
- 2026-12-25 (the ruling's direction, scour fix 1879): releasing a source closes its SVG raster at once, though a
  sharper one is still being made (D45).
## Audit scour fix 1881 (2026-12-25): ui's Tree

- 2026-12-25 (the ruling's direction, scour fix 1881): a `Tree` row's tooltip follows whichever of the pointer and keyboard focus
  came to a row last, and goes back to the other's row when it leaves. Escape closes it until either comes to a row again,
  and is kept from the rest of the page only when the row itself has focus (ui.components.Tree D44, D47, D51).
- 2026-12-25 (scour fix 1881): Shift with an arrow onto a `Tree` row no range holds selects the rest of the range up to it,
  which is nothing where every row in it is one no range holds (ui.components.Tree D41).
- 2026-12-25 (the ruling's direction, scour fix 1881): a `Tree` under `selectionMode="single"` shows, drags, and moves only the
  first of several `selectedIds` in tree order. The rest come back with `'multiple'` (ui.components.Tree D45).
- 2026-12-25 (the ruling's direction, scour fix 1881): a `Tree` node's `leading`, `trailing`, `controls`, or `tooltip` counts as
  not given when React draws nothing for it: null, undefined, a boolean, the empty string, or an array or fragment of only
  those. A component that renders nothing still counts (ui.components.Tree D50).
- 2026-12-25 (the ruling's direction, scour fix 1881): a point where an ancestor's overflow clips a `Tree` away is off the
  tree, for a drag begun in it and for one from outside. What merely lies over the tree at that point does not count
  (ui.components.Tree D36).

## Audit scour fix 1836 (2026-12-25): the schema editor's drags and selection

- 2026-12-25 (the ruling's direction, scour fix 1836): a drag over `PrefSchemaEditor`'s live preview that opened a page
  and landed nothing puts the selection back, whatever "Select what is dropped" says; rows selected among the actions
  come back too (`prefs-editor.PrefSchemaEditor.model~b1` D45).
- 2026-12-25 (scour fix 1836): a section selected inside an object marks its object's row in the live preview, as a
  field of the object does, so the page holding it still opens. The ruling's direction was to mark nothing for a
  section; that would leave the preview on another page (D59).
- 2026-12-25 (the ruling's direction, scour fix 1836): an unplaced pref is off the Unplaced list once the schema holds a
  leaf under its key or under what a drop makes of it, so `lineWidth` in the schema answers for a host's `line-width`,
  and `pose_x` for `pose.x` (`prefs-editor.PrefSchemaEditor.model~b2` D44).
- 2026-12-25 (scour fix 1836): a copied group arrives with every group in it open, even where the reader had folded the
  original (D42).
- 2026-12-25 (scour fix 1836): moving a row in the schema editor's action list opens the groups above where it lands,
  and an undo opens those above a row it selects again, but not above one that was selected all along (D57).
## Audit scour fix 1847 (2026-12-25): keymaps

- 2026-12-25 (the ruling's direction, scour fix 1847): an open keymap level shows its installed entry's current
  bindings and label: `useGestureDispatcher` hands the stack its `entriesById` as they change, and a level whose id
  names an installed keymap entry takes that entry's `bindings` and `presentation.label`, neither closing nor
  restarting. What `push` was given stays the fallback for a stack with no installed entry. Keeping the bindings the
  leader pushed until the keymap reopens was the alternative (routing.keymaps D49).
- 2026-12-25 (the ruling's direction, scour fix 1847): a pointer press whose dispatch opens a keymap level (a
  `pointerDown` leader, by definition, override, or nested in an open keymap) is spent, as one that opens a gesture
  is: the recognizer makes no click, drag, or long-press of it, and the keymap stays open, tapped, for the next
  input. The pointer channel tells an opening by the stack's new `openings()` count, not by the innermost id, since
  reopening a keymap starts it over. Narrowing `KeymapDef.leader`'s type was the alternative, and would not have
  closed the hole an override opens (routing.keymaps D51).
## Audit scour fix 1862 (2026-12-25): ColorField over a color it cannot read

- 2026-12-25 (the ruling's direction, scour fix 1862): with `alpha`, a `ColorField` pick over a `value` it cannot read
  (`var(…)`, `lab(…)`) emits `#rrggbbff` in preview and commit, as the `alpha` doc promises: it replaces one held color.
  Six digits stay for a pick on a `mixed` or `unset` field, or one with no `value`, whose opacity is each target's own.
  `PropertyField`'s color with a numeric `alpha` keeps that alpha over such a pick until its slider moves, judging the
  pick against the opaque alpha the field was drawing (ui.components.part1_2 D73).

## Audit scour fix 1862 (2026-12-25): CheckboxGroup and Switch form resets

- 2026-12-25 (the ruling's direction, scour fix 1862): a `CheckboxGroup` owns its form's reset rather than its boxes:
  once a reset has gone ahead (no listener canceled it), it makes one `onChange` with every item free to change back
  to its state in the group's `value` at mount, a disabled item keeping its own. It reports nothing when that is
  already the selection, and refuses the reset while held. Its boxes, `Checkbox` or `Switch`, report none of their
  own (ui.components.part1_2 D59).
- 2026-12-25 (the fixer's call, scour fix 1862): `Switch` takes a form reset as `Checkbox` does, once the reset has
  gone ahead and not before, in place of React Aria's, which reset it from inside the event, ahead of a React
  `onReset` that could cancel it. Leaving the switch on React Aria's reset was the alternative (ui.components.part1_2
  D54).
## Audit scour fix 1857 (2026-12-25): render worker animator timing

- 2026-12-25 (the ruling's direction, my reading of it): a worker animator call applies at the time it was made, a
  frame carrying it brings the worker's animator to that time first, and calls with equal times share one step. A
  call made on another timeline than its frame's (the clock came or went between) applies at the frame's start. A
  call held for a refused scene applies where the animator stands when the time it was made is behind it on the
  page's timeline; on a clock it follows the clock back to that position, as a seek would. Calls made while the frame
  loop was stopped are restamped to the resume, read once for a whole stack. Folding a pause, resume or scale into a
  later one keeps the later one's time.
- 2026-12-25 (the ruling's direction): in worker mode a canvas's `className` and `style` go on the box around the
  stack, not on the input canvas, since the box takes the canvas's place in the layout; `CanvasProps` and the
  README say so.
- 2026-12-25 (the ruling's direction): a render worker resolves a raster `src` with no scheme against the page's
  `document.baseURI`, sent with `init`, trying each page's base oldest first; the cache key stays the `src` as written,
  and a loader the worker module set itself gets the raw `src`.

## Audit scour fix 1832 (2026-12-25): draw-style XML

- 2026-12-25 (the ruling's direction, scour fix 1832): draw-style XML warns, once a document, that a header row's band
  was left out and its header written as text, for every unfolded shape with a header row. A folded shape (its header
  alone) and dividers stay quiet. Drawing the band, as a swimlane cell or an HTML label with a rule, was the
  alternative (diagram-formats.drawXml_1 D7).

## Audit scour fix 1817 (2026-12-25): storage

- 2026-12-25 (the ruling's direction, scour fix 1817): `downloadBlob` replaces each dot or whitespace character at the
  start of a name with `-`, as it already did at the end, so `.gitignore` saves as `-gitignore` everywhere rather than
  as each browser changes it; it also replaces `~`, invisible format characters but the joiners U+200C and U+200D, and
  noncharacters, following Chromium's own rule, which no test here can watch a real download apply. Keeping the
  leading dot was the alternative.
- 2026-12-25 (the ruling's direction, scour fix 1817): `downloadBlob` saves an empty name as `download`, rather than
  leaving the browser to make one up.
- 2026-12-25 (the ruling's direction, scour fix 1817): `pickFile` settles only on its input's `change` or `cancel`,
  with no wait after the window regains focus, so a file the browser is slow to hand over is never reported as a
  cancel. In a browser that never fires `cancel` on a file input, a canceled pick stays pending; the next user gesture
  still lets another pick open. Settling it on focus after a delay was the alternative.
## Audit scour fix 1821 (2026-12-25): animator rigs and skins

- 2026-12-25 (the ruling's direction, scour fix 1821): animator's `dropSkinJoints` takes `{ heir }`, and the bone tool's
  `bone.remove` passes the removed joint's surviving parent, so a point only the removed joints weighed follows that
  parent rather than staying at rest; descendants removed with it share the one heir. Removing a root leaves such
  points unweighted, as `setJointWeights` does without an heir.

- 2026-12-25 (the ruling's direction, scour fix 1821): animator's `motionsFromRest` leaves out a joint singular at the
  bind pose, and one `world` lacks, rather than throwing, to agree with `bindRig`, which inverts only the joints its
  members follow. `skinPath` still throws for a skin that weighs such a joint, its message now naming the bind pose.

- 2026-12-25 (the ruling's direction, scour fix 1821): animator's `skinPath` no longer adds an `M` to a path that draws
  before its first `M`; such a path keeps its bind origin, or none, however far its points move, so a baked path still
  has the points its unchanged skin indexes. The cost is float32 rounding for such a path once it moves more than
  `ORIGIN_THRESHOLD` from its origin, about 1/512 unit there and growing with distance.

- 2026-12-25 (the ruling's direction, scour fix 1821): animator's `skinPath` scales each corner's radius by the mean
  scale of its anchor's blended motion, keeping one editable radius under an uneven scale as `transformPath` does by
  default, rather than expanding corners into curves, which would change the points the skin indexes.

- 2026-12-25 (the ruling's direction, scour fix 1821): animator's `solveIk` solves a two-joint chain in the frame it
  hangs from, so `pole` and the input bend are honored under an uneven, sheared, or mirrored parent and with any scale
  on the chain's joints, rather than leaving such chains to CCD, which never read `pole`; an uneven first joint solves
  a quartic for the second joint's angle. Straightening a target out of reach still needs the parent and every chain
  joint but the last to scale evenly. Documenting the exception was the alternative.

- 2026-12-25 (the ruling's direction, scour fix 1821): when CCD stalls, animator's `solveIk` starts again from a
  fixed list of poses (each joint turned 0.5 rad each way, then each limited joint at each bound) within the one
  `iterations` budget and keeps the nearest pose found, the first stall giving way only to one nearer by more than
  1e-9. It no longer promises the nearest pose the chain can take, only the nearest of those it tries.

## Audit scour fix 1799 (2026-12-25): p-touch

- 2026-12-25 (the ruling's direction, scour fix 1799): p-touch's `printableBand`, and so `labelRenderPlan`, `labelGrid`
  and `renderLabel`, throw a `RangeError` naming both widths when the media's `tapeWidthMm` is neither the tape's
  `widthMm` nor its whole-millimeter ceiling (a status reply's `4` for 3.5mm), rather than print the scene around a
  narrower label or crop a wider one. Clipping the band was not open, since the image must be `printableDots` tall.
- 2026-12-25 (the ruling's direction, scour fix 1799): with a `rasterize` hook, the `.lbx` writer draws a group whose
  composite reads the backdrop (`destination-out`, a blend) in one image with every mapped object since the last
  `lbxObjectsCommand`, giving up their editability so the label looks as the scene does, as packages/pdf does for its
  composites. It demotes them whether or not the group's ink meets them. A carried object has no paint, so it and what
  precedes it stay objects and the group is still reported in `skipped`; without a hook nothing is demoted and the
  group is reported. a0c5b5ac9c only reported the gap.

## Audit scour fix 1787 (2026-12-25): audio engine

- 2026-12-25 (the ruling's direction, scour fix 1787): when several insert moves are in flight at once, the plan takes
  out every moved slot that does not fit and keeps every slot nobody moved, even where taking out one unmoved slot
  would need fewer fades. Keeping the longest run in order, whichever slots it held, was the alternative.

- 2026-12-25 (the ruling's direction, scour fix 1787): a reverb's impulse at another sample rate than the context's is
  resampled to it (windowed sinc whose transition band ends at the lower Nyquist, cutoff 1 − 2.75/110 of it with 110 crossings a side since scour fix 1974 (audio.part1 D95; 64 from fix 1905 D76 left the flat band at 91.4%, not the 95% documented), scaled by source rate / context rate so `normalize:
  false` keeps its loudness) rather than refused with the package's own error.

- 2026-12-25 (the ruling's direction, scour fix 1787): the audio scheduler's `cancelKey`, and the cancel `schedule`
  returns, reach an event a pass has already taken into the batch it is firing, so a callback can cancel a sibling
  that came due alongside it, and `onLate` can cancel the event it reports. A batch beyond every cancel's reach once a
  pass took it, as the old `cancelKey` note described, was the alternative.

## Audit scour fix 1787 (2026-12-25): clock

- 2026-12-25 (the ruling's direction, scour fix 1787): `ClockHandle.step` is read-only, a getter over the opening
  declaration's step that `runTo` defaults from too, since `declare` does not take a step up and labkit treats a
  changed step as a new clock. A live writable setting that `runTo` read was the alternative (clock D21).

- 2026-12-25 (the ruling's direction, scour fix 1787): a new `duration`, `loop`, declaration or override that ends a
  clock's run before the earliest time its mix's history keeps makes the mix again on a fresh transport, placed inside
  the new run with the rate and any ramp carried over, as `reset` already did; what was cued on the old mix is lost.
  Landing on the earliest time kept, past the new run's end, was what it did (clock D24).
## Audit scour fix 1791 (2026-12-25): quantity.format

- 2026-12-25 (the ruling's direction, scour fix 1791): where a compound amount's digits could close either of two
  terms, the longest number before each unit wins, and a term takes a shorter one only when the longest would leave
  text before it that is neither empty nor ends in an accepted unit: `2m23cm2` with `m2` and `cm2` is 2 m2 + 3 cm2,
  `2m2 300cm2` in `fr-FR` is 2 m2 + 300 cm2, and `5'300"` in `de-CH` stays 5,300 inches. NaN for every such text but
  the last, as it was, was the alternative.

- 2026-12-25 (the ruling's direction, scour fix 1791): an instant's wall time that a clock change repeats, read from
  text naming no offset or zone, is the earlier of its two instants on either side of UTC, as `Date` and Temporal's
  `'compatible'` take it; text naming a zone no candidate writes is NaN. The instant the offset in force at the wall
  time pointed to, which was the later one east of UTC, was what it did.

- 2026-12-25 (the ruling's direction, scour fix 1791): an instant display reads a plain number back only where it
  writes one, a time past a `Date`'s reach (616974e692): text reading as no date that is a decimal number whose time,
  with the display's origin and unit, lies past `MAX_DATE_MS` reads as that number, and any other bare number (`2026`,
  `1700000000`) stays NaN. NaN for every bare number, so the display could not read its own text, was what it did.

- 2026-12-25 (the ruling's direction, scour fix 1791): `retag` stays a spread, and `Retagged<Q>` says so: a tagged
  quantity comes back typed as the plain data the spread copies, its function-valued and private members left out,
  so a class instance's result is not typed as the class. Copying the prototype at runtime was the alternative, and
  was refused: `#private` fields would still be missing, and `Tagged` is plain data that survives JSON and
  `structuredClone`. `withInfinity` likewise widens a literal `infinity` to `InfinityText` (`WithInfinity<D>`).
## Audit scour fix 1792 (2026-12-25): HUD list and button

- 2026-12-25 (the ruling's direction, scour fix 1792): a HUD button draws every part its measure lays out; an icon
  name with no `icons` source on its target, or one the source has no glyph for, draws nothing in its part, as a HUD
  menu row's icon does.

- 2026-12-25 (the ruling's direction, scour fix 1792): a selectable or activatable HUD list with no rows stays
  focusable and draws its own focus ring, inset 2px around its bounds, so the keyboard lands on the home row when rows
  return (15d7514f42). The alternative was to drop focusability while empty, as the DOM `ItemList` does.

- 2026-12-25 (the ruling's direction, scour fix 1792): a HUD list scrolls a dragged cut's bar into view after each
  drag move that places it, so a pointer held past an edge advances the scroll move by move, and a wheel mid-drag
  places the drag again from its last canvas point. A still pointer does not scroll: the alternative, timed edge
  scrolling as ui-input's `edgePush` gives the DOM list, would need a speed nothing states and a frame loop the HUD's
  non-React code has none of.

## Audit scour fix 1792 (2026-12-25): devtools

- 2026-12-25 (the ruling's direction, scour fix 1792, devtools.toolkit D31): `ResolutionView` given `resolve` reads it
  again every `REREAD_MS` (500 ms) while the page is visible, beside the read on a prop change, since the answer also
  turns on the selection, the mode, a gesture in flight, an open keymap and whatever `enabled` reads, none of which
  tells it. Adding a subscription to `SceneCanvasApi` that fires on each was the alternative.

## Audit scour fix 1781 (2026-12-25): TokenPanel

- 2026-12-25 (the ruling's direction, scour fix 1781): refitting a `TokenPanel` scale to factors when neither its base
  nor any step is positive takes the size of the first step that is not zero as the base, with signed factors, so
  -0.03em, -0.02em and -0.01em keep their amounts; steps all zero take base 1 and factors of 0. Every factor 1 on the
  old base, which collapsed the steps to one amount, was what it did.

- 2026-12-25 (the ruling's direction, scour fix 1781): a `TokenPanel` refit to a ratio or a step keeps the parameter
  rounded to four places only where every step it regenerates reads as the exact fit's does, and otherwise keeps the
  exact one, cleaned to twelve significant digits so a quotient's rounding error is not carried. A ratio or step that
  held four places, as the factors rule's did, was the alternative.

- 2026-12-25 (the ruling's direction, scour fix 1781): a `TokenPanel` slider's factor edit writes the factor that
  regenerates the grid amount the pointer or key chose, rounded to four places only where that regenerates the same
  amount, and otherwise exact; arrow keys step by the grid's finest amount alone. Whether a drag edits the factor or
  overrides the step is settled when it begins, and a host replacing the rule mid-drag so no factor applies ends the
  edit with `onCancel`. A factor rounded to four places, with a drag falling back to an override where it rounded to
  nothing, was what it did.

- 2026-12-25 (the ruling's direction, scour fix 1781): `TokenPanel`'s `onScaleInput` is `(group, scale, steps?)`. When a
  drag puts the rule back where it began, on a cancel or a drag back to its start, `steps` carries each generated step's
  state from the drag's start, to apply in the same preview, and `onInput` is no longer sent that list: each callback
  hears only its own part. Breaking for a host that relied on `onInput` to put its steps back. Requiring `onInput` beside
  `onScaleInput`, or restoring through `onChange`, were the alternatives.
## Audit scour fix 1780 (2026-12-25): Button

- 2026-12-25 (the ruling's direction, scour fix 1780): `leadingIcon`, `trailingIcon` and `fullWidth` moved off
  `ButtonBase` onto `ButtonRegular`, and are `?: never` on `ButtonIconOnly`, so an icon-only button given them no
  longer types; it stays square with its one icon. `CycleButtonProps`, always icon-only, stops offering `fullWidth`.
  Drawing them on an icon-only button was the alternative; the square one-icon face is deliberate.
- 2026-12-25 (the ruling's direction, scour fix 1780): `domButton.measure` throws, naming the property, when
  `state.style` sizes the button (width, height and their min/max and logical forms, padding, border widths and
  styles, font properties, line height, letter and word spacing, `text-transform`, gap, `display`, `box-sizing`,
  `writing-mode`, and `--btn-height`, `--btn-padx`, `--btn-fontsize`, `--btn-fontweight`), rather than measuring a box
  the button never draws. A `--wzl-*` token in the style overlays `env.token`. `text-transform` is past the ruling's
  list, on its rule: it changes the label's width.
- 2026-12-25 (the ruling's direction, scour fix 1780): `ButtonFace` takes optional `runs` (`LabelRun`: text, a list
  of `FontWeightStep`s from the button's weight, `italic`) and `labelWidth`. `buttonFaceOf` fills `runs` from `b` and
  `strong` (`bolder`), `i` and `em` (italic), and inline `fontWeight` and `fontStyle`, only when the label is read by
  its text content; `measureButton` sums the runs, whitespace collapsed across the joined text. `DomButtonState`
  takes `labelWidth(label)` for a font a class sets. `HudButtonState` omits both, since the HUD draws one font.
## Audit scour fix 1783 (2026-12-25): react testing helpers and settings

- 2026-12-25 (the ruling's direction, scour fix 1783): the leak probe watches more windows than the ambient one only
  when the test names them: `installLeakProbe({ windows })` at install, or `probe.watch(win)` for one opened later,
  both undone by `restore`. It does not patch `window.open` or search for frames. Timers and frames are kept per
  window, and a target is told by shape rather than `instanceof`, so a frame's window, document and nodes count.

- 2026-12-25 (the ruling's direction, scour fix 1783): `KitSettingPath` gives no path for a settings key holding a dot,
  at any depth, rather than making dotted keys readable: `{ 'a.b': 1, a: { b: 2 } }` gives two leaves one path, so no
  lookup could answer both. The same call forge made for its URL params on 2026-11-10.

- 2026-12-25 (the ruling's direction, scour fix 1783): an update-phase `useVisibleRaf` loop asked for after a frame on
  its clock has begun runs in the next frame, not early from a paint later in this one. Only the first paint on a clock
  at a frame's time runs the updates due, and an update asked for from inside any frame callback on its clock is left
  out of that frame's drains, whether a paint follows or not.
- 2026-12-27 (the ruling's direction, scour fix 2142): the first `useVisibleRaf` frame on a clock in an animation frame,
  an update's or a paint's, runs every update due on that clock, and only then the paints those updates asked for. An
  update's own frame therefore runs the other updates due early, and a paint an update asks for waits for all of them
  (`react.testing` D39).
## Audit scour fix 1784 (2026-12-25): guides

- 2026-12-25 (the ruling's direction, scour fix 1784): `RulersState` gains an optional `moving: string | null`, the id
  of the placed guide a rulers drag is moving. `settled` filters by it rather than by `draft?.id`, so a guide dragged
  over a ruler (where `draft` is `null`) stays out of the settled guides until the drag ends, and a change to it
  repaints the canvas as a draft change does (guides D7).
- 2026-12-25 (the ruling's direction, scour fix 1784): `createSpacingHintsPreset` builds its Alt-hover distance readout
  in `build`, once per canvas, rather than in `contributions`, so one preset on two canvases keeps two readouts.
  `createDistanceReadoutContribution` throws on a second attach while one canvas holds it, as `createRulers` does. A
  breaking change, made because a shared readout cleared the wrong canvas's marks (guides D22).

## Audit scour fix 1774 (2026-12-25): labkit lens routing

- 2026-12-25 (the ruling's direction, scour fix 1774): a routed lens source no longer guesses the document a slotless
  point is in from its first registered region. `LensSource.sample` takes the point's document as a third argument,
  `LensSampler` and `LensSourceRequest` carry an optional `doc`, and `LoupeSampler` and `sampleOf` pass one on; the
  eyedropper, the Lite loupe and the Difference view supply it. With none given and no cell attached, a routed source
  hit-tests the page's own document.

- 2026-12-25 (the ruling's direction, scour fix 1774): `LensSource.status` takes an optional `at: LensSampler`, and
  a routed source answers for the delegate it would hand that lens to, with the innermost region's refusal or
  `noRegionOffers(kind)` where none answers. `sourceStatus`, `captureStatus`, `readoutStatus`, `resolveSource`,
  `shownSource`, `useLensResolution` and `useShownSource` pass it on. A new optional `producesAt(at)` says what a
  source makes for one lens; a routed Revision or Reference source answers for its delegate, so a DOM delegate gets
  one cell and no capture. A routed Live source stays `produces: 'dom'` with no capture. Region routing walks out past a
  source whose `status()` is not `true`, and re-places attached cells when an offered source's status changes.

- 2026-12-25 (the ruling's direction, scour fix 1774): `LensRegionProps` is a union in which `render` and `sceneView`
  exclude each other (`?: never` on the other arm), so passing both no longer types; `source` stays allowed beside
  either. No precedence between the two was picked, and both are never drawn.
## Audit scour fix 1775 (2026-12-25): momentum's bounds

- 2026-12-25 (the ruling's direction, scour fix 1775): a flick released with its corner outside `MomentumOptions.bounds`
  starts with the corner on the nearest edge, on both coast paths and under both boundary policies. A velocity
  component heading back in is kept and coasts in from there; one heading out has met that edge, so under 'stop' the
  node rests there at once and under 'continue' that axis stays on it. Stopping an inward flick at once under 'stop'
  was the alternative; it would hold a node outside the area the bounds promise.
## Audit scour fix 1777 (2026-12-25): diagram layout and labels

- 2026-12-25 (the ruling's direction, scour fix 1777): `LayoutOptions.pin` is `readonly string[] | ReadonlySet<string>`,
  no longer any `Iterable`, since one layout reads it many times (each pass, each re-plan of an action or a live run
  holding the options) and an iterator is empty from its second read on. Breaking for a caller passing an iterator;
  `withPinSet` is gone. Caching the pins by identity was the alternative; a caller may mutate its set between runs.
- 2026-12-25 (the ruling's direction, scour fix 1777): label placement compares candidates in the README's order,
  area over shapes, then area over other labels, then connectors covered, with distance only breaking a tie, rather
  than summing them with distance added. A label now travels as far as it must to stop covering a connector.
- 2026-12-25 (the ruling's direction, scour fix 1777): a label at `start` or `end` with an `inset` slides and flips
  from where it stands, the inset plus half its extent along the route in from the end, so its flip mirrors it across
  the line. `LabelSpot` gains no `inset`, and `labelCenter` still ignores `inset` once `placed` is set.

## Audit scour fix 1747 (2026-12-25): effect symbols and the runner

- 2026-12-25 (the ruling's direction, scour fix 1747): `many` moved off `EffectPort` onto a new `EffectInputPort`,
  the type of `EffectStage.inputs` and `EffectStageType.inputs`, so an output declaring it no longer types. A saved
  document whose output carries it still loads, the key unread. Rejecting it at load was the alternative; it would
  refuse documents over a setting that never did anything.
- 2026-12-25 (the ruling's direction, scour fix 1747): an effect pass owns its evaluators' `signal`, following the
  runner's and aborted when the pass is disposed with stages left, so a step dropped by `setPipeline`, `setSources` or
  `setOptions` is abandoned and its `step()` rejects; the runner starts the step over on a new pass. A pass whose last
  stage has been evaluated counts as finished, and disposing it aborts nothing.
- 2026-12-25 (the fixer's call, scour fix 1747): a decision diamond with control from below centers its signal
  inlets on the left vertex, `1 / n` of an edge apart, and spreads its controls along the left half between the
  lowest signal and the bottom vertex. A banded symbol's cut labels are measured by estimate at the 16 px fallback
  size (20 px line box; text width when turned), and a box with no clear arrangement grows by 1/8 a try.
## Audit scour fix 1750 (2026-12-25): labkit config

- 2026-12-25 (the ruling's direction, scour fix 1750): `f.union` honors a dotted tag as a path, as prefs reads it:
  `f.union('paint.type', …)` writes its default's tag at `paint.type` through `prefTaggedAs`, keeping sibling fields
  such as `paint.gloss`, and types the value with `PrefTagValue`. A variant that declares the tag's field, or a field
  on its way that is not an `f.object`, throws. Refusing a dotted tag outright, as `f.object` refuses a dotted field,
  was the alternative; it would refuse a form prefs supports on purpose.
## Audit scour fix 1742 (2026-12-25): the theme editor's pin repair and anchor list

- 2026-12-25 (the ruling's direction, scour fix 1742): a pin repair field keeps its typed text local and writes the
  pin once, when the edit settles on Enter or blur; Escape puts the pin's text back and an unchanged field writes
  nothing. A half-typed value no longer reaches the draft, so the repair screen cannot close under the typing and one
  edit is one undo step. Pressing the row's Remove keeps focus in the field and removes the pin, dropping the typing.
  Keeping the repair screen mounted while typing was the alternative.
- 2026-12-25 (the ruling's direction, scour fix 1742): an anchor edit (recolor, hue or lightness, in the palette lab
  and in a ramp's gates editor) that would move the anchor onto a color another anchor already contributes is
  refused at commit, keeping the anchor it had and saying 'This color is already pinned', as the Pin button does. A
  picker preview may pass through such a color, and an edit to a list that already repeats a color is allowed when it
  creates no new repeat. One helper (`anchorColor.ts`) answers for the panel's pins and the list's edits. Allowing the
  duplicate, or merging the two pins, were the alternatives.
## Audit scour fix 1753 (2026-12-25): SpanStrip

- 2026-12-25 (the fixer's call, scour fix 1753): while something in a `SpanStrip` span's content holds keyboard
  focus, its live label paints above the span's fill in one ink: the fill's where the fill lies under the label's
  visible start (the playhead and the span's own `fill` both pass it), else the track's. The fill stays drawn and
  its inert copy of the label is hidden. Splitting the focused content's ink at the fill's edge, as the unfocused
  two-ink label does, was the alternative; it needs a second live copy or text clipping that a control's own styles
  defeat.

- 2026-12-25 (the ruling's direction, scour fix 1753): a `SpanStrip` or `SpanStrips` stays horizontal in a vertical
  page: `.strip` and `.stack` set `writing-mode: horizontal-tb` (direction stays inherited) and take the width
  their container gives them (`width: stretch`). Turning the strip to run time down the page was the alternative.
## Audit scour fix 1754 (2026-12-25): TokenField

- 2026-12-25 (the ruling's direction, scour fix 1754): a `TokenField`'s open editor holds its token by the entry ids
  `ListEditor` uses (`useEntryIds`, now `packages/ui/src/entryIds.ts`), so a host's change around it, such as removing
  an earlier token or remaking equal records, leaves it open on the same token, and its setter writes into the list
  as it is when called. It closes when its token is gone, or when the change leaves it known only by place while
  another entry is too. Closing on any change elsewhere (9a877be975, 2026-12-07) was the alternative; it lost the
  edit on every refresh.
## Audit scour fix 1765 (2026-12-25): Mermaid flowcharts

- 2026-12-25 (the ruling's direction, scour fix 1765): a flowchart `linkStyle` number at or past the number of links
  (invisible links counted) is dropped with a warning naming it, checked after the whole chart is read, rather than
  refusing the chart; the reader throws only on text it cannot read.
- 2026-12-25 (the ruling's direction, scour fix 1765): a flowchart subgraph declared by a title alone that holds
  whitespace has no id, as in Mermaid, so each such declaration is a container of its own: the first takes its title
  as its id where that is free, repeats the first free `title-n`. A real id declared twice (explicit, or a one-word
  title) still joins under the first, now with a warning naming it. Merging boxes that share a caption was the
  alternative.
- 2026-12-25 (the ruling's direction, scour fix 1765): in a flowchart, a plain reference (no shape, no metadata) to an
  id that is a subgraph's names the subgraph, links and inline `:::` classes included, even where a node has that id
  too; a reference with a shape or metadata names the node. A `class A x` or `style A …` statement names only the id,
  so it applies to the node and the subgraph alike. `id@{ … }` is a link's metadata only in a statement with no links;
  as a link's end it is a node with that metadata.
## Audit scour fix 1762 (2026-12-25): labkit's lab shell and specimen

- 2026-12-25 (the ruling's direction, scour fix 1762): the `Specimen` tool palette's printed keys (S, R, E) select
  their tools only while focus is inside the palette, by a keydown listener on its cell, not through a dispatcher
  binding: Specimen is an exported preview that can sit in a host app or appear more than once, and its consumers
  provide no actions registry. A page-wide key was the alternative; it takes the host's key and switches every copy.
- 2026-12-25 (the fixer's call, scour fix 1762): `lab.zoom`'s `enabled` reads a trigger's kind exactly as core's
  zoom runs it, so params `{}` (no kind, no wheel or pinch sample) read as zoom in, as they run; only params carrying
  a sample without a kind, or a kind the lab's zoom does not offer, answer NotApplicable. The ruling read `{}` as
  NotApplicable too, which would disable a trigger that runs.
- 2026-12-25 (the fixer's call, scour fix 1762): the lab switcher ranks a page by the length of the match first and
  by exact spelling over an `/index` alias second, so at `/lab/index` a page listed as `/index` still beats one listed
  as `/lab/`. Ranking the spelling first was the alternative.
## Audit scour fix 1769 (2026-12-25): audio score and voices

- 2026-12-25 (the ruling's direction, scour fix 1769): `resolveScoreMood` caps `layers` at 4 (`SCORE_LAYERS`), the
  layers `scoreBar` has, keeping the `1 + round(4 * tension)` curve below it, so no note any mood plays changes.
  Rescaling to `3 * tension` was the alternative, and would drop the urgency cue from 4 layers to 3.

- 2026-12-25 (the ruling's direction, scour fix 1769): audio's `SCORE_CUES` and `SCORE_MODES` are frozen to the
  bottom and typed readonly (`ScoreCue`'s fields and its `mood`), since `readScoreCue` and `scoreChord` read them live
  and an edit changed every score. A private second copy for the engine to read was the alternative, and would let
  the published cues and the ones in use disagree.

- 2026-12-25 (the ruling's direction, scour fix 1769): audio's noise loops are periodic at the source rather than
  detrended: white takes no join correction, and pink and brown filter one period of white input after settling the
  filter's state on that same period, so the last sample leads into the first as any other does. Subtracting a ramp
  across the loop was the old way, and added a low-frequency component to every sample.

- 2026-12-25 (the ruling's direction, scour fix 1769): audio's `stream` takes `crossOrigin` only with a URL
  (`StreamUrlOptions`; `StreamOptions.crossOrigin` is `undefined`), and throws a `TypeError` before launching when an
  element comes with it, leaving the element's earlier stream playing. Setting it on the caller's element was the
  alternative, and restarts a loaded element's load, losing its playhead.

- 2026-12-25 (the ruling's direction, scour fix 1769): a `setGain` ramp on a voice still waiting to start runs on
  the audio clock from the call, on nodes as on the worklet: the voice keeps the ramp, and the chain made when the
  scheduler reaches it starts at the level the ramp has reached and ramps on to the same end. Dropping the ramp and
  starting at the target, as queued node voices did, was the alternative, and made the result depend on lookahead
  timing the caller cannot see.

- 2026-12-25 (the ruling's direction, scour fix 1769): a voice worklet bus whose processor raises
  `processorerror` warns once, is taken apart (out of the bus map, its slot watch cleared, its node disconnected),
  and settles what it had booked: a voice already due ends with `onDone`, one still waiting drops as `'failed'`.
  Later synth voices on that bus play on nodes, following the 2026-10-18 call that synth voices play on nodes where
  the processor cannot run; rebuilding a processor that may fail every time was the alternative.

## Audit scour fix 1725 (2026-12-24): group entry and the select presets

- 2026-12-24 (the ruling's direction, scour fix 1725): `group.enter` takes the hit the select press at the
  double-click's press recorded (`pressRecords`, keyed on the canvas's selection) and falls back to the canvas's
  ordinary hit, never `selectTool.pickBest` again. Re-picking with the tool's picker over the changed selection was
  the alternative, and could enter a third group.
## Audit scour fix 1727 (2026-12-24): pages

- 2026-12-24 (the ruling's direction, scour fix 1727): a new page run's default layer is the lower of
  `insertLayerOf` and the lowest layer any root is on, locked or not, so converting a scene whose artwork sits on a
  locked bottom layer puts that artwork on the pages without changing its layer. An insert into a container on a
  locked layer (a page whose paper layer is locked, say) goes on the first unlocked, shown layer above it
  (`childInsertLayerOf`). Raising the artwork to the run's layer was the alternative; it takes the artwork off the
  layer its owner locked.
- 2026-12-24 (the ruling's direction, scour fix 1727): `placeOnPages` raises a root on a layer below its
  destination's onto the destination's layer before moving it, and of its descendants only those that would then sit
  below their parent, as a paste does. That covers a run given an explicit higher `layer`. Leaving such a root off
  every page was the alternative; it breaks what a closed pasteboard means.
- 2026-12-24 (the ruling's direction, scour fix 1727): a `setPageRun` that changes direction, gap or align writes the
  page nodes' and the run's new poses in its own batch, as `setPages` does, so closing the pasteboard in the same call
  places artwork by the new layout at its world place. Placing against the old poses and letting the layout pass
  carry the artwork with the pages was the behavior replaced.

## Renderer (2026-12-22)

- 2026-12-26 (the ruling's direction, scour fix 1926, renderer.shaders.glsl D30): the kit evaluates a GLSL
  preprocessor condition three ways, in 32-bit signed integers, in 32-bit integers where an unsigned operand makes an
  operation unsigned, and in 64-bit integers so. Where they disagree on whether it holds, the shader is left
  unwrapped (no group color, no pick id) rather than wrapped by a guess at the driver's arithmetic. Picking one model,
  32-bit unsigned as the defect asked, was the alternative.

- 2026-12-24 (the ruling's direction, scour fix 1735, renderer.paints D66): `MeshPatch.points` is a readonly tuple of
  exactly twelve or exactly sixteen points (`MeshPatchPoints`), so a patch the evaluators would throw on does not
  typecheck. `isValidPatch` is a type guard over any value, which document and SVG readers narrow through, and
  `isTensorPatch` tests for exactly sixteen. Code that builds or maps points goes through `patchPoints`, which
  throws a `RangeError` on any other count, rather than casting; every `isValidPatch` filter stays, since a loaded
  document holds anything. `@weasel-js/svg` now depends on `@weasel-js/renderer` to read through the guard.
  Keeping `readonly MeshPoint[]` and leaving the evaluators to throw was the alternative.

- 2026-12-24 (the fixer's call, scour fix 1410): `PaintDrawKind` and `PaintKindEntry` are type aliases that refuse
  half of the `toLocalUnits`/`toBoundsUnits` or `stopsOf`/`fromStops` pair, so an interface can no longer extend
  them. Leaving both slots optional and relying on the throw at registration was the alternative.

- 2026-12-24 (the ruling's direction, scour fix 1735, renderer.paints D65): a paint kind lists the programs it
  binds that were registered on their own, through `registerProgram`, in `registeredPrograms`, and the renderer
  declines a binding naming a program in neither that nor `programs`, warning once in development. Whether the paint
  reads its fragment position raw is judged from those declarations before `bind` runs, through the renderer's drawn
  source, and a listed id with no source reads raw. Judging the program a binding returns, after `bind`, was the
  alternative; retention asks before any bind.

- 2026-12-22 (the fixer's call): a cropped render target requires every device-pixel fragment position read to
  directly subtract the matching origin. When the renderer cannot recognize the subtraction, it treats the read
  as raw and uses the full buffer.

- 2026-12-22 (the fixer's call): only `setTexture` writes samplers. Numeric uniform setters ignore sampler names.
  A sampler array index within its declared size ignores a write when WebGL optimizes that slot out.
- 2026-12-22 (the fixer's call): a WebGL shader with an active `u_weaselId` can supply the renderer's pick output
  without source injection. A shader without that uniform needs the draw to enable the pick attachment explicitly.

## Audit scour fix 1721 (2026-12-24): curved label text

- 2026-12-24 (the ruling's direction, scour fix 1721): `useRunText` hides the straight glyphs its curved copies stand
  in for with one CSS custom highlight per document (`weasel-run-text`), a range per bent text node, rather than an
  inherited transparent text fill on the element. The element's computed style stays intact, so the copy takes its
  real fill and unbent children keep theirs. A highlight cannot remove the text's shadow (probed in Chromium 161), so a
  shadowed source's `text-shadow` is set to `none !important` inline, the consumer's value kept and given back, and its
  children and generated content take the shadow back through `--weasel-run-text-shadow`. A selection would paint the
  author's `::selection` color over the highlight, so the source's own `::selection` is transparent (`!important`)
  and the copy draws the selected part in that color. Where a browser has no custom highlights the old fill mask stays.
- 2026-12-24 (the ruling's direction, scour fix 1721): a curved label copy computes `text-overflow` truncation itself,
  since a DOM Range reports the whole text: against the nearest block that clips the label's inline overflow, it
  draws the longest run of whole graphemes that fits with `…` (under `ellipsis`) or without (under `clip`), cut at the
  line's inline end and centered on what it draws.
## Audit scour fix 1723 (2026-12-24): labkit's loupe placement and chrome regions

- 2026-12-24 (the ruling's direction, scour fix 1723): a loupe's Pixels source places a canvas through one map
  from host px to its bitmap px (`placementOf`, loupe/placement.ts): frames, transforms (with the individual
  `scale` and `rotate` properties), `object-fit` and `object-position`. `drawSourceLens` takes that `placement` in
  place of `box`, and a capture of a mirrored or turned canvas is laid in the orientation the page shows it. A
  turn that is not a quarter turn is drawn and captured resampled with smoothing off rather than refused
  (labkit.loupe_2 D4, D7, D8).
- 2026-12-24 (the ruling's direction, scour fix 1723): a chrome region renderer's `region` prop names only the
  regions whose items it draws (ToolbarRegion `'toolbar' | 'header'`, StatusRegion `'status' | 'footer'`,
  SidebarRegion and SidebarPanes `'sidebar' | 'aside'`, PaletteRegion `'palette'`); `RegionContribution.item`
  stays unknown and mixed lists stay accepted. A breaking type change (labkit.chrome.bars D21).
- 2026-12-24 (the ruling's direction, scour fix 1723): an `.auto(fn)` resolver reads the trial's own config.
  Handed a record with the lab's `over` values merged in, a value of the over schema at a path no value-holding
  node of the trial's own describes reads as absent to it (read, `in`, enumeration); the returned record keeps
  those values. The Settings panel, row seeding and Copy settings resolve what the instrument does; the lab's
  values are read through `ctx.over` (labkit.chrome.bars D19).
- 2026-12-24 (the ruling's direction, scour fix 1723): `SidebarPanes` reports a seam's drag as
  `onHeightChange(id, height)` in place of `onHeightsChange(heights)`, and its owner merges each report into its
  latest value, so two panes reporting before the next render both keep their heights; a breaking change to an
  exported component's props (labkit.chrome.shell D12).
- 2026-12-24 (the ruling's direction, scour fix 1723): `LabHeaderItem.keys` is `LabKeyGesture | readonly
  LabKeyGesture[]` (`KeySpec` or `KeyHeldSpec`, bare or as `{ spec, opts }`), since the lab's dispatcher hears only
  the keyboard; a click, drag or wheel there is now a type error. Core's `CommandOptions` and `BoundGesture` stay
  generic (labkit.chrome.shell D14).
## Audit scour fix 1726 (2026-12-24): diagram connectors

- 2026-12-24 (the ruling's direction, scour fix 1726): a connect that filters ports with `showsPort` keeps the filter,
  and the drawn edge honors it: `EdgeRouteOptions.showsPort` filters the ports an end naming none (self-loops
  included) resolves among, and `diagramScene` takes the host's `edgeDerivePath` built over it. Dropping the filter
  from the preview was the alternative, which would let a body end land on a port the affordance hides.
- 2026-12-24 (the ruling's direction, scour fix 1726): `DiagramContributionOptions` drops `startFrom`, since the
  ports entry binds only a drag pressed on a port and so could never start from a body; the connector tool is how a
  connect starts from a body. Binding body drags in the entry was the alternative, which would take them from the
  select tool whatever tool is active.
- 2026-12-24 (the ruling's direction, scour fix 1726): `DataContainer` is a union on `role`, `DataPlainContainer` (with
  `members` and `reorder`) or `DataPool` (with `lanes` and `axis`), each declaring the other's fields `?: never`, so a
  pool given `members` or a container given `lanes` no longer type-checks. Untyped data that does so warns once per
  region and field in development, and the field is ignored. Throwing at runtime was the alternative.
## Audit scour fix 1738 (2026-12-24): theme

- 2026-12-24 (the ruling's direction, scour fix 1738): `ThemeContext` provided as `null` (and `LabBoundary`, which
  does so) hides an outer theme from context readers only; CSS below still inherits the outer theme's custom
  properties. A boundary whose DOM and canvas must agree wraps its children in a `<ThemeProvider>`. Having the null
  form add a wrapper element that resets the custom properties was the alternative.

- 2026-12-24 (the ruling's direction, scour fix 1738): `useColorModePreference` takes what a new `storage` holds
  only where it differs from what the store last read held, an empty slot counting as holding nothing (not the
  default), so a choice the store refused survives an adapter rebuilt each render. The consequence: an unremembered choice also survives a switch to a store that reads the same
  as the old one, which cannot be told from a rebuilt adapter. Rereading on every new adapter identity was the
  alternative.

- 2026-12-24 (the ruling's direction, scour fix 1738): `resolveTheme` and `blendTheme` fill every built-in token a
  theme leaves out (one extending `null`) from the built-in theme at the same selection, each axis the theme does not
  declare at its default, so `ResolvedTheme`'s promise holds. `applyTheme`, `tokenTable` and the theme gate read the
  theme's own tokens through the internal `resolveOwnTokens` and `blendOwnTokens`. A partial result type, with every
  reader handling `undefined`, was the alternative.

## Audit scour fix 1706 (2026-12-24): path edit's anchors and handles

- 2026-12-24 (the ruling's direction, scour fix 1706): a drag that commits a whole path from its press-time copy
  (the anchor drag, bendSegment, spiroInsertPoint, sand, tugPath, poiseHandles, and editFillet) writes nothing once
  something else changed the path or removed the node mid-drag (`pressedPathHolds`), so the other change stands. It
  previews and draws nothing from then until release, and does not put back the press's anchor selection. Rebasing
  the drag onto the new path was the alternative; it is not well defined, since the drag's indices, origins,
  symmetries and snap targets number the pressed path.
- 2026-12-24 (the ruling's direction, scour fix 1706): a selected extension mark (a constraint, say) whose list
  changed under it, by an undo, a redo or another writer, is dropped rather than followed: it keeps what its owner's
  `markIdentity` answered when it was selected, and once the value at its index no longer equals that, it reads as no
  mark, so Delete acts on nothing. An extension that gives no identity keeps the index alone.
## Audit scour fix 1714 (2026-12-24): theme engine

- 2026-12-24 (the ruling's direction, scour fix 1714): a categorical palette that cannot meet its gates is the
  placement that came closest to them, by least shortfall and then by mean chroma, reported `feasible: false`. An
  even ring of free hues placed from 0 degrees, with no regard for the anchors or the gates, was the alternative.
- 2026-12-24 (the ruling's direction, scour fix 1714): a step, offset or contrast semantic rule with a `type` other
  than `color` is refused as `invalid` and makes no token, and the three rule types narrow `type` to `'color'`: each
  lands on a ramp step, which is a color. Honoring the declared type, filing the step's color under that DTCG group,
  was the alternative.

## Audit scour fix 1701 (2026-12-24): diagram label room

- 2026-12-24 (the ruling's direction, scour fix 1701): of an edge's labels, the one layout leaves room for and stations is
  the first in render order that is visible, unlocked and at a station layout may choose; failing that, the first such
  hidden one. A locked label never takes the room, since nothing writes it; a hidden one takes it only when no visible
  label wants it, so hiding a lone label does not move the diagram. `buildGraph` reads `hidden` and `locked` off its
  source, and `routeWrites` makes the same choice when handed routes with no `labelIds`.

## Audit scour fix 1687 (2026-12-24): labkit's undo stamps and palette drags

- 2026-12-24 (the ruling's direction, scour fix 1687): `History.heldEntryIds()` is public, answering the id of every
  entry on either stack or in any kept branch. It is optional, as `dropBranch` is, so a caller's own `History` that never
  branches need not answer. Having `serialize` keep the entries it drops was the alternative.
- 2026-12-24 (the ruling's direction, scour fix 1687): `useDragDrop` requires `getState`, the state with every write
  already made, and `onDragOver` answers for that at a hover and at the release. An optional argument, with a guess from
  the last render without it, was the alternative.

## Plot (2026-12-24)

- 2026-12-24 (the fixer's call, scour fix 1673, on a ruling's direction): `PlotView` takes its chart as either
  `data` (a scene of its own, its history going with the view) or `scene`, a host's scene from `createPlotScene`
  whose history holds the view's edits and the host's `replacePlotData` commits and outlives the view. What marks a
  scene's chart was drawn for is kept per scene, so a view mounted again at another size, theme, or measure redraws
  it. A `scene` view finds its chart as the scene's first plot root. `createPlotScene` lays the chart out at 300 × 150,
  the HTML canvas's default, until a view lays it out at its own size.

## Quantity (2026-12-22)

- 2026-12-22 (the fixer's call): unit scope conversion ignores the outermost scope's scale. A nested scope
  can be reused as a root, where its own base units define the frame and no enclosing boundary exists.

- 2026-12-22 (the fixer's call): currency input accepts a complete number with an optional marker for the
  configured currency. The marker may appear on either side and can be its ISO code or its symbol in the
  current locale or en-US. Pasted expressions and unrelated text are invalid.

- 2026-12-23 (the ruling's direction, scour fix 1376): `catalogUnits` lists a unit registered again after every
  registration of its name was released at the end, since a name's place goes with its last release. Keeping the
  place would hold every name ever registered for the life of the page.

- 2026-12-23 (the ruling's direction, scour fix 1376): a unit whose symbol another registration has taken is written
  as its other form, else its canonical name, else the text it was asked for by, the last two unattached. The text
  always reads back as the same unit, where writing the taken symbol would name the other one.

## Geometry (2026-12-22)

- 2026-12-23 (the fixer's call, scour fix 1132): under symmetries, an anchor or handle that is the image of several
  moved ones goes to the mean of their images, where the first in the selection's order had decided.

- 2026-12-22 (the fixer's call): segment fractions count an explicit return to a closed subpath's start once.
  A following close command adds no synthetic segment when the authored endpoint already ends the closing edge.

- 2026-12-22 (the fixer's call): a BVH raycast throws a `RangeError` when the direction lacks a component for
  any tree axis. Lifting a 2D ray to a 3D tree requires supplying an explicit z component.

## Canvas

- 2026-12-22 (the fixer's call): registering an insert factory requires declaring the kind's extras in
  `InsertExtrasByKind`. Canvas props and node-kind presets enforce the same contract, following the
  correctness-first rule for public types. On 2026-12-24 (the ruling's direction) the `insert` dep took the same contract:
  `InsertExtras` is the union of what `InsertExtrasByKind` declares, with no open `{ kind: string }` branch, so an
  insert of an undeclared kind or a kit kind missing its geometry no longer type-checks (core.interactions.actions.deps D9).

## Input, tools, and gestures

- 2026-12-24 (the fixer's call, scour fix 1688, on a ruling's direction): a multitouch hand whose centroid maps to
  nothing when it forms (a finger landing, or the smaller hand a release or cancel from three or more leaves) opens
  its gesture at the first finger move where the centroid maps. The opening is offered once: dispatched and unhandled,
  it is not offered again. Never starting until a finger lifts or lands was the alternative.
- 2026-12-24 (the fixer's call, scour fix 1688, on a ruling's direction): two clicks make a double click only when one
  `pointerType` made both; a click of another type becomes the new first click. `ClickMemory.last` carries the
  `pointerType`. The type is compared rather than `pointerId`, since each touch contact gets a new id.
- 2026-12-13: crop mode (`CROP`) allows `page.edit` and `path.edit` (slice and shape builder), so delete, group,
  and paste no longer work in crop. Reversible by adding `scene.edit` to `CROP.allows`.
- Ruled 2026-11-10: a release past the drag threshold from its press still clicks when no move crossed
  it first; only a move spends the buffered press.
- Ruled 2026-11-10: a press on a pointer the recognizer already holds reads as a lost release. It cancels
  the stale press first (`pointercancel`, and a multitouch cancel if it was a finger of one), then presses.
- Ruled 2026-11-10: `specificity` ranks a named channel at any phase (`[rect:*]`) 1, above `[*:*]`'s 0,
  though both match every context: naming the channel is the more specific route.
- Ruled 2026-11-10: `keySpecRoute` writes a spec's phase in the route's phase slot, and gives `null` for a
  spec with a physical key `code` or more than one key, which the route grammar has no form for.

- 2026-12-07 (my call, scour fix 371): a threshold drag whose `onStart` throws ends as a cancel, calling `onCancel`
  and never `onMove`, `onEnd` or `onClick` after, and the error is rethrown to the event that crossed the threshold.
- 2026-12-07 (my call, scour fix 360): a `ToolPalette` tool that is a carry source is carried and never
  natively draggable, even with `onToolDragStart` set; `onToolDragStart` serves only the tools that are not. Which
  tools are carry sources is `carriesTool`'s (every enabled one by default), asked while rendering; `carryTool` is
  asked only at the press (2026-12-25, scour fix 1753), so a payload it answers `null` leaves that press a click. A
  tool's carry canceled by Escape picks nothing on its release, whether or not it had passed its slop.
- 2026-12-25 (scour fix 1753): a `ToolPalette` carry whose tool the palette stops offering before the release, gone
  from the registry, filtered out by `include` or `hide`, not allowed by the mode, or the palette held by its own
  `disabled` or a `Disabled` scope, is canceled as Escape cancels it: nothing drops, the ghost goes, and the release
  picks nothing. Unmounting cancels it too, and every session the press opened, without swallowing a click.
- 2026-12-07 (my call, scour fix 350): the dispatcher asks every action's `enabled` gate for a double-click at its
  press point, where the recognizer classified its target, rather than at its release; a click's gate still gets the
  release. Its run's `world` stays the release, with the press in `press`.
- 2026-12-25 (the ruling's direction, scour fix 1791): the measurement commands act on the measurement the readout
  shows (`shownMeasurement`): a saved one with its ends as shown, so mid-edit Move by and Rotate by use the edited ends.
  While a measure drag draws a new one, Move by, Rotate by, and Delete with no `id` are unavailable rather than acting
  on an older node; Clear all and Deselect still act on the saved measurements. A Delete key mid-draft reaches no
  content delete: the ambient `delete` binds between gestures only.
- 2026-12-25 (the ruling's direction, scour fix 1791): Shift on a measurement end drag holds the end to the step it
  was drawn at, about the other end: the binding's own `angleStep` param, else `Measurements.angleStep`, which
  `useMeasureTool` writes from its `angleStep` and clears when that is undefined, else 15°. The step is read on every
  event of the end drag, as it is when drawing.
- 2026-12-07 (my call, scour fix 346): a pointer pinned to a view that unmounts mid-gesture is routed to the root for
  the rest of that gesture (`createViewResolver`'s `at`), as the dispatcher's `views` option says, rather than hit-tested
  afresh, which sent its release to whatever view lay under it.
- 2026-12-23 (the fixer's call): `withRoleMods` reads a binding's `mod`, and a role's, as the one key it is on this
  platform, Meta on Apple and Ctrl elsewhere. A role moved to the other of the two can be held from the press, and one
  moved to a key the binding names, through `mod` or by itself, leaves that key as the binding has it.
- 2026-12-07 (my call, scour fix 339): a last-operation adjustment whose tuning `keep` throws logs the error and returns
  true, as the edit has landed, rather than letting it escape to the control.
- 2026-12-07 (my call, scour fix 339): the ruling on a last operation's superseded branch asked for an internal way to
  drop it; it is public instead, as the optional `History.dropBranch(id)`, since the keeper drives whatever history the
  scope supplies, the scene's facade included, which an internal hook on the engine would not reach.
- 2026-12-07 (my call, scour fix 342): an actions registry resolves a hold that holds itself through other holds (an
  action replaced by a hold of its own hold) as absent, with a dev warning once per descriptor, rather than throwing.
- 2026-12-07 (my call, scour fix 342): the active-tool context's `hotkeyStack` is frozen and typed `readonly string[]`;
  code that reordered or edited it in place now gets a type error, and a `TypeError` at run time.
- 2026-12-06 (my call, scour fix 313): a drag held by a `dragThresholdPx` whose input carries no client point (a
  programmatic drag with world coordinates alone) starts its action at its first move, since its travel cannot be
  measured; it used to hold the whole drag and never start.
- 2026-12-06 (my call, scour fix 313): `createTraceRing` and `createDispatchTrace` throw a `RangeError` for a limit
  that is not a finite number of zero or more (`NaN`, `Infinity`, a negative), rather than keeping every entry.
- 2026-11-27 (my call, scour fix 17): a press, a wheel or a right-click activates the scope of the innermost surface
  whose dispatcher runs that channel, the one that handles it, and only with none the innermost surface it landed in.
  A press in a nested surface with its pointer channel off now activates the canvas around it, which runs the press.
- 2026-11-27 (my call, scour fix 17): a dialog without `aria-modal` counts as modal only when the hiding is the
  dialog's: the canvas sits in an `inert` or `aria-hidden` element beside one holding the dialog, or, with no canvas,
  everything outside the dialog is hidden (scripts, styles, and `aria-live` regions aside). Any hidden ancestor of the
  canvas counting, as before, blocked keys from non-modal popovers.
  Since 2026-12-23 (scour fix 1144), `aria-hidden="true"` on the canvas itself counts only when everything else outside
  the dialog is hidden too, since an author may hide a canvas for good and describe it elsewhere. `inert` on the canvas
  still counts alone.
- 2026-11-27 (my call, scour fix 17): every window listener of a dispatcher (keydown with `keyboard: true` or `'first'`,
  keyup, blur, paste, and the hover cursor's modifier keys) is on the canvas's own window, so a canvas in an iframe or
  a popout no longer hears the window of the script that mounted it.
- 2026-11-27 (my call, scour of routing interactions): `swallowNextClick` holds its guard until a click, the next
  press or key in the target's window, or 500 ms, rather than to the end of the release's task, so a touch tap's later
  click is still swallowed. A script's `click()` within 500 ms of a drag, with no press or key between, is swallowed too.
- 2026-11-27 (my call, scour fix 10): a tool option held at an infinity its leaf has no endless end for reads as the
  leaf's bound on that side (`max` for `Infinity`), as a finite value past it does, and as its default only when the
  leaf has no bound there. A held `NaN` still reads as the default.
- 2026-11-27 (my call, scour fix 10): `withToolOptionDefault` repairs a caller's starting value as a held value is
  repaired, and warns and keeps the declared default for one the leaf cannot read (a string for a number, `NaN`)
  rather than throwing.
- 2026-11-25 (my call, audit round 89): `trigger`, `preview`, `begin`, menu rows and the last operation hand an action
  only the deps its `requires` names, as its own key binding does, rather than giving an action without `requires`
  the old fixed bag (selection, scene, history, view, activeTool, booleansAdapter) on those paths alone.
- 2026-11-25 (my call, audit round 88): `describeShortcuts` throws for a tool set with the id `other`, which its group
  of tools in no set uses, rather than merging the two or renaming one. An action whose `group` is `other` still lists
  with the ungrouped actions, under the same "Other" heading either would get.
- 2026-12-07 (my call, scour fix 337): `toolOptionsPrefs` throws for a shared enum two tools store differently, one
  with an `encoding` and one without or with another, rather than keeping the first tool's storage and repairing the
  other's stored values away.
- 2026-11-25 (my call, audit round 88): `toolOptionsPrefs` throws for a host's `shared` default that the shared
  option's leaf would repair (a number past every tool's bounds, an enum value no tool lists), as it throws for a kind
  mismatch, rather than repairing the default or keeping it as given.
- 2026-11-27 (my call, audit round scour fix 10): `toolOptionsPrefs` throws for a host `shared` default whose key no
  tool shares, as it throws for one a tool's leaf would repair, rather than dropping it; a host whose tool set varies
  passes only the keys its tools share. A shared number keeps `step`, `scale`, `minAt` and `maxAt` only where every
  tool naming it agrees, takes every tool's `stops`, and is `clearable` (with no default, where a clearing tool
  declares none) when any tool's leaf is.
- 2026-11-25 (my call, audit round 89): `toolOptionsPrefs` throws for a shared option of a kind it cannot widen (a list,
  an object, a map, a union, a color, and the rest past number, enum and string) that two tools declare differently in
  anything but its wording (name, description, default, icon and the like), rather than keeping the first tool's leaf
  and repairing the second tool's values against it.
- 2026-11-27: off a Mac, `browserReservedChord` treats the Windows or Super key with any letter, digit, Space,
  common punctuation, Tab, an arrow, Home, PrintScreen or Pause as reserved, and Shift or Ctrl with it on the
  keys Windows binds, rather than listing only the chords one desktop is known to take: Windows and most Linux
  desktops bind nearly all of them. Win+Alt chords stay free.
- 2026-11-25: `browserReservedChord` lists the chords every major browser binds even where a page can override them:
  Mod+1–9, Alt+Left/Right off a Mac, Cmd+[ and Cmd+] and Cmd+Shift+[ and ] on one, F5, F11, F12, Alt+F4, Ctrl+F4,
  Ctrl+Shift+Esc, Shift+Esc, and Mod+Shift+Delete. editing's reorder keys (Mod+[ and Mod+], as design apps bind them)
  fall in it on a Mac and are left where they are; no reserved-key test covers editing.
- 2026-11-20: `movedIndex` and `isNoopDrop` take a required `length` and clamp the gap and drop indices outside the
  list as `moveItems` does, rather than staying length-free and documenting that they expect an in-range drop.
- 2026-11-20: `captureGesture` settles on a click it holds back for a double click when a key other than
  Escape comes in the window, and leaves that key to the page; Escape still resolves `null`.
- 2026-11-20: A tool with options may not be named `shared` or `shared.<anything>`: `defineTool` and
  `toolOptionsPrefs` throw, since its options would land in the group every tool's shared options are kept in.
  `toolOptionsPrefs` also throws for an option key or shared key with a dot, and for a tool whose options would sit
  inside another tool's option (`path`'s option `brush` beside a tool `path.brush`), rather than escaping either.
- 2026-11-24 (my call, audit round 85): `ToolsApi.disengageHotkey()` with no hold of its own releases nothing,
  where it used to release the top of the hotkey stack; a hold made through another `useTools` is that one's to
  release.
- 2026-11-22: `activatesFocusedControl` (and so `focusedControlOwnsKey`) gives a control only the key that activates
  it: Space alone to a checkbox, radio or switch, Enter alone to a link. A page-level Enter shortcut now fires on a
  focused checkbox, except a native checkbox or radio in a form, where Enter submits the form.
- 2026-11-20: `CONTROL_SELECTOR` names everything `focusedControlOwnsKey` leaves Space and Enter to:
  `summary` and roles `tab`, `option`, `radio`, `menuitemcheckbox` and `menuitemradio` now count as
  controls a host leaves a press to, and the last three also own Space and Enter. A dispatcher surface
  whose children carry those roles takes them with `controls: 'take'`, as the segment sweep does.
- 2026-11-20: `routeToSpec` (and so `bindingSpec`) throws on `hover(*)` rather than reading it as
  `hover(move)`: a `HoverSpec` moves or leaves, never both, so a binding for both is two routes.
- 2026-10-20 (overnight pass): The pointer recognizer measures the double-click window and the
  multitouch tap's hold from a sample's `timeStamp` (the pointer channel passes `e.timeStamp`),
  falling back to handling time when the stamp is missing, 0, or later than the clock (jsdom stamps
  `Date.now()`). Long-press, pan inertia and the stylus readout cap stay on handling time.
- 2026-10-20 (overnight pass): `HoverSpec.held` (`true | 'optional'`, the values `mods` takes;
  `hover ?held` / `hover +held` in a route) keeps reporting a held pointer's moves as hovers marked
  `held`, without claiming them. Leaving the surface is a leave pressed or not; a target-to-target
  leave during a press reaches only a `held` binding. A new dispatcher channel, `channels.hover`,
  attaches hovers without the pointer channel. The loupe aims through `loupe.aim` and
  `loupe.leave`, so `useLoupe` alone no longer aims; it needs `<LoupeGestures>`.
- 2026-10-20 (overnight pass): The bone and weight tools left core with their actions for a new
  `@weasel-js/rig` (`RIG_TOOLS`, `useRigTools`, glyphs `rig:bone` and `rig:weight`), not for
  animator, which core depends on. Core keeps `animation/rig` (`useRigNode`, `bindRig`,
  `skinBinding`) as the runtime binding. Rig declares its two kit settings at their old paths.
  `useRigTools` reads `scene.getSelection()` unless handed one. The rig demo is filed under the rig
  package rather than Animation.
- 2026-10-20 (overnight pass): `selectTool.rotate: false` is decided once, in `resolveFeatures`
  (`selectRotates`): every enabled preset loses its ambient `rotate` bindings and
  `selection.rotation-handle`, while the `rotate` action stays registered. A tool that binds
  `rotate` rotates from the handle, a partial `actions.rotate` merges onto the default, and a
  handle a consumer re-shows with `chromeVisibility` does nothing when dragged and warns nothing.
- 2026-10-19: A tool lives in the package that owns the action it binds, written into CLAUDE.md's
  "What gets its own package". `ToolSet` is the composition unit (`defaultTools`, preset `tools`,
  and `ToolPalette`'s `include` take one); `KIT_TOOL_IDS` is now derived from `KIT_TOOLS`,
  and a shape kind's `family` decides which set names it. draw's `usePathToolsTools` moved into
  path-tools and now also builds spiro and the shape builder.

- 2026-10-11: `useHoverTracking`, `useLassoTool`, `usePenTool`, and `TargetPredicate` changed
  signature; `ContributionsApi.scopedBindings()` is gone; a mode-barred tool stops drawing its
  overlay.
- 2026-10-11: Pen: Enter on one anchor, or a double-click from idle, discards the stub.
- 2026-10-11: The dispatcher's `subscribe` no longer fires for input with no gesture in flight, and
  a throwing `onEnd` is logged, not thrown. `MultiTouchEvent` gained an optional `end`.
- 2026-10-12: Mode eligibility needs every tag allowed. A `<select>` is not a text field. New: a
  `hover` gesture, range selection, and `fixedSeat` in gestures.
- 2026-10-13: Shift snaps a rotate to 15 degrees by default. `multiTouch.rotation` is degrees since
  the gesture began. `ToolBounds` is gone from routing. A marquee or lasso wholly inside a
  stroke-only shape no longer selects it. A `modifierHeld` rule matches on a `<SceneCanvas>` and
  reads modifiers window-wide, a focused text field included.
- 2026-10-07: `gestureViewReader` and `gesturePlaneReader` type their `view`; `FEATURE_ACTION_IDS`
  lost its `pick` and `transform` keys; callback types are bivariant.
- 2026-10-13 (pass 6): One `heldPointers(element)` in `@weasel-js/gestures` answers for the
  dispatcher's hover, `useSurfaceInput`, and `usePointerPublisher`. A move with a secondary or middle
  button held is no longer a `hover`, the `pointer` dep no longer reports a drag that began off the
  canvas, and `PointerInput.heldCount` is gone.
- 2026-10-13 (pass 6): `BehaviorResult.pose` and `BehaviorMoveResult` are gone; `transform` is the
  only way a move behavior moves the drag.
- 2026-10-13 (pass 6): A canvas's `clientToWorld` override reaches its views: `createViewResolver`
  takes `toLocal`, `ViewTarget` carries `world`, and `SurfaceHandle.origin()` is gone.
- 2026-10-13 (pass 6): `HoverSpec.motion: 'leave'`, written `hover(leave)` in a route. Crossing
  between targets is a leave for a binding that targets the first, and a press is not a leave.
- 2026-10-13 (pass 6): Wheel, pinch, and key zoom take `axis: 'both' | 'x' | 'y'`. A `view` prop
  that moves when the runner has written no frame since it last moved cancels a glide.
- 2026-11-20 (the fixer's call): Fit Content (Cmd-Alt-0) holds to `viewport.zoom`'s `axis` as the other zooms do,
  fitting along that axis alone; content with no extent there is centered at the current scale. Cmd+0 still resets both.
- 2026-10-13 (pass 6): A marquee and an enclosing lasso take a node by its drawn outline.
- 2026-10-13 (pass 6): `useTextEdit` and `useSceneTextEdit` take `onStart(id)` and `onEnd(id)`.
- 2026-10-14: A held-key tool (Space for the hand, draw's `o` opacity scrub) engages only between
  gestures; mid-drag, Space repositions the shape being drawn. A Space still held when the drag
  ends does not engage the hand until pressed again. The pencil and text tools take no reposition.
- 2026-10-14: Cmd+D is Transform Again and Duplicate moved to Cmd+Shift+D; with nothing recorded,
  Transform Again duplicates. Nudges and Alt-drag clones are recorded. A resize repeats by
  proportion with no aspect lock or snapping, a rotate about the new selection's center. The
  memory is per scene and undo does not clear it.
- 2026-10-14: Shift on a control handle drag keeps its angle; the handle shrinks onto its anchor
  but does not flip through it. Retract and Symmetric have no default shortcut.
- 2026-10-18: `ModeDefinition.entry.targets` names the routing kinds a `'double-click-target'`
  entry takes (`PATH_EDIT` `['path']`, `TEXT_EDIT` none), and core's
  `createModeTriggersContribution(registry, { enter, canEnter })` binds them: ambient tier, so a tool that binds the
  double-click itself (pen, spiro, slice finishing) now wins where draw's `onDoubleClick` observer
  used to enter path-edit alongside it.
- 2026-10-18: `<SceneCanvas isPointerInteractive>` now gates every point hit, not only the
  `onClick`/`onDoubleClick` observers: a rejected node is left out of the select tool's pick,
  the dispatcher's `kind:` classification, `hitAt` and `nodeAtPoint`, and whatever is beneath it
  answers. A click on a node a mode dims no longer selects it.
- 2026-10-18: Routing entries are handed the node beside its data, and `inferredNodeRouting` (the
  default when `routing` is unset) leads with `groupNodeRouting`, which routes a container as
  `'group'` where it was `'unknown'`. `defaultNodeRouting` stays the shape-kind table; a consumer
  spreads `groupNodeRouting` ahead of it.
- 2026-10-18: A double-click on a grouped member names its outermost group inside the entered
  group, so repeated double-clicks drill in a group at a time. Only a node routed `'group'` is
  named, so a container routed otherwise is passed over; the `onDoubleClick` observer still reports
  the node hit, not the group named.
- 2026-10-23: While a group is entered, only what is inside it is reachable, in every
  `<SceneCanvas>` whether or not the consumer dims the rest: presses, marquee, lasso and Select
  All pass over everything else, and over the entered group itself, whose empty box is empty
  canvas. Under the select tool a press outside the group's box, with any modifiers, leaves every
  group the box does not hold (`group.leave.press`) and selects nothing; a double-click there
  leaves on its first press, and its second reaches the node under it. Under any other tool the
  press is the tool's: a Rect drag outside the group draws into it. Double-click entry and Escape
  work under every tool. What is drawn or pasted lands in the entered group, unless a symmetry
  group is active, which takes it first. The frame's color is the `--wzl-entered-group`
  token.
- 2026-12-24 (the ruling's direction, scour fix 1676): `wallpaperGroupOf` names a wallpaper by its fields, so a
  picked group whose cell, glide, or lattice is edited afterwards reads as no group (the symmetry lab shows Custom)
  rather than keeping the name it was picked under.
- 2026-12-24 (the ruling's direction, scour fix 1676): a symmetry controller's active group and whether new
  shapes go into it are two settings. `setDrawsInto(false)` sends shapes where the canvas would put them with no
  symmetry, an entered group included, while the active group's guide and handles still show. The other reading,
  one `setActive(null)` that both stops drawing in and hides the guide, is what `useSymmetrySession` still does
  when the session turns off.
- 2026-10-18: Whether a single click on a grouped member selects the group is still open. A single
  click is unchanged and picks the member.
- 2026-10-18: Create Outlines moved from Mod+Shift+O to Mod+Enter
  and Average Anchors from Mod+Alt+J to Mod+Alt+Shift+J, off chords Chrome takes first.
- 2026-10-19: Bridge and Bridge anchors moved from Mod+Shift+J, Firefox's Browser Console, to
  Alt+J, beside the Alt-letter anchor selections.
- 2026-10-19 (pass 7): A carry's moves are walked, while nothing is in flight, only for `carry`
  bindings with a `target`: an untargeted ongoing binding is still asked once, as the carry comes
  over, and one whose `enabled` refused that point does not start later where it would accept.
  Asking every binding on every move would re-run a declining `start` per move.

- 2026-10-19 (pass 7): `GroupTransform` is only the translate: its `scale` and `rotate` arms are
  gone, since nothing produced them and resize and rotate behaviors answer bounds and angles of
  their own, which a pivot scale cannot fully say.

- 2026-10-26/27 (agent batches 2–10): Alt+P opens the Pathfinder keymap, with U/I/M/X/D/C/T/R inside it.

- 2026-11-10 (property tests): `findConflicts` compares bindings phase by phase at the dispatcher's
  specificity: one of either phase meets an `initial` or `engaged` one of the same rank, and two of
  different ranks never tie. The separator `mergeMenuDefs` puts between contributions takes the next
  free `~sep<n>` key rather than overwriting a child that holds it.
- Ruled 2026-11-10: two owners' bindings that tie only while one owner is engaged and the other idle
  (`&:engaged` against `&:initial`) conflict, and `findConflicts` reports them.
- Ruled 2026-11-10: key bindings whose `code`s overlap fire on one keystroke whatever their `key`s, and
  `findConflicts` reports them.
- Ruled 2026-11-10: anything one keystroke can fire twice is a conflict. A chord typing no Latin
  character matches by its code's letter or digit, so `findConflicts` reports a modified `key: 'a'`
  binding against one naming `code: 'KeyA'` (and `Digit*` likewise) wherever both take a chord.
- 2026-11-11 (my call, kernel3d second property pass): a camera drag reads a host that answered with its own
  write at once as caught up, so any other camera the dep answers with at the next move is another writer's and
  the drag rebases onto it, even one it saw before (a `home` returning one camera object, pressed mid-drag). A host
  that lands its writes on its next render is still read by what it answers: a camera it showed at the previous move,
  or one the drag wrote that it has not shown yet, is taken for its lag.
- 2026-12-23 (the fixer's call): `createCameraDep` compares cameras by value and keeps every write its viewport has yet
  to show, so a host answering with copies, or showing an earlier write while a later one is pending, keeps
  accumulating. A camera equal to neither the one shown when they began nor one of them is another writer's.
- Open (kernel3d second property pass, 2026-11-11): such a lagging host cannot be told apart from another writer
  setting that same camera again; the drag then moves on from where it was and undoes the write.
- 2026-12-23 (the fixer's call, scour fix 1143): kernel3d compares cameras by value, not by object, so a dep may hand
  out copies. On a lagging host, another writer's camera equal to one the drag wrote and has not seen land, or to the
  one shown at the previous move, now reads as lag even where it is a different object.
- 2026-12-23 (the fixer's call, scour fix 1143): a 3D snap lets go of a target that would carry its probe past the
  camera's far plane, where nothing is drawn. A required target still holds, whatever the camera clips.
- 2026-11-11 (my call, kernel3d second property pass): `orbitBy`, `dollyBy`, `panBy`, and `dollyToward` return the
  camera as it was for an input that is `NaN` or would carry its target, angles, or distance past the double range.
  An infinite or zero dolly factor still reaches the distance limits, as before.
- 2026-11-27 (my call, canvas scour fix 12): a tool whose static cursor spec `resolveCursor` rejects is logged once,
  as a `cursor()` that throws is, and shows no cursor of its own; the canvas renders on rather than throwing.
- 2026-11-29 (my call, scour fix 47): `heldKeySpec` (and so `buildToolOffhandBindings`) throws on a key list mixing
  modifier and other keys (`['Shift', 'k']`). One spec has one modifier rule, and the modifier key's any-mods rule let
  Cmd or Ctrl with the letter engage the binding and block the browser's chord; each kind needs its own spec.

## Snapping

- 2026-10-20 (overnight pass): `SnapBegin` and `SnapCollect` take `parent`, the container a subject
  not yet in the scene lands in; insert and click-to-place pass it, worked out by `insertParent`,
  the container check the insert dep already used (a leaf or missing `insertInto` passes none).
  `gridSnapSource` reads scope from `ids`, else `parent`, else the root. kernel3d passes `parent`
  through, unlike `sources`.
The snap pipeline ([snapping.md](./snapping.md)) landed on 2026-10-18 with these calls in it.

- 2026-10-18: Every `<SceneCanvas>` snaps point gestures (pen and spiro clicks, pen handles, anchor
  drags, line and box insert, click-place, measure ends, the symmetry center) to other nodes'
  anchors, through a default `'path-snap'` source; move, resize and rotate do not get it.
  `snap.omit: ['path-snap']` turns it off.
- 2026-10-18: A rotate snaps to quarter turns and to other nodes' angles without Shift; Shift adds
  the 15° steps. Near the pivot its reach is capped at 30°. `rotate: { behaviors: [] }` no longer
  turns rotation snapping off; `snap.omit: ['rotation']` does.
- 2026-10-18: Shift on a move locks it to the horizontal, vertical or 45° line through the press,
  and Shift on an anchor drag does the same (both new).
- 2026-10-18: Shift on a line insert, a measurement or a pen handle puts the end at the pointer's
  nearest point on the stepped line through the start, rather than keeping the drag's length, and
  that line meets snap targets.
- 2026-10-18: Ctrl suspends snapping on every snapping gesture, a pen drag and an anchor drag
  included; a handle drag keeps Ctrl as its length lock.
- 2026-10-18: One reach, `targets.snapPx`, default 8, replaces `targets.guideSnapPx` (6) and
  `targets.penAnchorSnapPx` (8): guides and alignment now reach 2px further.
- 2026-10-18: A grid is a fallback: alignment or any other target in reach wins its axis, where
  alignment used to add its delta on top of the grid's. A point target beats a line.
- 2026-10-18: An anchor drag meets every point-gesture source, a grid included, and a pen anchor
  joins an open end within `targets.penCloseHitPx` before any snap.
- 2026-10-18: Alignment and equal spacing measure siblings by their drawn box, stroke included, as
  the dragged subject already was.
- 2026-10-18: A measurement end drag keeps its offset from the press, and no longer snaps to its own
  measurement's ends.
- 2026-10-18: A move's behaviors run on the snapped delta and their translate stands, so a
  container's slot preview wins over a snap target in reach.
- 2026-10-18: The symmetry axis knob and a repeat's step handle turn through a `rotate` session:
  they snap to quarter turns and other nodes' angles without Shift (new), Shift keeps the 15°
  steps, Ctrl suspends, and the angle readout draws. With no `snap` dep they do not snap at all,
  Shift included.
- 2026-10-18: Where a move's `geometry` probe sits, the subject's own geometry nearest the press,
  is looked for within the canvas's reach (`targets.snapPx` or `snap.reachPx`), not a fixed 8px.
- 2026-10-18: Snap ties break by source order, then by the order a source yields its targets. A
  point target on the gesture's own `origin` is never offered.
- 2026-10-18: The snap session factory is test-only (`createSnapSession2dForTests` in
  `@weasel-js/core/test-seams`); a host without `<SceneCanvas>` builds its own session from
  `gatherSnapCandidates` and `resolvedSnapMarks`.
- 2026-10-18: The debug overlay's `snap` feature draws every candidate the resolver weighed each
  frame, the ones the result meets filled.
- 2026-10-18: `matchAlignment` and `MOVE_ANCHORS` are removed with the alignment behaviors;
  `matchSpacing` and `measureGaps` stay, built from the same offers as `spacingSnapSource`.
- 2026-10-18: `<SceneCanvas snap={{ originProjection }}>` is new, the one place a pose that is
  neither a rect nor a `Path` says where its origin probe is (it was `gridSnapStrategy`'s `origin`).
- 2026-10-18: kernel3d's `translate` puts its plane at `up · position`, and its insert builds the
  footprint from the two drag ends cast onto the ground.
- 2026-10-18: The site demo `point-snap` is renamed `resize-snap`; links to the old id break.
- 2026-10-19 (pass 7): `resolveSnap`'s `members` is the smallest set that pins the move: a member
  the others already imply (a line taken before a point on it) is dropped, and so cannot decide a
  tie on its order. It still shows in `satisfied`.
- 2026-11-10 (property tests): `resolveSnap` measures a target's reach where the targets alone put the
  probe, so a fallback snapping another axis (a grid line across a guide) never carries a target in
  reach out of it; before, the grid could take both axes from a guide in reach.
- 2026-11-10 (property tests): `measureGaps` measures a box's gap to every box tied for nearest on its
  right, rather than to whichever came first.
- Ruled 2026-11-10: after `matchSpacing` snaps both axes, each axis's spacing is checked again where
  the box ended up, and a snap whose gap the box no longer has is dropped with its marks; a marked gap
  is always one the box has.
- Ruled 2026-11-10: no equal-spacing placement is offered across a gap another box blocks, a sibling
  the box overlaps included.
- 2026-12-23 (the fixer's call): an equal-spacing placement never runs a box into a sibling it stood clear of, and in
  the row of its new gap never goes deeper into one it already overlapped. Elsewhere an overlap may deepen, as where a
  box spaced from one sibling lies over another in lower rows (D19).
- 2026-11-11 (my call, kernel3d second property pass): kernel3d's `groundGridSource` offers no line along an axis
  whose line index (the probe's coordinate over the step) is past a safe integer, as guides' `linesIn` lists none
  there: lines a step apart are one number, or none is finite.
- 2026-11-11 (my call, guides second property pass): `roundToCell` leaves a value as it was on a cell size that is not
  a positive finite number, the rule a grid pitch already follows (such a pitch gives an axis no lines). Before, a
  zero, `NaN`, or infinite cell sent every value to 0, and a negative one rounded on its size, ties the other way.
- 2026-11-11 (my call, guides second property pass): `gridSlots` rounds `cols` and `rows` down, and a grid of
  under one column, or of columns that are not finite, has no slots, so `slots` refuses every child; rows under one, or
  not finite, are the default 1. A negative column count placed slots outside the container, and zero or `NaN`
  placed them at `NaN`.
- 2026-12-23 (the fixer's call): under a perspective camera, a set of snap targets that leaves the move some freedom
  lands where the squares of its probes' screen moves add up to least, since no one probe's view of the plane is the
  others'. Points the view draws as one are told apart by world distance.
- 2026-12-23 (the fixer's call): a Shift-held move is kept at the point of its line nearest the pointer on screen, in
  3D and in a 2D view scaled apart, with Ctrl held or not. A session gathered around the point nearest in world units.
- 2026-11-21 (the fixer's call): `SnapCollect.include` is removed. No session set it and only `pathSnapSource`
  read it; making it real would have every source (guides, rotation, measure, kernel3d's) honor an allow-list.
- Open, 2026-11-11 (guides second property pass): snapping a point already snapped can move it again, because reach
  is a disc about the pointer, not about where it lands. A pointer whose two axes are each in reach of a guide but
  whose crossing is not snaps one axis; snapped again from there, the other comes in reach and snaps too. A grid
  fallback can carry a pointer into a guide's reach on its own axis (a guide 18.06 out of 18, the grid moving the
  point 0.125 toward it), and the second snap takes the guide. An axis that comes in reach this way can also carry a
  box off the equal gap its other axis snapped to, so that axis moves too. Otherwise an axis a snap took stays
  (property tested); whether a snap should be a fixed point everywhere, reach measured from the landing, is undecided.
- Open, 2026-11-11 (guides second property pass): the alignment and spacing tolerances are world lengths, not
  relative ones: lines within 0.001 merge, and gaps or overlaps under 1e-6 count as none. A scene snaps alike moved
  anywhere and scaled by 1/4 to 8 (property tested), but drawn at a millionth of its size its lines merge and its
  gaps vanish. Whether they should scale with the boxes, or the view, is undecided.

- 2026-12-25 (the fixer's call): a level 3D drag, by `translate` and a snap session alike, is cast from where the
  middle of the node's world box draws once moved along `up` to the node's height, so it is measured at the node's own
  depth however tall the box is. A box with no middle, or one that does not project, is cast from the node's position.
- 2026-12-25 (the fixer's call): the box a 3D move snaps by, and its axis handles stand at the middle of, is decided per
  axis by the members bounded along it. Where none is, it takes the finite ends there are, and with none of those the
  lead's position, so a floor selected with a cube leaves the cube's own sides to snap by.
- 2026-12-23 (the fixer's call): a 3D snap's landing stays on the gesture's plane or line by moving the axes no
  target pins. Where a target pins every axis, or the plane or line runs so nearly across the free ones that they
  would move more than ten times the gap, the target's own coordinates win, and the landing may stand off the
  plane by the resolver's tolerance (1e-6).

## Scene, move, and history

- 2026-12-24 (the ruling's direction, scour fix 1682): a child a layout's `arrive`, `depart`, or `fit` leaves out of
  its `poses` keeps its world pose when the result resizes or moves the container, so its stored pose is rebased into
  the container's new frame. Keeping its stored local pose, and letting the frame change carry it, was the alternative.
- 2026-12-24 (the ruling's direction, scour fix 1471): a journal handed out by an editing session that has turned
  read-only throws from `applyOps`, `recordEntry`, `dropRedo`, and `beginJournal`, and has nothing to undo or redo.
  Committing, canceling, and suspending it still work. Leaving it fully writable until closed was how it had been.
- 2026-12-24 (the ruling's direction, scour fix 1471): a node function or layout the registry does not hold is saved in
  an undo entry as `null` where its key would be. Read back from JSON, the step still runs, leaves the field off, and
  warns. Making the entry unresolvable, so a strict restore throws, was the alternative.

- 2026-12-26 (the ruling's direction, scour fix 2017, `history_1` D38): an open journal's edits saved in write order are
  stamped with the time of their last edit in that stretch, held between the stamps of the entries saved around them,
  rather than with the time of the save. The fixer's call beside it: an entry saved below an older one (another
  journal's commit, whose edits came first) is saved with that one's stamp, since `depthAt` needs stamps that never
  decrease. Keeping its commit time, and letting a restored history seek wrongly, was the alternative.
- 2026-12-26 (the ruling's direction, scour fix 2017, `history_1` D42): open journals whose writes alternate are saved
  in the order they wrote too. With none of the history's own writes after the first of them, the redo stack goes as a
  push would take it, kept as a branch where the history branches, rather than being left out.
- 2026-12-26 (the ruling's direction, scour fix 2017, `history_1` D54): a session discard takes back every write made
  since the session began, through a journal opened before it too, and throws while such a journal is still open with
  one. Once that journal has closed, its edits from before the session go on the undo stack as one entry under the
  label it was opened with. The fixer's calls beside it: that entry goes over the ones held at the start, stamped with
  the time of the discard, and retires the redo stack as a push does; it is not put back when the host cleared or
  restored the history after the journal closed. Refusing to begin a session with a journal open was the alternative.
- 2026-12-26 (the ruling's direction, scour fix 2017, `history_1` D56): a journal's commit, and a save with it open,
  records what a push or an undo that threw left in the document, even where the journal holds no entry.
- 2026-12-26 (the fixer's call, scour fix 2017, `history_1` D41): `commitJournalsWithin` throws for a suspended journal
  with one open inside it. Resuming the suspended journal itself, when nothing else is active, was the alternative.
- 2026-12-26 (the ruling's direction, scour fix 2017, `history_1` D55): a cancel that took back only writes no entry held
  reports the ops on its `'goto'` step's top-level `applied`, listing no entry. Giving them an entry id no observer had
  seen was the alternative.
- 2026-12-26 (the ruling's direction, scour fix 1917, `history_1` D26 D29): `Journal.cancel` restores the selection the
  journal opened under, which its committed entry would restore, rather than the selection from before the first edit
  still on its stacks; the two differ when the user reselected in between. A cancel with nothing to take back leaves the
  selection alone.
- 2026-12-26 (the ruling's direction, scour fix 1917, `history_2` D21): when a cancel or a session's discard throws,
  what it took back is made again exactly in reverse, op by op: an op that moved is made again as logged, and an op
  that reported a no-op on the take-back runs that same take-back op again at its place, since it found the state
  already holding what it writes. Replaying every write as logged overwrote a value the host had set back; replaying
  only the moved runs was the rejected alternative, which ends on the wrong value when a take-back that changed
  nothing sits between writes that did.
- 2026-12-26 (the ruling's direction, scour fix 1917, `history_1` D32): `History.serialize` saves in the order writes
  were made once the history wrote after an open journal did: its entries keep their ids, a journal that wrote on both
  sides of one of its writes becomes an entry per stretch, an undo or redo across a journal's edits is saved as the
  write it was, and the redo stack is left out. The live `Journal.commit` still records one entry on top, as
  `resumeJournal` leaves staleness to the caller. Saving each journal as its commit would, on top, was the
  alternative; undoing the reloaded history then passed through states the document never held. A base history
  keeps the log this reads from its first journal or session until none is open.
- 2026-12-23 (the fixer's call, scour fix 1179): `Journal.cancel` is all or nothing. When an op, or writing the
  selection, throws partway, the edits already taken back are made again, the journal stays active, suspended journals
  inside it stay suspended, and the throw propagates. A second throw while making the edits again is logged, and the
  rest are still made. It had left a suspended journal inside it resumed.
- 2026-12-23 (the fixer's call, scour fix 1179), corrected 2026-12-26 (the ruling's direction, scour fix 1917,
  `history_1` D31): an observer of a journal hears its cancel once every journal has closed, as one `'goto'` step per
  stretch of consecutive writes of that journal the cancel took back, in the order they were taken back, whose
  `applied` is what was applied. Without interleaving that is one step per journal. One step per journal holding what
  undoing its entries would apply was the first call; with a child's and the outer journal's edits interleaved, an
  observer replaying it ended on the wrong value.
- 2026-11-25 (my call, audit round 89, history lane): `History.restore` refuses a snapshot naming a negative id, floor,
  fork point or `nextEntryId` as malformed, since a history counting up from one could reach the floor's id 0. Lifting
  the counter above 0 on restore and keeping the negative ids was the alternative.
- 2026-11-25 (my call, audit round 88, history lane): `History.restore` refuses a snapshot naming an id, floor, fork
  point or `nextEntryId` beyond ±2^52 as malformed, leaving 2^52 entries before the counter passes `MAX_SAFE_INTEGER`.
  Rejected: throwing at the push that runs out, after its ops have applied.
- 2026-11-11 (my call, audit round 16, history lane): `scene.jumpToHistoryIndex` (draw's History panel) does nothing
  and returns false while a journal is open, where it walked the scene stack beneath the journal's applied edits.
  Rejected: committing the journal first, which would end the user's mode from a click on the panel.
- 2026-11-11 (my call, audit round 15, scene lane): `sceneToAdapter(scene)` and `useSceneAdapter(scene)` given no
  `selection` read and write the scene's own selection, where they answered `[]` and dropped writes. The boolean,
  outline and shape-builder actions read `adapter.getSelection()` and acted on nothing through such an adapter.
- 2026-11-11 (my call, core actions second property pass): a drag's pointer that is no finite number lands nowhere,
  as routing's sweep and kernel3d's camera already had it. Every drag `inPlane` wraps, the marquee, and the lasso
  decline a press at such a point; move, resize, rotate, clone, insert, the marquee, and the lasso skip such a move
  and go on from the last frame that landed, and the transform drags skip a move whose poses would leave the double
  range the same way. Rejected: dropping such points in the dispatcher, which every package's drags would then rely
  on without any of them checking.
- 2026-11-11 (my call, same pass): a resize that would rewrite a locked node, as a group's resize rewrites its
  members, does not start, after the 2026-11-09 ruling for commands; the press goes on to the next binding. Rejected:
  resizing the members around the locked one, which move and rotate do not do either (they carry it with the group).
- 2026-11-20 (my call, audit round 47): a resize whose constraint's `onEnd` commits ops of its own in place of the
  box leaves Transform Again with nothing recorded, so Cmd+D duplicates: what landed is the constraint's, which no
  box in units repeats. Rejected: recording the box the pointer asked for, which repeats a scale the user never got,
  and keeping the transform before it, which repeats one made on something else. Move and rotate still record their
  drag in that case.
- 2026-11-11 (my call, same pass): Nudge, Flip, Group, Align, and Distribute are disabled with `NotApplicable` where
  they would write a pose past the double range or, for Nudge, move nothing; Group also where its members are on more
  than one layer, where it used to be enabled and do nothing.
- Open (core actions second property pass, 2026-11-11): within a few doublings of the double range's edge, Duplicate
  of a node in a turned group writes `NaN`, since the copy's frame inverse overflows, and other immediate actions may
  overflow the same way. Whether the scene should keep poses inside a margin of the range, or each action refuse what
  it cannot write. The stateful property in `dragActions.pbt.test.ts` skips immediate actions once a coordinate is
  past 1e300.
- Open (same pass): a resize of members of a group scaled below about 1e-12 remaps their boxes in world, where they have
  no precision left, so where the group sits decides the result: two members of a group scaled 1e-200, resized by one
  unit, land 1e14 apart for the group moved 3 units. Whether resize should remap in the members' own frame.
  `dragLaws.pbt.test.ts` leaves such resizes out of its translation law.
- Ruled 2026-11-10 (my call, overnight sweep): geom's `tagTypedArrays` and `typedArrayReplacer` escape a plain object
  `reviveTypedArrays` would read as a tagged typed array or a wrapper by writing it inside a `{ "__raw": … }` wrapper,
  the one the editor's snapshots use, since a writer must not write what its reader misreads. The cost: an older
  file holding a plain object whose only key is `__raw` now reads as what that key holds. headless's `sceneToWire`
  reads a snapshot back before tagging it, so one already tagged is still taken as tagged.
- Ruled 2026-11-10 (my call, overnight sweep): the editor's `serializeReplacer` writes a value of the document's
  that `reviveTypedArrays` would take for something it wrote (a plain object shaped like a tagged typed array, plain
  numbers under `commands` or `coords` as an older save's path wrote them, or a `{ "__raw": … }` object) inside a
  `{ "__raw": … }` wrapper, which the reader takes off and reads nothing into. Those had come back as typed arrays.
- Ruled 2026-11-10 (my call, overnight sweep): a save whose node is not an object, or has no string `id` or
  `layer`, or (from version 2) a `kind` other than `mark` or `group`, is refused by `specsFromSerialized` with an
  error naming the node; `loadScene` refuses `systemLayers` that are not a list of layers with string ids, and
  the editor's `adoptSnapshotPages` a `core:pages` value that is not a `PagesDoc`. Each had failed with a
  `TypeError`. A pose's shape is still not checked: it is the app's pose descriptor's to read.
- 2026-11-11 (my call, editor second property pass): the editor's `docFromSnapshot` and `nodeSpecsFromSnapshot`
  read a copy of the snapshot they are handed and leave it as it was, so the same parsed snapshot reads the same
  every time; `revive` is handed a copy of each node's data. Document values are now revived as node data is.
- Open (editor second property pass, 2026-11-11): `usePages`' `goTo` on a page narrower than the view is wide, beside
  a wider one, leaves `current` naming the wider page, which shows more of its area once the narrow one is fitted:
  pages 100 × 1000 and 1000 × 1000 in a 1000 × 1000 workspace, `goTo('a')` reads back `current: 'b'`, and `add` and
  `step` then work from `b`. Whether `current` should follow the last page gone to until the view moves.
- 2026-10-20 (overnight pass): The document stores every pose in world units; a container's unit
  scope converts only for display, entry and snapping. Grid snapping (`gridSnapSource({ scopes })`)
  and length fields (`measure: 'length'`, `prefLeafInUnitScopes`, `SelectionPanel`'s `units`) use the
  scope every subject node shares. Inside a scope a bare `spacing` counts that scope's base units;
  the grid's origin stays in world space. Only box position, size and text padding are lengths.
  The drawn grid and an insert gesture's snap still use the root scope (filed under Units).
- 2026-10-20 (overnight pass): A transform preview carries pose once, in the scene's overrides:
  `move`, `resize`, and `rotate` handles drop `previewPose` (read `effectivePose(scene, node)`), the
  ghost resolves through `effectivePose`, and selection chrome boxes an in-flight id at its effective
  pose (`useInFlightBounds`). `PoseOverride` gained no `data`; `previewData` stays on the handle. A
  transform follower that previews a node away from its own pose publishes that pose as an
  override; one answering the node's own pose pins nothing, so a derived edge keeps deriving.
  Amended 2026-12-25 (scour 1746): `TransformPreviewNode.pose` is optional, absent meaning the
  follower changes only data. A pose given for a node the frame or an earlier follower poses pins
  it, the stored one included, so a follower restoring a dragged node previews the restore.
- 2026-10-20 (overnight pass): A node's kind has one classifier, the routing kind (`routeKind`, new
  in core; `NodeRouting.classify` calls it). The kind published with the selection is the routing
  kind, so the command palette says "2 paths selected"; a node the table calls `'unknown'`
  publishes none, and `describeKind` still overrides. `SelectionPanel` classifies through
  `routeKind`, passes the node, and has no container case of its own, so a panel given a table
  without the group entry shows a container as `'unknown'`.
- 2026-10-20 (overnight pass): `moveNodes(deps, ids, delta, label)` and `moveNodesOps` in core
  move ids the way a drag commits them, and the move action, nudge, Transform Again, and the
  measure tool's Move By share its op builder. The delta is in gesture coordinates and the
  `poseDescriptor` dep maps it, so it is not 2D-only. A zero delta commits nothing (nudge used to
  write identity ops). `ingest` and paste now declare `poseDescriptor`, `geometryProjection`, and
  `transformFollowers`. A dropped stencil's undo entry reads "Drop".
- 2026-10-11: A node with `derivePose` and a `dependsOn` list hands a drag to its dependencies,
  engine-wide. A `momentum` coast is pose overrides until it rests (`MoveAdapter` gained
  `previewPoses`), and an undo mid-coast stops it only if it moves that node. `Scene` gained a
  required `mintId`, and ids lost their `paste-`/`pn-`/`kit-` prefixes. Paste drops a derived node
  whose function is unregistered.
- 2026-10-11: A broken undo entry throws every time and stays on the stack. `loadState` throws
  inside `batch` or `untracked`.
- 2026-10-12: A removal deselects its nodes. A replayed op whose node is gone is skipped. An
  adapter whose layer list changes must implement `subscribeLayers`. `/clone` exports types only.
  New layouts: `slots`, `pack`, `quadtree`, and `createPerContainerStrategy`.
- 2026-10-13: `TargetTransform` is `{ identity, toWorld, toLocal }` and `annulusSemiAxes` takes
  one, so chrome follows a pose's `transform`. A pre-built `{ layer }` in `<SceneCanvas layers>`
  paints.
- 2026-10-13 (pass 6): Every adapter carries the tree: `getNode`, `getParent`, and `getChildren`
  are required on `MoveAdapter`, `InsertAdapter`, `BooleansAdapter`, and `CreateOutlinesAdapter`,
  `AlignAdapter` and `DistributeAdapter` need `getParent`, and `OrderedAdapter`'s methods are
  required. `BooleansAdapter.getZOrder` is gone. An op applied to an object without the tree
  methods throws where it used to skip.
- 2026-10-13 (pass 6): A duplicate or clone re-points each `dependsOn` id that was copied. A derived node whose
  sources are not all copied is stored plain at the pose or path it shows, offset, and follows nothing (Mike,
  2026-12-25).
- 2026-10-13 (pass 6): `<SceneCanvas layouts>` and `sceneToAdapter({ layouts })` are gone, with
  `useLayoutArrivals`, `layoutArrivalHandler`, `LayoutSource`, and `LayoutArrivalOptions`: a
  container's layout is the one its node declares. `useLayoutDepSource` is `(scene, reflow?)`;
  the drop-target mode became `move`'s `layoutDropTarget` param (2026-11-19).
- 2026-10-13 (pass 6): A container's `transform` composes into its children under
  `composeRigidPose`, and a group resize writes a turned leaf's shear to its `transform`. The
  default node properties show a pose's `transform` as a Skew switch that can only clear it.
- 2026-10-13 (pass 6): A scene slot's `toPose` is handed the node at its effective pose, and a
  dependency's `path` in a scene that composes frames answers a pose override's path.
- 2026-10-13 (pass 6): Pages are rects in one world space over one scene, in core: `layoutPages`,
  `pageAt`, `pageOfBounds`, `pagesBounds`, `adjacentPage`, `createPagesLayer`, and `fitViewToPage`. An
  object is on the page it overlaps most.
- 2026-10-13 (pass 6): A slider drag in `SelectionPanel` is one undo step: moves are written
  through `scene.untracked`, and letting go records one batch. `LeafContext` gains
  `drafts`.
- 2026-10-13 (pass 6): `overChildren`, `isOverChildren`, and `splitOverChildren` are new core
  exports; a container's `data.label` draws over its children through them.
- 2026-10-13 (pass 6): `SceneCanvasApi.ingest` works from first render.
- 2026-10-19 (pass 7): The symmetry guide's angle knob moves out past the farthest corner of the
  group's contents, plus twice its hit radius, when they reach past `knobDistancePx`. With a large
  group that can put it off screen; nothing clamps it to the canvas.
- 2026-10-19 (pass 7): A canvas's `poseDescriptor` stays on the canvas rather than moving into
  `useScene` beside `layoutFrame`. They measure different things: `layoutFrame` measures a
  container in the scene's own coordinates so a layout can run with no view, while a descriptor
  measures for a view. `Kernel3dDemo` builds its descriptor from the scene and the camera, so it
  answers with a projected screen rectangle that no scene could own. A 2D scene whose poses are not
  rects still states both.

- 2026-11-09 (ruled by the maintainer through weasel-8f): Ungroup, Delete, and Cut are disabled, with
  `ActionDisabledReason.Locked` ("Contains a locked item"), while any node they would move, rewrite, or
  remove is locked, and their `run` reads the same answer.
- 2026-11-09 (ruled by the maintainer through weasel-8f): Ungroup never deletes anything through a dissolved
  group's dependents. It removes the dissolved group from every dependent's `dependsOn`, as undoable
  `setDependsOn` ops in the same batch, whether or not the dependent holds a freed child. A node elsewhere
  that derives from the group now survives too, where before it was deleted.

- 2026-11-10 (ruled by the maintainer through weasel-8f): An edit action that would change nothing is
  disabled with `ActionDisabledReason.NotApplicable`, and its `enabled` asks the same question its `run`
  answers. So `deleteAnchors` is off where the path refuses the delete (a two-anchor line keeps its two),
  `constrainAnchors` where the selection makes no constraint of its kind, `unconstrainAnchors` where there
  is none to remove, `setFillets` without a shape or radius or with the corners' own, and `nudgeAnchors`
  and `reversePath` where the selection names no anchor of the path (as an undo that shortened the path
  can leave it). A selection command stays enabled when its result is the selection already held.
- 2026-11-10 (property tests): Align, Distribute, Flip, and the reorder commands follow the ruling above:
  `NotApplicable` where they would change nothing, through the same plan their `run` commits.
- 2026-11-20 (the fixer's call): the paint actions (`setFill`, `setStroke`, their opacity actions, `setStrokeWidth`
  and `setVertexColor`) are ongoing, and their params usually arrive with the drag's moves rather than with the
  binding, so their `enabled` cannot answer from params: a picker drag bound with the current color would be
  declined before its first move. They are `NotApplicable` only where no operand holds anything they could ever
  write, which today is `setVertexColor` with no selected node carrying `vertexColors`. A run that would write
  what each node already wears stays enabled and commits no undo entry.
- 2026-11-22 (the fixer's call, audit round 71): a fill or stroke set to None, `null` or a record with no `paint`,
  stays None under `setFillOpacity`, `setStrokeOpacity`, and `setStrokeWidth`, which change only the alpha or width
  and never add a paint. Only a node with no fill or stroke at all takes the kit default from them.
- 2026-11-22 (the fixer's call, audit round 70): a paint action is disabled with `Locked` while any node it would
  paint, named by `ids` or selected, is locked, and its run writes nothing, after the 2026-11-09 ruling for Ungroup,
  Delete, and Cut. It does not paint the unlocked nodes and skip the locked ones.
- 2026-11-22 (the fixer's call, audit round 74): the quantize pass leaves a locked node's stored pose and data as
  they are, as diagram's passes leave a locked connector's route: a grid change snaps every other node and no longer
  throws, and a write made inside `scene.unlocked` is not snapped either. The node snaps on its next edit once unlocked.
  Constructing or loading a document leaves a locked node as saved too, locked by its own flag, an ancestor's, or its
  layer's, so a save and reload after a grid change keeps it where it was (2026-12-24, core.core.scene.pathEffects D5).
- 2026-11-22 (the fixer's call, audit round 70): Group is disabled with `Locked` while a member, the container it
  would land in, or a node it would move as a follower is locked, as Ungroup is. It used to throw from the scene.
- Ruled 2026-11-10 (my call, overnight sweep): a reorder that would shift a locked node's place in the stack
  is disabled with `Locked`, after the 2026-11-09 ruling (a node it would move is locked). It used to throw
  from the scene partway through.
- Ruled 2026-11-10 (my call, overnight sweep): Align and Distribute take a move within rounding of where a box
  already is (1e-9 of the coordinates' magnitude) as no move, so a second run is disabled rather than
  recording an invisible step.
- Ruled 2026-11-10 (my call, overnight sweep): Distribute by centers orders the boxes, and picks its two fixed
  ends, by center rather than by leading edge, so the outermost centers stay and a second run does nothing.
- Ruled 2026-11-10 (my call, overnight sweep): a duplicate or clone of a locked node is locked: the copy goes in
  unlocked, its children under it, and the lock last, in the same batch. A writer never drops data.
- Open (2026-11-10, property tests): Distribute by gaps over boxes that overlap past fitting between its ends
  leaves negative gaps, takes the boxes starting first and last as its ends though another may reach further,
  and can reorder them, so a second run moves them again.
- Ruled 2026-11-10 (my call, overnight sweep): `addPage` (and `addTemplatePage`, which hands its index on) holds an
  `index` past either end of the page order to that end, as `movePage` already did, rather than reading a negative
  one from the end as `splice` does: one rule for an index into the page order.
- Ruled 2026-11-10 (my call, overnight sweep): Snip and the Girth tool's `girth.clear`, click commands, are
  enabled outright by a click's point, as Reach is, so the tool keeps the click and the run decides; with
  no click, `enabled` asks whether the press in their params reaches a piece to cut or a set width point to clear, and
  answers `NotApplicable` otherwise. Before, both were always enabled.
- Ruled 2026-11-10 (my call, overnight sweep): `reachToMeet` takes an end on a stroke within the float32 rounding of
  both paths' stored coordinates as already meeting it, so a second Reach is disabled rather than recording
  an invisible step, after the Align ruling above.
- 2026-12-23 (my call, scour fix 1153): an end lying along a straight stroke meets it once, where it leaves: reaching on
  along that stroke, and along a collinear stroke sharing its vertex, meets nothing until the extension leaves it, so its
  far edge is where that contact ends, not a meeting. Another stroke crossing that stretch still counts, and so does an
  overlap starting ahead of the end, at its near edge.
- Ruled 2026-11-10 (my call, overnight sweep): `toolStacksOf` reports no stack for a stacked set that names no tool, as
  `withoutTools` leaves one cut to nothing: a palette has no button to draw for it.
- 2026-11-14 (my call, singular frames): `PoseComposition.decompose` answers `null` under a frame with no inverse:
  a 2D `transform` geom's `invert` refuses, a 3D scale with a zero axis or one `invertible` refuses, or a local
  pose that would not be finite. Storing such a frame stays valid. An edit that promises a node keeps its world
  place (reparent, group, ungroup, a drop, a clone or paste landing, a follower move) refuses whole when one node
  would land in one; a parent whose frame is singular takes no children (`childVerdict`), and an insert there goes
  to the top of the tree. A transform (move, nudge, rotate, resize, flip, align, distribute) leaves a node stored
  in one where it is and moves the rest. This replaces the 2026-11-11 call that read such an axis as collapsed.

- 2026-11-11 (my call, core second property pass): `unionBounds` and `unionAabb` skip a box with a corner that is
  not finite (a `NaN` or infinite field, or an edge past the double range), as `unionAabb` skips a hole, and a union of
  only such boxes is `null`. Before, a `NaN` width counted the box's `x` and not its far edge, and a union of such
  boxes alone came back with a width of `-Infinity`.
- 2026-11-11 (my call, core second property pass): `createMoveToIndexOp` holds its index as the finite integer that
  places alike: `Infinity` as `Number.MAX_SAFE_INTEGER` (the top), `NaN` as 0 (the bottom, where `moveToIndex` already
  put it), a fraction truncated. JSON wrote `Infinity` as `null`, which a reloaded history read as 0.
  `scene.add`, `scene.move`, and `scene.reorder` record the index the node lands at by the same rule (`slotIndex`:
  truncated, held to the ends, `NaN` at the start), so a reorder at `NaN` of a node already first is no edit.
- 2026-11-11 (my call, core second property pass): a box remap from a box of subnormal width or height keeps that
  axis's scale, as one from a box of no extent does: geom's `extentScale`, which `rectToRect`, the rect pose descriptor,
  and `remapRotatedLeaf` share. The true factor is past the double range.

## Rendering, canvas, and paint
- 2026-12-07 (my call, scour fix 379): a `render` span whose `end` reaches past the frame's last command is cut to
  it, with a development warning once per span id, and the frame draws; throwing, which blanks the frame for a
  profiling option, was the alternative.
- 2026-11-29 (the fixer's call, scour fix 67): `geometry.boundsOf` answers a node's box in its own layer's world, as
  its pose is stored, and the canvas maps it through the node's parallax plane as it does the default box. Taking the
  override's box as already drawn, in the camera's world, was the alternative.
- Open (2026-11-11, audit round 16, errors lane): whether a node whose `drawOne` throws should cost only that node.
  Today it costs the frame, on the page and in the render worker alike (each retries once, then waits for a change),
  while a contribution's `beforePaint`/`afterPaint`, an outline glyph, and an ingest handler each cost only
  themselves. Isolating it means a try in the command build, which every `drawOne` call site in core shares.
- 2026-11-19 (my call, audit round 39): `renderSceneToPixels`'s `pixelRatio` makes a `{ px }` length that many output
  pixels and measures `'screen'` units in CSS pixels unless `screen` is given, as a canvas at that density does; a
  pixel ratio that is not a positive finite number throws. `renderDebugSnapshot` passes its own through, so a
  snapshot at `devicePixelRatio` 2 draws a 1px hairline 2 output pixels wide.
- 2026-11-11 (my call, core canvas second pass): `reconcileSpecs` puts a group's member back on its own layer after
  the group's spec changes layer and the member's does not, wherever the group's new layer allows; `setLayer` alone
  still carries the whole subtree (fef31b751). The member's spec says where it stands, which is what the render
  worker's copy needs, but a consumer reconciling to specs that expected the old carry would see members stay put.

- Ruled 2026-11-10 (my call, overnight sweep): a marquee or lasso takes a node under several clips only where
  the clips' common part meets it and the region (`PickQuery.intersectClips`), not where each clip alone does:
  the walk's own rule is that a pick never answers for a node the renderer put nothing of on screen.
- Ruled 2026-11-10 (my call, overnight sweep): `markerReach` is a head's farthest box corner from its vertex in
  any direction, since a head turns with its segment. Grab reach and paint boxes for marked strokes grow to
  match; an axis-aligned head reads larger than before by up to √2.
- 2026-12-25 (scour fix 1786, stroke.markers D5, cleared): `markerReach(stroke, scale = 1)` measures each head at
  the size it is drawn, not at size 1 times its size, since `MarkerCtx` lets an entry ignore `size`. A `{ px }`
  head is measured both as a uniform view at `scale` builds it (in world, at `px / scale`) and as a stretching view
  does (on screen, at `px`), the larger taken. `strokeReachAt` and `inkReach` pass their scale. Its caches key on
  size as well as the reading. The farthest-corner rule above stands.
- 2026-12-25 (scour fix 1786, stroke.markers D19, cleared): a mid marker goes on each authored vertex once. On a
  vertex whose corner is cut it sits on the drawn cut, halfway along its length, pointing along the bisector of the
  directions entering and leaving the cut, so it stays on the ink. A trimmed run whose window starts or ends inside a
  cut corner draws no mid there, since the run cannot measure the whole cut. SVG export draws such a stroke's mids
  with a path of their own through those sites (`midSitesPath`), so another reader draws the same one.
- 2026-12-25 (scour fix 1786, stroke.markers D10, cleared): an inner or outer stroke's edge, in `nearestStrokeEdge`'s
  hit and in `strokeEdgesAtAnchors`, ends where the fill cuts its doubled ribbon: an inked side's distance is capped at
  the first place the normal from the path leaves the stroke's flattened fill (inner) or enters it (outer), and the gap
  is measured to the capped edge. The hit carries no unclipped distances: the Girth tool's `gripAt` starts a drag from
  the stored widths, never from the hit's, so grabbing a clipped edge without moving it stores nothing new.
- 2026-12-25 (scour fix 1786, stroke.markers D3, cleared): `nearestStrokeEdge` cuts its runs into the dashes the
  ribbon draws (the same pattern length, `dashOffset` and trim phase), so a gap between dashes has no edge and each
  dash's ends take the cap; the Girth tool no longer grabs a stroke in a gap. The fill an aligned stroke is cut to is
  still the whole path's. `strokeEdgesAtAnchors` still ignores dashes, so a width point on an anchor in a gap reads
  its own widths rather than a neighboring dash's. Keeping gaps grabbable, as picking once counted them (7abd2f96d2,
  2026-12-10), was what it did; picking has left gaps open since 1db8317134 (2026-12-22).
- Open (2026-11-10, property tests): an ellipse a few pixels across flattens, at the renderer's half-pixel
  tolerance, to a few facets whose miters stand off its even outset by up to a pixel, and its drawn box follows
  the true curve instead. Whether the drawn box should follow the mesh at that size is unsettled; the property
  holds the drawn box to the mesh only for ellipses at least 8 px across.
- 2026-12-22 (the fixer's call): kernel3d places the arrowhead base and shaft cutoff at the first crossings of
  their straight screen distances from the tip. The shaft stops at the base if the cutoff lies outside the
  triangle, or if the shaft between the two would show past the triangle at its full width (2026-12-23, scour fix
  1143). Heads across bends shift to meet the path, and a tightly coiled run or a share above 1 can shrink
  the head to the visible tip piece's reach.
- 2026-12-23 (the fixer's call): kernel3d drops an axis handle by foreshortening, under 12/80 of its side-on length at
  its base, rather than under 12 px drawn, so `lengthPx` sets the gizmo's size and never which axes it has. An arrow
  running away from the camera draws as long as its world segment projects, which can be only a few pixels.
- 2026-12-23 (the fixer's call): a press on kernel3d's axis handles goes to the topmost one painted under it, and to the
  nearest within `hitPx` only where none is. An axis another's arrow fully covers takes no press until the camera turns.
- 2026-12-23 (the fixer's call): kernel3d's axis handles have a chrome id in core, `selection.axis-handles`, shown where
  `selection.transform` is allowed and, unlike the resize handles, through a drag. `AxisMove.handleAt` reads no chrome
  rules, so a host with a dispatcher of its own gates it itself; giving it a predicate was the alternative.
- 2026-12-07 (my call, scour fix 322): kernel3d's line pass and `layoutLine` draw no head shorter than half a pixel
  (`HEAD_MIN_PX`), and its shaft runs to the end. A last segment foreshortened to nearly nothing leaves the cap such a
  head, and the shaft cut for it was half the line. Since 2026-12-23 (the fixer's call) a head whose base is under half a
  pixel is not drawn either.
- 2026-12-23 (the fixer's call): the stencil's bit 0 is reserved for kernel3d's whole line pass, opaque lines included. A
  host drawing under its own stencil test has that bit withheld from its writes while the pass draws; its test, ops,
  and other bits apply to opaque lines as before.
- Ruled 2026-11-10 (my call, overnight sweep): kernel3d's `headFor` gives a head whose `maxShare` is 0 no length
  on a line of unknown (infinite) length, reading `0 · ∞` at its limit: a head allowed no share of the line has none.
- Ruled 2026-11-10 (my call, overnight sweep): kernel3d's `aimSpace3d` unprojects onto the ground at height 0 when
  `up` lies just off an axis, as `createInsert3dDep` lays its footprint at 0: the hit is on the ground by construction, so
  rounding left in `up` is no height.
- 2026-11-11 (my call, core second property pass): `zoomAt` takes a `NaN` or negative factor as no zoom on that axis
  (a negative one had turned the axis over, `NaN` had dropped it to `ZOOM_FLOOR`), and a factor of 0 as the clamp's
  minimum, keeping a flipped axis flipped. An anchor that is not finite, or whose world point overflows, zooms about
  the canvas's top-left corner, as the keyboard zoom does. `wheelPan` leaves an axis where it was when its delta is not
  finite or would carry the view past the double range. `hasExtent` reads bounds whose far edge overflows as nothing
  to fit, so `fitViewToBounds` answers `null`.
- Ruled 2026-11-10 (my call, overnight sweep): the minimap fits content too thin for any finite scale (a line
  5e-324 long) at the largest double scale, as an input past the double range is handled at its limit. It was
  fitted at the zoom floor, 1e-9, because an infinite scale normalizes to the floor.

- Ruled 2026-11-10 (my call, overnight sweep): a parallax plane whose view has no finite transform (a `pan` or
  `zoom` so large the camera's offset overflows) draws none of its world sources, tiled ones included: a plane
  that far away is infinitely far, and its screen sources still draw.
- Ruled 2026-11-10 (my call, overnight sweep): `createParallaxPlane`'s `set` with a patch that changes nothing
  neither notifies nor replaces the object `get` returns, as an edit that changes nothing does nothing; the
  plane keeps its own copies of `pan`, `zoom`, and `anchor` pairs, so a caller's later edit to an object it
  passed is not a change the plane misses.
- 2026-11-28 (my call, scour fix 19): `createParallaxPlane`'s `get` answers a frozen object, its pairs frozen too, so
  an in-place edit throws in strict code rather than moving the plane at the next unrelated repaint with no subscriber
  told. There is no opt-out: `set` is the way to write, and it notifies.
- 2026-11-11 (my call, parallax second property pass): a `space: 'screen'` source inside `createTiledLayer` draws
  nothing under a view with no finite inverse (zoomed to 0 or a denormal on an axis), which collapses the lattice to
  a point; it had been drawn through a transform holding `Infinity`.
- 2026-11-16 (my call, audit round 31): `createParallaxPlane`'s `set` reads `pan: undefined` as "leave the pan", not
  as an error, since an animator writing `set({ pan: maybe })` means no change there and `pan` has no default to clear
  to. It had been stored, and every later draw of the plane threw. An undefined `zoom` or `anchor` still clears it.
- 2026-11-27 (my call, scour fix 7): a parallax plane's `zoom` is an exponent on the camera's zoom (`|scale| ** zoom`),
  not a linear step from 1 toward it, so a plane with `zoom` above 1 zooms out by ratios rather than reaching the floor
  at a camera of `1 - 1/zoom`. Fractional factors move too: `zoom: 0.5` under a camera at 4 draws at 2, not 2.5. A
  plane whose zoom overflows is held at the largest double, so it draws as infinitely far rather than at the floor.
- 2026-11-16 (my call, audit round 31): a bare-number `bleed` on `createTiledLayer` covers both axes, though a bare
  `period` wraps x alone: a bleed is how far content overhangs its cell, which is not one axis's question. On a
  lattice tiled in x only it draws as before.
- Ruled 2026-11-10 (my call, overnight sweep): loupe's `placeBand` never answers a factor below `ZOOM_FLOOR`, the
  floor the loupe model holds its own factor to: on a host with no room it gives a lens of no size rather than a
  factor of 0 that a point in the lens could not be mapped back through.
- Ruled 2026-11-10 (my call, overnight sweep): the loupe model's `setFactor` asks the surface for no redraw when the
  factor it clamps to is the one it has, as `setMode` already did.
- 2026-11-20 (my call, audit round 51): a captured `CanvasSource` read while no reader holds it answers `null` and
  warns once to `retain()` it; `canvasPixelSource` does not hold its source itself, since a read has no end to
  release at. The copy is dropped when the last reader releases.
- 2026-11-20 (my call, audit round 51): a `LoupeSurface` whose `sample` answers with a promise throws a `TypeError`
  from the loupe model's aim, resample and pick, rather than the model storing the promise as its color; the loupe
  stays synchronous and an asynchronous sampler drives only the eyedropper.
- 2026-11-06 (WebGPU backend): A program with no WGSL, registered after a canvas went WebGPU, draws
  nothing there and is reported once, mirroring a WGSL-only program on WebGL; the canvas is never
  swapped for one of the other context kind, which would lose its listeners and layout.
- 2026-11-06 (WebGPU backend): `pickAt` and `readIds` return promises on both backends;
  `readIdsSync` answers on WebGL and is `null` on WebGPU, where `geometry.picking: 'pixels'` walks the
  shapes instead, because the pick answers inside the pointer event.
- 2026-11-06 (WebGPU backend): A tile of a shared canvas stays on WebGL whatever its `backend`: a WebGPU
  renderer presents its whole buffer, which would wipe the other tiles.
- 2026-11-06 (WebGPU backend): A multisampled WebGPU canvas resolves into a texture of its own and copies
  it to the canvas, one full-canvas copy per frame, so `WeaselRenderer.readPixels` can read the last frame
  as WebGL's preserved drawing buffer allows.
- 2026-10-20 (overnight pass): The lint rule against a bare `getContext('webgl2')` also refuses an
  attributes object with no `stencil: true` and no spread, so `{ ...CANVAS_CONTEXT_ATTRIBUTES, x }`
  passes. labkit's 3D example and its loupe test open shared buffers with those attributes; whoever
  paints a shared buffer first sets its attributes for every tenant.
- 2026-10-20 (overnight pass): `CANVAS_CONTEXT_ATTRIBUTES` is public core API, the one place the
  renderer's WebGL2 context settings are written, since a consumer sharing a buffer with the renderer
  needs them. Test pixel reads go through `@weasel-js/core/testing/canvasPixels` (`canvasGl`,
  `readCanvas`, `pixelAt`), and a lint rule refuses a `getContext('webgl2')` with no attributes in
  browser tests and `testing/` helpers.
- 2026-10-20 (overnight pass): `DrawBatch.pushGlyph` (internal) takes its quad and color as
  objects, since numbers passed to it were boxed. Text layout does not cache a repeated readout
  string's layout: it would flatter `hud-vs-dom.spec.ts`, whose labels cycle through 100 values, and
  do nothing for a real readout. `resolveTextStyle`'s defaults stay read in one place, though they
  cost about 0.2 MB a frame. The allocation profile is `HVD_ALLOC=1` on the existing spec.
- 2026-10-11: `GlMat3` is `Float32Array | Float64Array`. `PathDrawCommand` takes `CommandFill` /
  `CommandStroke` only. `RectPose.transform` applies to any box pose.
- 2026-10-12: A `LayerGroup` with alpha fades as a group. The image cache has a 256MB budget. A
  full glyph atlas is emptied whole.
- 2026-10-13: An image under a color matrix that only scales channels within 0 to 1 joins its
  batch as a vertex tint.
- 2026-10-07: `{ px }` dashes are screen pixels; `NodeInk.outsetPx`/`insetPx` and `ClipFromPoseFn`
  are exports.
- 2026-10-11 (core split): core's `/renderer`, `/mesh`, and `/patterns-builtin` subpaths stay; the
  renderer's index exports `getProgramSource`, `strokeReachAt`, `boundsMissRect`, and the draw-kind
  registry; `stopsOf`, `fromStops`, `toSvg`, and `colorOf` sit on core's half of a paint kind.
- 2026-10-13 (pass 6): A kit canvas adopts its size rule where it mounts, through a new
  `SurfaceCanvas`; the rule is gone from `@weasel-js/core/style.css`, and a server-rendered canvas
  has none before the first client commit.
- 2026-10-13 (pass 6): A run holds 15 textures (`BATCH_TEXTURE_SLOTS` is 16) and up to 8 color
  matrices (`BATCH_MATRIX_SLOTS`), each vertex naming its own. Synthetic bold rides a glyph's
  vertex data and `u_synthBold` is gone. Solids and glyphs are always color-mapped on the CPU.
  Gradients and color glyphs take a vertex tint under a matrix that only scales channels down.
- 2026-10-13 (pass 6): `bindGradient` measures paint space from the gradient's own start or center,
  and `u_gradP0` is gone; `bindPattern` drops whole tiles from the translation.
- 2026-10-13 (pass 6): geom's six-number affine type is `Affine`, with no `Mat3` alias left.
- 2026-10-18: `<Canvas retain>` takes `false` or `{ minCommands, budget }`, with `false` beating a
  layer's own `retain: true`; `WeaselRenderer.setRetainBudget` is new, and lowering the budget
  below what is held frees every surface.
- 2026-10-18: `retainBudget` counts only kept surfaces; the multisampled scratch buffer is left out
  and freed after a frame that redraws nothing, so a redrawing frame can exceed the budget by one
  canvas-sized multisampled buffer.
- 2026-10-18: Views nest: `<CanvasView parent>` measures `bounds` from the parent's rect, hands a
  thunked `bounds` / `view` the parent's camera and size, cuts the view to the parent, and paints
  only the layers the parent paints. `SceneCanvasApi.viewAt` (with `ViewAt`) is new, a loupe on a
  canvas host magnifies the camera of the view under its aim, and `ResolvableView` and
  `createViewportLayer` take an optional `clip`.
- 2026-10-19 (pass 7): `renderSceneToPixels` leaves annotation layers out unless passed
  `annotations: true`, as the SVG export does; `renderDebugSnapshot` defaults it to `true`, since it
  reproduces the canvas.

- 2026-10-26/27 (agent batches 2–10): The default retain budget is 384 MiB (was 256), with surfaces drawn
  in 1024-px tiles. Rect clips on a single-sampled target snap to 1/16 px.

- 2026-11-10 (property tests): `hslToSrgb` reads a hue of any number of turns, as CSS `hsl()` does.
  `srgbToHsl` caps saturation at 1, so a color past sRGB's gamut, which its doc does not take, no
  longer reports more. `lerpPaint` and `lerpStroke` answer `b`'s numbers exactly at `t = 1`.
- 2026-11-20: `lerpStroke` interpolates `vertexWidths` and `vertexColors` entry by entry when both strokes hold an
  array of one length, reading a missing width entry as that stroke's width; otherwise it keeps the nearer side's
  array as written, as it keeps every other field. Against a missing stroke (2026-12-24) it scales the one there is:
  its width, every `vertexWidths` entry, and each marker's `size` go to zero together.
- 2026-11-22 (the fixer's call, audit round 72): on a `{ px }` stroke, whose width in world units only the view
  knows, a missing `vertexWidths` entry or side is not blended: `lerpStroke` keeps the nearer stroke's as it stands,
  missing or not, rather than reading it as a world width.
- Ruled 2026-11-10: `paintKey` keys every fully transparent solid as one, whatever its color; none draws anything.
  It still keys apart from no paint (`'none'`).
- 2026-11-10 (property tests): `RetainedSurfaces.reserve` drops the surface's key, so until `commit` names a new
  one a lookup redraws rather than compositing pixels from a draw that never finished (043db55ad).
- 2026-11-10 (property tests): Given a width scale (a `{ px }` stroke in a stretched transform), `populatePolylineWidths`
  splits each corner into one point per edge, as a nib does, so a corner's two edges can take different widths and
  a join between them may bevel where one factor drew a miter (5bc9b9479).
- Ruled 2026-11-10 (my call, overnight sweep): the PDF writer writes a miter limit below 1 as 1. PDF refuses
  one below 1, and the renderer bevels every corner under one, as a limit of 1 does.
- Ruled 2026-11-10 (my call, overnight sweep): a PDF dash whose every length rounds to 0 where it is written
  strokes solid, as a dash too fine for the renderer's dash cap does; PDF forbids an all-zero dash array.
- Ruled 2026-11-10 (my call, overnight sweep): the PDF writer drops and reports a path or group clip holding a
  non-finite coordinate before any geometry runs, as it already dropped one `num` refused. A writer refuses bad
  input with its documented report, never a `TypeError` from the stroke outline.
- Ruled 2026-11-10 (my call, overnight sweep): the PDF writer writes each number as finely as the matrices
  around it need: four decimals of each matrix axis's own scale, and coordinates, dashes, and gradient geometry
  to 1e-4 of a page unit. A group scaled to 1e-5 was written as a singular matrix and drew nothing, which loses
  data. Texture tiles are a unit square scaled by the pattern matrix. Dictionary numbers outside a pattern or a
  shading (a form's `/BBox`, `/MediaBox`) keep four decimals.
- 2026-11-11 (property tests): the PDF writer leaves out groups nested more than 512 deep, the SVG reader's
  `NESTING_LIMIT`, reporting `groups nest more than 512 deep; what is deeper is not drawn` once per group cut;
  some tens of thousands deep overflowed the stack (ee3cfe48b). The two limits are separate constants.
- 2026-11-11 (property tests): `writePdf` refuses the whole document, naming the page, when a page's width or
  height is not finite or writes as 0 at the media box's four decimals (below 0.00005). Before, a non-finite side
  threw the internal number error and a side of 0 or less wrote a page its drawing missed (f39af93d3). Clamping
  to a least size instead would write a file where now there is none.
- 2026-11-11 (property tests): text in a TrueType face whose tables the subsetter cannot read whole is drawn as
  outlines with no report, as a CFF or restricted face is; such a face failed the whole file (b368c6537).
  Embedding it whole when `subsetFonts` is false would still hand readers the damaged program.
- Open 2026-11-11: coordinates past PDF's customary real range (about ±3.4e38) are written as plain integers of
  up to 309 digits, which some readers cannot hold. Whether to drop such a command as `num` drops a non-finite
  one is unasked.
- 2026-11-20 (my call, audit round 53): the `.lbx` writer takes P-touch to miter a polyline's corners, as it does a
  rect's, and to end a `SQUARE` arrow at the point, as a butt cap does. A polyline with a corner the canvas rounds,
  bevels, or cuts at its miter limit, and a square-capped line, are rasterized. Neither reading of P-touch was
  checked against a printed label.
- 2026-11-20 (my call, audit round 53): the `.lbx` writer takes P-touch's own line spacing and tab stops to match
  the default `lineHeight` and `tabSize`, and rasterizes a text box that sets more than one line at another line
  height or holds a tab at another tab size, rather than write `lineSpace`, whose unit bil-lbx does not state.
  2026-11-22 (audit round 76): a box of one line at another line height is rasterized too unless its
  `verticalAlign` is `center`, since the half-leading moves that line within a top- or bottom-aligned box.
- 2026-11-20 (my call, audit round 53): under `autoLength`, the `.lbx` writer rasterizes a shape or text box
  reaching past either end of the label, so it is cropped there as rasterized paint is, rather than let P-touch
  grow the label for it. An object an `lbxObjectsCommand` carries reaching past either end cannot be rasterized, so it
  is skipped with a reason instead (audit round 76; it was written whole before, letting the label grow). Each carried
  object is judged on its own, there and against a clip, so the command's other objects still go in (scour fix 1799). A carried object under a transform that scales an
  axis to zero is dropped with no report, as paint there draws nothing.
- 2026-11-22 (my call, audit round 69): the `.lbx` writer rasterizes a text box any of whose runs names a `lang`,
  even one whose forms match the face's defaults, since a `text:text` names no language and the writer cannot tell
  which tags change the glyphs. Whether a tag such as `en` should still be written as an object is unasked.
- 2026-11-21 (my call, audit round 64): `writeLbx` throws a `RangeError` for an auto-length label longer than
  `AUTO_LENGTH_MAX_PT` (1000mm), the paper height P-touch parks such a label at, rather than clamp it and crop
  what lies past the ceiling. A label that long can still be written at a fixed length; whether P-touch prints
  a fixed length past 1000mm was not checked.
- 2026-11-21 (my call, audit round 64): p-touch's `tapeForWidthMm(4)` gives the 3.5mm tape, the width Brother's raster
  reference has a printer's status reply report for that cassette, and `Tape.widthMm` stays `3.5`. Neither was checked
  against a printer with the cassette loaded.
- Ruled 2026-11-10 (my call, overnight sweep): the `.lbx` writer writes each of UAX #14's hard breaks in a text
  box (`\r\n`, `\r`, VT, FF, NEL, U+2028, U+2029) as one `\n`, the break P-touch reads; a bare `\r` read back
  as a second line feed.
- Ruled 2026-11-10 (my call, overnight sweep): text an XML document cannot hold even escaped (C0 controls
  other than tab and the breaks, a lone surrogate, U+FFFE, U+FFFF), or a font name holding any control
  character, makes the `.lbx` writer rasterize that text box, or report it skipped without a rasterizer,
  rather than write a placeholder: the box is still drawn, and nothing reads back changed.
- Ruled 2026-11-10 (my call, overnight sweep): `tagTypedArrays` writes a typed array's `NaN`, `Infinity`,
  `-Infinity`, and `-0` as those strings, since JSON writes them as `null` and `0`; older files, holding
  `null`, read as before. An animation clip still refuses a non-finite typed array value, as it does a number.
- Ruled 2026-11-10 (my call, overnight sweep): headless refuses a render request (in Node before a browser
  starts, and again in the page) whose scene is not an object, whose `sourceRect`, `scale`, or `screen`
  entries are not finite numbers, whose `screen` is not nine of them, or whose `format`, `background`,
  `annotations`, or `overlay` has the wrong type, with an error naming the field. Fields it does not know
  pass through.
- 2026-11-20 (my call, audit round 50): `camera.pinchDolly` anchors at the multitouch centroid as routing reports
  it, view-local, and no longer subtracts `Camera3dDep.origin`, which now converts only a wheel's canvas-local point.
  A host drawing its 3D pane as a sub-rect of a plain canvas, with no `<CanvasView>`, gets a pinch anchored off by
  that origin; whether the dep should take a second offset for that case is unsettled.
- 2026-11-11 (my call, kernel3d second property pass): `projectPoint` gives `null` for a pane with no area, and
  `projectAabbToScreen` for a rect with no area, as `rayAt` names no ray there; both give `null` for a camera whose
  near plane is its far one, where every clip depth is `NaN`.
- Open (kernel3d second property pass, 2026-11-11): a camera with a near plane at 0, a field of view of π, or its eye
  at a pole still projects points (all to one depth, or all to the middle of the pane) though `rayAt` names no ray
  through any of them, so it draws what nothing can pick. Whether projection should refuse those cameras too, or
  `rayAt` cast from the eye for a near plane at 0, is unsettled. A near plane past the far one draws depth mirrored,
  and its rays run back toward the eye.
- 2026-11-21 (my call, audit round 63): headless's `sceneToWire` sends a plain snapshot holding a typed array
  as a raw one, its own data as it holds it, and reads any other as encoded, as a file holds it. A raw snapshot
  with no typed array and plain numbers under `coords` or `commands` cannot be told from an older save, and still
  reads them as a path's typed arrays; whether the host should take a flag naming the form is unsettled.
- 2026-11-21 (my call, audit round 63): headless's host waits up to 30 seconds for a page script to call
  `serveHeadlessPage`, so one may call it once its fonts load, and fails the open at once with the error a page
  script threw first. The wait is fixed; whether `NodeRasterHostOptions` should take it is unsettled.
- 2026-11-20 (my call, audit round 49): headless refuses a result past `MAX_RESULT_BYTES` (its base64, and the
  message around it, must fit one V8 string), an RGBA render in Node before a browser starts and a PNG in the page
  once encoded, rather than send a larger one in pieces. Whether the host should instead carry a large result across in chunks is unsettled.
- 2026-11-11 (my call, icons second property pass): headless also refuses in Node a `sourceRect` whose width or
  height is zero or less and a `scale` with a zero axis, which the page's `renderSceneToPixels` refuses, so such a
  request no longer starts Chromium to fail there.
- 2026-11-11 (my call, icons second property pass): the `.lbx` writer rasterizes a command whose object would hold a
  number that is not finite (a group transform with `NaN` or `Infinity`, an infinite stroke width, a scale past the
  double range) and skips such `lbxObjectsCommand` with a reason, and `writeLbx` throws a `RangeError` for a `length` that
  is not a positive finite number. A `-0` position is written and reads back as `0`.
- 2026-11-11 (my call, core canvas second pass): a marquee rect with a negative width or height (`rectRegion`,
  `hitTestArea`) is the same rect named from its other corner, as the marquee drag's `rectBetween` already makes it,
  rather than an empty area (5f06b1f0d).

- 2026-12-25 (the fixer's call): the screen rectangle of a 3D box with an infinite side is finite. Where the drawn part
  runs off without end, `projectAabbToScreen` stops at the pane's edge, or at the box's own finite extreme where that is
  already past the edge, so a floor under a level camera spans the pane and stops at the far plane.
- 2026-12-23 (the fixer's call): kernel3d's `remapBounds` and `fromBounds` answer the pose whose drawn box is the
  rectangle, perspective included, found by iteration, with the pose's position held at its camera depth. A remap
  matches the rectangle's middle and the geometric mean of its sides. Where none is found (the box would reach the
  near plane, or the rectangle is too thin for the view), they read the rectangle flat on the view plane, as before.

## Text

- 2026-10-11: `BidiResolver.baseLevel` is required; an omitted `direction` is `'auto'`.
- 2026-10-13: An emoji paints as one glyph in its own colors, so text holding emoji measures and
  wraps differently. `GlyphTextureSink` gained required `uploadRGBA` and `subImageRGBA`.
- 2026-10-13 (pass 6): With `direction` omitted or `auto`, `align: 'start'` and `'end'` light no
  Align segment.
- 2026-10-13 (pass 6): `textToPath` refuses text holding an emoji with a new `'color-glyph'`
  reason.
- 2026-10-13 (pass 6): A base kerns against the next base through a combining mark.
- 2026-10-13 (pass 6): The text tool's percent unit is data,
  `{ scale: 0.01, precision: 1, suffix: '%' }`, and a linear unit's `fromDisplay` stores a short
  decimal exactly.
- 2026-10-18: `textToPath` outlines synthetic-bold text instead of refusing it: each glyph grows by
  the distance the renderer's field shift moves its edge (0.01 em a side on Inter's atlas), corners
  mitered, curves kept. The `'synthetic-bold'` failure reason is gone. The grown contours overlap
  where they meet and fill once under `'nonzero'`; they are not merged.

- 2026-10-26/27 (agent batches 2–10): A run's `lang` reaches SVG (`xml:lang`), the edit overlay, and
  `textTransform`. A multi-cluster ligature's advance is split evenly, not by the face's caret list.
- Ruled 2026-11-10: the wrap breaks only at a UAX #14 opportunity, so a tab that a line may break before
  (after a space or a zero-width space) opens the wrapped line with the ink after it when no opportunity
  falls between them (`\t!`).
- Ruled 2026-11-10: the wrap follows UAX #14 as written, which lets a line break between a space and a
  combining mark or ZWJ set on it; the next line then opens inside that grapheme cluster, and a caret at
  its start may sit there.
- Ruled 2026-11-10: styling never cuts a code point. `applyStyleToRange`, and so `setFlagOverRange`,
  widens a range end that falls inside a surrogate pair to take the whole character, and `styleAtRange`
  reads a range the same way; a combining mark still styles alone. A pair that authored runs split anyway
  lays out, and case-maps, as one character in the style of the run holding its high surrogate.
- 2026-11-10 (property tests): `gposPairKerning` skips a `kern` feature or lookup whose offsets run past the end
  of the font, as it already skipped such a pair subtable, and keeps the rest of the font's kerning. The default
  outline parser rejects a font that states no units per em or no ascent, so the SDF tier keeps its text, rather
  than handing back a face that measures `NaN`.
- 2026-11-11 (font, second property pass): the default outline parser checks a CFF face's `CFF ` table before
  opentype.js reads it (`outline/cffCheck.ts`) and refuses the face when an INDEX runs past the table, has offsets
  wider than 4 bytes or out of order, or does not start at offset 1, or when a top DICT offset operator holds other
  than its one integer (two for `Private`). The first-offset rule refuses some faces opentype.js would read. The `cmap` subtable opentype.js reads is refused when its records, segments, or groups run past the table or
  name more code points than the format maps (65,536 for format 4, 1,114,112 for 12 and 13), overlaps included. A CFF
  glyph whose outline holds a non-finite coordinate is refused as one glyph, which the registry warns of and serves
  from the SDF tier. A TrueType glyph's path data now keeps the line back to its contour's start before the `Z`.
- 2026-11-23 (font, audit round 78, the fixer's call): the default outline parser refuses a `CFF ` or `CFF2` table
  whose header names a major version other than 1 or 2, rather than letting opentype.js read a version 0 as CFF 1
  unchecked; a `CFF2` table with a version 1 header gets the CFF 1 check.
- 2026-11-23 (font, audit round 79, the fixer's call): the default outline parser refuses a `.ttc` member that lists
  a table twice or whose tables share bytes, and a `.dfont` whose map names one `sfnt` resource twice or two that
  overlap, rather than copying each repeat; fonts with legitimately overlapping tables, if any exist, are refused too.
  A CFF2 table now gets the CFF 1 check's bounds and operand rules, and is refused without CharStrings or an FDArray.
- 2026-12-10 (font, my call, scour fix 750): `gposPairKerning` kerns from each script's default LangSys alone, since
  text carries no language; a language's LangSys (`NLD `, `TRK `) no longer kerns a pair the default leaves unkerned.
  A script with no default LangSys takes one tagged `dflt`, as HarfBuzz does, and a GPOS whose languages alone name a
  `kern` feature kerns nothing from GPOS, so the legacy `kern` table is read.
- 2026-12-22 (font, the fixer's call, scour fix 863): the outline parser refuses a CFF or CFF2 table if the
  total size of the distinct Private DICT ranges it reads exceeds the table's byte length. GPOS kerning counts
  every subtable that a glyph pair can visit against its existing work budget, including shared subtables reached
  through distinct lookup indices. Exceeding that budget leaves kerning to the legacy table.
- 2026-11-23 (font, audit round 80, the fixer's call): `gposPairKerning` stops reading a GPOS table once its
  `kern` features and LangSys tables have named more lookup and feature indexes than four per byte of the font, and
  answers `null`, so the face kerns from its legacy `kern` table, rather than refusing the face; a damaged GPOS
  already lost only its unreadable parts. A WOFF file is refused when it lists a table twice, two tables share
  stored bytes, or a table records more than 1032 times its compressed length, deflate's most.
- 2026-11-23 (font, audit round 78, the fixer's call): `enableLocalFontOutlines` keeps an outline face the app
  registered for the same variant rather than replacing it with the installed copy, and reports how many it kept;
  `replace: true` restores replacing. A face an earlier call registered is always replaced.
- 2026-12-23 (font, scour fix 1157): a local outline face that replaces one an earlier local-font request registered
  inherits that face's holds, so it stays until every request that wanted it lets go, and `enableLocalFontOutlines`
  never does. So `disableMachineFontOutlines` leaves a face that call registered too. A face the app registers over
  one, or unregisters, ends its holds.
- 2026-11-20 (font, audit round 47): `parseBmFont` refuses an atlas with a glyph on any page but 0, naming it, since
  `registerFont` takes one atlas image per face and the renderer samples that one for every glyph. Whether the
  registry should take a URL per page instead is open.
- 2026-11-11 (font, second property pass): `parseBmFont` refuses an atlas whose glyph or kerning entry is not an object
  or holds a non-finite field, naming it; a `kernings` that is not an array is still read as none.
- 2026-12-22 (font, scour fix 955): an atlas registration superseded while loading settles with the
  replacement's outcome, even if the superseded fetch fails or never finishes. Warmup follows the same load.
- Open (2026-11-11, font property tests): a face whose `cmap` maps any code point to a glyph id past its last glyph
  fails to load whole, since opentype.js throws a `TypeError` while naming its glyphs; text in it falls back to the
  SDF tier. Browsers' font sanitizer refuses such a face too. Whether the outline tier should instead drop the stray
  mappings and load the rest is a call about how forgiving the tier is.
- 2026-12-23 (the fixer's call): `cssString`, and so `cssFamilyName`, writes U+0000 as U+FFFD, which is what CSS reads
  any NUL as, escaped or not. Throwing was the alternative, which would fail a draw over a name CSS cannot match.
- Open (2026-11-10, property tests): text set in italic, or in a weight, that has no outline face of its own
  while the upright face does lays out no glyphs at all on the outline tier, so neither the renderer nor the PDF
  writer draws it; the atlas tier fakes the style instead. Whether the outline tier should fall back to the
  upright face with a synthetic slant and weight is a call about the font tiers. pdf's text property registers
  an italic face and draws only weight 400.
- Open (2026-11-10, property tests): a combining mark opening a run, when the run's locale mapping drops
  it (`tr`'s dot after `I`), sends the paragraph to mapping code point by code point, since the mark has
  no piece in its own run to join. Code point snapping does not reach it.
- Ruled 2026-11-10 (my call, overnight sweep): `textClusters` hands clusters back in the line's visual order, not
  sorted by pen, and its first slot opens at the line's start. Tracking tighter than a cluster's advance gives that
  cluster a negative `advance`, since its doc counts tracking in; sorting by pen put a lone mark's following letter
  before it, and the first slot started left of the line.
- Ruled 2026-11-10 (my call, overnight sweep): `runsToMarkdown` checks each change it writes by reading it back, and
  in a grammar whose markers fuse into another marker spells it another way, else drops the flags it cannot say there,
  never styling text with a flag it lacks. A writer never writes what its reader can't read back; dropping follows the
  writer's documented handling of a flag no marker spells.
- Ruled 2026-11-10 (my call, overnight sweep): the edit overlay carries every key a run holds through an edit,
  `fontScale` beside an absolute `fontSize` and `bold` beside the run's own `fontWeight` included, though the other
  key wins what draws, and a solid fill's color as it was spelled. A writer never drops data, so this reverses the
  earlier choice to let the losing key go (2c2d6638b).
- Ruled 2026-11-10 (my call, overnight sweep): styling armed at a collapsed caret is the change it makes to the
  styling the caret sits in, so it can take a flag, a script, or a valued key off (`pendingStyle` holds that key as
  `false` or `undefined`), and the character typed under it lands as a write of the same patch would, bold and a
  weight each dropping the other. Cmd+B at the end of a bold word used to arm nothing (d13b75728).
- Ruled 2026-11-11 (my call, overnight sweep): a character typed at a collapsed caret with nothing armed takes the
  styling `rangeStyle` reports there, the character before it or the first at the start, by one rule both read
  (`runStyleAt`), a caret between two run spans included. An armed style is spent on its first character and the
  ones typed after follow it, so Cmd+B then a word bolds the word; Cmd+B again ends it. It used to style the first
  character alone and type the rest with no run styling at all.
- Open (2026-11-10, property tests): a character typed with nothing armed at a caret between two run spans, where the
  caret sits after a character typed under an armed style, gets a text node of its own and so no run styling at all,
  while `rangeStyle` at that caret reports the character before it. After an armed character in a bold run, the next
  one comes out plain. The session model test puts the caret into a text node before typing there.
- Ruled 2026-11-10 (my call, overnight sweep): text-shaping's `shape` reads its feature settings before its cache,
  so a setting it cannot read (`'smcp,liga'`) is refused every time; it used to come back with the glyphs cached for
  `['smcp', 'liga']` when those were shaped first. A reader refuses bad input with its documented error, never
  sometimes (50b4730c9).
- Ruled 2026-11-10 (my call, overnight sweep): bidi's `analyze` reads a paragraph separator mid-text as UAX #9 does,
  as the end of its paragraph: X8 closes every embedding and isolate there, BD9 pairs no `PDI` past it, and `'auto'`
  takes its direction from before it, so `'\nא'` reads left to right where it read right to left. text's layout cuts
  paragraphs before calling it, so only a separator text does not cut at (U+001C–U+001E) meets this (f533898fb).
- Ruled 2026-11-18 (audit 37, the lane's call): bidi's `reorder` and `reorderLine` throw a `RangeError` for a line that is
  not integers with `0 <= start <= end <=` the paragraph's length, where one past the end returned indices of characters
  that do not exist. There is no override: no such range names a line.
- Ruled 2026-11-16 (audit 29): the edit overlay writes a `selectionBackground` or `selectionColor`,
  default included, into its `::selection` rule only when `parsesAsColor` (`@weasel-js/paint`) reads it as a CSS
  color; any other value is left out with a warning, and the rule is not written when neither is one. There is no
  override: the value is stored document data going into a page-wide stylesheet.
- 2026-11-16 (audit 29, the lane's call): a clipped text node's outline (`overflow: 'clip'`) is its glyphs cut to its
  box with `pathIntersect`, curves kept, so Create Outlines and a boolean take only the ink it draws. A stroked part's
  stroke then also runs along the cut, where the painter shows none.
- 2026-12-07 (the fixer's call, scour fix 329): `DEFAULT_TEXT_STYLE` is frozen, and `resolveTextStyleInto` throws a
  `TypeError` for a frozen `out`, such as what `resolveTextStyle` returns for no style and no paint, rather than
  writing into the shared defaults every unstyled node reads. There is no override: copy the defaults to resolve into.
- 2026-11-20 (the fixer's call, audit round 58): `fit: 'shrink'` scales a stroke's width, dash, and dash offset with
  the text, a `{ px }` width included, as it scales a `{ px }` `fontSize`; `bakeTextFit` writes the scaled stroke out.

## SVG and paths

- 2026-12-24 (the ruling's direction, scour fix 1679): setting one fillet's radius holds every other corner at the cut
  it draws. A neighbor that stores more than it draws, and would grow into the room given up, has its stored radius
  lowered to that cut; one whose cut would not change keeps the larger radius. Letting the neighbor grow, as a stored
  path draws it, was the alternative.
- 2026-12-24 (the ruling's direction, scour fix 1679): a fillet widget wholly under the hit squares of the path's anchors
  and handles is neither drawn nor pressed, until zooming in uncovers it. Pressing widgets ahead of anchors was the
  alternative, and would have taken anchors out of reach instead.
- 2026-12-24 (the fixer's call, scour fix 1679): a poise grip under them is left out the same way, and its line is still
  drawn, since the line shows how the handles stand and takes no press.
- 2026-12-24 (the ruling's direction, scour fix 1679): a sharp corner given a shape beside a cut one also selected takes
  only the room that cut leaves, and the two split their edge only where it leaves none, rather than leave the sharp
  corner sharp.
- 2026-12-23 (the fixer's call, scour fix 1316): an animated trim is written to SVG through its stroke's dash alone.
  While it is empty the dash has no length and lies off the path, where a `visibility` track had hidden the whole
  element, its fill included. A stroke with markers, which a dash does not hide, has its trim skipped with a warning.
- 2026-12-23 (the fixer's call, scour fix 1316): the animated SVG writers skip a trim on a path with more than one
  subpath of any length, with a warning, rather than write a dash SVG would start again on each. Drawing each subpath
  as an element of its own would carry it and is a separate capability.
- 2026-12-23 (the fixer's call, scour fix 1316): `parseSvg` imports a CSS animation whose `animation-play-state` is
  `paused` as the one value it stands at, its time 0 (partway in under a negative delay), held for good, and as nothing
  where it shows nothing there, rather than as a clip that plays. A clip has no play state to carry it, and the
  document as written never moves.
- 2026-12-23 (the fixer's call, scour fix 1132): `bendAlongPath` keeps a subpath that draws only at its start point, a
  dot under a round cap, as a dot at its bent point, and counts it in the box it stretches, where it had left both out.
  A shape of dots alone bends to dots rather than `null`; a lone move is still left out.
- 2026-12-09 (the fixer's call, scour fix 427): `bendAlongPath` with `fit: 'natural'` wraps a shape longer than a
  closed spine round it again from the start, as it always has, and its option's documentation now says so, where it
  promised every spine's overflow ran on straight past the end; only an open spine has an end to run past.
- 2026-12-09 (the fixer's call, scour fix 427): `regularPolygonPath` and `starPath` throw a `RangeError` for a count
  past 1,000,000 sides or points, as for one below their least shape, rather than pushing vertices until memory runs
  out; core's shape nodes already hold their counts in `SHAPE_COUNT_RANGE`.
- 2026-12-06 (the fixer's call, scour fix 306): `bendAlongPath` bridges a shape segment across a pen lift in its
  spine with a straight line from where the first subpath ends to where the next starts, each side fit on its own,
  rather than lifting the pen: a closed shape contour stays one closed contour.
- 2026-12-06 (the fixer's call, scour fix 289): the refit `simplifyPath` and `warpPath` share takes each piece as
  the prefix bisection finds, then probes past it at doubling strides without the handle search, rather than trying
  every longer prefix: a longer prefix can fit where a shorter one fails, and the exhaustive search costs a fit per
  sample per piece. A probe with the handle search tripled `simplifyPath`'s time on a dense circle at 0.01.
- Ruled 2026-11-20 (my call, audit round 49): `circlePath` throws a `RangeError` for `segments` that is not a
  whole number of at least 3, and `roundRectPath` for `cornerSamples` that is not a whole number of at least 1,
  rather than clamping; they built NaN coordinates or a bare `Z`.
- 2026-12-05 (my call, scour fix 220): `stationsAlongPath`, and so `repeatAlongPath` and the `repeatAlong` effect,
  places at most `MAX_COPIES` (100,000) copies, cutting a longer run there with a warning, as `parseSvg`'s element
  budget does; a spacing too fine for an array threw `Invalid array length`, and no effect caller catches a throw.
  A `spacing` of `Infinity` is the limit of a huge one: one copy on an open path no longer than the shape is wide,
  none round a closed one. An even spread of copies wider than its open path stacks every copy at the path's
  middle, where it laid them in reverse.
- 2026-12-05 (the fixer's call, scour fix 224): a lone copy wider than its open path sits at the path's middle too,
  where it was laid from the start and hung off the end; and a run cut at `MAX_COPIES` keeps its first copies where
  the uncut run puts them under any `align`, as its warning says, rather than aligning the cut run afresh.
- 2026-12-05 (the fixer's call, scour fix 229): `parseSvg` keeps declared namespace metadata only to `NESTING_LIMIT`
  (512) levels deep, warning once per cut, as it draws elements, rather than reading it without limit.
- 2026-12-05 (the fixer's call, scour fix 229): `parseSvg` reads an element as SVG only in the SVG namespace or in
  none, so a root `<svg>` in another default namespace is refused as not `<svg>`, and an unprefixed element in a
  foreign default namespace matches no SVG tag in any reader, where some (gradients, clips, markers) took it as SVG.
- 2026-12-05 (the fixer's call, scour fix 229): `parseSvg` drops a `data-weasel-tile` pattern, with its "not a tile
  spec" warning, when a field its kind defines holds the wrong type (a numeric `bg`, a string `radius`, a `null` or
  non-finite number), and leaves out fields its kind does not define, rather than carrying them to export.
- 2026-12-06 (the fixer's call, scour fix 243): `parseSvg` reads a `<tspan data-weasel-lines>` count above
  `MAX_STATED_LINES` (10,000) as one line, warning, rather than holding a blank line for each it states.
- 2026-12-06 (the fixer's call, scour fix 256): `serializeSvg` leaves out an `id` that `decorate.attrsOf` returns,
  warning where it differs from the node's, rather than renaming the element its animations and references name.
- 2026-12-05 (my call, scour fix 220): `fitCubicWithTangents` throws a `RangeError` for no samples, which left its
  control points undefined, and for a `passes` that is not a whole number of at least 0, where `Infinity` refined
  forever.
- 2026-12-23 (my call, scour fix 1153): `simplifyPath` and `resamplePath` keep the cut each corner draws, its stored
  setback as the segments beside it clamp it: the anchor at the far end of a clamping segment is kept, and no new anchor
  lands within a corner's cut, so they can keep more anchors than asked. Keeping the anchor was chosen over lowering
  the stored radius to the drawn cut, which would lose the radius a later edit of the neighbors gives room for.
- 2026-12-23 (my call, scour fix 1153): `resamplePath` never emits a piece that misses its `tolerance`. A piece that
  misses is split at the original anchor inside it where the path turns, nearest its middle, else in half, until it
  holds or is no longer than the tolerance, where its chord holds it; there is no cap on how many splits that takes.
- 2026-12-05 (my call, scour fix 220): `segmentLength(coords, dim, a, b)` is signed, as an integral is: `b` before `a`
  gives minus the length from `b` to `a`, on a curve as a line already did, where a curve read 0.
- Ruled 2026-11-20 (my call, audit round 49): `joinPaths` gives the joined path the `openFill` its parts holding
  an open subpath with drawing commands share; where they disagree it takes the first such part's and warns, since one path holds one rule.
  Where they agree and one names its rule, the joined path keeps that explicit rule (scour fix 1153), so a part that
  inherited the default stops following it once joined to one that named it, since one path holds one rule.
- 2026-11-22 (my call, audit round 67): `parseSvg` reads one viewport for an outermost `<svg>` with no
  `viewBox`, for its percentages and its media and container queries: each side it sizes (an `em` side included), a
  missing one from the `viewBox` aspect. Since 2026-12-24 (scour svg.groups D16, D31) the root's `style` attribute's
  `width` and `height` size it over the attributes, and a side still unsized is 300 × 150 for percentages as for
  media. An `em` side reads the root's `font-size` attribute for media, since the cascade
  reads them, so a stylesheet sizing the root's font moves only its percentages.

- Ruled 2026-11-10 (my call, overnight sweep): `serializeSvg` writes a character XML 1.0 cannot hold (a
  control, U+FFFE, U+FFFF, or half a surrogate pair) as U+FFFD and warns once, where it used to drop it
  silently: a writer never silently loses data.
- Ruled 2026-11-10 (my call, overnight sweep): `parseSvg` draws at most 100,000 elements through `<use>`
  references per document (`USE_ELEMENT_BUDGET`), and walks elements at most 512 deep (`NESTING_LIMIT`),
  warning once at each; a doubling chain of references hung, and a deep chain overflowed the stack. Both
  numbers are mine.
- 2026-10-11: SVG import drops hidden content, and `pathFromD` stops at a malformed command.
- 2026-10-12: Trim and Merge are new.
- 2026-10-13: Under `openFill: 'none'` an open subpath is no longer closed by import, export, or
  the booleans. A path mixing closed and open subpaths exports as a `<g>` of two paths.
  `serializeSvg`'s `pretty` indents. `splitByClosure` and `hasOpenSubpath` are new geom API.
- 2026-10-13 (pass 6): A hard line break exports as a `<tspan x dy>` line pitched at the node's
  font size times its line height, with a `data-weasel-lines` attribute for blank lines; `parseSvg`
  merges a line into the previous run when their styles match.
- 2026-10-13 (pass 6): A marked stroke with several subpaths exports as one `<path>` per subpath in
  a `<g>`, with the fill once underneath; a closed subpath loses its start and end markers.
- 2026-10-13 (pass 6): A `<tspan dx>` list is read as per-glyph letter spacing, so one tspan
  becomes several runs.
- 2026-10-14: Make Symmetric splits the difference between the two handle directions and averages
  their lengths; an open path's ends are skipped.
- 2026-10-14: A star or polygon keeps `data.generator`; a path edit, or any of the path commands,
  drops it, and a parameter edit on a path changed by another writer drops it too. Its rotation is
  stored but not shown. An SVG saved without `wd:params-rotation` opens as plain geometry.
- 2026-10-14: Offset puts a grown outline behind its source and a shrunk one in front, selects the
  result, and draw's slider returns to 0 after each commit. Join (Cmd+J) on one path closes it or
  joins its two nearest open ends; two paths join into the first selected; three are refused.
  Simplify treats a turn over 40° as a corner and keeps a straight edge 4× its neighbors whole.
  The path commands drop a node's `skin`. The cut command is `snipAtCrossings`, "Cut at Crossings".
- 2026-10-18: `svgNodesToKitDrafts` takes `keepEmpty`, which keeps an empty group it is true for
  (drafted at its clip's box or a zero box) and the groups holding it. Draw keeps an effect's empty
  group, so a tween of no steps reopens live; one whose sources were not exported opens as nothing.
- 2026-10-18: `serializeSvg` takes `textLayout` (pass `layoutTextPose`), and `svgNeeds` / `warmSvg`
  take it too. A laid-out `<text>` drops `dominant-baseline`, carries `data-weasel-layout="lines"`,
  puts each line on its baseline with a `y`, marks a wrapped line `data-weasel-lines="0"`, and
  states `data-weasel-line-height`, since its pitch no longer does. A line the layout justified
  writes every word with its own `x`; `LaidOutLineBox.justified` (new text API) says which lines
  those are. Draw's exports and clipboard SVG pass it.
- 2026-10-18: A pin warp's solve runs five local/global rounds after its two linear steps, then,
  only when a triangle is left turned over, an injective pass (untangling energy of Garanzha et al.,
  2021) with the pins held. Every pin-warped shape redraws differently, and a drag that starts to
  fold jumps to the injective shape rather than easing into it. The solve is deterministic from the
  pins: it does not warm-start from the previous frame, so a reopened document draws what the drag
  last drew. A pass that runs out of rounds still tangled returns the folded result. Uniform edge
  weights, not cotangent ones, so each system stays the one already factored.
- 2026-10-18: A pin warp's map is smooth across its mesh (Clough–Tocher) where it was affine
  per triangle, so every pin-warped shape, saved ones included, redraws slightly differently:
  its bends lose their small corners.
- 2026-11-20 (the fixer's call): Pin-warp pins that land on one outline point (two pins off the shape on
  one side) move it by the mean of their drags. One point cannot hold two vertices, and keeping the first
  pin's drag left the second's handle moving with no effect on the shape. Pins on distinct outline points
  each hold their own (narrowed 2026-12-23, geom.warp D14).
- 2026-10-19: Constraint links on whole-node transforms. The transformed nodes are held as
  transformed and every node a link reaches gives way, its own constraints kept; their own
  constraints are carried unsolved, as before, and so is a link whose nodes all moved. A link that
  cannot hold does not stop the transform: it commits alone and `constraintLinkConflictsOf`
  reports the link. Core's hook is `PathEditExtension.finishTransform`, run as one of the
  `transformFollowers` dep's followers, which the `editAnchors` dep source adds.
- 2026-10-19: A path-edit drag that only previews until release (bend segment, corner, Tug,
  Poise, Sand, spiro insert) shows nothing for a frame its constraints cannot hold,
  since that frame commits nothing; the anchor drag still holds its last good frame.
- 2026-10-19: A constraint link is made by Alt-dragging an anchor in path edit (`linkAnchor`): it
  reads where the anchor was released, nearest anchor within 6 screen px first, then a segment,
  rather than asking the snap for what it held to, and puts the anchor exactly there. The link
  goes on the scene's first annotation layer, else on the edited node's.
- 2026-10-19: Linked nodes follow a move, resize or rotate drag through the drag's preview
  (`previewIds`/`previewPose`/`previewData`), as path edit's other nodes do, not through the
  scene's pose overrides, so mid-drag hit-testing and snapping still read them where they were. A
  frame an extension refuses previews the transform alone. A resize's frame is read from poses
  only, so a `data.path` node it scales previews its links from the unscaled path; the commit
  reads the scaled one.
- 2026-10-19: A broken constraint link is drawn on every canvas with `pathTools.constraints`, in or out
  of path edit, by a screen-space layer of its own (`createConstraintLinkMarks`): the link's
  constraint mark by the anchor it holds and a dashed line to where the link wants that anchor,
  both in the conflict red. A link that holds draws nothing there. The layer reads the committed
  scene, so a drag that breaks or mends a link shows it on release.
- 2026-10-24: With `svgNodesFromKit`'s `mark` decorator, a mark with children is written as a
  `<g>` of its own element and one `<g>` of its children, even when it neither clips nor copies,
  so a reader never mistakes a clipped child group for the mark's clip. Copies follow as baked
  groups and read back as further children of the mark. 2026-12-23 (the fixer's call): a mark read
  back with copies opens unclipped, its clipped children in a clipping group under it, because a
  clip on the mark would also hide each copy drawn past its outline. Draw tags that outer `<g>`
  `wd:role="mark"`. A mark whose own element is itself a group (text with a background or a
  clip) is not tagged and still reopens as a group.

- 2026-10-26/27 (agent batches 2–10): `transformPath` gives a far-out result an origin by default
  (`autoOrigin: false` opts out).

- 2026-11-09 (property tests): `parseSvg` drops a shape whose geometry it cannot store, a coordinate past
  float32's range from the path's origin either as written or once a transform carries it there, with the
  warning "reaches past the coordinates a path can store", as it drops a `<path>` with an empty `d`. Until
  then such a shape was kept with `Infinity` and `NaN` in its coordinates.
- 2026-12-07 (the fixer's call, scour fix 348): `svgNeeds` and `warmSvg` list a text node's own face, whose metrics place
  its first baseline when no layout does, but not a generic family such as `sans-serif`, so plain text in the default
  family still needs nothing loaded to serialize; under a `'substitute'` fallback whose family loads lazily, such text
  can still take its `dy` only once that family has loaded.

## Animation

- Ruled 2026-11-10: a hold of weight 0 released with a commit commits nothing, even under holds that
  cover the target outright, where a hold that weighs anything gives the committed value its own.
- Ruled 2026-11-10 (my call, overnight sweep): a simulation's alpha decays toward `alphaTarget` without passing it.
  An `alphaDecay` above 1 acts as 1 and lands on the target, and a negative one as 0, which never moves it; d3-force
  takes either unchecked, and above 2 alpha grew without bound to `Infinity`, which no finite input may give.
- Ruled 2026-11-20 (my call, audit round 55): a simulation node pinned to a non-finite `fx` or `fy` holds that
  coordinate where it stands, with no velocity, rather than taking the NaN or `Infinity` into its position.
- Ruled 2026-11-10 (my call, overnight sweep): a tween with its own `interpolate` or `interpolator` is handed exactly
  1 on its last frame (0 when it ends at its start, played backward), whatever its easing answers there, as a tween
  of numbers already ends at `to`: an easing such as `1 - cos(t π/2)` gives 0.9999999999999999 at 1. A d3
  transition's pose and numeric tweens then end exactly at their targets rather than at `a + (b - a) · 1`.
- Ruled 2026-11-10 (my call, overnight sweep): `d3Bind`'s `join` refuses a key the scene already gives a node other
  than a mark on the binding's layer with an error naming the key and the node, before changing anything, where it
  had failed partway with core's "id collision".
- 2026-11-11 (my call, d3 second property pass): a d3 transition's `duration(NaN)` throws a `RangeError` where it is
  set, as the animator's own tweens refuse one; an infinite delay never starts the item, and an infinite duration
  holds it at its start until interrupted. A delay past 2³¹ − 1 ms is waited out, through registry's new
  `after(ms, fn)`, which editor's `useAutosave` uses for its `delayMs` too.

- 2026-11-11 (my call, second property pass): an endless clock whose frames would move it past the double range
  stops at `Number.MAX_VALUE` and keeps its rate, rather than ending or throwing; a frame gap past the range counts
  as the largest double.
- 2026-11-11 (my call, animator second property pass): the animator's own clock takes the clock package's rule: a
  frame gap past the double range counts as the largest double, and the clock stops at `Number.MAX_VALUE`. An endless
  timeline there keeps its playhead inside its lap. A timeline's `duration`, root or nested, throws a `RangeError` on
  `NaN`, as d3's `duration(NaN)` does, and one below 0 plays as 0.
- 2026-11-11 (my call, animator second property pass): an event handler that cancels or seeks its timeline stops the
  rest of that frame's crossings; one that pauses it does not, and the events the frame already crossed still fire.
- 2026-11-17 (my call, audit round 33): `toClip` throws, naming where, on a timeline whose `duration` is infinite, as it
  does on any time, offset, weight or bezier point that is not finite: JSON writes each as `null`. A clip has no form
  for an endless timeline; leaving `duration` out lets it play to its last track's end instead.
- 2026-12-02 (my call, scour fix 151): a compositor spring or coast taken back to the main thread while it plays
  backward carries on as a tween along its path, which cannot retarget, so its `setTarget` and `setVelocity` throw
  until that tween ends, then do nothing. They had done nothing silently; honoring them would need a physics
  continuation that can run backward.
- 2026-12-06 (my call, scour fix 311): a spring, coast, or physics animation whose `preset` is not one of
  `SPRING_PRESETS`' own names throws at the call, `constructor` and `toString` included, rather than running on the
  default tuning.
- Open (animator second property pass, 2026-11-11): a spring or a coast ends at the first frame that finds it under its
  rest threshold, so where it ends depends on the frames: one at 0 → 1 (stiffness 120, damping 14, velocity 18.5)
  ends at a frame at 892 ms, but a single frame at 1062 ms finds it 1.0009 and still moving, and it runs on.
- Open (animator second property pass, 2026-11-11): a `loop` or `tweenLoop` starts each pass on the frame after the
  last pass ended, so every pass drops that frame's overshoot: 3 passes of 100 ms on 100 ms frames end at 350 ms, and
  on 1000 ms frames take a frame each. A timeline's loop carries the overshoot into the next lap.
- Open (animator second property pass, 2026-11-11): a tween, a sampled track, or a target tween between finite values
  whose difference passes the double range (`-1e308` to `1e308`) shows `-Infinity`, `Infinity`, or `NaN` midway. A
  tween's and a track's blend is blits', outside this repository; a target tween's offset, `from - to`, overflows in the
  animator's own offset arithmetic. The second pass's properties keep such endpoints out.
- 2026-10-11: `UseAnimatorOptions.setTimer`/`clearTimer` are gone. Timeline handles need
  `subscribePlayback`.
- 2026-10-11 (targets): a coast commits where it stops; `from` defaults to the committed value; an
  outside write to a moving node's pose wins and stops the move; `sceneToAdapter.getPose` answers
  the pose on screen mid-flight while `scene.get(id).pose` holds the destination; `tweenPose`
  joins its key so successive moves add, and `springPose` interrupts at their summed velocity.
- 2026-10-11 (targets): a coast a `tweenPose` takes over hands the distance it had traveled to a
  spring, under `pose:<id>`. An offset canceled under a hold stays on screen beside the hold and
  is committed as the target's last hold leaves; `target.stop({ commit: false })` drops it. Holds
  on an angle axis meet at their average direction by weight. A target's holds reach blits as one
  voice, and weasel no longer uses blits' `locus` or voice `weight`. `arrayAdapter` holds the pose
  on screen while a node moves, and an outside write to a moving node there is overwritten at the
  next frame. A container under `cascadeContainerPose` moves on its target and stops any move a
  descendant had of its own. `seek` and `edit` on a timeline sample their tracks at once, so a
  track's `onTick` is called from them too. `SceneCanvasApi.camera` hands out the canvas's private
  camera animator. A target table's rows run in a blits mix of the table's own.
- 2026-10-11 (targets): a hold released with a commit takes the share it covered of each move with
  it, and a spring's `setTarget(null)` commits where the spring had brought the value.
- 2026-10-11 (core split): the animator's names left core outright, and core re-exports none of
  them; parallax and minimap went the same way. `animator.stagger(items, delay).springPose(...)`
  is gone, replaced by `staggerSpringPose(animator, adapter, { items, delay, to })` in core.
  `Target` gained `committed()`, `commit(value)`, and `axes`, and the animator exports `axesOf`.
  ui, diagram, d3, minimap, and labkit take the animator as a peer, and labkit keeps it out of its
  bundle.
- 2026-10-11 (skinning): weights are one array per joint name, indexed by point, with curve
  handles weighted like anchors. `autoSkin` gives a joint with no child no weight, so a limb needs
  an end joint. A bent path reaches the canvas as `PoseOverride.path`, with the override's pose
  set to the path's bounds, and a hand-written `RigScene` needs `update`. A live `SampledTrack`
  carries `targetName` and `interpolateName`, and a `TimelineEvent` a `name` and `data`; `toClip`
  throws on an `onTick`. A node holding a skeleton does not stop clipping its children by itself:
  a rig node sets `clipFromPose: () => null`.
- 2026-10-12: `rewind` on the pose animations.
- 2026-10-13: A rig posed with `rig.pose` stays posed across a `useRigNode` rebind. `RigEditState`
  gained `painted()` and `paint(next)`. A spring or coast with no `onTick` is not ticked every
  frame. A paused looping timeline seeked to its `duration` stays at the end. A skinned path's
  weights are spliced through anchor edits, not weighed again with `autoSkin`
  (`EditAnchorsDep.applyEdit` takes `origins`). `DerivedDep.path` answers a pose override's path
  ahead of a derived one. `animateOnSetPose` and `animateLifecycle` take the adapter methods they
  use, with changed type parameters.
- 2026-10-13 (pass 6): `loop: n` skips laps as `loop: true` does: a frame that skips whole laps
  fires the outgoing lap's tail and the lap it lands in, and `animator.watch` gets one `lap` event.
- 2026-10-13 (pass 6): `ClipValue`'s object arm is `object`.
- 2026-10-13 (pass 6): When a rig's joints change, the new seat takes over the placement and
  committed pose of every joint still named; a renamed joint stops moving.
- 2026-10-18: `<SceneCanvas poseTransition={{ transition, glides?, enter? }}>` glides what the
  scene writes through the same kind of transition `reflowTransition` takes, reading the new
  `scene.onPoseWrite`, which reports each change's net pose per node with an origin (`'call'`,
  `'ops'`, `'undo'`, `'redo'`, `'layout'`, `'untracked'`) and the edit's label. By default it glides
  calls, undos and redos, not action commits (`'ops'`); a node another override is showing — a
  drag's preview, a pose-target animation — is left to it. `enter` grows in added nodes. `onReflow`
  moved onto a `ScenePoseReports` interface `Scene` extends. AnimationDemo no longer uses
  `animateOnSetPose` or `animateLifecycle`, which stay exported.
- 2026-10-18: `scene.onPoseWrite` listeners take a second argument, the nodes the change removed
  (an undone add among them) as `PoseRemoval`s carrying the node, the pose it was shown at and its
  descendants. The seat's `exit` sees each off as a ghost — drawn on a `departureGhost` layer just
  above the scene, never in the scene, so nothing picks, selects or records it — fading to alpha 0
  through `transition.over(...)`, a new `AnimatedReflow` method; a plain `ReflowTransition` has no
  `over`, so with one a removal still vanishes. `exits` defaults to every removal but an untracked
  one. A node that comes back mid-exit returns from where its ghost was, at full opacity.

- 2026-10-28: `useAnimator` and `useSimulation` take `clock?: ClockHandle` and then run no frame
  loop of their own. The animator plays backward to a clock that goes back, but an animation that
  ended during a scrub is gone and a later seek does not bring it back; one started while the clock
  runs backward ends at once, as under `setTimeScale(-1)`. Changes made between clock frames still
  get one frame from the animator's own loop, and clock frames are skipped while nothing is active.
- 2026-10-28: A simulation on a clock takes one integrator step per `handle.step` ms (else
  1000/60), so `ClockSpec.step` is also the integrator's period; `onTick` fires per step. Its clock
  is meant to be `seekable: false`: time going back owes no steps and the nodes stay put, rather than
  replaying from the start. Time stopped or settled owes none either. Changing `clock` carries a
  running simulation over to the new clock and leaves a `stop()`ped or settled one still, as a
  remount does (2026-11-08).

## ui, prefs, and theme

- 2026-12-23 (the fixer's call, scour fix 1362): an open `BarMenu` with `defaultOpen` whose last row an edit takes away
  opens again at its next row, since the reader did not close it. Leaving it closed until clicked was the alternative.
- 2026-12-23 (the fixer's call, scour fix 1362): with no `original`, `AssetEditor` measures changes from the first set
  that holds an asset to show, not from an empty one it mounted on, so a host still loading its assets keeps its draft.
- 2026-12-09 (the fixer's call, scour fix 469): a `Slider` thumb, shift-all, or region drag is lost, per the ruling
  that a thumb list changed from outside ends it, only when the list changes length (a thumb deleted or added). A
  value changed from outside cannot be told from a caller echoing or normalizing the drag's own preview, so such a
  change leaves the drag running. Comparing every value to the last preview sent was the alternative.
- 2026-12-08 (the fixer's call, scour fix 413): an empty key in a prefs schema group throws from `prefLeaves`, and so
  from opening a store, as a key with a dot does, since the empty path names the root and a leaf under it would share
  a path with one beside it. Keeping the empty segment in every path, as `prefLeafAt` reads `.enabled`, was the
  alternative.
- 2026-12-08 (the fixer's call, scour fix 401): a scope read's fallback (`absent`, a leaf's `default`) is read as it
  is, never resolved as a split value, though it be a `PrefScope`: `prefScopeValue`, a store's reads, conditions, and
  its CSS all stop there. Resolving such a fallback once under the same selection, as a secondary default, was the
  alternative.
- 2026-12-07 (my call, scour fix 370): a prefs schema key is any JavaScript identifier, in any script (`颜色`,
  `цвет`), not only an ASCII one, so the schema editor makes a key from a name written in a non-Latin script and
  takes one typed. Keeping keys ASCII would leave such a name with no key made from it.
- 2026-12-07 (my call, scour fix 355): where two owners' switches pass through one leaf, the nearer owner decides what
  in it stays live: its own switch is spared even where the outer owner's condition does not read it, and the rest of
  it stays disabled, the outer owner's switch included. Sparing only what every owner on the chain reads, which the
  ruling worded, locks the inner switch behind the outer and the outer behind the inner.
- 2026-12-06 (the fixer's call, scour fix 301): `SpanStrips`' column of leads is as wide as its widest lead up to 40%
  of the stack (`fit-content(40%)`), a longer lead cut short with an ellipsis, so the strips keep the rest. A
  consumer-set cap, such as a `--span-strips-lead` property, was the alternative.
- 2026-12-06 (the fixer's call, scour fix 301): a `SpanStrip` span whose `fill` or `ms` is NaN reads it as 0, so it
  draws empty or takes no length. Treating a NaN fill as no fill given, which draws it full, was the alternative.
- Open (2026-11-18, accessibility sweep): theme tokens drawn as text miss WCAG's 4.5:1 on the surfaces they sit
  on, measured by axe over every ui and labkit story in both modes (`apps/forge/a11y.suite.tsx`, which
  lists the stories in `a11y.known.ts`). The status bases as text on `gray-50`: danger `#d94a3f` 3.85:1, warning
  `#d99a3f` 2.22:1, success `#2ec27e` 2.11:1, info `#7ab8d4` 2.00:1; danger on `gray-800` 4.14:1. The muted grays
  on `gray-50` (`#828284` 3.52:1, `#9b9b9d` 2.54:1, `#89898b` 3.20:1), the accent `#6a62d4` 4.47:1 on `gray-50`,
  and the tinted chips (`ToggleChips`, `PrefKindBadge`, `Subpanel` tints) fall short too. No color was changed:
  whether status text takes a darker step of each hue, or the bases change, is a theme call.
- Ruled 2026-11-10 (my call, overnight sweep): a tiling's `columns` is held to at most 2^24, so an `Infinity`
  count lays its items out in one row with finite, whole tracks; past that, a stretched row's tracks stop being
  whole numbers. Why: an input past the double range is handled at its limit.
- Ruled 2026-11-10 (my call, overnight sweep): an ordered slider thumb whose neighbor leaves no room for the gap
  it keeps sits between its neighbors, and failing that inside its bounds, never past them; a drag and a track
  click clamp it to the thumb's own bounds as its keys already did. Why: the bounds are the thumb's limits, and
  the old answer, a gap past the neighbor, left them.
- Ruled 2026-11-10 (my call, overnight sweep): a `range` sweep rounds a step to twelve digits only where that
  is within float drift of it, and walks its ends exactly, so a start of `123456.7890123` is not shortened.
  Labels still show twelve digits, and `frames` of a run that ends always shows that end. Why: "both ends
  included" names the ends given.
- Ruled 2026-11-10 (my call, overnight sweep): `encodeUrlHash` writes a lone surrogate as U+FFFD with a
  warning, and the JSON adapters write a `bigint` as its decimal digits with their usual loss warning. Why: a
  writer writes a placeholder and warns rather than throw on a value it cannot keep.
- Ruled 2026-11-10 (my call, overnight sweep): `urlHashAdapter.delete` of a key the fragment does not hold
  leaves the fragment alone, and `RecordCache.delete` of a record whose delete is still queued does nothing
  and reports nothing. Why: an edit that would change nothing does nothing.

- 2026-11-11 (my call, second property pass): a highlight index that names no item (past the end of a list that
  shrank, negative, or not a whole number) steps, types, and keys as no highlight does in ui-input's `stepStop` and
  `typeaheadMatch`, so Down from past the end lands on the first stop even without wrap, as `tabStep` already reads a
  target gone from the order.
- 2026-11-11 (my call, second property pass): a slider key back into the range from an endless end's stop moves a
  press at a time from the range's end and lands on the step grid, which starts at the range's start; one that would
  cross the whole range stops at its far end, not on the far end's stop.
- 2026-11-11 (my call, second property pass): a record cache that hears another writer change a record while only a
  write of its own is on its way reads the record back from storage once that write lands, and takes what it reads
  as a remote change; the change still reaches `onOverruled` when heard.
- 2026-12-02 (my call, scour fix 142, under the 2026-11-30 ruling to compare versions before taking a cross-tab
  change): no adapter carries a version, so a record cache reads storage back, and takes what it holds, for any change
  heard to a record it has written in the last `retryMaxMs`, and at most 30 s (a window ruled 2026-12-06), rather
  than taking the change. Versioned records would change what is stored.
- 2026-12-02 (my call, scour fix 142): `defaultStorage()` and `fallbackStorage` give the preferred adapter 5 s to
  answer before falling back, so an IndexedDB open blocked by another tab's connection does not hang every caller; a
  slow first open past that uses localStorage for the page.
- 2026-12-02 (my call, scour fix 142): `pickFile` called where `navigator.userActivation.isActive` is false resolves
  null at once with a warning rather than rejecting; a browser without `userActivation` still clicks and waits.
- Open (2026-11-11): a record cache with `retryMs: 0`, or a negative one, tries a failed read or write again every
  tick for as long as storage fails, since doubling 0 leaves 0; nothing floors the backoff.
- 2026-11-11 (my call, modes/registry/select/menu second property pass): `matchQuery`, a menu's access letters,
  and ui-input's typeahead compare text composed (NFC), so `é` and `e` followed by U+0301 read alike. A query that
  is a lone combining mark no longer finds one the text composed into the letter before it.
- 2026-11-11 (my call, same pass): select's presses, ranges, and store read ids as a `Set` does, `NaN` one id and
  `-0` the same as `0`, as ui-input's selection values do.
- 2026-11-11 (my call, audit round fifteen): a menu takes a space typed within the typeahead window of a letter
  as part of the search, as `rowKey` lists and the hud list do, so typing "save a" finds "Save As…" rather than
  choosing "Save" at the space. A space with no live search still chooses.
- 2026-11-20 (my call, audit round 53): the same holds for every one-character key, not only a space, while the
  search it extends still finds a row: a letter extends it before access letters are read, and `+`, `=` and `-` are
  typed rather than stepping a number row, so "bo" reaches "Bold" past an "Open" whose access letter is `o`. A key
  that would leave the search finding nothing goes on as with no search, so a space there chooses.
- 2026-12-07 (the fixer's call, scour fix 380): `foldText`, and so `matchQuery`, typeahead and menu access letters,
  folds a letter whose capital is several letters to those letters, so `STRASSE` finds `Straße` and `fi` finds `ﬁ`.
  Other letters lowercase as before, so the dotless `ı` stays apart from `i`.
- 2026-11-18: A keystroke whose bindings' actions all refuse it says why in a toast: `ToastRegion` tells it by
  default (`refusals={false}` opts out), titled with the action's label and reading its reason, one at a time, and
  of several regions only the one mounted last. An autorepeat and a `keyHeld` binding tell nothing, and nor does a
  keystroke anything on the page `preventDefault`s within a task.
- 2026-11-18: `Select`'s open list, `ComboBox` and `Tabs` land their arrow keys on a disabled item and never choose
  it, through React Aria's untyped item-level `disabledBehavior: 'selection'` for the lists and a kit-held selection
  for the tabs (`components/heldItem.ts`). A closed `Select`'s arrow keys still pass over a disabled option, since
  they change the value.
- 2026-11-18: `useRovingTabIndex` takes `disabled: 'skip' | 'stop'`, default `'skip'`, and no longer calls
  `onAction` for an `aria-disabled` item. `CommandPalette`'s arrows land on a disabled row.
- 2026-10-20 (overnight pass): `useRovingTabIndex` swaps Left and Right under right-to-left, in
  `horizontal`, `both` and grid layouts, reading the container's computed `direction` at each key
  unless the new `dir` option says otherwise. ui declares its own `RovingDirection` rather than
  depend on `@weasel-js/text` for `TextDirection`.
- 2026-10-20 (overnight pass): Every params surface reads a leaf's value through `prefValueOrDefault`
  (`@weasel-js/prefs`): the held value, else the default, with `undefined` and `null` both absent,
  except a paint's `null`, which means no paint. A clearable leaf holding nothing shows cleared,
  so labkit now draws a clearable number empty where its key is missing. `SelectionPanel` keeps its
  unset state for a node without the property. `Bar` and `MenuBar` still draw a missing path unset.
  path-tools' corner panel reports `shape: 'none'` where it passed `null`.
- 2026-10-20 (overnight pass): In `PrefSchemaEditor`, only a node added in this session takes its
  key from its name; a baseline pref keeps its key when renamed, and Changes and `onSubmit` carry the
  name change alone. The Key field stays the way to change a key deliberately.
- 2026-10-20 (overnight pass): `useLeafAction`'s `reason` is renamed `disabledReason`, the prop
  `BarActionButton` reads, so a bar button and a panel row explain themselves the same way. A bar
  button disabled with a reason (ActionBar, BarAction, the loupe) is now focusable and
  `aria-disabled` rather than natively `disabled`; pressing it still does nothing.
- 2026-10-20 (overnight pass): `useRovingTabIndex` takes `columns` and `groupSelector`, and
  `ToolPalette`'s `columns` uses them, each `[role="group"]` starting a row. Left and Right step in
  reading order and wrap; Up and Down stop at the first and last rows (APG grid) and leave the key
  to the page; moving into a short row lands on its last item; a disabled target makes Up and Down
  skip that row; Home and End stay whole-set (toolbar, not APG grid); `orientation` is ignored when
  `columns` is set. The grid is read from DOM order, not measured layout. `rovingTarget` and
  `rovingGridTarget` are now exported.
- 2026-10-11: `label` and `separator` are `PrefKind`s in `@weasel-js/prefs` (`cce05ca5f`), which
  reverses an earlier call that a label was a leaf only the UI knew. `applyTheme` returns a
  release. `isPlainObject` rejects class instances in theme, prefs, labkit, and forge.
  `CurveEditor` draws `value` whenever no anchor is held, so a consumer must write `onInput` back.
  `RecordCache.set(name, undefined)` is a delete for every consumer.
- 2026-10-12: `--wzl-z-modal` is 1000; gradient handles are 10px; `Tree` lost `onExternalTarget`;
  `tone` and the plot, curve, and badge colors take a `ColorSource`, in hud and forge too; a rail
  page draws in schema order; a `Timeline` with no `transport` draws the readout and Graph switch
  only. New: `win9xTheme` and `platinumTheme`, unit expressions, and per-axis units.
- 2026-10-13: "None" is offered on every paint nested in an object leaf, and a record with no
  `paint` reads as None. A `ColorList` item may be a `ColorSource`. A closed `PrefsStore` warns on
  its first write. A band's `aria-label` carries its range. The bevel themes reach checkbox,
  radio, switch, popover, tooltip, `Dialog`, tabs, sliders, the segmented control, and toolbars.
  `overflow="menu"` on `Bar`, and `QuantityText`, are new.
- 2026-10-07: `@weasel-js/ui` depends on `@weasel-js/react`.
- 2026-10-13 (pass 6): `GradientEditor` edits one selected stop in a single row under the track.
  The per-stop row and its `Stop N at X%` labels are gone, the blend-space switch sits below the
  row, and `selectedStop`, `onSelectedStopChange`, and `disabled` are new.
- 2026-10-13 (pass 6): `ToggleBar`'s `minimal` is the bare rounded segments the other bars draw,
  and `size` sets a minimal bar's font size on all three.
- 2026-10-13 (pass 6): `ActionBar` is a `Bar` of `action` leaves: `icons` takes icon names, and its
  `data-testid` attributes are gone. `PrefGroup` and `PrefSection` gain `overflow` (`'scroll'` or
  `'menu'`), with `scroll` the default.
- 2026-10-13 (pass 6): `PrefLeaf` gains `heading`: `PrefsForm` draws that leaf's control in its
  group's heading and drops its row.
- 2026-10-13 (pass 6): `QuantityText` gains `mute`, and `Slider`, `BandEditor`, and `Transport`
  draw their numbers through it. `MenuButton` rows take `href` and `isCurrent`, and its trigger
  takes `bare`.
- 2026-10-13 (pass 6): `colorSourceCss` writes a source that only names a theme color as
  `var(--wzl-...)`.
- 2026-10-13 (pass 6): `docs/conventions.md` gains a "Shading" rule: a control's own shading stays
  black or white at an alpha, with no token.
- 2026-10-13 (pass 6): A condition reads a setting of `over` the way the surface reads its own
  leaves.
- 2026-10-13 (pass 6): New: `draftChangedAssets`, `entriesDisabled`, `entryDisabledAt`, and
  `PARAMS_TEXT_WAIT_MS`.

- 2026-10-25 (overnight batch): When a `Bar`'s ordered `actions` run lists one action twice, both copies
  sit at that key's place in the order.
- 2026-10-25 (overnight batch): `Bar` and `MenuBar` conditions read a leaf's default where `values` lacks
  its path, as `PrefsForm` does.
- 2026-10-26/27 (agent batches 2–10): `Tree`, `ItemList` and `LayerList` typeahead cycles on a repeated
  letter, as menus do. Jog and Transport stay left to right in every locale.
- 2026-11-10 (property tests): A `duration` in the units form reads a seconds decimal in either mark, as the
  clock form does, so `1.500s` is a second and a half in `de-DE` though the locale groups with a period.
  `parseUnitExpr` throws on a literal past the range of a number.
- Ruled 2026-11-10: `parseUnitExpr` reads adjacent terms as one value only when every term carries a unit;
  `2 3` and `1ft 2` throw, as `parseNumber` refuses `5ft 3`, rather than supply an operator nobody typed.
- Ruled 2026-11-10: `resolveUnitExpr` throws on a division by zero, and on any result past the range of a
  number, as `parseUnitExpr` already did for a literal.
- Ruled 2026-11-10: a split pref read under `weights` gives an infinite weight the whole blend, the
  limit of an ever-heavier weight. Several infinite weights, a nested product that overflows to
  `Infinity` among them, blend among themselves at equal weight, and the finite ones drop out; the
  blend is never `NaN`. Members whose nested product underflows to 0 everywhere share it equally.
- 2026-11-10 (property tests): `parseTokenValue` unwraps a font family only from a matched pair of quotes, so
  a half-typed `'Open Sans` keeps its quote rather than losing it. Not ruled: chosen so a stack read back
  from what it wrote is unchanged.
- Ruled 2026-11-10: a theme name or axis value holding U+0000 is written with U+FFFD in its place, CSS's own
  reading, both in the attribute theme stamps and in the selector `wzlAttr` builds (`wzlValue`, `axes.ts`).
- 2026-11-10 (property tests): `blendTheme` follows the split-pref ruling above: an infinite share takes its
  whole axis, split equally among several infinite ones, and the finite shares on that axis drop out. It
  used to blend to `NaN`. Not ruled: chosen to match prefs.
- Ruled 2026-11-10 (my call, overnight sweep): `byRank`, and with it the tool palette's group and tool orders,
  ranks a key that its order names twice by the first place it is named; it used to take the last. Why: an
  earlier mention in an order list is the one a reader would take as meant.
- Open (2026-11-10, property tests): the timeline's `insertKey` seeds a new key with what the track reads there,
  which leaves a linear stretch's motion as it was, but in an eased stretch each side runs the easing again
  (`easeInQuad` from 0 to 100 reads 56.25 at 75 ms, and 43.75 after a key at 50). Its doc said an insert never
  changes the motion and now says linear stretches only. Whether an insert should split the easing, where the
  easing allows it, is open; the property draws linear tracks only.
- Ruled 2026-11-10 (my call, overnight sweep): registry's `isPlainObject` takes a prototype from another realm
  as its `Object.prototype` only when it holds its own `hasOwnProperty` and `isPrototypeOf` as non-enumerable
  functions, so a bare `Object.create(null)` or a dictionary with entries of those names standing in as a prototype
  is not one. storage's JSON check had the stricter test; the two
  are now one definition.
- Ruled 2026-11-10 (my call, overnight sweep): `deepEqual` reads an array's hole as `undefined`, so `[, 1]` equals
  `[undefined, 1]`: a hole reads as `undefined`, and JSON cannot tell the two apart either.
- Ruled 2026-11-10 (my call, overnight sweep): `matchQuery` folds `ς` to `σ`, as Unicode case folding does, so a
  text holding the query exactly matches it wherever the sigma falls.
- Ruled 2026-11-10 (my call, overnight sweep): an emitter's unsubscribe releases only the subscription it came
  from: called again after its listener subscribed anew, it does nothing.
- Ruled 2026-11-10 (my call, overnight sweep): a listener subscribed both to a mode registry and to a
  `createScopingDim` or `createModeDecorations` built on it holds two subscriptions, so it hears a mode change
  from each, and leaving one keeps the other. Sharing one subscription is what let leaving one drop both.
- Ruled 2026-11-10 (my call, overnight sweep): `freshId` throws a `RangeError` when counting from `from` would run
  past the largest number, rather than loop.
- Ruled 2026-11-10 (my call, overnight sweep): a menu number row's default display stops at 20 decimal places,
  quantity's cap, so a value with more reads back within half the twentieth place, and one under 5e-21 as 0. Left
  as is: a row that needs finer values names its own display.
- Ruled 2026-11-10 (my call, overnight sweep): `UnitField`'s default display stops at 20 decimal places too, so
  text it shows for a finer value (5e-324, 1.0000000000000001e-7), typed back, commits the rounded value. Left as
  is, as the menu row's ruling above leaves it; its property retypes only values the display holds exactly.
- Ruled 2026-11-10 (my call, overnight sweep): `sampleByInterpolation` takes a fractional samples-per-segment as
  the whole count below it and a `NaN` or infinite one as 1; `sampleEasing` takes a fraction the same way and a
  negative or non-finite count as 0. Why: the count is of samples, and a fraction dropped every anchor after the
  first, `NaN` gave no points, and a negative count threw.
- Ruled 2026-11-11 (my call, theme second pass): `theme` and `variant` cannot name an axis. `defineTheme` throws and
  `derive` reports it, because `applyTheme` stamps `data-wzl-theme` and `data-wzl-variant` itself and such an axis's
  rule matched nothing. `applyTheme` does not check a `Theme` built by hand. Renaming the attributes instead was
  the other way out.
- Ruled 2026-11-11 (my call, theme second pass): axes loaded malformed are reported, and the rest derives: an axis
  named `__proto__` (a selection cannot hold it, as a record cannot hold a token of that name), and one whose
  default is not a string, which gets no value in a full selection, so a `by` on it reports a missing axis value.
  An axis with no values enumerates no selections, so it bakes nothing.
- 2026-11-22 (my call, audit round 72): an axis value named `by`, one whose entry is not an object, and one whose
  `scheme` is neither `dark` nor `light` are refused: `derive` reports each as `invalid` at `axes.<axis>.values.<value>`,
  and `defineTheme`, `fromDtcg`, and `emitCss` throw. A `by` value can hold no branch, and a scheme is written into
  CSS as it stands. Skipping the bad value and emitting the rest was the alternative.
- 2026-11-11 (theme second pass): `derive` reports a semantic rule whose fields have the wrong types as `invalid`
  (`engine/ruleShape.ts`), and `axisDependencies` leaves it out, where both threw. A categorical ramp's `surface`
  gate takes a 6-digit hex only, as its anchors do. Not ruled: chosen to match the shape checks derive already made.
- 2026-11-20 (my call, audit round 60): `generate` given more anchors than `count` keeps the first `count` of
  them and reports the palette infeasible, and `derive` reports a categorical ramp's extra anchors as `invalid` at
  `ramps.<name>.anchors` while still deriving its steps. Throwing was the alternative; the theme editor's count
  slider can pass below the anchors it holds mid-edit.
- 2026-11-20 (my call, audit round 60): `derive` reports a pin or component whose `value`, `type`, `description`,
  `alpha`, or `scope` has the wrong type as `invalid` and makes no token of it, keeping what a rule produced
  beneath a pin. An `alpha` outside 0 to 1, on a pin or a semantic `ref`, is reported the same way, as its
  documentation gives that range. Dropping only the bad field was the alternative.
- 2026-11-21 (my call, audit round 64): a categorical ramp's anchor fills the step its `name` names, and the other
  swatches fill the remaining steps in palette order. An anchor naming no step of the ramp, or a step an earlier
  anchor fills, is reported `invalid` at `ramps.<name>.anchors.<i>.name` and fills a step no anchor names, so the ramp
  still derives. Failing the ramp was the alternative; the theme editor's anchor list names new anchors by hue, not by
  step, and holds them mid-edit.
- 2026-11-30 (my call, audit round 113): `blendTheme` (so `applyTheme` with `weights`) does not mix a token of the `z`
  group: it takes the heaviest selection's value, as for any value that cannot blend, since a stacking rank in
  between means nothing and `z-index` rejects a fraction. Rounding the mix was the alternative; a unitless number's
  type does not say it is an integer, and rounding every integer-valued one would step `gloss` and `leading-tight`.
- 2026-11-30 (my call, audit round 97): `flattenTokens` (so `fromDtcg`) throws on a nested group, naming it, and on any
  other non-token entry under a type group. Recursing was the alternative; the flat naming rule would name `color.gray.100`
  just `100`, a custom property nobody means.
- 2026-12-23 (the fixer's call, scour fix 1195): `fromDtcg` throws on an alias `{group.name}` whose target the document
  defines only under other groups, naming the token, the alias, and the real group. A group the target has in any mode or
  override layer, or as its type in the base theme, is accepted, and a target only the base defines is not checked.
  Ignoring the group, as a flat token name does, was the alternative.
- 2026-12-23 (the fixer's call, scour fix 1195): `applyTheme` reads the style root when it is called, so an element
  applied while detached and then mounted into a shadow root is unstyled until it is applied again, as its doc comment
  now says. The platform gives no signal of the move. Warning on a detached element was the alternative, but applying
  before mounting into the document works and is common.
- 2026-11-21 (my call, audit round 64): `generateTokens` refuses a set of themes in which one theme or selection
  lacks a token another holds, naming each gap, because `themes.ts` types every selection as a record of every
  `TokenName`. Typing a selection as a partial record was the alternative; it would make every reader of `THEMES`
  handle a token that is missing.
- 2026-11-21 (my call, audit round 64): `emitCss` declares a token that depends on several axes in the blocks of every
  subset of them too, valued at the left-out axes' defaults, so an element stamping only `data-wzl-mode` (as the site's
  color mode does) reads such a token at that mode. Attributes split across nested elements combine (ruled
  2026-11-30, Mike): an element stamping only `data-wzl-density` reads the mode its nearest ancestor stamped, and an
  element stamping an axis inside a non-default theme reads that theme's values. Each axis value and theme sets a
  toggle property (`--wzl\.mode\=light`, empty when on and `initial` when off), and a block whose token varies on what it
  leaves out picks the value through `var()` fallbacks gated on them. An element stamping only `data-wzl-theme` still
  reads that theme at its defaults.
- Ruled 2026-11-30 (Mike, scour fix 150): `derive` reads an inherited entry at an axis value only a descendant adds
  as the theme that wrote it would at its default, as `tokenAt` and the stylesheet already did, so the parent's `by`
  entries report no missing value there and a child's rule measuring them sees what the runtime shows.
- Open (2026-11-11, theme second pass): a token a theme produces at only some selections still shows at the others
  in the stylesheet, which cannot unset it: a reference to it there reads the value from where it is declared, while
  `resolveTheme` has no token. Only a definition with issues does this. The same holds across `extends`: a child
  that redefines a ramp with fewer steps still shows the parent's dropped steps at runtime, and `derive` of the
  child lists none of them, with no issue. Whether derive should report a step it drops from the parent is open.
- 2026-11-14 (the lane's call): a row's auto, changed, reset, and error state is set by `<RowScope>` around the row
  rather than by props on it, as `<Disabled>` holds it. A scope inside another overrides only the fields it names,
  and a row takes the state for itself, so a row nested in its control starts with none. `PropertyRow` is the one
  row that draws it; `PropertyField` and `DialogRow` stay as a row with its control already in it, and the selection
  panel's `LabeledRow` keeps its own grid layout and reads only `onReset`. labkit's `ControlRow` and the form's
  `LeafRow` set the scope; a labkit custom row renderer is not wrapped in one, and sets its own.
- 2026-12-26 (scour theme_4 D42): `themeFromPrefs` leaves out a stored pin whose reference cannot be followed over
  its base (a token not defined at a selection, or a cycle the pins make), only at the selections where it fails,
  and warns once in development naming the token and its text, so a theme prefs form mid-edit still renders and its
  preview agrees with it. `themePrefsPins` still reports the pin and `resolveTheme` still throws on one. The
  alternative was refusing the edit in the store.
- 2026-12-26 (scour theme_4 F33): an override hook marked `varies` (`button-icon-size`, `params-label-tracking`,
  `tree-indent`, and the rest in `packages/theme/src/hooks/`) falls back to different values at different reads, so
  the theme prefs schema shows it as it shows a `noPinDefault` hook: empty, with no default. An empty value is no
  pin, and anything typed is one, its listed `value` (`none`, `14px`) included; a numeric one keeps its number leaf
  and unit, its kind taken from that `value`. A hook with one fallback still pins nothing when held at it, compared
  in the leaf's own form, but only where the base theme leaves the hook at it too. The alternative was showing the
  per-read values from the description. `check:token-reads` holds every other hook's reads to its value.
- 2026-12-26 (scour theme_1 D32, the ruling's direction): `fonts.css` declares `font-family` and `font-weight` again
  on an element stamping only `data-wzl-mode` or `data-wzl-density`, as on a `data-wzl-theme` root, at no specificity,
  so an axis-only element sets its text in the face and weight its tokens hold there. The cost: an axis-only element
  inside a container with a consumer's own face goes back to the kit's face, as a `data-wzl-theme` element already
  did. The file names only the built-in axes; a theme varying its font along its own axis needs the same rule.
- 2026-12-26 (scour theme_4 D40, the ruling's direction): a nested `ThemeProvider` publishes what its wrapper's CSS
  computes: a token its theme leaves out comes from the provider around it (custom tokens included, each `var()`
  expanded against the outer record), except a built-in token varying along a built-in axis the wrapper stamps,
  which `tokens.css`'s bare axis blocks declare again there at the built-in value. `themeContextValue` takes the
  outer record as an optional last argument for a host publishing without a wrapper. `resolveTheme` keeps filling
  from the built-in theme, for a theme with no provider around it. Filling from the built-in theme always was the
  alternative, which leaves canvas readers disagreeing with the DOM under a partial theme.
- 2026-12-26 (scour theme_4 F36, the ruling's direction): a `ThemeProvider`'s first markup carries its theme's
  declarations (the filtered values and `color-scheme` its rule holds) in the wrapper's inline `style`, the caller's
  `style` spread after them, and its layout effect applies the theme and takes back off each one the caller's style
  does not set. A child measuring in its first layout effect so reads its own provider's theme in any root, with
  any variant; the early stylesheet hold in the ambient document is gone. A host-supplied root prop, telling the
  provider which root to hold its rule in before its wrapper is reachable, was the alternative.
- 2026-11-22 (my call, audit round 67): a `Bar` along a curve draws no `framed` strip and does not `wrap`; it warns
  when given either rather than drawing a strip along the curve. A `framed="status"` bar there is still a `<footer>`.
- 2026-11-23 (my call, audit round 79): in the theme editor, editing a token whose own pin varies by an axis the
  theme does not declare replaces that pin with the typed value, and resetting it removes the pin, since such a pin
  applies at no selection. Refusing the edit with a message was the alternative.
- 2026-11-23 (my call, audit round 77): folding a nested row on a `Timeline` drops a key or segment selection on a
  row under it, reporting `null` to `onSelectionChange`, and a `selection` a consumer gives on a row not drawn opens
  no inspector, as Delete already deletes nothing for it. Keeping a hidden selection live in both was the alternative.
- 2026-11-26 (my call, Timeline scour): a read-only `LayeredCurveEditor` still refuses every press and key by default,
  and `readOnlyPresses` lets them reach its layers while the consumer refuses the edits they report; `Timeline`'s
  graph sets it, so read-only keys and segments select there as in dope mode. Letting a generic layer editor pass
  presses when read-only by default was the alternative, which would trust every layer to refuse its own edits.
- 2026-12-07 (my call, scour fix 361): a `Timeline` ruler that seeks is a focusable slider named "Playhead": an arrow
  steps the playhead a hundredth of the window shown, Shift or the Page keys ten, and Home and End go to the ruler's
  bounds. Held read-only or disabled, it takes no focus, as it scrubs nothing.

## Diagram, audio, and labkit

- 2026-12-25 (the ruling's direction, scour fix 1769): an audio voice holds its bus for an interval, from its
  start to the least of three deadlines kept apart: its own end (where it plays out, or its release does), its
  fade's end, and a steal's cut naming its thief. One function (`settle` in `voiceSlots.ts`) writes that end to the
  source and to the processor's hold. A steal is decided by who sounds at the incoming voice's start, by the rule the
  processor's guard uses (`makeRoom`, now shared), so a voice with no length takes no one's place, and a booked voice
  that will have ended is not cut. Steals stay revocable until their time: every one still to come is decided again,
  in start order, when a voice is seated or freed or an end moves, and a withdrawn cut moves a node's stop to
  `Number.MAX_SAFE_INTEGER` seconds (a source takes no `stop(Infinity)`) and sends the processor a `cut` with `at`
  null. A worklet voice's end comes from its duration and release at the call, and moves on a release. So two voices
  booked in turn on a one-voice bus each play until the next starts, where the second used to discard the first.

- Ruled 2026-12-22 (fixer's call): after routing and nudging, an avoid commit rechecks peer labels
  against the final routes and tries up to three repair passes. It keeps the earliest arrangement with
  the fewest crossings and keeps a found route if a retry fails. If spreading a repaired channel
  reintroduces more crossings, the commit may keep the repaired routes without the new spread. The fallback connector could cross
  shapes, so a remaining label crossing takes precedence over losing the route.

- Ruled 2026-12-22 (fixer's call): an avoid obstacle for a container header carries the container's id
  and `part: 'header'`. Authored ids may have any suffix or prefix, so a derived string id cannot reserve
  a namespace. `headerIdOf` is removed.

- 2026-12-27 (the ruling's direction, scour fix 2216): an effect runner's `drawn` takes the `runner.state` that was
  drawn instead of its run, a breaking change, and releases every run published before what that state shows. States may
  be skipped, repeated, or told late. A state the runner did not hand out, such as a copy, is ignored. Counting
  `drawn(undefined)` calls against resets was the alternative; two resets seen in one render left a run's previews open.

- 2026-12-16 (my call, format coverage stage 2): a container, pool or lane whose size somebody set warns on every DOT and
  Mermaid export, since the size is gone. One built at a size its data did not give records it as `laidOut` and stays
  quiet while it keeps that size. Where the box stands is never reported: an empty one dragged elsewhere says nothing.
- 2026-12-16 (my call, format coverage stage 2): a label point a layout chose is marked `laidOut: true` inside its `at`,
  so whoever writes a new `at` drops the mark. A point with no mark is the author's, so a chart saved before this with
  laid-out labels warns on export until its layout runs again. Guessing from the value would silence a point read from
  a draw.io file. A dragged label was never stored as a point: it is a fraction of the route with `dodge: false`.
- 2026-12-16 (my call, format coverage stage 2): a shape with text whose least size is 36 or under says nothing of it when
  written as Mermaid, since any line of text outgrows that. The DOT reader gives every circle of no set size that one.
- 2026-12-16 (my call, format coverage stage 2): a draw.io box behind text goes unreported where it is the color of the
  shape it is on, a shape naming no fill counting as white.
- 2026-12-16 (my call, format coverage stage 2): a draw.io label keeps "nothing moves it" as `weaselDodge=0`, a style key
  draw apps ignore, as `weaselRole` is.
- 2026-12-15 (my call, format coverage stage 1): a DOT attribute set as a default (`node [xlabel=x]`) that no shape or
  connector takes is no longer reported, nor is any attribute set to `""`, Graphviz's default.

- 2026-12-10 (my call, guided scour fix 697): a `TrialOverview`'s box takes focus and moves the stage's camera from the
  keyboard: each arrow moves the visible rect a tenth of its extent that way, and Home centers it on what the overview
  frames. A modifier held passes the key on, and the keys it takes never reach the stage's own keyboard.

- 2026-12-24 (the ruling's direction, scour fix 1726): a bypassed live audio stage sends out of each output the
  first of its inputs of that output's type that a planned node sounds into, and an output with no such input carries
  nothing; it no longer falls back to an input of another type. Inputs fed only through bypassed sources count as
  unfed, and a bypassed Mix carrying several sources into a single-wire input fails that input (diagram.effect.audio
  D38, D44, D50, D51).
- 2026-12-09 (my call, scour fix 491): a live audio stage with more than one sounding wire into an input not marked
  `many` is left out of the plan with an error naming the input, rather than summing them. Why: `EffectPort` makes
  one wire the default capacity, and the shipped audio stage types mark every input `many`.
- 2026-12-08 (my call, scour fix 394): an action drawn by labkit's `sectionTree` called with no `setConfig` throws
  when its `run` writes, naming the path, rather than the write going nowhere. Its `run` still gets the config and its
  config path, so an action that only reads works without one.
- 2026-12-07 (my call, scour fix 367): a loupe's `onLens` replaced while a lens is up is told null and nothing after,
  and the replacement is told the lens that shows (the same object), so the drawing moves to its new owner. An inline
  `onLens` that changes on each parent render is told null and the lens again each time; a host keeping derived state
  from it passes a stable callback.
- 2026-12-07 (my call, scour fix 352): a labkit camera's own `contributions` and those `CameraContributionsContext`
  hands it are merged with core's `mergeContributions`, so a contribution id or dep name given by both throws, as a
  surface's do, rather than the host's binding entry quietly replacing the camera's while both installed the rest.
- 2026-12-07 (my call, scour fix 354): a `SingletonExperimentProvider` whose trial is removed, through its store or by
  another tab sharing the lab, warns and adds the trial again from its `initialConfig` and `initialState`, as a reload
  would, showing its `fallback` meanwhile, rather than rendering its children with no trial for `useTrialState` to find.
- 2026-12-07 (my call, scour fix 349): inserting, removing, or moving a git graph command, or changing its kind, keeps
  each cherry-pick on the commit it named, renaming it to the id the replay now gives that commit. A pick naming a
  commit the edit takes out is renamed to an id no commit holds (`#2 (removed)`), so the replay stops at it; dropping
  the pick with its commit was the alternative (2026-12-15).
- 2026-12-23 (the fixer's call): a git graph command that changes kind between commit, merge, and cherry-pick still
  makes the commit at its place, so the cherry-picks naming it follow it to its new id. Only a change to a branch or a
  checkout marks them `(removed)`. `setGitCommand` treats the command it replaces the same way.
- 2026-12-07 (my call, scour fix 349): a git graph commit with no id skips every `#n` a commit or merge command gives
  as its id, later ones too, so clearing or adding an id never makes a later explicit id collide. A graph whose later
  explicit `#n` used to stop the replay now runs, and its anonymous commits before that point can take other ids.

- 2026-12-06 (my call, scour fix 321): a trial's `useTrialConfigChange` handlers run for a write to a setting its
  config is drawn over (`over`), inside the write's step, handed the trial's config with that setting's shared value
  at its path, after and before. The instrument's `onConfigChange` still does not run for one. Why: the hook promises
  every settings write, and the trial's config holds no value there to compare.

- 2026-12-02 (audit round 140, audio, my call): the scheduler, and so `createAudioEngine`, throws a `RangeError` on
  a pass interval not shorter than the lookahead (`lookahead: 0` included), with no override. Why: every pass then
  reaches a booked event after its time, so playback jitters late and `onLate` reports a steady stream.

- 2026-11-23 (audit round 80, audio): a voice's `release()` before its `when` cancels it with `onDrop('stopped')`,
  as `VoiceHandle.release`'s doc says, even once the scheduler's lookahead has started it, node and worklet alike.
  This reverses the unreleased `4050c90ff2`, which played the release tail from the note's start in that window.
  Why: the same call otherwise cancels or sounds depending on lookahead timing the caller cannot see.

- 2026-11-20 (audit round 50, labkit.controls): a `ControlPanel` keeping its own auto set starts it afresh from
  the schema's `.initial(AUTO)` leaves when the schema's leaf paths or start-auto paths change, and keeps it across
  a schema resolved anew with the same ones. Two trials of one instrument in one mounted panel therefore share pins;
  a lab that wants each to open fresh keys the panel by trial. Why: `resolveConfigSchema` returns a new object each
  call, so keying on identity would drop every pin on a panel whose schema is resolved in render.
- Open (2026-11-11, audit round 15, leftovers lane): how close together two edits must be to undo as one step,
  and who sets it. labkit merges a trial's config writes to one path within a hardcoded 500 ms (`GESTURE_MS`,
  `packages/labkit/src/trial/useTrialWrites.ts`); ui exposes the same idea as the kit setting `history.coalesceMs`,
  default 800 (`packages/ui/src/kitSettings.ts`), read by `PrefSchemaEditor`. Left as they are: folding them means picking one default
  and whether labkit reads the kit setting.
- Ruled 2026-12-22 (fixer's call): an avoid connector prefers ports whose stubs clear other obstacles.
  If every available port has a blocked stub, the router keeps those ports as candidates so it can
  still search around obstacles after the stub. Why: dropping all ports would use the orthogonal
  fallback, which can cross obstacles along the rest of the connector.
- Ruled 2026-11-10 (my call, overnight sweep): the avoid router reroutes a connector its last commit
  found no path for only when something it depends on changes (its ends or stops, an attached shape, an
  obstacle meeting the line it falls back to), so an unchanged scene answers nothing. A commit retries
  such a connector once the others have moved their labels. Why: an update that changes nothing does
  nothing, and the retry keeps a label's interim spot from leaving a path unfound until the next edit.
- Ruled 2026-11-10 (my call, overnight sweep): nudging spreads a bundle only within every obstacle's
  clearance, as `clearance` promises, so parallel runs beside a shape sit closer together than
  `spacing` where the room is short; a run already inside a clearance keeps out of the obstacle itself.
- Ruled 2026-11-10 (my call, overnight sweep): `diagramScene` refuses data in which two specs would
  share an id, with `diagramScene: two things would share the scene id "…"`: a node named for another
  item's part (`a/1` beside a node `a`, `G/label` inside a titled group `G`), or an edge whose `id` is a
  node's. An explicit edge `id` given to two edges with different ends, ports, or label is refused too
  (`edge id "e" names two different edges`); a true repeat is still dropped. Why: these built specs the
  scene then refused with its own id collision, and the second edge under a repeated `id` was dropped
  silently. Escaping node ids in part ids instead would rename every part id that holds a `/`.

- 2026-10-20 (overnight pass): In a forge story test, a story's viewport sizes the story's box, as
  the workshop's stage does, rather than resizing the page: a Chromium resize took 6–13 s on a loaded
  node and timed out Prefs' Rail Filterable. `viewport` is gone from `RunStoryOptions` in
  `@weasel-js/forge/test`, and inside a story with a viewport `window.innerWidth` and media queries
  see the test page's default 414×896.
- 2026-11-18 (my call, audit round 37): a voice's `rate` (`play`, `playNote`, `playNoise`, `stream`, `setRate`, and
  the voice kernels) is a positive finite number, and 0 or below throws `RangeError`. A note's nodes retune by its
  logarithm, and the voice processor read a noise loop backward into NaN. A buffer voice played both, frozen at 0
  and backward below it, and is held to the same rule so that `setRate` means one thing on every handle.

- 2026-10-11: Diagram groups nest and their boxes take presses; the `orthogonal` router turns at
  once after a waypoint where it would double back. Audio has `onDrop`.
- 2026-10-12: labkit's `isConfigNodeShown` takes the resolved schema; `DragState` carries `from`; a
  remote mark write rebuilds the store. `createScore` is new in audio.
- 2026-10-13: The platformer's bed is engine voices, and `voiceLimit` went from 24 to 48.
- 2026-10-13 (pass 6): labkit's `dist` inlines no `@weasel-js` package. `LabSwitcher` is a bare
  `MenuButton`, and a trial's viewport controls are kit `Button`s, so their `lk-` classes are gone.
- 2026-10-13 (pass 6): A stored trial or snapshot that fails to load is listed in a strip above the
  workspace with a Discard button. A trial's untouched view is placed again when its viewport
  changes size.
- 2026-10-13 (pass 6): labkit exports `summarizeLeaf`, and its builder gains `.overflow()`.
- 2026-10-13 (pass 6): Audio renders note and noise voices as samples with no `AudioContext`:
  `createNoteKernel`, `createNoiseKernel`, `renderNote`, `renderNoise`, `biquadCoefficients`, and
  `biquadResponseDb`.
- 2026-10-18: A locked diagram node shows no ports at all, rather than drawn ports that cannot be
  dragged, matching the kit putting no selection or hover chrome on a locked node. A connect cannot
  land on a hidden or locked node's port either.
- 2026-10-18: Audio's `synthVoices: 'worklet'` renders `playNote` and `playNoise` in an
  `AudioWorkletProcessor` from events posted at the call; default `'nodes'`. Until the processor
  has loaded (`unlock()` waits for it), or where it cannot, synth voices play on nodes rather than
  being dropped. A worklet voice is never dropped as `stale`.
- 2026-10-18: Audio's `Scheduler.schedule` takes a fourth argument, `{ reportLate: false }`, so
  `onLate` stays quiet for a worklet voice: the scheduler reaching it late does not make it sound late.

- Ruled 2026-11-10: A Mermaid writer drops, with a warning, a row its kind would not read back: an ER row that is
  not a type and a name, a class member that is blank or a lone `}`, and a blank line past a state's name. A
  mind map node's text that would not read as a node is quoted instead. A sequence participant id that is not a
  plain name, or is `title`, is renamed, its text kept as its label, as the graph kinds rename one.
- Ruled 2026-11-10: A Mermaid timeline period with no label is written as `(untitled)`, with a warning, and reads
  back so, its events kept; a line with no label would add them to the period above.
- Ruled 2026-11-10: Draw-style XML numbers on an edge's cell id (`edge:a->b-2`) when another cell has it, where two
  edges with the same ends, ports, and label were written under one id. The Diagram JSON reader refuses a page
  that is not an object or whose `kind` it does not know.
- Ruled 2026-11-11 (my call, property tests): Mermaid writes a title or name its kind holds on one line with each line
  break as a space, with a warning; a quoted string the kind reads entities in keeps the break as `#10;`. A journey step
  whose name opens with `title` or `section` and a space is dropped, with a warning, since Mermaid reads the line as that statement
  and journey text has no escape; a step with no name is written as `(untitled)`, as a timeline period is. A packet
  field with an empty label reads back as the gap the writer spells the same way. DOT refuses subgraphs nested more
  than 1000 deep, so a document whose containers nest deeper writes DOT its own reader refuses. Containers that hold
  each other in a loop are written apart by DOT and Mermaid, with a warning, as draw-style XML already wrote them.
- 2026-11-10 (property tests): plot draws a quadrant point held to the unit square, as a drag holds it, and no point
  with a `NaN` coordinate; a radius or stroke width that is negative or not finite takes the default, and a radius
  past the plot is cut to it. A radar value short of the center's sits at the center, as `valueAt` holds it. A journey
  step scored `NaN` keeps its name and actors and draws no face. A packet field's fractional bit is the bit it falls
  in. A sankey in a box narrower than a node starts every column at the box's left edge.
- 2026-12-22 (the fixer’s call): when a timeline’s event stack exceeds the available height below its title, all
  rows, gaps, and their labels shrink together so the full stack remains in its section.
- 2026-12-23 (the fixer's call): a journey, pie, or radar legend takes at most a third of the width inside the
  chart's padding, the gap beside it included, as a git graph's branch names do. One that does not fit that and the
  height at any number of columns shrinks its text, swatches, and gaps together until it does. One with no room at all
  is not drawn.
- 2026-12-23 (the fixer's call): journey section headings too wide for their steps stagger onto rows, as step names do,
  each with its colored span, the first nearest the plot. Heading rows past the first and the step name rows together
  take at most half the plot's room; past that, headings overlap rather than being cut.
- 2026-12-25 (the ruling's direction, scour fix 1790): a quadrant point's name stays inside the chart's padding. It
  stands right of the point, clear of its radius, where it fits there; else left of it, ending clear of the radius,
  where it fits there; else on the side with more room, set smaller until it fits, and written whole, as a title is.
- 2026-12-23 (the fixer's call, scour fix 1155): a chart title wider than its box inside the padding is set smaller
  until it fits, down to 1px, and is written whole on one line. It is not wrapped, cut, or ellipsized: in-place
  editing starts from the drawn text, so a shortened one would be edited back into the spec.
- 2026-12-23 (the fixer's call, scour fix 1155): an axis whose labels would overlap writes every second, third, …
  label from the first, the least stride that parts them, and keeps every tick; no label is abbreviated. An xychart
  insets its plot along x so the first and last written labels stay inside the chart's padding, as a gantt's timeline
  already was; a gantt is now inset only as far as its end labels need, not as if they stood at the timeline's ends.
- 2026-11-10 (property tests): A log axis over more decades than twice its tick count keeps every `n`th decade, about
  twice the count, rather than one tick a decade. A tick label past the places `toFixed` writes (below 1e-100) takes
  an exponent (`1e-300`), in linear and log scales. A linear span among the subnormals is ticked at multiples of
  itself. A gantt duration of months past the last `Date` runs 30 days a month, and any end is held to the double
  range.
- 2026-11-11 (property tests, second pass, my call): plot's `ordinalScale` and `bandScale` keep a key their
  domain names twice at its first place and list it once. A band padding of `NaN`, and an outer padding that is
  not finite, take the default. `formatTick` holds `decimals` to 0..100. A clip area with no inside keeps what lies
  on its segment or point. A git graph commit with no id takes the first free `#n` from its place, and a branch
  `order` of `NaN` places it as one with none. Where two gantt tasks hold one id, a dependency names the first:
  taking either out, or clearing its id, keeps the dependency while a task still holds the id, and renaming moves it
  only with the first. Open: a reorder that puts the second holder first moves such a dependency onto it silently.
- Ruled 2026-11-10: an xychart's and a radar's data are clipped to the plot area at compile time: a bar is cut at the
  plot's edge, its handle on the cut end; a line is clipped to the plot rect, a radar's outline and fill to its rim;
  a point whose center falls outside is not drawn. Nothing past the area is drawn, and any value stays finite.
- 2026-12-25 (the ruling's direction, scour fix 1790): a drag's preview, compiled on the axis held from the press,
  draws a point past a fitted end on that end, so the dragged point stays in reach until the commit refits the axis:
  a radar's rim with no `max`, and either end of an xychart's value axis with no `y.min` or `y.max`. A point past a set
  end stays hidden, and every compile without a hold keeps the 2026-11-10 rule (plot.pie D16).
- 2026-12-25 (the ruling's direction, scour fix 1790): a plot redraw places its marks by one rule, `plotRedrawOrder`,
  for the commit and for a drag's or resize's preview: old and new marks match by key; a root child that is no mark
  stays directly above the nearest mark before it whose key survives, or below every mark when none does; new marks
  keep compile order, and the other children keep their order among themselves. A new mark whose id (`<root>/<key>`)
  a node the redraw keeps already holds takes the first free `<id>~N`; its trait keeps the key (plot.pie D5, D19).
- 2026-12-25 (the ruling's direction, scour fix 1790): a plot root's trait remembers the measure it was compiled with,
  beside it (a `createPart` slot keyed by the trait object) rather than in its data, which is saved and copied.
  `plotMeasureOf` resolves a layout's measure as the one named, then the trait's, then `textMeasure`, for every reader:
  `replacePlotData`, the resize follower, the drag, `foldPlotText`, and the summary painter. Undo restores the older
  trait object and its measure with it; a pasted or reloaded root has a new trait and needs the measure named again
  (plot.pie D15).
- 2026-11-10 (property tests, my call): audio's `biquadCoefficients` clamps a shelf or peaking gain to ±1541 dB, the
  most a `BiquadFilterNode` takes, on both sides (the node clamps only the top); a lowpass or highpass Q far enough
  below 0 dB that 10^(Q/20) underflows is read as 10^-300, so its pole sits at -1 rather than at `NaN`.
- 2026-11-10 (property tests, my call): `spatialize` puts a source further from the listener than a double reaches
  at an infinite distance: silent, or at whole gain under a rolloff factor of 0, and panned along its halved offset.
  A reference distance of 0 silences a source past it even with a rolloff factor of 0, as the option's doc says it
  cliffs. `patternVoicePeaks` leaves out an event on a step the pass never reaches.
- 2026-11-11 (second property pass, my call): a score's `bar` counts the bars since `start` by the steps its
  pattern player has passed, skipped ones included, so a stall past whole bars reports a later bar (a run's first
  report can be bar 1 or more), and `cueBar` counts the skipped bars. A bar whose first steps were skipped is
  reported, and written from its mood, at the first step it books, with that step's time; the steps of it already
  booked play the bar before's notes. The pattern player's `onStep` gets that count as a third argument.
- 2026-12-25 (the ruling's direction, scour fix 1769): a score bar first reached past its step 0 (a stall, or a
  start time in the past, bar 0 included) is written from the step it resumed on: a note begun earlier and held past
  that step sounds from it with the rest of its length, and one already over stays skipped. The pattern player still
  skips the steps it missed; only the score moves held notes.
  Extended 2026-12-25 (the ruling's direction, scour fix 1905, audio.part2_1 D46): recovery is keyed to the gap in
  booked steps, not the bar's first report. Whenever a step's count is more than one past the last booked in the run,
  the bar is rewritten from the step resumed on, even a bar already reported; there only notes begun on the skipped
  steps move, since one begun on a step already booked is sounding and moving it would double it. The bar's mood,
  `current` and `onBar` are left alone.
- 2026-11-11 (second property pass, my call): `impulseResponse` refuses a `decayDb` below -770, where the rising
  tail ends past float32's range, as well as one that is not finite, and a `channels` that is not a whole number
  above 0.
- 2026-11-11 (routing second property pass, my call): a sweep skips a move to a point that is not a finite number,
  and hit-tests at most 4,096 points along one move, so a jump longer than 16,384 px is sampled more sparsely; each
  move still hit-tests the point it went to. One Shift+wheel event steps a tool's size at most 1,000 times. A
  long-press's `progress()` reads 0 at a clock or start of `NaN`; a duration that is not above 0, `NaN` included,
  still reads 1. `steppedOption` sheds float noise to 12 significant digits rather than 6 decimal places, and a
  finite option stepped past the double range stops at the largest double.
- 2026-11-24 (my call, audit round 85): a `times` step that cannot move an option the way it steps (from 0, or up
  from a negative value) steps by the leaf's `step`, else 1, so `]` takes a size at 0 to 1. An infinite option
  stepped back toward a bound it lacks goes to the largest double.
- Open (routing second property pass, 2026-11-11): where a host has no `elementFromPoint`, two overlapping carry surfaces neither of which
  holds the other are picked between by registration order (read from `surfaceAt`, not tested).

- 2026-10-28: `useEffectRunner` takes `clock?: ClockHandle` and seeks the runner (new
  `EffectRunner.seek(seconds)`) each clock frame that moved it. A seek behind a running pass queues one more. With a
  clock, the clock owns play time and play state (2026-12-25, the ruling's direction, scour fix 1747):
  `runner.play()`/`pause()` set its rate to `speed` or 0, `runner.seek()` moves it first and runs only at the time
  it accepted, and `runner.reset()` sends it back to its start (`seek(0)` when seekable, else `clock.reset()`),
  pauses it, and leaves the runner there with no run. Unmounting leaves the clock as it is.
- 2026-10-28: In a `direction: 'down'` rack a branch symbol is its row form mirrored across the
  diagonal; `controlSide` takes `'left' | 'right'`, and a side on the axis the signal runs through
  counts as the default. Hexagon, demux, fork and comparator turn into path outlines with no content
  box; a turned diamond's second exit leaves by its side vertex.

- 2026-10-25 (overnight batch): The Loupe's "Aim: glass" action is bound to `b`.
- 2026-10-26/27 (agent batches 2–10): Plain text is taken by every ingest canvas by default; image paints
  store the picture inline as a data URI.

- 2026-11-10 (property tests, my calls): labkit refuses a stored lab whose version is a number but not a whole one
  of 0 or more (`NaN`, `-1`, `2.5`) as unreadable, which sets it aside, while a version that is not a number still
  reads as 0. A stored `layout` or undocked-panels record that is not a plain object, a list included, starts empty.
  In the settings rail, a root section whose slug a loose root key already holds takes the next free one
  (`grid-2`); a key a root section claims stays free for its slug, as before.
- 2026-12-24 (scour fix 1707, as ruled): a settings-rail slug steps aside for the first step of every path the rail
  leaves as it is: each selector the schema admits and each path a leaf names that only `over` holds, and a nested
  slug likewise for such paths under its group. So a section labeled 'Document' beside an admitted `document` is drawn
  at `document-2`, and its rail path changes. Renaming the selector was the alternative; the selector is the app's
  vocabulary and the slug is synthetic. The set is read from the schema alone, so no slug moves as rows hide.
- 2026-12-24 (scour fix 1707, as ruled): a leaf labkit's settings rail would leave out, as `.hidden()`, is kept in the
  rail's `group` and `values` at its own place, marked `hidden`, wherever a leaf the rail draws names it as an alias's
  target (through aliases of aliases) or a split's selector, so the alias draws and writes it and the split reads it,
  as the panel and prefs already do. A hidden leaf nothing names stays out. Moving the target into `over` was the
  alternative; `values` would not hold it.
- 2026-12-24 (scour fix 1707, as ruled): a list item a labkit config rule supplied is ruled again with that rule's
  own `item` ignored at every depth below it, so a rule keyed on the list's path (which the item is told too) supplies
  one item rather than recursing; its other fields still apply, and the rest of the chain can still fill an inner
  list. A depth cap or a throw was the alternative; a path-keyed rule naming its list's item is a reasonable rule.
- Ruled 2026-11-10: `.section('')` is no section, exactly as no `.section()` at all, so it reads back unchanged
  through `prefsFromConfig` and `f.prefs`.
- Ruled 2026-11-10: a config write of the value a path already holds changes nothing and records no undo step, as an
  edit that would change nothing does nothing. A gesture whose writes bring the trial's config and state back to
  where it began takes back the step its first write recorded, where that step is the trial's own snapshot; an
  instrument's own history and the lab's `over` keep theirs, since the trial cannot take back their steps.
- Ruled 2026-11-10 (my call, overnight sweep): a mark's share of a side too short to divide by, 0 or so small the
  share overflows a double, reads 0, in its content-box fractions and in its shape alike, as a side of no length
  already did: no `NaN` or `Infinity` from finite input.
- Ruled 2026-11-10 (my call, overnight sweep): `validateConfigSchema` refuses a slider whose `min` or `max` is not a
  finite number, and a number field whose bounds are `NaN`, whose `min` is above its `max`, or whose default lies
  outside them; an absent bound is unbounded. Its own doc names fields whose constraints do not hold as what it is
  for, and a slider's range check already caught the finite cases.
- Ruled 2026-11-10 (my call, overnight sweep): `Hud.add` of a widget already in the HUD changes nothing, and does not
  move it to the top: an edit that would change nothing does nothing.
- Ruled 2026-11-10 (my call, overnight sweep): a HUD menu's text row types any key that is one grapheme cluster, a
  multi-code-point emoji included, and a word move or delete widens to the cluster boundary past where the word run
  stops, since `editKey`'s doc makes a character a grapheme cluster.
- Ruled 2026-11-10 (my call, overnight sweep): a shadow's spread changes its corner radius by CSS Backgrounds 3's rule
  (`spreadRadius`, renderer): a radius under the spread grows by the spread times 1 + (r/spread - 1)^3, so a square
  box casts a square shadow; a HUD inset layer's hole follows the same rule with the spread negated, as the spec
  says for inner shadows.
- Ruled 2026-11-10 (my call, overnight sweep): a symmetry guide handle dropped where it was pressed leaves the group's
  spec and center as they were and records no step, as an edit that would change nothing does nothing. The axis,
  step, and row still follow the pointer's own direction and distance once it moves, so a knob pressed off its line
  turns the axis onto the pointer at the first move.
- Ruled 2026-11-10 (my call, overnight sweep): `bakeCursor` and `cursorFor` bake a size that is not a finite positive
  number at the default 24, as `resolveCursor` already reads a spec's size, one rule for both; a size past the
  cap, `Infinity` included, still throws. `brushRing` gives a radius of 0 or more a size of at least one pixel, so a
  brush smaller than a pixel draws a one-pixel ring rather than the default 24; a negative or `NaN` radius still
  falls to the default. A world radius of 0 gives the same one-pixel ring (2026-11-24).
- Ruled 2026-11-10 (my call, overnight sweep): `protectMask` reads a rect whose size is `Infinity` as running to
  infinity from wherever it starts, minus infinity included, as an input past the double range is read at its limit.
- Ruled 2026-11-10 (my call, overnight sweep): forge's static indexer names a story whose `name` (or
  `storyName`) is the empty string by the next of `storyName` and its export name, as the CSF loader
  already did, where it had named it `''`. Why: the tree and the trial name one story alike, and the
  loader follows Storybook's runtime, which treats an empty name as absent.
- Ruled 2026-11-10 (my call, overnight sweep): forge's URL gives no param to a schema key that is the
  empty string, as it gives none to a key holding a dot. Why: its dotted path reads as its parent's, so
  one param set two leaves.
- 2026-11-11 (forge second pass): theme refuses a token named `__proto__` as an unsafe name, an `invalid`
  issue like any other, where `derive` had dropped it unreported (37e090748). Supporting it instead would mean
  every record of tokens built without a prototype.
- 2026-11-11 (forge second pass): forge's CSS variable save pins an edit to a component or semantic that varies
  on an axis but has no branch for the trial's value, over just that value, where it refused with "which mode this
  trial shows is not known" (b8171e74a). A pin that already leaves the value out was saved this way before.
- 2026-11-11 (forge second pass): in the components view, folders that two libraries open at one path list as
  two rows, keyed apart by a number (507b51f5a), and still share one fold state, which forge stores by path.
- Open (forge second pass, 2026-11-11): a title whose story files sit in two libraries is one component row,
  tagged with its primary file's library (as its index page is, 2026-12-06), while the package filter lists both libraries. No ruling on whether such
  a title should be one row or one per library.
- 2026-11-11 (my call, hud second pass): a HUD button reports each press, hover, and leave through registry's
  emitter, to the listeners held when the report starts: one added mid-report hears the next report, one taken off
  mid-report is skipped, and one that throws is logged and leaves the rest heard (c40e88c77).
- 2026-11-11 (my call, hud second pass): a HUD window ignores a drag's move to a point that is not finite and reports
  no content click for a release at one, and `zoneAt` names no zone for such a point (6c0bec5e0, c7dc1f33a).
- 2026-11-11 (my call, hud second pass): a HUD drops a focus report for a listener once focus has moved past it,
  so a listener that moves focus mid-report leaves the rest hearing only the newer focus (9a6ff1efe). A listener can
  hear the current focus twice when focus moves away and back within one report.
- Open (hud second pass, 2026-11-11): `createRect`, `createImage`, and `createButton` refuse a width or height that
  is not positive, but every widget's `setBounds` takes any bounds, zero, negative, and `NaN` included. Either the
  factories refuse a size `setBounds` would take later (a progress bar's rect at zero width), or `setBounds` should
  refuse what the factories do.
- Open (hud second pass, 2026-11-11): `attachMenuHost`'s detach takes the menu widget off the HUD and gives focus
  back, but leaves the host's menu open, so a later attach on the same host shows it again. No ruling on whether
  detaching should close the host's menu.
- 2026-11-11 (my call, symmetry second pass): a symmetry copy whose transform is not finite is left out, in
  `symmetryTransforms` and every `SYMMETRY_KINDS` row (ce0289dd1). That includes a point turn about a center near
  the double range's end, whose copy would draw at finite places but whose affine's translation overflows; the
  original still draws. Rejected: throwing, which would fail every draw of a group a far drag put there.
- 2026-11-11 (my call, symmetry second pass): `symmetrySpecOf` reads a field of the wrong type at its default, a kind
  `SYMMETRY_KINDS` does not hold as its own as `mirror`, and a cell that is not a wallpaper cell as `none`
  (b686c535b). It does not report them; nothing in symmetry has a place to.
- 2026-11-11 (my call, cursor second pass): `placeCursorPath` throws a `RangeError` for a scale or move that makes a
  coordinate `NaN` or infinite (e3481a9d2), as `bakeCursor` refuses an infinite size, rather than dropping the point.
- 2026-12-26 (the ruling's direction, cursor scour fix 2044): `placeCursorPath` writes coordinates and radii unrounded,
  where it wrote two decimals, which closed a nearly full arc and so dropped it. Baked cursors with a mark carry longer
  numbers. Rejected: a guard for ends that meet, as rounding a short chord also turns it and moves the arc's center.
- 2026-12-25 (the fixer's call, cursor scour fix 1845): `bakeCursor` writes a form feed in a path or an accent's
  `fill` as a space, which means the same in path data and in a CSS color and which XML allows, and throws a
  `RangeError` for any other character XML 1.0 forbids (the other C0 controls but tab, newline and carriage return,
  an unpaired surrogate, U+FFFE and U+FFFF), where the image came out unreadable and the keyword showed. The path
  reader still takes a form feed, so the painted tier draws such a path. Rejected: refusing the form feed in the reader.
- 2026-11-24 (my call, cursor audit 85): `bakeCursor` and `cursorFor` bake a blank fallback as `default`, as a
  missing one, and throw a `RangeError` for one holding `;`, `{` or `}`, which no cursor value holds and which makes the
  browser drop the whole declaration. Since cursor audit 88 (2026-11-25) every fallback is checked: one that is not
  a cursor keyword, optionally after `url(…)` or `image-set(…)` entries with a hotspot, throws too (`image-set` since audit 89); CSS-wide keywords such as `inherit`
  are refused, since a cursor list cannot end in one.
- 2026-12-23 (the fixer's call, cursor scour fix 1285): that check reads the math in a fallback as CSS types it. A
  hotspot may be any number-valued expression, and an `image-set` resolution any resolution-valued one; a sum of
  unlike types, or a function given the wrong arguments, refuses the whole fallback. Rejected: literals only. Since
  scour fix 1794 (2026-12-25) the types are CSS's typed arithmetic, an exponent per base dimension that `*` adds and `/`
  subtracts, so an intermediate such as a length squared is taken and only the value's final type is checked:
  `calc(1px * 2px / 1px / 1px)` is a number hotspot, while `calc(1x * 1x)` is no resolution. Since scour fix 1845
  (2026-12-25) the reader follows the whole css-values-4 math grammar: a percentage is a base dimension of its own,
  which resolves against nothing here, so `calc(50% / 10%)` is a number and a bare `5%` none, and `clamp()` takes
  `none` for either bound or both, never for its value. `fr` stays refused, as math functions refuse flex. Which
  engines parse such products, percentage quotients, and open bounds is unchecked.
- 2026-11-25 (my call, cursor audit 86): `resolveCursor` throws that `RangeError` on every tier, a painted spec
  included, so whether a spec is valid does not turn on its size. A painted cursor carries its fallback, which a
  cursor sink with no painted layer shows in place of `none` (cursor audit 88).
- 2026-11-25 (my call, cursor audit 87): `brushRing` throws a `RangeError` for an infinite radius, in either unit,
  as `bakeCursor` refuses an infinite size, where it drew the default 24 px ring; a negative or `NaN` radius still
  falls to the default. Minus infinity, and a finite radius whose px size overflows, throw too (cursor audit 88).
- 2026-11-25 (my call, cursor audit 87): `bakeCursor`, `cursorFor` and `resolveCursor` throw a `RangeError` for an
  angle whose step turns a glyph that `rotationFitsInBox` refuses (a marked crosshair, the eyedropper, the swap),
  on every tier, where the baked image clipped it. Only `resize` and `rotate` are turned in the tree. Rejected: a
  viewBox grown to the turned glyph, which shrinks the drawing at every size. An angle inside the first step paints such a glyph upright, as it
  bakes (2026-11-25, cursor audit 88).
- 2026-11-25 (my call, cursor audit 88): `resolveCursor` throws a `RangeError` for a size or world radius of
  `Infinity`, as `cursorFor` refuses that size, where it drew the default 24 px glyph. Minus infinity is negative and
  still draws at the default, as in `cursorFor`.
- 2026-11-25 (my call, cursor audit 89): `brushRing(r, 'world')` and `resolveCursor` throw a `RangeError` for a finite
  world radius whose drawn size at a zoom of 1 overflows to infinity, as the px unit refuses that overflow, where the
  layer drew no cursor at all. A zoom that carries a valid radius past the double range still draws nothing.
- 2026-12-22 (cursor audit 1018): A cursor sink restores the inline cursor's value and priority. A change to
  either transfers ownership to the other writer.
- 2026-12-22 (cursor audit 1018): Cursor overlays are ordered layers. Each layer paints its own halo and ink
  before the next layer, and a composed mark occupies the last layer.
- 2026-12-22 (cursor audit 1018): Baked glyphs get whole-pixel padding when their paint extends beyond the box,
  at the line weight drawn: chrome weight for a glyph with a radius, and every other glyph's own since scour fix 1794
  (2026-12-25), where only an upweighted stroke was measured. The image and viewBox grow together to preserve the
  glyph scale. An overflow inside the fit guards' slack earns none, so a built-in glyph that fits bakes as before.
- 2026-12-23 (the fixer's call, cursor scour fix 1285): that padding also holds a hotspot outside the box, as a turn can
  carry one, so the baked glyph sits under the pointer where the painted one does. A padded image past the 128 px cap
  throws in `bakeCursor` and is painted by `resolveCursor`. Rejected: refusing the turn. Since scour fix 1794
  (2026-12-25) it holds the hotspot's pixel, numbered 0 to the width less one: a hotspot at h px in a box of s px
  gets a pad of at least -h and more than h - s, so one on the far edge, such as [24, 24] at 24, adds a pixel rather
  than being clamped one pixel off its aim. Rejected: clipping or shifting the glyph. Since scour fix 2044
  (2026-12-26) one more than half a pixel past the last pixel, such as [23.75, 12] at 24, adds one too, as it rounds
  past the image; an exact half keeps the last pixel, so a 1 px glyph aimed at its center stays 1 px. A built-in glyph
  bakes as before from 2.4 px up. Rejected: padding for the rounded hotspot, which grows that 1 px glyph to 3.
- 2026-12-23 (the fixer's call, cursor scour fix 1285): a painted cursor shown again under a resting pointer draws at
  once, at the pointer, where it had waited for the next move. While nothing is painted the hover pump leaves the
  store a reader of the last client point (`PaintedCursorState.setPointerFrom`), so it still measures nothing then.
- 2026-12-22 (cursor audit 1018): Cursor types allow marks only on glyphs with slots and allow either a fixed
  size or a world radius. Runtime resolution still rejects an invalid mark from an untyped caller and gives
  a valid world radius precedence over a fixed size. Since scour fix 2044 (2026-12-26) the bare `CursorForOptions` and
  `CursorGlyphOptions` are the options of a glyph that can carry a mark, so they hold one; a value of the bare type no
  longer passes for a glyph with no slot, which takes `CursorForOptions<'resize'>` or `BakeOptions`.
- 2026-12-25 (the fixer's call, cursor scour fix 1794): `brushRing(r, 'px')` gives the glyph size `r × 24 / 9.9`
  unrounded, at least one pixel, so the painted tier draws the radius asked for; the baked tier takes the fractional
  size as `bakeCursor` does. Rejected: rounding in `brushRing`, which cannot know the tier `resolveCursor` picks.
- 2026-12-25 (the fixer's call, cursor scour fix 1794): a cursor sink treats a CSS cursor its element refuses as no
  cursor, as it treats an empty one, on both tiers: a refused override shows the base, painted or CSS, and a refused
  base shows `rest`. It asks the element by clearing the inline value, assigning, and reading it back, then puts the
  value and priority back; it remembers the verdict for the last 64 strings, and takes every value when there is no
  element. Rejected: comparing the style before and after, which cannot tell a refusal from an unchanged value, and
  refusing in `resolveCursor`, whose bare strings pass through by type. Since scour fix 1845 (2026-12-25) the
  verdicts are each element's own, so a replacement element or adapter is asked afresh; `rest` is asked too, only
  when it would show, and a refused `rest` writes `''`, so a cleared override is removed rather than left showing.
  Every style assignment, the question's included, can run host code that writes the sink again: the outer write
  then stops, writing neither tier from what it read before, and a question it left halfway is put back first, so
  the value it was trying is never taken for the element's own. Since scour fix 2044 (2026-12-26) that covers a
  target's `element()` and `painted()` too. An element with a document is asked through a detached element of that
  document, so its own style is never touched to ask, and what it reads back for a string is remembered with the
  verdict: anything else found there later is another writer's and is left alone, an observer's own value set during
  the sink's assignment included. A target that is only `{ style }` is still asked itself, and a nested write asking
  the same string takes the question over. The limit: such an adapter whose observer replaces the value during the
  question cannot be told from one that serializes it that way.
- 2026-12-25 (the fixer's call, cursor scour fix 1845): a `PaintedCursorState` keeps one override entry per writer,
  in the order written: `setOverride(cursor, owner?)` sets or, with null, withdraws `owner`'s entry (any object; none
  is the anonymous writer's), the entry written last shows, and `clearOverrides()` withdraws them all, for the sink
  that owns the base and with it the slot. `getOverride()` answers the one showing, `getOverride(owner)` that
  writer's. A cursor sink writes under an owner of its own and keeps no `prior`, so clearing its override never puts
  back one withdrawn since, nor hides one written later. Since scour fix 2044 (2026-12-26) it writes its entry only
  for a `setOverride`, a new state, or a changed verdict, so a base change never moves it ahead of a later one. Rejected: a unique token per write, which still restores a
  withdrawn override when two sinks clear in the order they wrote.
- 2026-12-26 (the ruling's direction, cursor scour fix 2044): a `PaintedCursorState` keeps its own copy of a cursor set
  as its base or an override, so one edited in place and set again is a change it reports, and `getOverride()` and
  `current()` no longer answer the caller's object. An edit alone shows nothing until the cursor is set again.
- Open (dither second pass, 2026-11-11): `dither()` takes an output grid whose pitch is 0, `NaN`, or infinite, as
  `deviceGrid` gives for a view scaled to 0, and passes it to the shader, which divides by it. No ruling on whether
  it throws, draws nothing, or falls back to the screen grid.

## draw

- 2026-10-23: Inside an entered group every tool and command works as outside one, page edits
  included, where isolation mode allowed none. The breadcrumb's Exit leaves every entered group at
  once; Escape leaves one.
- 2026-10-12: Open replaces the document and Import appends, and Open adopts the file's background
  color. The grid is off by default.
- 2026-10-13: `App.tsx` is split into `Editor`, `Workspace`, and hooks, and two dev pages were
  split with no entry asking for it.
- 2026-10-13 (pass 6): The text edit owns `text-edit` mode: it is entered only when an edit opens,
  the text tool and a new insert included. draw no longer strips `lineHeight` from the style it
  exports.

- 2026-10-18: "Snap to grid" also snaps resize corners, inserts and pen clicks, as its description
  already said.
- 2026-11-11 (my call, audit round 16, errors lane): a stored document `readStored` cannot parse is copied to
  `<key>:unreadable` with a `console.error`, then the app starts from its fallback as before, and nothing tells the
  user. Open: whether draw and chart should toast it, and whether anything should offer the copy back.
  2026-11-14: saves refuse to write over or remove `<key>` until that copy has landed, answering false, so a
  copy that will not save surfaces as a failed save rather than a lost document.
- 2026-11-17 (the fixer's call, audit round 33): draw draws only the glyphs its source names. Sixteen it named
  nowhere are gone (`width`, `height`, `fontSize`, `bold`, `italic`, `underline`, `strikethrough`, `opacity`,
  `strokeWidth`, `rotation`, `cornerRadius`, `letterSpacing`, `lineHeight`, `position`, `fill`, `stroke`). Four
  duplicated core's path-drawn text-styling glyphs (`core:bold` and its siblings) as `<text>` in whatever font is
  present. `apps/draw/icons/actions.test.ts` fails on an unnamed one. Restoring them was the alternative; `rotation` was fixed
  first, so reverting the deletion brings back a correct glyph.
- 2026-12-09 (my call, scour fix 448): draw hands an export format its own options (`scale`, `title`) only when the
  format lists them, read through `pickExportOptions`, so a format that lists none gets only the shared ones and an
  exported selection is measured at world scale for it. draw used to read a missing list as "reads everything".

## Build

- 2026-10-20 (overnight pass): labkit keeps `@weasel-js/icons` as a types-only dependency (the
  icon plugin leaves its JS importing nothing from it), and its smoke lists it so. devtools does
  not declare `@weasel-js/renderer`: the importing helper never ships. The root smoke's own
  declaration audit is gone; `check:imports` is the one check, and counts a `testing/` module as
  shipped when the manifest's `exports` names it.
- 2026-10-20 (overnight pass): `@weasel-js/icons-plugin` walks oxc-parser's tree itself from the
  public `visitorKeys` (`src/walk.ts`) instead of `Visitor`, whose `require()` of an ES module fails
  under vitest's vm pool on Node 22 and turned CI's Node 22 leg red from 2026-10-19.
- 2026-10-20 (overnight pass): Five `@weasel-js/ui` subpaths, named in kebab-case after their
  source module as `./paint-value` and `./kit-icons` are: `./stance`, `./portal-host`, `./color`
  (the whole color module, oklch and ramps, from a new `color/index.ts`), `./paint-gradient-track`,
  and `./kit-settings`. Only labkit's `passthrough/weasel-ui.ts` still imports the barrel.
- 2026-10-07: `react-hooks/set-state-in-effect` is on.
- 2026-10-11 (core split): two size allowlist entries went up one line each (`Specimen.tsx`,
  `createKeyframeLayer.tsx`).
- 2026-10-13: The root and core `tsconfig` `paths` blocks
  are generated (`npm run gen:tsconfig-paths`). `preserve-manual-memoization` is on. Each action's
  code has one directory. New exports to make types nameable: `CameraProps`, `CanvasViewState`,
  `CanvasLayers`, `SceneSlotLayers`, `OpsApplier`, `strokeRegion`, animator's `Naming`, gestures'
  `Point`, and ui's `LiveControl`, `OnTokenChange`, and `OptionKey`.
- 2026-10-13 (pass 6): The release job writes GitHub releases itself with
  `scripts/github-releases.mjs` and cuts a body past 125,000 characters; `create-github-releases`
  is off on the changesets action.
- 2026-10-13 (pass 6): Every package has a page on the site (`#pkg/<name>`), fed by a vite plugin
  from its README, `docs/guides/*.md`, TypeDoc's JSON, and its demos' imports. labkit's VitePress
  site and the `/weasel/labkit/` deploy are gone. The site root no longer scrolls. The demo site
  has a color mode control, defaulting to dark.
- 2026-10-13 (pass 6): `watchProbe()` is a new export of `@weasel-js/forge/vite`, and the site,
  draw, and theme-editor dev servers load it. An isolated story keeps its iframe through a viewport
  change where `moveBefore` exists.
- 2026-10-18: icons-plugin's relative imports carry `.ts`, not the `.js` its TODO entry asked for:
  Node's native loader does not map `.js` to a `.ts` file, so `.js` would silence vite's warning
  and still fail `configLoader: 'native'`. tsup bundles them away, as with forge's. An eslint rule
  on `packages/icons-plugin/src` requires the extension.
- Ruled 2026-11-10 (my call, overnight sweep): icons-plugin writes a lone surrogate in an `icon()` name as a
  `\u` escape, since written bare it reaches a bundle's UTF-8 as U+FFFD and names another glyph. A library
  chunk holding any `\u` or `\x` escape is parsed for refs rather than passed over for not spelling one.
- Ruled 2026-11-10 (my call, overnight sweep): the icon registry's `add([])`, and a `provideVariants` naming no
  variant it does not already know, change nothing: no version step, no notice, the same `entries()` array.
- 2026-11-11 (my call, icons second property pass): the icon registry's `add` refuses with a `TypeError` a batch
  holding a table without a string namespace and owner and an object (not an array) of icons, checked before any
  claim; since 2026-11-20 (audit round 50) also one holding a glyph without a string `body` and `group`, an array of
  `tags`, and a `fill` that is absent or a string. An app build reads its tables in module id order, so where two tables of one namespace and owner disagree
  on a glyph, the one beside the later module id wins every build; a virtual module's variant name is written
  `%uXXXX` per code unit outside `[A-Za-z0-9_.-]` in its placeholder.
- 2026-11-20 (my call, audit round 50): `provideVariants` handing a `failed` variant a loader of another identity sets
  it `idle` and announces it, so a mounted `useIconVariant` loads from the new one; a new loader for a `loaded` or
  `loading` variant is kept for no run, since running it would add the variant's tables a second time. Since audit
  round 67, a load that fails after its loader was replaced leaves the variant `idle`, not `failed`, so the new one runs.
- 2026-11-22 (my call, audit round 67): `IconRegistryProvider`'s `variants` is the current set: a new value drops
  every variant it no longer names, which then reads `unknown`, and releases the tables that variant loaded, as a new
  `icons` value releases the last one's tables; a load in flight for a dropped variant adds nothing. A bare
  `provideVariants` still only adds; `{ replace: true }` is the provider's path.
- 2026-12-01 (my call, scour fix 136): `qualify`, and so a package's `icon()`, throws a `TypeError` on a name that is
  neither a qualified ref nor a bare name making one (`':x'`, `'a b'`, `'a:b:c'`), rather than return a string
  `splitIconRef` and `toIconRef` refuse, branded as a ref. Only untyped callers can pass one.
- Open (icons second property pass, 2026-11-11): the registry and icons-plugin take a table whose namespace, or a
  glyph's name, holds a colon or whitespace, which no `splitIconRef` reads: namespace `a` with glyph `b:c` and
  namespace `a:b` with glyph `c` share the slot `a:b:c` under two owners. Whether such a table is refused.
- Open (icons second property pass, 2026-11-11): in dev, icons-plugin's tables still follow the order modules were
  transformed in, so `virtual:weasel-icons/all` lists them in that order; the build path sorts by module id.
- 2026-11-20 (my call, audit round 50): icons-plugin warns on an imported `icon` used other than as a direct call
  (`list.map(icon)`, `const f = icon`, a tagged template) rather than failing the build; `icon!('x')` and `(icon)('x')`
  are rewritten as calls, as are (2026-12-24, scour fix 1558) `(icon as T)('x')`, `icon('x' as const)`, and every other
  wrapper compiling erases. In dev, a regenerated table's new glyphs reload every loaded variant, and a glyph it drops
  stays until a restart. `weaselIcons.vite()`, `.rollup()` and `.rolldown()` return two plugins, the second ordered
  `post` to read modules another plugin compiles to JS.
- 2026-11-23 (my call, audit round 78): icons-plugin fails the build, and a dev server's start, on a table whose
  namespace is `all` or empty, the names of `virtual:weasel-icons`'s built-in variants, as it fails a custom variant
  named after a namespace; there is no opt-in to load such a namespace under another name.
- 2026-11-23 (my call, audit round 78): `weaselIcons.esbuild({ mode: 'library' })` fails a build that minifies
  whitespace (`minify` or `minifyWhitespace`), since esbuild then drops every `@icon` annotation and has no hook to
  write them back; `minify: true` with `minifyWhitespace: false` still builds. There is no opt-in to ship unannotated refs.
- 2026-10-19 (pass 7): The rule forbidding the `@weasel-js/ui` barrel covers site, theme-editor,
  and forge's and labkit's `src` as well as draw and chart. Files importing a name no subpath
  publishes are exempted by path in `eslint.config.js` rather than given new ui subpaths, whose
  names are a call not made; labkit's `weasel-ui` passthrough is exempt on purpose.

## weaselchart fourth arc

The arc's design is `docs/superpowers/specs/2026-10-20-chart-fourth-arc-design.md`. These are the
calls its builds made where the spec was silent.

- 2026-10-20 (arc 4, PDF): Text with neither font bytes nor outlines (the canvas text tier, emoji)
  is left out of the PDF and reported through `reportFileWarnings`. CFF/OTF faces and faces whose
  OS/2 `fsType` forbids embedding are drawn as outlines. Spaces are written as glyphs, so copied
  text keeps them.
- 2026-10-20 (arc 4, PDF): Effects, shader and custom-paint groups go to an injected `rasterize`
  hook, which gets a wrapper group carrying the effects and the page view as a fourth argument;
  without a hook they are skipped. Porter-Duff composites draw source-over and are listed in
  `skipped`. `writePdf([])` throws. `writePdf` reads no scene; `exportRegionsPdf`, which
  writes a scene's regions through it, lives in `@weasel-js/pdf/export`, a separate entry taking core as an optional peer so the
  main entry stays free of core and React (2026-11-12), and registers as the `pdf` export format.
- 2026-10-20 (arc 4, PDF): `resolveStrokeLengths` takes `{ quantize: false }`, so `{ px }` stroke
  widths resolve at the exact scale in a PDF. `markerDrawCommands`, `syntheticBoldOffset` and
  `emboldenGlyphD` are now exported rather than copied.
- 2026-10-20 (arc 4, audio graph): `connect` refuses any cycle, delay or not. A connect that closes
  a cycle only through an edge still fading out is wired once that edge has closed. The graph's
  output starts at gain 0, so the first `start()` fades in. `apply` validates the whole list first,
  but a `set` that throws lets the rest apply and then rethrows. `dispose()` fades out over `fadeMs`
  while sounding. `createDelayNode`'s `maxTime` defaults to 2000 ms. `impulseResponse` lives in
  `@weasel-js/audio`, and `createReverbNode` builds its impulse from `seconds` (default 2).
- 2026-10-20 (arc 4, live runner): Audio stage types are prefixed `audio.`, and pipeline mode splits a
  mixed pipeline so the image runner never sees them. The runner ships from
  `@weasel-js/diagram/effect-audio`, with `@weasel-js/audio` an optional peer. Stages on a feedback
  loop get the error "on a feedback loop" and no patch. Two wires into one input are summed (the
  editor only allows one; see `docs/TODO.md`). The engine is made lazily on Play or Choose Source
  Audio…. View › Show Spectrum toggles the previews and is off while Show Previews is off.
- 2026-10-20 (arc 4, label drag): Pipeline mode can't drag labels (filed in `docs/TODO.md`). A
  click on a label selects its connector; a double-click edits its text. Reset label skips locked
  and hidden labels and labels on locked edges. Near an outside route corner the dropped label
  sits on the nearest normal, not exactly under the pointer. The menu item reads "Reset label".
- 2026-10-20 (arc 4, groups): Under `rack`, a group whose line members are split by an outsider
  keeps a box over the outsider and can't be dragged; a group with no stage on the main line can't
  be dragged either. Reordering a group rewires the pipeline under both looks. An untitled group's
  grip is the top band of its box, and its rename field opens above the box.
- 2026-10-20 (arc 4, pages): A data-backed diagram reassigns its off-page letters in edge order on
  every build. Pipeline mode gets Page › Add Page and Delete Page (Delete removes the last page and
  leaves its stages). Export puts a shape between pages on the nearest page (`pageHolding`, ties to
  the earlier one) and sends every connector the split splits to `crossPageEdges`. `fitDiagram`
  takes optional extra bounds. `documentBoundsOf` is a new export of `@weasel-js/diagram`.
- 2026-10-20 (arc 4): The `browser` vitest project's `testTimeout` is 45 s, because a chart drag
  test runs 10–24 s on a loaded node; the case rests on one one-process failure on keiei.

## Audit round five (2026-11-07)

Calls the round made:

- `parseColor` throws on a channel that is not a plain CSS number (`rgb(255, 0, 0,)`, `rgb(1 2 3 / foo)`,
  `rgb(0x10, 0, 0)`), where it read them as 0 or alpha 1.
- renderer's mesh writer keeps 6 decimal places, as svg does (`trimNumber`), where it kept 4.
- theme's ramps blend hues through paint's `lerpHueDeg`. Round eight corrected its half turn to CSS Color 4's
  (the sign of `h2 − h1` decides), so two exactly opposite hues go the way they did before round five.
- ui-logic's `clampTo` stays as a deprecated alias of geom's `clamp` rather than being removed.
- `useDragHandle` ignores a second press during a drag; `useHandleDrag` lets one cancel the drag.
- A tiled layer's source still draws without its `effects` and without `drawOneLayer`'s throw
  guard, unlike `createParallaxLayer`'s. Left as is: running effects per copy or once over all copies
  changes how sources stack.
- `VoiceHandle.setPan` keeps the distance attenuation the voice's position last gave it. Left as is:
  dropping it matches a voice started with `pan` but jumps in loudness.
- `createGridPreset({ snap: { origin } })` snaps from `origin`, but `createGridLayer` has no
  `origin` and draws from world zero or its `bounds` corner, so such a preset draws one grid and snaps
  to another. Left as is.
- guides' `quadtree` gives a child bigger than its container the whole container, where an arrival
  with no free cell of its size is refused. Left as is.
- `contrastLineColor` reads only hex (a test pins `papayawhip` to black); `contrastRatio` beside it
  reads any CSS color. Left as is.
- Rotate and resize fire `onRunStart` at press; move fires it on the first movement. Left as is.
- core's `unionBounds` drops a NaN coordinate; geom's `unionRects` passes it through. Not folded.
- forge's `ForgeLoupe` clamp, audio's `scoreMood` clamp, plot's `freshName` and editor's page-run id
  keep their own copies: folding each adds a dependency on geom or registry.
- theme-editor's `#/theme` route is not in `LABS`, so it has no lab switcher. Left as is.

## Audit round six (2026-11-08)

- `HandToolInertiaConfig` and `ActionDisabledReasonValue` stay exported although each duplicates another
  name (`InertiaConfig`, `ActionDisabledReason`): removing them breaks consumers in a patch release.
- `withAlpha01(c, NaN)` writes `'#rrggbbNaN'` and `paintWithAlpha(p, NaN)` sets opacity NaN. Left as is:
  NaN could leave the color unchanged, mean 0, or mean 1.
- A flick's coast canceled from outside (`cancelAll`, or the animator going away) over an adapter with
  `previewPoses` and no pose targets leaves its last frame as a preview and records nothing, as the code
  says it means to. Left as is: it could record where the coast stopped, or clear the preview.

## Audit round seven (2026-11-08)

- `fitViewToBounds`, `fitViewToPage`, `fitZoom` and `fitSize` return `null` for empty
  content, and the viewport's owner resolves it to the reset view (Mike ruled that an empty fit goes to Cmd-0's view;
  the `null` return type, a breaking change, is the agent's way of getting there). Fit Content on a lone point now
  goes to the reset view rather than centering the point.
- Cmd-0 with no `recenter` resets to `HOME_VIEW`, not to the `defaultView` a canvas opened on. Left as is.
- A WebGPU program binds only uniforms holding a struct; `var<uniform> t: f32` fails with "no struct undefined".
  Left as is: support it, or refuse it with a clear message.
- Fill tessellation's `crossingParams` (`geom/src/tessellate/outlineEdges.ts`) keeps the exact-zero parallel test; edges
  collinear only up to rounding can take the slower crossing path. Not folded into geom's `nearlyParallel`.
- forge's CSS vars report updates only an overridden var, not the vars defined through it, now in-page as well as in
  frames (the 2026-09-13 no-rescan choice). Left as is.
- draw saves the background (in the scene) and the filename (its own key) on separate paths, with no guard keeping
  them in step if one save lands without the other.

## Audit round eight (2026-11-08)

- loupe's `pixelHex` and `sourcePixel` are gone and `CanvasSource.sample` became `pixel`, folding three samplers
  into one for the eyedropper: breaking, said in the changeset. Not yet ruled whether deprecated wrappers come back.
- A list or menu counts a typed key by code point (`isOneChar` in registry), so an emoji types and an access letter
  can be one.
- `lerpHueDeg` with `longer` and two equal hues stays put, where CSS goes a full turn, because an achromatic endpoint
  takes the other side's hue and a full turn would spin a ramp to white or black. Left as is.
- Marquee and lasso extend the selection only with Shift, whatever key the selection extends with. Left as is.
- `CommandPalette`'s action-settings dialog stays editable when its action turns disabled; the popover disables. Left as is.
- `CommandPalette`'s `reasonLabels` replaces the default wording rather than merging with it. Left as is.
- `createMarkdownRenderer` ignores a run's own `fill`, and under a `textBaseline` other than alphabetic places each
  run by its own font's metrics. Left as is. `CanvasPositionedRun.lineSize` is new, after `size` was removed.
- `onClick`, hover, `getNodeAtPoint` and press classification take the topmost hit, not `selectTool.pickBest`, whose
  docs say they name the node a click selects; `pickBest` cannot see the asking view's camera or the live Alt key.
  Left as is.
- `ActionSettings` is exported from `@weasel-js/ui`'s root barrel, the one component folder that was not.
- Group puts the new group in its frontmost member's place and keeps its members' stacking, as Make Boolean Group did.

## Audit round nine (2026-11-08)

- `createIndexedDbAdapter` upgrades an existing database by one version to add a store it lacks, where it used to
  leave every read and write of that store rejected. Like any upgrade, it waits for the database's other connections
  to close.
- A loupe's `onColorChange` takes `string | null`: a sample of nothing clears the color, including from a surface that
  cannot answer yet (hud before its first frame). Breaking for a handler typed `string`, said in the changeset.
- `polarScale().valueAt` and `radarValueAt` take an optional `open`, so a radar with no `max` grows past its rim when
  dragged. A `PlotView` whose `theme` prop is removed draws in `PLOT_THEME`.
- A quadrant chart keeps an optional `classOrder` beside `classes`, rather than `classes` becoming an array; code
  walking classes reads them through `quadrantClassEntries`.
- A local face styled `W0` reads as weight 100, the same as `W1`, and `W1` takes the slot where a family has both. A
  glyph contour followed by a relative `m` stays open, rather than being closed and its `m` rewritten. A shaped run
  starting with a closing bracket takes its script's direction.
- symmetry's radial, kaleidoscope and repeat counts are held to `MAX_WALLPAPER_COPIES`, and a NaN kaleidoscope count
  draws one wedge. A tiled parallax layer draws its sources one layer at a time, each with its effects.
- `sceneContentBounds` is new in core: content bounds that include the copies a group draws, used by zoom to fit and
  the minimap. The minimap's fit now leaves hidden nodes out, as zoom to fit does.
- `parseSvg` ignores a whole `transform` list that does not parse, CSS units (`10px`, `45deg`) and infinite numbers
  included.


## Audit round ten (2026-11-08)

- An op that writes what a node already holds (flags, layer, data, `dependsOn`, transform, a reorder to its own slot,
  `scene.move` to its own place, an equal parallax factor) records nothing. The check reads through the adapter's
  `getNode`, so an adapter without one records as before. Reparenting to the same parent still records: `scene.move`
  appends, which can be a real reorder.
- `move`, `reorder` and `moveLayer` with a NaN index still put the node or layer at the front. Left as is.
- `cycleVertexColors` refuses a negative `msPerCycle`, which used to run the cycle backward (`direction: -1` does
  that). A bus or voice `setGain` throws on a non-finite gain or ramp; a NaN `rampMs` used to mean no ramp.
- kernel3d's `groundHit` accepts points past the far plane, which panning near the horizon needs.
- A `miterLimit` of NaN or 0 bevels every join, where canvas ignores the value. Left as is.
- An empty protect mask in dither makes an inert 1-pixel texture rather than an error.
- A self-loop naming at most one port leaves ELK's route out of `ElkPlan.routes` and is drawn by the diagram's own
  `selfLoop` rule; ELK still reserves space on the side it chose.
- labkit's palette keeps a group's tools where the group first appears, as the other regions do, which reorders
  palettes whose groups interleaved; no separator is drawn.
- A pref's `disabledReason` replaces an action row's own when the pref disables it, as forms do. In `SelectionPanel` an
  action inside a top-level object still never shows pressed: its `active` set is keyed by leaf key, not path.
- A parametric action leaf drops its `shortcut` from each variant but keeps its `description` and `activeIf`.
- The arrow keys land on a control disabled for a reason in every roving container (`Bar`, `ToolPalette`,
  `SegmentedBar`, `RadioGroup`), and choose nothing there (my call, 2026-12-18). `useRovingTabIndex`'s `disabled: 'skip'` passes it over.
- Removing an `EffectList` card hands focus on through `useRemovedRowFocus`; removing the last drops it to the page.
  `ListEditor` (previous entry first) and `GradientEditor` (neighboring stop) keep rules of their own.
- gestures' `CONTROL_SELECTOR` has no `slider`, `spinbutton`, `combobox` or `scrollbar` role. Widening it
  changes press ownership in `ItemList`, `Tree` and the reorder lists. Left as is; nothing breaks today.
- The eyedropper and the hand tool target `THROUGH_CHROME`, so they sample and pan through exclusive chrome claims
  (measurements, selection handles). The hand always pans (Mike, 2026-11-08), except from UI floating over the
  canvas: the HUD, the loupe and its ring take their presses under any tool, and show their own cursor (Mike,
  2026-11-22). A layer hit says it floats with `floats: true`, and `THROUGH_CHROME` declines it.
- `check:size` covers `packages/*/src` only, where `check:frame-loops` covers `apps/` too. Left as is.
- `stripComments` (`scripts/lib/cssBlocks.ts`) skips strings; a regex literal holding a quote reads the rest of its
  line as a string, which can only raise a false alarm. weaselchart's audio Play rejection stays console-only.

## Audit round eleven (2026-11-09)

- The image cache owns the bitmaps it decodes and closes each one it drops: evicted, released mid-load, replaced,
  or released (Mike, 2026-11-09). A `bitmapSrc` bitmap stays its maker's. Work that keeps draw commands across an
  `await` takes `holdImageBitmaps()`; PDF, pages-PDF and LBX export do. A consumer layer that caches commands
  through `deps` without a hold draws a closed bitmap as nothing until it rebuilds.
- plot's editors and specs clamp the sizes that drive a loop (Mike, 2026-11-09): packet bits per row ≤ 128, a
  packet field ends by bit 4095, radar rings ≤ 20. guides' `snapPoint` offers at most the 129 × 129 grid points
  around the dragged child.
- Non-finite input to audio (voice gain, rate, detune, pan, position, the listener and its options, a pattern
  start), `clock.sync`, `tween({ ms })` and a stagger's delay throws `RangeError`, extending round ten's `setGain`
  call. A stagger asks its delay for every index before the first item starts. An `ms` of `Infinity` still never
  arrives.
- A timeline seek lands in `[0, duration]` unless laps remain, when it lands in a later lap.
- A selected node that a selected group's frame carries goes with the group under align, distribute, flip,
  rotate and resize. Under `IDENTITY_POSE_COMPOSITION` both are still written.
- A key binding needing Ctrl or Meta alone shows no shortcut chip; forge's keys panel labels it "Key".
- A tuned action's `enabled` and `active` get the tuning's params, as `run` does.
- An ongoing action's `start` that throws at a press is caught and logged, and the press counts as handled. One
  deferred by `dragThresholdPx` is not caught. Not ruled: logging it retries `start` on every move; ending the
  gesture changes how an in-flight drag ends.
- Undo in a lab steps whichever of the marks and the trial's history changed last. A `TrialHistorySource`
  without `undoStamp` keeps marks first.
- A trial's writes to the lab's `over` (`f.alias` rows) are undo steps, so Undo rewrites the app's own values.
- Snip and Reach pass over locked and hidden strokes; a locked stroke still cuts and stops, a hidden one does
  neither. Link anchor ties to no hidden or locked path.
- Arrows in ui's widgets (`PageTabs`, `TokenField`, `ItemList`, the icon picker, `PrefsRail`, `Tree`) follow the
  direction read from computed CSS at the key press, through ui-input's `arrowDir`. `ResizeHandle` stays physical.
- A `Tree` drop with a zero, negative or NaN indent keeps the row's depth.
- A pasted table keeps a tab per empty cell before one with text; a trailing empty cell still pastes nothing.
- 2026-11-29 (my call, scour fix 42): a pasted `<br>` that ends its block or cell is dropped, but a line feed the
  markup kept (`pre`, `pre-wrap`, `pre-line`) that ends its block stays in the text, standing for that block's break,
  since the overlay copies a node's own trailing break that way. A break at the very end of a fragment stays too: a
  copy can stop mid-paragraph.
- A chunks or dots tile with a size that isn't positive draws nothing.
- `version-packages` and the site's Releases view read changesets through `@changesets/parse`, which arrives through
  `@changesets/cli` and is not declared at the root. `import { type A }` counts as a run-time import in
  `scripts/lib/imports.mjs`, as `verbatimModuleSyntax` builds it.
- `resolveStroke`'s doc says a stroke of base width 0 draws through its per-vertex widths; `tessellateStroke`,
  `strokeToPath` and `strokeHasInk` draw nothing. Not ruled which one changes.
- A drag spanning containers with equal grid spacing but different corners snaps to a world-aligned lattice, which
  is neither container's grid. Left as is; `gridSnapSource`'s doc may intend it.

## Audit round twelve (2026-11-09): gestures

Rulings and TODO pickups that landed in the same batch are here too.

- A drag whose `start`, deferred by `dragThresholdPx`, throws ends as a cancel, and `start` is not retried (Mike,
  2026-11-09). A `start` that tears the dispatcher down has its handle canceled.
- A stroke with base width 0 draws, hits and edits as nothing, its heads and per-vertex widths included (Mike,
  2026-11-09).
- Cmd-click (Ctrl off macOS) toggles, Shift-click ranges, `select.deep` is Cmd+Alt-click. A range takes what a
  plain click there could select: whole groups at the root, nothing outside an entered group, rotated nodes by their
  drawn center, parallax layers in their own coordinates. `extend: 'shift'` keeps the old Shift-toggle with no
  range. The `selectRange` dep carries the rule to other surfaces (diagram's edge labels).
- Inserting a text box or sticky and typing is one undo entry; a text node inserted with text (a paste) is not
  joined. An empty box left with Escape folds its removal into the insert's entry, which then stays on the stack
  doing nothing.
- forge's API panel merges typedoc's JSON (`dist/typedoc.json`) over its own reader's rows, and reads a component
  edited since the JSON was written with its own reader alone.
- Keys match a Latin chord by physical key only while Ctrl, Alt or Cmd is held, so single-letter tool keys don't
  fire on a Cyrillic layout and AltGr+E (€) doesn't fire `e`. A shifted character needs `shift` in its binding.
  Only a second finger abandons a held long-press; a touch or mouse beside a held pen does not (palm rejection),
  and a pen beside a held finger does not either, so a palm that lands first can still long-press under a pen.
- A held key ends in the view that took its keydown. A carry cancels on window blur. A press on a keyboard-off
  dispatcher leaves the keys where they are but still moves the chrome scope.
- Mode keys (entry and leave) sit at the ambient tier, so an active tool's own key comes first. The conflict check
  reports a hotkey-tier action shadowing a tool binding; keymap leaders and tool keys are hotkey-tier on purpose and
  will warn when a tool binds the same key.
- The hand pans on a drag with any modifier held. The pencil draws over shapes. kernel3d's camera actions pass input
  on when they have no camera.
- `describeKeymap` names pointer modifiers as the platform prints them (Cmd-click, Ctrl-click).
- Open, not ruled: File › New's Mod+N, Free Transform's Meta+T and Meta+Escape, the eyedropper's default `alt`
  hotkey shadowing other tools' Alt-clicks, MenuBar's Alt+F/E/V/H off a Mac, spiro and pen unable to place a point
  with snapping suspended (Ctrl), and `TrialTransport keys` taking Space, the arrows and `r` page-wide. The
  reserved-key tests list the browser collisions as known.

## Audit round thirteen (2026-11-09)

Key rulings and the per-view camera TODO landed in the same batch.

- Key choices (Mike, 2026-11-09): File › New is Alt+N. Free Transform enters on Mod+Alt+T, because Mod+Shift+T
  reopens a closed tab. The eyedropper has no default hotkey. MenuBar's Alt+letter opens a title only while focus is
  on a title. `TrialTransport keys` skip fields, controls and any focused canvas. Snapping toggles on Mod+Shift+;
  (`<SceneCanvas snap={{ enabled }}>`, draw's View › Snapping), matched by physical key; held Ctrl still suspends one
  drag.
- SVG export embeds a runtime-bitmap image as a PNG data URL, drawn through a DOM canvas synchronously, and keeps
  the old href with a warning where no canvas can draw it (Mike, 2026-11-09).
- Each `<CanvasView>` takes `deps` of its own, read ahead of the surface's, so a 3D host gives each view its own
  camera, picker and pose descriptor; the dep contracts take no view. `Action.enabled` gets the view id as a fifth
  argument, so a double-click and hover resolve in the view the pointer is in. 2D presses routed to a view still
  pick with the surface's camera.
- An unchanged selection write notifies nobody, and an id given twice is held once. The loupe learns that a press
  re-selected its lens from the press itself, around the dispatcher's own listeners.
- `History.dropRedo()` takes the redo stack and keeps undo. A trial drops the other side's redo when marks or its
  history change, and stamps scene edits with `editStamp`. A `TrialHistorySource` without `undoStamp` or `dropRedo`
  keeps marks-first order.
- Next from a view never shown a page goes to the first page; `add` there puts the page after the last.
- Cut at Crossings, Join and Release Compound Path carry per-anchor widths and colors to the pieces (blended at a
  cut, reversed with a reversed path); any command leaving them out of step with the anchors drops them.
- Warp and knead on a group skip its locked and hidden members, as Snip and Reach do.
- Far from the origin, where a step index passes 2^53, the ruler, grid lines and tiled layers draw nothing;
  `snapPoint` still offers points. A repeated Mermaid architecture name is an error; a repeated mind-map id is
  renamed.
- Non-finite input to animator frames, IK, voice fades and audio param writes throws `RangeError`.
- A `readPixels` rect that isn't whole device pixels throws. Empty paths and sprite runs bound as empty, so an empty
  clip path clips everything.
- `scripts/lib/imports.mjs` and the consumer smoke check read imports through the oxc reader; `check:frame-loops`
  and `check:listener-sets` count each use, not each line.
- path-edit's and text-edit's discard is Cmd+Escape on a Mac and has no default key elsewhere, since Ctrl+Esc
  opens the Windows Start menu; Ctrl+Esc is a reserved chord off a Mac (Mike, 2026-11-09). A mode shortcut can
  name a key per platform (`{ apple?, other? }`).
- Open: whether a scope below a `mute` may re-register the muted id.

## Audit round fourteen (2026-11-10)

Calls the lanes made without a ruling:

- A tool-option tuning that keeps its params (`keep`) owns them: the last-operation panel stores no session params
  for that action, so a value set in the options row after a run reaches the next run. Rejected: laying session
  params under every `under` tuning, which contradicts tool options lying under the panel's params.
- A last-operation change made after a tool switch is written to the tool whose options the operation read. Open: an
  enabled check that reads the action's params while another tool is active makes that tool the last reader.
- An `endless` number tool option holds Infinity; `[`/`]` step from `max` to ∞ and back.
- Text fill, sticky paper, and sticky ink set to none draw none, which can leave a shape invisible, rather than
  falling back to the defaults.
- Painting skin weights compares the falloff against each joint's share (`jointShares`, animator), not its raw weight.
- Fraction and ratio displays parse in their locale; `compact` and `zoom` still parse `en-US`, as they display it.
- Alignment guides whose offsets round to one 3-decimal name get a `~2` suffix rather than longer names.
- A lab page whose `href` is a directory's `index.html` counts as that directory.
- A sweep cap or a `frames` loop count that isn't a whole non-negative number throws `RangeError`; a NaN recent-colors
  limit falls back to 12. An image pattern's preview ignores `opacity`, which a CSS background can't fade.
- Text wraps with a relative tolerance of 1e-9, so a box sized to fit its text doesn't wrap it.
- A Mermaid flowchart keyword line's `;` inside double quotes doesn't end the line. Sequence participant ids hold no
  whitespace in messages, notes, and activations, as in declarations. Numbers past the double range are refused at
  read; `niceDomain` keeps an end that would overflow, and a span too fine to cut.
- 2026-12-23 (the fixer's call): tool options that bound each other in a ring (`a`'s `maxAt` reads `b`, and `b`'s
  reads `a`) are each read against what the other holds inside its own `min` and `max`, so neither depends on the
  order the options are declared in. Throwing on a ring was the alternative.
- 2026-12-23 (the fixer's call): a tool option held as `undefined` in its slot is cleared where its leaf is `clearable`
  and reads `undefined` whatever its default, as a cleared pref does; a leaf that is not clearable still reads its
  default. A clear from the last-operation panel is written even where the slot holds nothing.
- 2026-12-23 (the fixer's call): a wheel event counted in lines or pages steps a tool's size, or the opacity scrub,
  once however far it goes, so two notches a browser merged into one event count as one.
- 2026-12-23 (the fixer's call): in `toolOptionsPrefs`' schema a shared option drops a `minAt`, `maxAt`, `showIf`, or
  `enableIf` that reads an option its tools keep apart, since one tool's would restrict what the others write; each
  tool still holds the value to its own bounds as it reads it. A condition over several options goes whole.
- 2026-12-23 (the fixer's call): canvases sharing an active tool and a mode registry follow a mode's `defaultTool` as
  one, so it is activated if any of them holds it, and the last of them to unmount restores the tool active before the
  mode was entered; before, a canvas unmounting in the mode left its default tool active.
- 2026-12-23 (the fixer's call): a tool's `keybinding` listing several keys is one binding of `tool.activate`,
  `tool.activate.<tool>`, rather than one per key, so an override of that id replaces every key at once.
- A clearable pref set to `undefined` is pinned empty, stored as its own record, and reads `undefined` whatever its
  default or Auto; only `reset` returns it to where its schema starts it (2026-12-06).
- 2026-12-23 (the fixer's call, scour fix 1292): a pref whose default is `undefined` may be pinned empty as a clearable
  one may, so setting it to `undefined`, or turning off an Auto that gives no value, stores an empty pin and `isSet` is
  true. Clearing the last value of a scoped pref pins the whole pref empty where holding nothing would read a default,
  a `defaultScope`, or Auto, so an option that read the plain default then reads `undefined` too. While another option
  still holds a value, one cleared by `set(path, undefined)` reads what is shared or proposed for it, else the default.
- Open: negative stroke widths pass through the draw.io, DOT, and Mermaid readers unchanged.
- A `Slider` key that cannot move its thumb sends neither `onInput` nor `onChange`, as `docs/conventions.md` ("Edit
  callbacks") has `onChange` skip an edit that changed nothing; it still keeps the key from the page (2026-11-20).
- Open: which edge an RTL menu favors when it is wider than the viewport; it pins to the left edge, as an LTR one
  does, and menu's placement property skips the case (2026-11-10). One that fits the viewport but neither side of its
  anchor slides to the left edge, mirroring LTR's slide to the right one (the ruling's direction, scour fix 1794).

## Audit round sixteen (2026-11-11): contracts

- Open: a mixed number slider in `PropertyField` disables its track and reads out a dash that takes no focus, so it
  cannot be edited, while `PrefsForm`'s `mixed` says editing one calls `onChange` as usual. A test pins the disabled
  track ("parks a mixed slider").
- A `Slider` drag that moves several thumbs (shift-all, or a region) lands them where one dragged thumb could: under
  `snap: 'strict'` each moves the same number of stops, as many as the pointer crossed, so they stay on stops and
  may not keep their gap; otherwise each lands on the `step` grid (2026-11-20). A region keeps its span instead
  (2026-12-06, scour fix 285): one of its thumbs lands on a magnetic stop or the grid, and the other moves the same
  track distance, so on a non-linear track or beside an off-grid stop it may land off the grid.
- Open: a `ControlPanel` group drawn `as: 'bar'` hands its cells no `errors`, `changed` or `auto`, so an error, a
  changed mark or an auto readout on a bar leaf does not show. A paired row shows errors and `changed`, not `auto`.
- Open: `selectTool.pickBest` steers only the internal select tool's own pick; the dispatcher, hover and `onClick`
  pick the topmost hit, so with alt-cycling `onClick` can name a different node from the one the press selected.

## Audit round sixteen (2026-11-11): leftovers

- A raw `History`'s `undo`, `redo` and `goto` throw while a journal is active, as `beginJournal` does, rather than
  stepping into the journal as the scene facade's `undo` does (2026-11-12).
- A snapshot in an unsupported version throws `SnapshotShapeError`, checked before any node; an unregistered
  function key throws a new `SnapshotKeyError` carrying `id`, `field` and `key` (2026-11-12).
- A text edit takes focus back from a checkbox or a slider in its chrome after styling, as from a button, since
  text-dom now asks gestures' `isEditableTarget`; arrow keys on a slider then reach the text, not the slider
  (2026-11-12).
- Open: whether Mod+Z in a text field inside an editor with its own history (`PrefSchemaEditor`'s fields,
  `CssVarsPanel`'s apart from its filter) steps the editor or is left to the field. Page-level handlers leave it to
  the field (`undoKeyStep`); these two take it.
- Ruled 2026-11-20: a lens source owns the bitmap in each `LensCapture` it hands out. A capture is good until that
  source's next capture for the same lens side, or until the shot is dropped, and a caller keeping it longer copies
  it. The Pixels source closes every shot it lets go of; Difference copies its two captures as they land.
- Open: whether paint keeps a lerp of its own (no dependencies) or takes geom's, which also stays finite where
  `b - a` overflows. d3's transition pins `t` 0 and 1 over a pose descriptor's lerp; that is not a copy.
- Open: whether `useGestureDispatcher`'s `views` (multi-view routing, which core fills through
  `@weasel-js/routing/internal`) becomes public surface.
- Open: whether `@weasel-js/brush`, one 14-line helper over routing's tool options, stays a package of its own.
- Open: ui and 19 other packages promise `react >=18`, and nothing runs their tests under React 18. labkit and forge
  ask for `^19.0.0`.

## Audit round seventeen (2026-11-12): params

- A color leaf the selected nodes do not hold draws as `mixed` does, an empty checkered swatch with its opacity
  locked until a color is picked, rather than the leaf's default; `ColorField` takes `unset` for it (2026-11-12).
- Open: a paint leaf the nodes do not hold still shows the leaf's default, dimmed, as `PaintField`'s `unset` says
  ("a value is in effect but was never chosen"). Under `SelectionPanel` that default is not what paints, since
  `absentIsDefault` is what makes the default the value in effect; `FieldBase.unset` says a control shows no
  value there. Whether paint follows color to an empty trigger.
- Open: labkit fills a stored trial's missing config keys from its instrument's defaults on load, and repairs
  nothing against the config schema: a number past a since-narrowed `max`, or an enum option since removed, reaches
  the instrument and the panel as stored, and only the next edit clamps it. Repairing on load needs the schema at
  hydration and has to leave `minAt`/`maxAt` bounds, auto values and encoded leaves alone.

## Audit round seventeen (2026-11-12): theme

- Open: whether `PlotView` with no `theme` follows the nearest `ThemeProvider`, as `useHud` does, or keeps drawing
  `PLOT_THEME`, the weasel theme's dark mode, as documented. In a light-mode provider its text and axes are drawn in
  dark mode's near-white `fg`. Ties to the `docs/TODO.md` entry on whether the site's `.ckd-canvas` stage follows the
  mode.

## Audit round seventeen (2026-11-12): persistence

- Pasting again, from a canvas's in-memory clipboard or with Cmd+V, places the copy as it was taken, in world, one
  `getPasteOffset` step further on than the last paste of it that made something; a paste with no point after one
  with a point lands that point plus the steps since (2026-12-23, scour fix 1175, replacing the 2026-11-12 call to
  re-snapshot what the last paste made). An edit to the pasted nodes, or a node a paste left out, no longer
  changes what the next paste makes.
- draw's SVG Save writes a node's Layers-panel name as `wd:label` and its lock as `wd:locked="true"`, and Open and
  Import restore both, locking after the nodes are added (2026-11-12).
- `nodeSpecsFromSnapshot`'s new `systemLayers` builds the specs into a scene of those layers to prove they load,
  so draw and chart build one scene more at boot (2026-11-12).
- Cmd+V of a weasel copy and `useClipboardOps`'s paste share one run of pastes per document (the adapter's
  `pasteRunOwner`, a scene adapter's scene) and copy, named by its nodes' wire JSON, so each steps on from the last
  whichever way it came in, through any canvas over the scene; a copy through `useClipboardOps` starts it over
  (2026-12-26, the ruling's direction, scour fix 1976, replacing the 2026-11-20 per-adapter run). A copy whose
  `produceFlavors` writes the payload with another replacer than `jsonReplacer` gets a run of its own on each path.
  Open: Cmd+V still lands at the adapter's offset where
  the Paste button lands at the pointer by default.

## Audit round eighteen (2026-11-12): a lab's trials

- The lab store's `setTrialInstrument` is gone (`major` changeset): it kept the old instrument's state, config, view
  and undo under the same id, and `swapTrial` is the way a trial changes instrument (2026-11-12).
- Reset, or a snapshot loaded over a trial, cancels its running job; an `auto` job then runs again on the new state,
  and a hand-started one stays idle until started. `useJob` takes `epoch` for it (2026-11-12).
- A job capability takes `begin(state, config)`, the state a run folds its items into; without it each run still
  adds to the last, so an `auto` job on a reloaded trial repeats its items unless the instrument clears them
  (2026-11-12). Open: whether a job with no `begin` should start each run clean, which would need labkit to know
  which part of the state the job fills.
- Open: a snapshot saves a trial's config, state and clock but not its view, so loading one keeps the pan and zoom
  the trial shows now rather than what it showed when saved. Saving the view would change every snapshot record.

## Audit round eighteen (2026-11-12): document

- 2026-11-12 (my call, after the 2026-11-09 Delete ruling): Delete Page, in draw and chart alike, is disabled with
  `ActionDisabledReason.Locked` while the page, anything on it, or anything its delete cascades to is locked
  (`DocPages.removable`). It used to throw from the scene and change nothing. New and Open still replace locked
  content, since they replace the whole document.

## Audit round eighteen (2026-11-12): canvas view

- `viewBounds` holds the view through a size change as well as a write: a canvas's `defaultView` is clamped
  once the canvas has a size, and a resize (a window, a panel shown again after `display: none`) moves the view
  back inside, reporting it to `onViewChange` as an input write would. A `<CanvasView>` does the same when a
  commit leaves its rect another size. `'content'` bounds never move a view this way, since they always take in
  what it shows (2026-11-12).

## Audit round nineteen (2026-11-12): not English on a US keyboard

- Ruled 2026-11-12 (Mike, 2026-11-12: respect the locale where it can be done reliably): the number fields show and
  read in the user's locale. `UnitField` takes a `locale` prop and otherwise follows React Aria's (`useFieldLocale`):
  the nearest `<I18nProvider locale>`, else `navigator.language`, else `en-US`, so one provider sets every field,
  React Aria's `NumberField` included. `PropertyPanel`'s number controls and read-only numbers, the DOM menu's number
  rows and, through `navigator.language` or a `locale` option, the hud menu's follow it. Display and parse go through
  that one locale on every path; `compact` and `zoom`, which wrote `en-US` everywhere, now write the locale too, with
  the `K`/`M`/`B`/`T` suffix kept. `fieldLocale` keeps a locale only where its numbers read back as shown, else
  writes it with Latin digits (`-u-nu-latn`), else falls back to `en-US`; every locale tried, non-Latin digits
  (`ar-EG`, `hi-IN-u-nu-deva`, `fa-IR`, `th-TH-u-nu-thai`) included, reads back without a fallback.
- Mike, 2026-11-12: respect the Ctrl text-editing shortcuts on macOS. On a Mac, in text being edited, a Ctrl chord
  without Cmd is Cocoa's Emacs-style editing (Ctrl+A, E, B, F, P, N, D, H, K, Y, T, O, V, L) and belongs to the
  text: no kit shortcut claims it and nothing prevents its default. Off a Mac nothing changed. Built: gestures'
  `textOwnsChord(e, isMac)` holds the rule; text-dom's style shortcuts take Cmd only on a Mac; a HUD menu text row,
  which edits for itself, takes Cmd+A as select-all and Ctrl+A, E, B, F, P, N, D, H, K, Y and T as a one-line Cocoa
  field does: Ctrl+K cuts into a kill buffer the menu's text rows share, Ctrl+Y enters it at the caret, and Ctrl+T
  swaps the grapheme clusters either side of the caret, the last two at the line's end. Ctrl+O, V and L open a line,
  page down and center, which mean nothing in a one-line field. Every other key handler reads `mod` or skips
  editable targets already.

## Audit round nineteen (2026-11-12): the user's settings

- Under `prefers-reduced-motion` a kit default that moves something yields: an animated camera move and an animated
  reflow take no time unless the caller names an `ms`, and ui's switch, radio and `ControlMatrix` switch drop their
  transitions (2026-11-12).
- Open: a hand-tool pan with `inertia` still coasts after release under `prefers-reduced-motion`, and with
  `boundary: 'bounce'` or `'spring'` bounces off the pan limits. `animatedZoom: true` goes instant under the same
  preference, so the two `viewport` options disagree; but platform scroll views keep their momentum with Reduce
  Motion on. Whether reduced motion drops the coast, only the bounce, or neither.

## Audit round nineteen (2026-11-12): touch and pen

- 2026-11-12 (the lane's call): every kit `<Canvas>` that takes input sets `touch-action: none` at zero specificity, so
  a `<SceneCanvas>` inside a labkit camera with `data-lk-touch='scroll'` keeps one-finger touch for its own tools
  rather than scrolling the page. A consumer class can set `touch-action` back.

## Audit round twenty (2026-11-12): a poster designer

- Open: copying a styled range out of one text box and pasting it into another keeps only bold, italic, the rules
  and super- and subscript; a run's own face, size, color and letter spacing take the destination's, because the
  paste reads the browser's copied markup, where those cannot be told from the source page's defaults (text-dom's
  README says so). Whether a copy made in the edit overlay should keep them. If so, the overlay writes its own runs
  to the clipboard on copy and cut, beside `text/plain` and `text/html`, and `clipboardRuns` prefers them.
- Open, and seen again (see the 2026-11-10 entry on italic and weight): a consumer who registers one face of a
  custom font with `registerFontOutlines` and bolds a word gets the word set in the default family, or not drawn
  where there is none or under the `'none'` policy, where an atlas face would fake the weight (run in jsdom).

## Audit round twenty (2026-11-12): app settings and an inspector

- 2026-11-12 (the lane's call): `@weasel-js/ui` re-exports React Aria's `I18nProvider`, and its README tells a
  consumer to set number fields' locale with that one. ui pins `react-aria-components` exactly, so a provider from a
  consumer's own copy of another version holds a locale the fields never read.
- 2026-11-12 (the lane's call): `PrefsForm` takes `errors`, a `ReadonlyMap` from leaf path to message, shown under the
  leaf's row as its `error` (set through `<RowScope>` since 2026-11-14). A map, as `auto` and `mixed` are sets,
  rather than a `validate` field on the leaf: what counts as wrong is the caller's to say. `SelectionPanel` has no such prop yet.
- 2026-11-12 (the lane's call): `usePrefsState` returns `setAuto(path, next)` for `PrefsForm`'s `onAutoChange`, where
  its JSDoc had offered `reset`. It pins at `store.get(path)`; theme-editor keeps its own, which pins at the value the
  pinned theme shows.
- Open: `Slider` now follows the number fields' locale, but number text that only displays does not:
  `QuantityText` defaults to `en-US` as its JSDoc says, and `MeasureReadout`, the timeline's `Transport` and ruler,
  and the gradient editor's stop positions write `en-US` always. Whether the 2026-11-12 locale ruling reaches them.

## Audit round twenty (2026-11-12): an animated presentation

- 2026-11-12 (the lane's call): a timeline's `seek` or `edit` between frames shows the targets its tracks hold
  before it returns, as it already called a track's `onTick`; a seek inside a frame still shows with that frame.
  Before, the target read the new value at once but showed it at the next frame, so a render right after a seek drew
  the frame before.
- Open: scrubbing `<AnimatedTransport>` or `<AnimatedTimeline>` seeks a playing timeline and leaves it playing, as
  `<AnimatedTimeline>` always has. The timeline demo, which wired `<Transport>` by hand until 2026-11-12, paused on a
  scrub. Whether a scrub pauses playback.

## Audit round twenty (2026-11-12): a vector drawing app

- 2026-11-12 (the lane's call): a drag inserting a consumer-defined kind previews the outline of the box it will
  fill, as a rect drag does, where it used to show nothing until release. A kind whose descriptor sets
  `insertPreview: false` (pen, lasso) still shows none. The alternative is previewing the node itself, through the
  insert dep's `peek` and its painter.
- 2026-11-12 (the lane's call): `registerNodeShape` at the default priority puts a painter ahead of
  `kit:rect-fallback`, which used to match every rect-posed node first and left a default-priority painter unable
  to paint one.

## Audit round twenty (2026-11-12): a tuning lab

- A settings edit that sends drafts (a slider drag, a number typed, a color dragged) is one undo step from its first
  draft to the value it settles on, however long it pauses; a write with no drafts still runs together with the
  next by labkit's 500 ms gap, which the round-15 entry above leaves open (2026-11-12).
- Open: a trial's Load snapshot menu offers only the snapshots that trial saved, though the store loads any
  snapshot of the same instrument into any trial. So a snapshot cannot be loaded into a clone to compare it with
  the trial that saved it, and a lab wanting presets shared across trials lists `useLabContext().savedSnapshots`
  itself. Whether the menu offers every snapshot of the instrument, groups them by trial, or stays per trial.

## Audit round twenty-one (2026-11-12): developer ergonomics

- A checkout counts as installed when `node_modules/@weasel-js/core` exists, the workspace link `npm ci` writes; a
  `node_modules` holding only a tool's `.cache` does not. Every vite and vitest config, the tsup preset, and the
  build, typecheck, consumer smoke and `check:needs` scripts refuse a checkout without it (2026-11-12).
- `npm test` inside any package with tests runs `scripts/package-test.mjs`, which runs the package's files from the
  repo root under whichever projects own them, on one worker unless told otherwise. labkit keeps its own
  `vitest run`, since it has a config of its own (2026-11-12).
- The `test:gate` npm script is gone rather than guarded: nothing called it, and the gate runs only inside a fleet
  run (2026-11-12).
- `.npmrc` is gone: its one key served `pnpm install`, which pnpm 10 no longer does for this repo, and npm warned
  about it on every call. The workflows keep `NPM_CONFIG_LOGLEVEL: error` (2026-11-12).
- The star re-export rule covers every package's source and the apps alike; bare paths under core's own tsconfig
  aliases (`interactions/…`) are not packages to it (2026-11-12).
- Open: a bare `npx vitest` inside a package with no vite or vitest config of its own still runs that package's
  files under vitest's defaults, with no project's setup. Only a config file in each such package could refuse it.

## Audit round twenty-one (2026-11-12): text

- 2026-11-12: The bidi and shaping contracts take the implementing packages' names where they had two:
  `BidiEngine` (as `@weasel-js/bidi` already called it, over text's `BidiResolver`) and `TextShaper` (as
  `@weasel-js/text` already called it, over text-shaping's `Shaper`).
- 2026-11-12: Face addressing splits by job. Registering and loading take a `FontVariant` object
  (`registerFont`, `registerFontOutlines`, `unregisterFontOutlines`, `loadFontOutlines`, `warmFonts`'s
  `FontRequest`); a lookup of one face takes `(family, weight = 400, style = 'normal')` positionally (`getAtlasFont`,
  `isFontPending`, `hasFontOutlines`, `outlineStatus`, `cssFontFamily`, `cssFontFamilyLoading`), since those run per
  run and per frame. `cssFontFamily` moved to the lookup shape.
- 2026-11-12: The scripts the no-shaper warning names are Arabic, Syriac, Thaana, N'Ko, the Indic blocks, Tibetan,
  Myanmar, Khmer and Mongolian, letters and marks only. Thai and Lao are left out: set one glyph per code point,
  they read, if with marks placed less well.
- `fittedTextPose` is renamed `bakeTextFit`, on the maintainer's call (2026-11-12): `fitBoxToText` sizes a text
  pose's box to its text, and the renamed one sizes the text to its box.

## Audit round twenty-one (2026-11-12): geometry and drawing

- Open: `StrokeNib.angle` turns counterclockwise on a y-down screen, as the measure readout and the Nib panel
  ("counterclockwise from level") read angles, where every other angle in geom, paint, stroke and symmetry (a
  conic gradient's `angle`, `SymmetrySpec.angle`, `RepeatStation.angle`, a marker's) turns clockwise, from +x toward
  +y. Flipping it changes every saved nib and the panel's reading. Whether the nib follows the geometry rule, or
  stays with the readout.

## Audit round twenty-one (2026-11-12): the interaction layer

- 2026-11-12 (the lane's call): an action factory is `create…Action`, as `createResizeAction` and
  `createDeleteAction` were; the six spelled `make…Action` moved. Action constants named for what they do
  (`makeBooleanGroupAction`, `makeHandlesSymmetricAction`) keep their names: there `make` is the verb.
- 2026-11-12 (the lane's call): the held-key spec kind is `keyHeld`; the gesture ids built from it keep the
  `key-held-<code>` form, kebab like `pointer-<id>`, since they are ids and not kinds.
- 2026-11-12 (the lane's call): a journal's `commit()` with no label uses the `label` it was opened with, which
  that option's doc already promised, rather than the option being dropped.
- 2026-11-12 (the lane's call): the text and image tools reposition on a held Space mid-draw, as every other
  drag-to-insert tool does.
- 2026-11-12 (the lane's call), left as they are: `History.goto` ignoring a depth out of range or not whole (its
  tests ask for that, and the scene's `jumpToHistoryIndex` clamps before it), `History.activeJournal` staying
  optional (documented so a history that never journals need not answer), `detectPlatform` answering `'macos'` with
  no `navigator` where `isApplePlatform` answers false (documented as the docs convention), and lookups such as
  `pickMenu` returning `undefined` where others return `null` (routing has no rule, and the `find`-shaped ones
  follow `Array.find`).
- Sticky keeps S, Knead moves to U, and Reach moves from U to Shift+U, on the maintainer's call
  (2026-11-12). The star tool has no default key at all.
- Open: two tool sets are not named for their tools' palette group, which `KIT_TOOL_GROUPS` says each set is:
  `RESHAPE_TOOLS` (`reshape`) holds tools in the `path` group, and `RIG_TOOLS` (`rig`) tools in `shape`. Renaming
  the groups moves where the tools sit on a palette; renaming the sets does not.
- Open: most tool hooks outside the drag-to-insert tools take a `keybinding` option (`null` to drop the key):
  lasso, slice, measure, the stroke, warp and rig tools. The drag-to-insert tools, spiro, Sand and
  Tug do not, and a binding override of `tool.activate.<id>` rebinds any tool's key.
  Whether every tool hook takes the option, or none does and overrides are the one way.
- Open: `Action.enabled(deps, at, carried, params, viewId)` takes `params` fourth where `active`, `preview` and an
  invoker's `run` take it second. Moving it to `enabled(deps, params, where)` touches every action that declares
  `enabled`.
- 2026-11-13: The platform flag's spelling is settled under round twenty-two's gesture-system section.

## Audit round twenty-one (2026-11-12): core's canvas and scene surface

- 2026-11-12: Options bags are named `*Options` (now in `docs/conventions.md`), and 19 `*Opts` types in
  core, guides and parallax were renamed to it: the layer factories', `ParallaxOpts`, `NestedHitOpts`,
  `SceneNodeClientRectOpts`, `CreateViewResolverOpts`, `ComposeSelectionPoseOpts`, `UseViewHelpersOpts`.
- 2026-11-12: The rest of core's `*Opts` types went to `*Options` too, with routing's `BindingOpts` and
  renderer's `TilePatternOpts` that core re-exports. Core's `wheelPan()` options and
  `makeViewportWheelPanAction`'s were `WheelPanOpts` and `WheelPanOptions`: the first is now `WheelPanOptions`,
  named for `wheelPan`, and the second `ViewportWheelPanOptions`, named for its action. Text's five `*Opts`
  types, which core's barrel re-exports, are the text lane's.
- 2026-11-12: Layer factories are named `create*Layer` (now in `docs/conventions.md`); core's `pagesLayer`,
  `workspaceTintLayer` and `modeDecorationLayer` were renamed to it.
- 2026-11-17: diagram's `edgeEndLayer`, `labelDragLayer`, `laneLayer`, `portLayer`, `sequenceLayer` and
  `waypointLayer` became `create*Layer`.
- Open: labkit's `seamLayer` and guides' `rulersHitLayer` are bare-named layer factories outside this lane.
- 2026-11-12: `useSliceDep` was removed rather than given siblings: it was `useDepSource('slice', () => dep)`
  under another name, and no other dep had one.
- 2026-11-12: `<SceneCanvas initialActiveTool>` became `defaultActiveTool`, the prefix `defaultView` and
  `defaultPathEdit` use for a read-once starting value.
- Open: `Scene.update(id, { data })` is the one node-field mutator not named `setX`; the adapter and the op
  already say `setData`. Renaming it reaches `packages/export`'s tests, which this round leaves alone.
- Open: `<SceneCanvas onHover>` reports an id where `onClick` and `onDoubleClick` report a `SceneCanvasHit`
  (`id`, `kind`, `world`); `DiagramView`'s `onHover` follows it.
- Open: `ActiveToolContextProvider`'s `initialActive` (tools lane) still uses `initial` where `<SceneCanvas>`
  now says `defaultActiveTool`.

## Audit round twenty-one (2026-11-12): the component kit

- Components take `'aria-label'` rather than `ariaLabel`, the DOM's and React Aria's spelling, since MenuButton, Toolbar
  and PaintInput already did and a prop spread onto the element needs no translation. A data field of a row or
  segment (`ToggleBarItem.ariaLabel`) stays camelCase, since a quoted key in every item literal buys nothing
  (2026-11-12).
- `Checkbox` keeps `isSelected`, though the kit draws it, because `Switch`, its sibling, is React Aria's and the
  two are swapped for each other (2026-11-12). Its `isDisabled` and `isReadOnly` became `disabled` and `readOnly`
  with the rest of the kit (2026-11-13).
- A `SidebarPanel` given `collapsed` and no `onCollapsedChange` now draws its toggle, as a `PropertyGroup` does;
  before, it drew a static title. labkit's sidebar sections pass `collapsible` so theirs stay static (2026-11-12).
- The schema editor's inline `PrefsDialog` preview keeps a do-nothing `onOpenChange`, so the preview still draws
  the close button a real one has (2026-11-12).

## Audit round twenty-one (2026-11-12): the developer tools

- `<Lab defaultInstrument>` is folded into `opening`, which already defaulted to it; a presented lab with no seed
  instrument opens `opening[0]` (2026-11-12).
- A boolean leaf's switch is `.switch()`, named for the control it sets, and boolean leaves have no `.toggle()`;
  the `toggle` boolean control draws as a checkbox in a lab, so no builder method asks for it (2026-11-12).
- `f.string().textarea()` and `f.enum().menu()` are the builder names for those controls, after the control
  values they set (2026-11-12).
- `f.curve`'s y range defaults to 0 to 1 and its step to 0.01; its row is a block row across the panel's width,
  label above, with no label beside it (2026-11-12).
- A disabled `CurveField` dims its plot and buttons the way a disabled `Button` does (half opacity and
  `--wzl-disabled-filter`) and ignores the pointer (2026-11-12).

## Audit round twenty-one (2026-11-12): plugin packages

- Settles round seventeen's open question on diagram's paired helpers: a `SurfaceContribution` now carries hit-tested
  layers in `layers`, registered in entry order and all again when any entry's list changes, so a rebuilt entry keeps
  its place in hit order. `attach` → `registerLayer` would have moved a rebuilt entry's layer to the top. Every diagram
  editing helper and `plot`'s `plotEditing` return one entry; `createDiagramContribution`, the connect half without
  its layer, is gone rather than kept beside `createDiagramPortsContribution` (2026-11-12).
- `d3` and `diagram-elk` are `weasel.tier: "other"`, not `plugin`: neither hands a canvas a layer, tool, action, dep or
  draw command. d3 joins data into a scene and diagram-elk is a layout planner for diagram. `kernel3d` stays `other`
  as a host for 3D scenes, though it ships a tool and deps (2026-11-12).
- A timeline's `loop: n` now counts passes, as a clock's does, rather than laps after the first; `loop()` reads the
  passes left counting the one under way, so `setLoop(loop())` changes nothing (2026-11-12).
- Audio keeps `stopAll()` beside the renamed `cancelKey(key)`: it stops sound, and the animator's `cancelAll` names
  animations. Its `NoisePatch.noise` stays beside the graph's `NoiseNodeOptions.color`, since patterns are saved as
  data (2026-11-12).
- Contribution factories keep their packages' names (`diagramPorts`, `plotEditing`, `createMinimapContribution`): core
  itself mixes `createDragPanContribution` and `createPresentationContribution`, and no convention picks one. Presets do
- Contribution factories keep their packages' names (`createDiagramPortsContribution`, `plotEditing`, `createMinimapContribution`): core
  itself mixes `dragPanContribution` and `createPresentationContribution`, and no convention picks one. Presets do
  have one, now in `docs/conventions.md` (2026-11-12).
- A `createSpacingHintsPreset` given an `id` names its sources `<id>.spacing` and `<id>.alignment`; with none they
  keep `spacing` and `alignment`, so a canvas with one preset reads as before (2026-11-12).
- Open: whether `BindingOpts` (routing), and `ParallaxOpts` and `ZoomClampOpts` (core) take the `Options` suffix.
  This lane's packages only import them, so the rename belongs to core's and routing's lane.
- Open: audio's reverb and impulse lengths are seconds (`impulseResponse(ctx, seconds)`, the reverb insert's
  `seconds`) where every other audio duration is ms, and the animator's `slew` steps in seconds where its tweens take
  ms. Changing either is a unit change inside an option that keeps its name, which a caller would not see break.

## Audit round twenty-two (2026-11-13): the gesture system

- 2026-11-13: Whether `mod` is Command is one boolean named `apple` everywhere, after `isApplePlatform()` and
  `ModeShortcut.apple`. `DispatcherContext.isMac` is now `DispatcherContext.apple`, and the matchers' parameter
  (`matchSpec`, `matchModifiers`, `specificity`, `historyKey`, `textOwnsChord`, `matchesKeyBinding`) is `apple`,
  as `captureKey`'s and `browserReservedChord`'s already were. `isMac` was wrong on its face: iPhone and iPad
  count. `platform` stays the name of a `Platform` (`'macos' | 'windows' | 'linux'`), which `formatShortcut` and
  `describeKeymap` take because a legend tells Windows from Linux (`⊞` against Super) and a matcher does not. The
  two are different types, not two spellings of one.

## Audit round twenty-two (2026-11-13): the prefs schema

- A store-bound form binds through `usePrefsState(store).form`, spread on `PrefsForm` or `PrefsDialog`, so every
  bundled one offers Auto and splits scoped leaves the same way. Theme-editor's form keeps its own binding: its
  writes go through its undo history and only its token rows inherit. `Prefs.split.stories.tsx` keeps its explicit
  props, since spreading `form` would add Auto toggles to a story about split rows (2026-11-13).
- labkit's lab config stays its own schema, bridged both ways by `prefsFromConfig` and `configFromPrefs` and tested
  there, rather than declaring through `pref` (2026-11-13).
- The kit settings of ui, core, rig, kernel3d and labkit are tested together from the site
  (`apps/site/__tests__/kitSettingsSchemas.test.tsx`), the one test project that imports every package: their paths
  must equal `KitSettingPath` between them, each declared once (2026-11-13).
- Open: draw's preferences do not include any kit settings schema, so a draw user cannot change a gesture timing or
  a target size. Whether draw's dialog should carry them is a product call.

## Audit round twenty-two (2026-11-13): core's built-in tools

- 2026-11-13 (the lane's call): a tool option's color default takes one spelling, `solid`'s: six lowercase hex
  digits with any alpha as `opacity`, and no `kind` (`{ color: '#000000' }`). Every paint leaf a built-in tool
  declares goes through `toolOptionPaint`, so the text tool's fill and the sticky's ink, which came from text's
  `#000`, now default to the same value a black stroke does. Text nodes made outside a tool keep text's own
  `DEFAULT_TEXT_FILL` (`#000`); respelling that is the text package's change, and would move every saved text node.
- 2026-11-13 (the lane's call): the last-operation panel shows the live tool's options beside the action's own
  params (`ActionTuning.form`), so a rectangle's fill and stroke width, and a placed sticky's paper and ink, are
  levers after the shape is drawn. The lasso's hit mode became its tool option. The measure tool's `angleStep`,
  the slice tool's `closeHitRadius` and the lasso's `minVertexSpacing` stay hook options: the first reads only
  under Shift, and the other two are reach and sampling settings rather than something a user tunes per run.
- 2026-11-13 (the lane's call): the hand tool and the lasso commit nothing to the history (a pan edits the view, a
  lasso the selection), so the walk over every built-in tool checks that they leave the history alone instead of
  undoing them. `image`, `eyedropper` and `measure` need arguments, so they are in no built-in tool set and no
  `KIT_TOOL_GROUPS` entry; they sit in the `shape` and `view` palette groups when a host mounts them.
- No two tool keys collide, in core or across path-tools and rig, and no action binds a bare letter. The star and
  image tools have no key; the bare letters no tool takes are C, D, O, Q, X and Z (B is pin warp, F plane warp, J bone,
  U knead, W weight and Y snip).
- Open: the sticky tool's cursor is the rectangle's (`cursorFor('crosshair', { mark: 'rect' })`), so the two are
  not told apart from the pointer, which the shape cursors were drawn to fix. A `sticky` mark is a new glyph.

## Audit round twenty-two (2026-11-13): tools outside core

- 2026-11-13 (the lane's call): what each sequence tool adds (a lifeline's figure, a message's arrow, a fragment's
  type, a lifeline mark) is kept per tool, not under a shared key: no two tools add the same thing.
- 2026-11-13 (the lane's call): the path-edit tools (Sand, Tug) declare no cursor of their own,
  as core's `anchors` tool does not: the cursor over an anchor or a stroke is the action's. The path-tools canvas
  test exempts them from `toolGaps`'s cursor line and nothing else.
- 2026-11-13 (the lane's call): the camera glyphs moved from `ui` to a `kernel3d` namespace, so the orbit tool and
  the camera actions name their glyphs without kernel3d depending on ui.
- Open: these bundled tools have no default key: kernel3d's orbit, diagram's connector, its stencil tools and its
  sequence tools, and path-tools' Sand and Tug. No two bundled tools share a key now. Of plain
  letters, C, Q and Z are free across the kit; D, X and `/` are WeaselDraw's color keys and O its opacity scrub's
  held key. With Shift, every letter is free but U, W, M, P, F and X.
- Open: the `anchors` tool (path-tools' since 2026-11-15) has no bindings and no cursor (`toolGaps` names both),
  since path edit's drags are ambient. Whether a tool that binds nothing should exist as one, or path edit's entry
  is a mode with no tool, is path-tools' lane.

## Audit round twenty-two (2026-11-13): bundled default bindings

- Two collision tests hold the bindings: editing's `kitBindingCollisions.test.tsx` loads every binding the kit ships at
  once (the sweep in `packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx`, tool keys as one `tool.activate`) and runs the dev route-conflict check
  over it, with kernel3d as a scope of its own; draw's `bindingCollisions.test.tsx` mounts draw's features, entries,
  tools, tunings and commands on one canvas. Neither found a collision once `reportRouteConflicts` stopped counting
  `hover` bindings, which all run (2026-11-13).
- An action's own key binding carries `BETWEEN_GESTURES`, or a phase of its own, unless it only moves the view
  (`viewport.zoom.*`), is an Escape that `dispatch.cancelAll` takes mid-drag (`exitPathEdit`, `tool.resetToDefault`), or
  (`viewport.zoom.*`), is an Escape that `cancelGesture` takes mid-drag (`leavePathEdit`, `tool.resetToDefault`), or
  opens a keymap. `kitBindingPhases.test.tsx` holds the kit to it, and the tool keys now carry it as the offhand keys
  did. draw's color keys and view toggles do not: they change the next shape's style or the view, not the document,
  and a change mid-draw reaching the shape is how the tool options work (2026-11-13).
- Binding ids are `<owner>.<role>`, the role naming the variant or, for a lone binding, the gesture; Spiro's
  `finishClick`-style ids and pinch zoom's `.pinch` on a `multiTouch` were the strays. An app's tuning on a kit
  action keeps its app prefix (`draw.constrainAnchors.horizontal`), so a later kit default cannot take its id
  (2026-11-13).
- A binding that takes any modifier uses `ANY_MODS` (`@weasel-js/gestures`, re-exported by routing and core). The
  pen's handle drag and path-tools' anchor link leave Meta out on purpose and keep their own `mods` (2026-11-13).
- Unbound actions are reached from a panel, a menu or the palette on purpose: the setters a panel drives (`setFill`,
  `setStroke*`, `setAnchorField`, `setFillets`, …), align and distribute, the path commands and path-effect
  release/expand, the diagram router choices, the path-edit `show.*` toggles, `present.go`, and `measure.moveBy` /
  `rotateBy`. The Pathfinder operations are reached by key through the Alt+P keymap's holds, and `clipboard.paste`
  by the DOM paste event (2026-11-13).
- Open: no tool key collides in the kit or in draw. Settled 2026-11-12: Sticky S, Knead U, Reach Shift+U. draw
  binds X to swap fill and stroke and Shift+X to swap focus, D to reset the colors, and / to toggle the focused
  paint to none; crop mode holds C. Free in draw, unmodified: J, Q, W, Z (rig's Bone J and Weight W are not in draw,
  so kit-wide only Q and Z are free). Free in draw with Shift: A, B, D, E, G, I, J, K, L, N, O, Q, R, S, T, Y, Z.
- Pinch dolly is driven by two touch pointers (`pinchDolly.integration.test.tsx`), and `@weasel-js/hud`'s long-press
  by a touch or pen held on a widget (`longPress.integration.test.tsx`, round twenty-three).
- Chart's command keys (grid, undo and redo, group and ungroup, the page keys) take `<action>.key` ids, as draw's do
  (2026-11-13, in the batch).

## Audit round twenty-three (2026-11-13): input modalities

- 2026-11-13 (the lane's call): a HUD press that neither a click nor a drag closes (a long-press took it, a second
  finger took it for a pinch, the browser canceled the pointer) ends in `cancel`, sent a task after that pointer's
  release, cancel or a window blur. It is not sent when the long-press fires: a held stepper chip keeps repeating
  until the finger lifts, which is what holding a stepper asks for. The HUD tracks this itself
  (`openPresses.ts`) because the dispatcher has no gesture for "a press ended without a click", and a `pointerDown`
  binding is the only one that hears a press before it settles.
- 2026-11-13 (the lane's call): a HUD widget treats any `move` as the end of its click, since the dispatcher sends
  `move` only once a press crossed the `gestures.dragPx` kit setting. The window widget no longer restates the
  threshold as `DRAG_THRESHOLD_PX`, which under a smaller kit setting let a drag of a few pixels also click.
- 2026-11-13 (the lane's call): the minimap zooms on both forms of trackpad pinch, ctrl+wheel (`<id>.trackpad`) and
  WebKit's `pinch` (`<id>.pinch`), as `viewport.zoom` and `camera.dolly` do, and its dispatcher now listens for
  WebKit's gesture events when wheel zoom is on. A WebKit pinch carries the world point under its focal point, as a
  wheel does, so an action can zoom about it without its own client-to-world map.
- 2026-11-13 (maintainer-approved; the lane's calls on the shape): the minimap takes a two-finger touch pinch,
  `minimap.touchZoom` bound as `<id>.multiTouch`. It zooms the main camera about the world point between the fingers,
  read through the minimap's own camera, and that point keeps its place in the main view as the fingers move, so the
  main view follows them the way a one-finger pan does (the opposite sign to `viewport.touchZoom`, whose content
  follows the fingers). It clamps as the wheel does. The minimap's camera reaches the action as the `view` dep, which
  `<MinimapCanvas>` now publishes beside `rootView`: the pair a `<CanvasView>` answers on a surface, so one action
  runs in both hosts, and any secondary view with a dispatcher of its own answers the same pair. Its `set` drops the
  write, as a derived `<CanvasView>` camera's does.
- 2026-11-13 (the lane's call): a finger panning the minimap keeps its drag when a second finger lands (the
  recognizer's rule), and the pan sits still while a pinch steers the same main camera; when the second finger lifts,
  it resumes from where the pinch left the view rather than jumping back to center on the finger. Lifting the pan's own
  finger first ends both, and the finger left pans nothing: its press went to the pinch.
- 2026-11-13 (the lane's call): `wheelZoom` on `<MinimapCanvas>` and `createMinimapContribution` is renamed `zoom`,
  since it now switches and clamps the touch pinch too.
- 2026-11-13 (the lane's call): a multitouch centroid is in the CSS pixels of the view the gesture runs in, not the
  canvas's. A pinch inside a `<CanvasView>` zoomed about a point offset by the view's rect origin (measured: a
  pinch at the panel's x = 50 left the panel camera at x = 46.67 where 13.33 holds the point).
- 2026-11-13 (the lane's call): `Select`'s opening click ends at the `gestures.longPressMs` kit setting: held longer,
  the release picks a row. The insert action's own 8 px drag threshold stays its own: it only ever raises the bar the
  `gestures.dragPx` setting sets, since the recognizer opens no drag before that setting is crossed.

## Audit round twenty-three (2026-11-13): prefs over time and at the edges

- A stored value reads the same in every bundled settings store: prefs stores through `repairPrefValue`, and a lab's
  trials and snapshots through the same call on the way in (`repairedConfig`, run after a config's migration and
  its defaults). A number clamps into its range; a value of the wrong kind, an option no longer offered, a color no
  color reader reads, or a paint that is no paint reads as the default; a string past its `maxLength` is cut. A key
  no leaf describes is kept by both, so a schema rolled back finds it (2026-11-13).
- A `color` leaf keeps any CSS color the kit's `tryParseColor` reads, not only hex: `ColorField` reads the same set,
  and labkit schemas default to names like `'red'` (2026-11-13).
- A labkit number's `.suffix()` is the prefs leaf's `unit: { scale: 1, suffix }`, the form the kit settings schemas
  already use; a number's `placeholder` and a string's `maxLength` are prefs fields. Labkit keeps one extra the
  schema lacks, `debounceMs`, since ui sets how long typed text waits per surface (`textWaitMs`), not per leaf
  (2026-11-13).

## Auto and reset (2026-11-13)

- Auto is opt-in and is a distinct concept from default (maintainer's ruling, 2026-11-13). A leaf can be auto only
  where its schema declares `auto`; prefs, `PrefsForm`/`PrefsDialog`, `usePrefsState(store).form`, `SelectionPanel`,
  labkit and the theme editor all read `prefCanAuto`. `auto: false` meant the same as no `auto` and is gone. While
  auto a leaf reads its owner's computed value, else `auto.value`, never `default`; this corrects the first pass
  of this section, which made the default the last case of auto and let a leaf with `auto` unset be auto
  (2026-11-13).
- So draw's, the editor's, chart's and the site demos' settings forms show no Auto toggle: none of their leaves
  declares `auto`, and each gets Reset alone (2026-11-13).
- A store's leaf that opts in with no `auto.value` reads `undefined` while auto, as labkit's does with no resolver;
  turning Auto off pins what its control shows, which with nothing computed is what a field holding nothing draws,
  the default (2026-11-13).
- A theme token's `auto` is `{ on: true, value }`, `value` the theme's resolved value split along its axes: the
  theme is what computes a token while it follows it. An `auto.value` may be a `PrefScope` on a leaf with `scopes`,
  as `defaultScope` is (2026-11-13).
- A surface that keeps no auto state resets a leaf to its `default` and judges it reset against that, whatever its
  `auto` says (2026-11-13).
- The schema editor's Auto panel says "Can be auto" where it said "Never auto". Setting "Starts auto" or an auto
  value opts the leaf in, and clearing either leaves it opted in, as `auto: {}` (2026-11-13).
- Reset returns a leaf to the state its schema starts it in: auto for a leaf that says `auto.on`, pinned at its
  `default` for any other, including one that can be auto but does not start so. Reading "unpinned if it can be
  auto" literally would make a reset of such a leaf write a mark, and give `auto.on` no say in it; this reading
  makes a store's `reset` just store nothing (2026-11-13).
- A prefs store keeps a leaf that is auto against its schema's start as a record of its own, `{ $at, $auto: true }`,
  which no migration is handed; a leaf that starts auto is stored as nothing while it is. `stored()` shows the mark
  as it is (2026-11-13).
- labkit hands an instrument `undefined` at an auto path where neither a resolver nor `auto.value` gives a value,
  as before: the instrument is that leaf's resolver (`.auto()` says only it can work the value out), and
  `undefined` is how it knows to. A resolver that returns `undefined` leaves the path so too. Its row draws what
  the instrument reports, and quotes nothing until a report (2026-11-13).
- A write of a group's value in labkit pins every leaf under the group's path except one it holds the `auto`
  sentinel at, which unpins that leaf and keeps what it last held. A group reset is one such write, so it stays
  one undo step (2026-11-13).
- The per-row and the group reset are one control, `ResetControl`: the reset glyph that labkit's `ResetGroup` and
  ui's `TokenPanel` already drew, made a span with a button's role, because a `<button>` inside a row's `<label>`
  takes the row's name off its control. A row shows it only while its leaf differs from what a reset makes it; a
  heading shows it always, disabled while nothing under it differs (2026-11-13).
- `SelectionPanel`'s rows and `resettable` sections reset too, writing `prefStoredReset` into every selected node
  in one undo step; a scene node has no auto state, so a row there compares values only (2026-11-13).
- The theme editor's tokens say `auto.on` (following the theme) and its axes declare no `auto`; each token page is
  `resettable` (2026-11-13).

## Audit round twenty-three (2026-11-13): tool surfaces

- A tool's key, wherever chrome shows it, is read from the live `tool.activate` bindings: `ToolsApi.shortcuts`, which
  `useTools` keeps from its actions scope (the declared `keybinding`s with no scope). `ToolPalette`, its stacks' menu
  rows, core's devtools registry, draw's registry inspector and tools widget, and labkit's trial rail all read it, so
  a key rebound through `bindingOverrides` reaches each and an unbound one drops its chip. `ToolPalette`'s
  `lookupShortcut` and `ToolPresentation.shortcut`, the two ways to restate a key by hand, are gone (2026-11-13).
- A labkit chrome item's `shortcut` is a `ShortcutInput`, formatted by `formatShortcut` in every region; a header item
  that binds `keys` shows its command's live key, and a `TrialTool` the trial's scene holds shows the scene's key.
  The site's lab demos no longer restate their tools' keys: several had drifted (the Reach lab said U, the knead
  lab S) (2026-11-13).
- Every tool option's color default is in `toolOptionPaint`'s spelling, draw's host-given shared fill and stroke
  included; core's `shapeToolOptions.test.tsx` holds the built-ins and draw's `prefs.test.ts` holds draw's whole tools
  schema (2026-11-13).

## Audit round twenty-three (2026-11-13): the shortcut sheet

- The kit has a keyboard shortcut sheet, approved 2026-11-13. `describeShortcuts` (routing, beside `describeKeymap`)
  reads it from an actions registry's `list()`: tool keys from `tool.activate` through `toolShortcutsOf`, the same
  read `ToolsApi.shortcuts` makes, command keys from each entry's `key` bindings, and held keys from `keyHeld` ones,
  `tool.offhand` named for the tool it holds. ui's `<ShortcutSheet>` draws it, since ui owns the chrome that reads the
  dispatcher's bindings (`CommandPalette`, `ToolPalette`) and core holds no React chrome (2026-11-13).
- `shortcuts.show` opens it on Shift+/ (`SHORTCUT_SHEET_KEY`, `?` on a US layout, held to the Slash key by `code`).
  It was free: draw's `/` (`color.toggleFocusedNone`) forbids Shift, forge's keys panel is Alt+/, the site's palette
  listens for `/` itself, and draw's binding collision test now mounts the sheet's command (2026-11-13, the lane's
  call: a command key).
- Tools are grouped by the `ToolSet`s a host passes, headed by the set's new `label`, and the rest follow under
  "Other tools"; every registered tool is listed, a keyless one as "No key", so an unbound key reads as gone rather
  than the tool. Commands are grouped by `Action.group` and listed only with a key. A key that requires Ctrl or Meta
  has no chip form (`keySpecShortcut`) and is left out, as menus leave it out (2026-11-13).
- Pointer gestures a modifier changes ("Shift+drag: constrain") are not listed. Most such bindings are a tool's or an
  entry's, not an action's, and say which action the gesture runs, not what the modifier does to it; what a modifier
  does mid-gesture is a modifier role, declared per action, so the sheet would repeat "Shift: Constrain" under each
  action that snaps. A keymap's own keys stay `<KeymapHint>`'s; its leader is listed as a command (2026-11-13).
- `<EditorShell>` mounts the sheet; a workspace names its tools with `usePublishEditorTools(tools, toolSets)`, since the shell
  sits above the canvas that holds them. `<Lab>` mounts one too, naming the lab's `TrialTool`s, with a row in its Lab
  menu (2026-11-13).

## Audit round twenty-three (2026-11-13): tunable values

- 2026-11-13 (the lane's call): a reach, a drag threshold, a gesture's rate, a sampling step and anything that only
  moves the view stay out of the params forms, as round twenty-two ruled for the slice and lasso tools; the
  allowlist beside `kitActionParams.test.tsx` names each with its reason. The path-tools click commands' reach
  (`radiusPx`, `reachPx`) predates that ruling and stays a lever.
- 2026-11-13 (the lane's call): nudge's step is the binding's `magnitude` variant, ui-input's arrow steps shared with
  every keyboard-stepped control, so nudge declares no params.
- 2026-11-13 (the lane's call): Select every Nth anchor declares its count as a form although selecting anchors is no
  undo step and so never reaches the last-operation panel; a surface driving it reads the range there.
- 2026-11-13 (the lane's call): world-unit params (Simplify's tolerance, Offset Path's distance, Duplicate's offset,
  the path effects' sizes) carry no unit; a document unit scope is what would show them in a unit.

## Audit round twenty-three (2026-11-13): the apps

- 2026-11-13 (the lane's call): a double-click on text opens it through `enterTextEditAt`, an action of its own in the
  `textEdit` feature (part of `edit`), rather than a default binding on `enterTextEdit`: that one opens the
  selection and is what the text and sticky tools' clicks reach, which should keep opening the selected node
  whatever glyph is under the click. `enterTextEditAt` declines where the double-click names a group, so text
  in a group enters the group first and opens on the next double-click, as path edit does.
- 2026-11-13 (the lane's call): a canvas inside a host's `useSceneTextEdit` container answers the `textEdit` dep
  with that editor, so a host binds nothing for a double-click or a text tool to reach it. `TextEditDepPublisher`
  stays for a host whose container does not hold the canvas.
- 2026-11-13 (the lane's call): draw keeps the loupe's mode and magnification as prefs (`loupe.mode`,
  `loupe.factor`) and whether it shows as session state; its color mode is `ui.colorMode`, and a choice saved under
  the old `wd-mode` key is not carried over. Chart keeps its pipeline Show toggles as `pipeline.*` prefs.
- 2026-11-13 (the lane's call): theme-editor's last-open theme stays a localStorage record beside the drafts: it says
  which document was open, not how the user wants the editor to behave. Its preview surface (`surfaceKey`) stays in
  the saved state too, since a preset records the surface it was tuned on.
- 2026-11-13 (the lane's call): the site's own shell keeps its DOM handlers: the demo frame's resize handles (a drag,
  arrow keys and a double-click reset) and the command palette's `/` key. Neither is a demo, and the shell mounts no
  dispatcher; running each through one would mean an actions registry, a dep registry and a dispatcher for one
  affordance.

## Audit round twenty-four (2026-11-14): the pending changelog

- 2026-11-14 (the lane's call): a pending changeset describes the release against 1.19.1, so a name added and
  renamed or removed inside the span appears in no entry at all: `Bar.Button`, `undoShortcuts()`,
  `PrefRenderContext.draftValue`, `lengthen.drag`, the `*_BRUSH_TOOL_OPTIONS` constants, `onReset` on a settings row,
  and `AnimatedTransport` in the `Timeline` subpath.
- 2026-11-14 (the lane's call): a fix or prop added during the span to a component the same release removes is
  deleted, not rewritten (the `Toolbar` size fix, `DetentSlider`'s Along fill and its `onInput`/`onChange` rename,
  which fold into the `useDetents` entry). An addition that survives in the replacement is rewritten in the
  replacement's terms instead: `orientation` and `disabledReason` on `OptionsBar`/`ButtonBar` became `SegmentedBar`'s,
  and lists of components that took a prop name `SegmentedBar`, `CycleButton`, `Bar` and `PrefsBar`.
- 2026-11-14 (the lane's call): labkit's `weasel-ui` subpath is described only by the entry that removes it; the ui
  moves that also said it stopped re-exporting their names no longer bump labkit for that.
- 2026-11-14 (the lane's call): `f.boolean(…).toggle()` was 1.19.1's switch and is now a toggle button, so its entry
  is `breaking behavior` saying to call `.switch()`, not that `.toggle()` is gone.
- 2026-11-14 (the lane's call): `PaintSlot` is described as moving to `@weasel-js/paint` only; the entry exporting it
  from ui's root contradicted what ships and was deleted.

## Audit round twenty-four (2026-11-14): published surface

- 2026-11-14 (the lane's call): every `exports` condition object lists `types` first, and `check:manifests` fails on
  one that does not. Every `types` sat beside its `import`, so what TypeScript resolves did not change.
- 2026-11-14 (the lane's call): no package ships its `CHANGELOG.md`; core's was the only one in `files`, at 1.3 MB.
- 2026-11-14 (the lane's call): geom's optional `earcut` peer is `^3.2.4`, a caret like its `polygon-clipping` peer,
  where an exact pin would flag every later earcut 3 release as a peer conflict. Dependencies stay exact.
- 2026-11-14 (the lane's call): ui, hud and devtools build their declarations from one exclude list that drops
  fixtures, `testing/` and `lab/` directories, since no export reaches them.
- 2026-11-14 (the lane's call): `check:unnameable` gates new public types a package does not export, with today's
  167 allowlisted, rather than exporting or inlining each one in this pass. `typeof` references are not counted.

## Audit round twenty-four (2026-11-14): one concept, one name

- 2026-11-14 (the lane's call): `InertiaConfig` and `DecayLoopConfig` are `InertiaOptions` and `DecayLoopOptions`, though
  the first is the value of an `inertia` option rather than a function's trailing bag: neither is a `Spec`, `Props` or
  `Args`, so the options suffix is the one that applies. Round six's `HandToolInertiaConfig` and
  `ActionDisabledReasonValue`, kept then only because a patch could not drop them, are gone.
- 2026-11-14 (the lane's call): bidi keeps `UNICODE_VERSION`, the name its README gives, and drops `BIDI_UNICODE_VERSION`.
- 2026-11-14 (the lane's call): ui re-exports ui-input's `spanPlace`, `spanShare` and `attract` under their own names
  rather than as `toFraction`, `spanFraction` and `snapToNearest`; ui's `toPercent` and `spanPercent` keep theirs.
- 2026-11-14 (the lane's call): what a keycap draws is a `KeyLegend` everywhere, and `keySpec` is left to the key
  binding's gesture spec. The helpers are `keyLegend…`; ui's `keySpecsFromLegend`, which reads a shortcut
  `formatShortcut` already wrote, is `keyLegendsFromFormatted`.
- 2026-11-14 (the lane's call): `useKeybindings` takes `enabled` (default true), as the dispatcher, snap and
  hover-tracking hooks do. `SceneCanvas`'s `enableKeybindings` prop keeps its name.
- 2026-11-14 (the lane's call): `DebugConfig` is `DebugFlags`, after `parseDebugFlags`, which returns one.
- 2026-11-14 (the lane's call): the curve editor's layer options are `FunctionLayerOptions` and `KeyframeLayerOptions`,
  with no `Create` prefix. Layer options are split about evenly between `Create…LayerOptions` and `…LayerOptions`
  across the kit; this pass left that split alone.
- 2026-11-14 (the lane's call): handle snapping takes `angleStep` and `reachRad` in radians, the names core's measure
  tool and snap sessions use, and `simplifyPath`'s `cornerAngle` is in radians; their demos and lab controls still show
  degrees.
- 2026-11-14 (the lane's call): `make…` factories on testing entries are `create…` (`createGLRecorder`,
  `createUploadTracker`, `createEditAnchorsDepForTests`); `makeBooleanGroup` and `makeHandlesSymmetric` keep their verb.

## Audit round twenty-four (2026-11-14): one pathway per decision

- 2026-11-14 (the lane's call): a list's toggle key is `mod`, Command on Apple platforms and Ctrl elsewhere, as core's
  `useSelection` and every `mod` binding read it. `Tree`, `LayerList`, `PrefsForm` and the pref schema editor had
  toggled on either key (2026-10-11), which made a Mac's Ctrl-click, its secondary click, toggle a row as well as open
  a menu. The alias drag's key (`mod` with Alt) follows it.
- 2026-11-14 (the lane's call): the pref schema editor's preview zoom reads through quantity's `zoom` display, as
  draw's status bar does: a percentage up to 2x and a factor past it, so its 2.25 step shows `2.3x`. It had written a
  percentage throughout (`225%`).

## Audit round twenty-four (2026-11-14): renames and removals

- 2026-11-14 (the lane's call): saved data under a renamed kind is read where it is read, not rewritten on load:
  `pathEffectOf` reads a `blend` effect as `tween`, and `heldPathWarpOf` reads `distort`, `envelope` and `puppet`
  warps as `plane`, `cloth` and `pin`, each through one cached copy per record, so every consumer's load path, a
  history snapshot and a clipboard payload are covered without a scene-format version. The next edit writes the new
  kind. Scene data stays unmigrated until then.
- 2026-11-14 (the lane's call): draw's prefs version 6 carries the renamed path tools' options and the last-used tool
  to their new ids, and Corner shape's `ui.surfaces` entry to `fillets`, rather than letting them start from
  defaults as the Knead changeset allows. The site's renamed lab routes (`lab-envelope` to `lab-cloth-warp` and the
  rest) get no redirects: the site has no redirect mechanism and its labs keep no stored trials.

## Audit round twenty-four (2026-11-14): correctness of the newest code

- 2026-11-14 (merged with the renames lane): a path effect or held warp of a kind this build does not know is read as
  none (paints nothing; ignored as a stale warp) rather than throwing. Kinds renamed in this release (`blend`,
  `distort`, `envelope`, `puppet`) are not unknown: the kit reads them under their new names, so draw keeps no rewrite
  of its own.
- 2026-11-14 (merged with the renames lane): draw's prefs take the renames in a version 5 to 6 step, which also moves
  the Fillet asset's toolbar dock and floating place, rather than growing the unreleased version 4 to 5 step.

## Export contracts (2026-11-14)

- 2026-11-14 (my call): a region export is of the document, so every format draws a parallax layer at its document
  pose and has no camera. A capture of what a view shows is a pixel render with `camera`, which places planes from
  that camera and leaves `scale` as resolution alone. `renderDebugSnapshot` is one; `exportRegions` takes no camera.
- 2026-11-14 (my call): an export reads one revision by restarting, not by snapshotting. A detached copy through
  `toJSON` would have to rebuild the scene's registry, composition and layout configuration, and could not copy class
  instances in `data`, which is what fails in the headless page today. `captureExport` warms, then reads in the same
  task if `getContentVersion` held, else starts again, three attempts in all; a selection change or an override
  restarts nothing. Process-wide registries (painters, paint kinds, fonts) are read as they stand at that read.
- 2026-11-14 (my call): regions can be a function of the document, re-read each attempt, so a page's or a selection's
  bounds and the content drawn in them share the revision. `exportPages` finds its pages by id each time and fails for
  a page the document lost; fixed rects are copied when the export is called.
- 2026-11-14 (my call): exports are best-effort by default and report every loss once to `onDiagnostic`, with nothing
  sent to the console; `strict: true` rejects with `ExportIncompleteError` and writes no file. Only the attempt that
  is read reports, so a picture deleted while the export restarted is not named. SVG's own warnings arrive as
  `unsupported` with subject `svg`, and a PDF's skipped glyphs as `font` with subject `pdf`.

## Audit round twenty-five (2026-11-15): currency and the newest code

- 2026-11-15 (Mike's ruling): a minimap's live fit follows a scrolled container's offset, reading
  `worldPoses(scene, 'shown')`, and refits on a scroll alone; the `'scene'` fit stays on the stored document.
- 2026-11-15 (Mike's ruling): ui's `isOpen`, `isInvalid`, `isLoading`, `isRequired` and `isIndeterminate` props are
  `open`, `invalid`, `loading`, `required` and `indeterminate`, translated at each wrapper's boundary; `isSelected`
  stays. Recorded in `docs/conventions.md`.
- 2026-11-15 (the lane's call): painters and pick ids belong to a document, not an editing session, so a painter one
  session's canvas installs paints in every canvas over that document, and exports draw what the canvas draws.
- 2026-11-15 (the lane's call): a group paints a box from `data.background` and `data.border`, not `data.fill` and
  `data.stroke`, which on a group stay the paint its children inherit and which SVG import fills from every `<g>`.
- 2026-11-15 (the lane's call): a version 1 container no painter claims clips to its box under `clip: 'outline'`; it
  had clipped nothing.
- 2026-11-15 (the lane's call): a `layers`-slot layer with a `hitTest` takes presses, after every registered layer; a
  tool's or contribution's `overlay` still only paints.
- 2026-11-15 (the lane's call): `useEditDraft` compares a value by structure by default, so a rebuilt equal object is
  not a moved value; `Slider` keeps its own comparison so a changed thumb label is not one either.
- 2026-11-15 (the lane's call): a `useActionEdit` slider runs one action per key step, so each arrow press is its own
  undo step, like a nudge.
- 2026-11-15 (the lane's call): a trial scene's Reset applies the fresh scene's selection only when it has one;
  otherwise a selection made outside the scene stays.
- 2026-11-15 (the lane's call): theme-editor's saved history op is `theme-editor:swap`; histories saved under
  `theme-editor:snapshot` are dropped, not migrated.
- 2026-11-15 (the lane's call): a `ReadOnly` scope around one radio disables it, since React Aria has no read-only
  state for a single radio.

## Audit round twenty-six (2026-11-15): the docs as promises

- 2026-11-15 (the lane's call): a `kit:` op kind passed through `useScene({ ops })` or `createScene({ ops })` throws,
  as `scene.registerOp` already did; it had silently replaced the kit's own handler.
- 2026-11-15 (the controller's call): resize constraints get `moveGestureAdapter` over the scene as `ctx.adapter`, and
  insert behaviors get one whenever the canvas has a scene. Both had `undefined` cast to `MoveAdapter`. A scene-less
  insert, where the `insert` dep mints the node, still passes none behind the required type.
- Ruled 2026-11-15: `MoveAdapter.findSnapTarget` is deleted; nothing called it.
- Open: whether a reader may split or join a scoped pref. `packages/prefs/README.md` says never; the `scopes` JSDoc in
  `packages/prefs-kernel/src/schema.ts` says an open entry may.
- Ruled 2026-11-15: a new scene starts at version 1, so `getPaintedVersion()`'s `0` means nothing painted yet.

## Audit round twenty-seven (2026-11-15): by failure class

- 2026-11-15 (Mike's ruling): `ResizeAdapter` and `RotateAdapter` are deleted; nothing had read them since 2026-10-13.
- 2026-11-15 (Mike's ruling): `claimed` eligibility filters input: a claimed entry's bindings are live only for input
  whose affordance the entry owns (its own id, or an id in `claimed: [ids]`), decided in one place, `ownsAffordance`
  (`packages/routing/src/contributions/eligibility.ts`).
- 2026-11-15 (the lane's call): a keystroke hits no affordance, so a `claimed` entry never hears one; an entry that wants
  keys declares `always` beside it.
- 2026-11-15 (the lane's call): a render worker's `timeout` of `NaN` or `-Infinity` times out at once, as `setTimeout`
  would; only `Infinity` waits forever (`canvas/renderWorker/requests.ts`). It had waited forever for any non-finite value.
- 2026-11-15 (the lane's call): `decodeSnapshot` refuses a snapshot nested past 1000 levels, and `bindClip` a clip whose
  timelines nest past 1000, rather than overflowing the stack.
- 2026-11-15 (the lane's call): a d3 transition handler passed to `on('end')` twice runs once, as every `createEmitter`
  listener does.
- Ruled 2026-11-15: d3 cancel keys are built by `transitionCancelKey`, on `compositeKey`; the format is no longer documented.
- 2026-11-20 (my call, audit round 45): a d3 transition's second `.tween()` of one name replaces the first, as d3's
  `transition.tween(name, …)` does, rather than throwing; the two had shared a cancel key and left `end()` unsettled.
- 2026-11-20 (my call, audit round 45): a d3 transition's `delay(NaN)` throws a `RangeError` where it is set, as
  `duration(NaN)` does. A delay function answering `NaN` for an item warns and starts that item at once: it is read
  once the transition runs, too late to refuse.
- Ruled 2026-11-15: `record[key]` reaching `Object.prototype` is checked with type information, first as an eslint rule; the same day lint ran out of heap on it, so it runs as `check:proto-index`, one program over shipped source, and its unfixed files sit on a pending list that only shrinks (TODO).
- Ruled 2026-11-15: snapshots keep `Infinity`, `-Infinity`, `NaN` and `-0` as `{ "__num": … }` tags, and the kit's default clipboard writes through the codec.
- Ruled 2026-11-15: a router command is disabled when every selected connector already uses it.
- Ruled 2026-11-15: `diagram.layout` is disabled when the layout would move nothing; `enabled` and `run` share one memoized plan.
- Ruled 2026-11-15 (Claude's pick, delegated): `diagram.addLane` returns `'pass'` on a click off its button, so the press goes to the next binding.
- Open: whether a bar floated again at its own spot rises to the top of the stack (`ToolbarDock/dockDrop.ts`), as now.
- Ruled 2026-11-15: HUD text fields read mod through gestures' `modHeld`, Ctrl only off Apple.


## Audit round twenty-eight (2026-11-15): blind pairs

- 2026-11-15 (the controller's call): a line-mode wheel counts 16 px a line everywhere (`WHEEL_LINE_PX`, `@weasel-js/ui-input`);
  labkit's annotation scrolling had counted 40.
- 2026-11-15 (the lane's call): a draw-style XML group inside a swimlane is dropped with a warning and its shapes stay in
  the swimlane, since the scene refuses a node in both (`drawXml/readPage.ts`, `keptGroups`).
- 2026-11-15 (the lane's call): a requirement or kanban field name of several words is written with underscores, with a
  warning (`common/text.ts`, `fieldName`).
- 2026-11-15 (the lane's call): a Mermaid gantt task id that reads as a tag word is renamed (`done` to `done_1`) with its
  `after`/`until` references, with a warning.
- 2026-11-15 (the lane's call): a DOT cluster inside a colored one writes `color=""` and `fontcolor=""`, and the reader takes
  `""` as unset. That Graphviz reads `""` as its default is unverified.
- 2026-11-15 (the lane's call): a mode-barred action is refused by `ActionsRegistry.trigger`, context menus, the command
  palette and `ActionBar`, through a `ruleCtx` dep and `eligibleNow`; only the dispatcher had checked `eligible`.
- 2026-11-15 (the lane's call): a moved modifier role's new keys start a drag only on bindings that already allowed its
  declared keys, so which binding wins a modified drag does not change.
- 2026-11-15 (the lane's call): a built `PolygonPath` is never written in place, so its hit-test and length caches stay
  keyed by identity; `PathBuilder`'s doc no longer invites in-place writes.
- 2026-12-27 (the ruling's direction, scour fix 2225): `sequenceSpecs` escapes `/` and `%` in a participant's, step's, or
  box's id when it names the part drawn for it (`msg:m1%2Ftext`), so ids that spell another part's all draw. Refusing
  such ids, as it did from 2026-11-15, was the alternative (`diagram.sequence.authoring~b1` D26, D37).
- 2026-12-27 (the ruling's direction, scour fix 2225): a sequence message with a `cross` head and `both` draws a cross at
  each end. Narrowing `SeqArrow` to the heads that double, which would leave a loaded message still dropping one, was
  the alternative (`diagram.sequence.authoring~b2` D31).
- 2026-12-27 (the ruling's direction, scour fix 2225): `insertStep` returns the data unchanged for a mark that would draw
  nothing: a `deactivate` with no activation open there, or a second `create` of a participant, wherever it stands.
  Storing the invisible mark was the alternative. A `deactivate` placed ahead of the one that ends the same activation
  is taken, and the later one then ends nothing (`diagram.sequence.authoring~b2` D34, D40).
- 2026-12-27 (the fixer's call, scour fix 2225): a note dragged across sequence lifelines names every one between its
  ends but those whose head is created further down, since naming one would undo its creation. Refusing such a note was
  the alternative (`diagram.sequence.authoring~b2` D17).
- Ruled 2026-11-15: `Transport` takes `timeReadout` (`'absolute'`, the default, or `'elapsed'`) and `formatTime`.
- Open: whether an octant-spline badge's end-anchor weights do anything now that its ends are flat, which decides whether
  ui-lab's spline editor keeps a weight control there (`Badge/bases/OctantSpline.tsx`).
- 2026-12-24 (the ruling's direction, scour fix 1721): an interior octant-spline weight never kinks the curve. The
  weight scales the diagonal of the clamped spline's slope system by (1 + w) / 2, so each anchor gets one slope:
  weight 1 is the C² spline, a heavier anchor a smaller slope and tighter bend, weight 0 still solvable.
- Ruled 2026-11-15: `checkPipeline` reports a `cluster-loop` problem (then `group-loop`) once per loop.
- Open: whether `createDeleteAction({ commit })` keeps its old gate for a page-only selection, now that it is disabled there.


## Audit round twenty-nine (2026-11-16): core and its state

- Ruled 2026-11-16: `addPage` throws on a page id the scene already has, and `setPages` and `createPageRun`
  on a page id given twice, rather than minting a fresh id with `nextPageId`.
- Ruled 2026-11-16: `registerOp` refuses a kind starting `revert:`, as it refuses `kit:`, rather than
  renaming the inverse ops a saved history holds.

## Audit round twenty-nine (2026-11-16): labs

- 2026-11-16 (the lane's call): a trial's Copy settings as JSON copies an auto field at its resolver's value, not the
  value the instrument last reported, and marks nothing as auto, so pasting the copy back pins it
  (`chrome/trialActions.tsx`, `settingsJson`). An endless number is written `"Infinity"`, which config repair reads
  back; a cleared value is written `null`, which a config seed reads as the field's default, not as cleared.
- 2026-11-16 (the lane's call): a key binding declaring `inFields` hears a Ctrl or Cmd chord typed in a text field;
  no other key typed there reaches the dispatcher, and keymaps never see one (`channels/keyboard.ts`). labkit's Mod+S
  snapshot declares it, so it saves from a field as it did before it moved onto the lab's dispatcher; Undo and Redo
  stay the field's.
- 2026-11-16 (the lane's call): a job without `auto` re-runs on a `key` change once something has started it and
  until something cancels it, finished runs included; one never started stays idle (`job/useJob.ts`). It had ignored
  `key` entirely, folding a run for the old key into state for the new one.
- Ruled 2026-11-16: forge reads a Storybook number control whose bounds are not both finite and in order
  (`max: Infinity`, a NaN, `min` above `max`) as having none, keeping its slider or field, rather than letting
  labkit's `range()` throw and fault every story in the file (`csf/argsToSchema.ts`, `boundsOf`). It warns, naming the control.
  A lone finite `min` or `max` is kept, as Storybook keeps it (2026-11-20).

## Audit round thirty (2026-11-16): diagrams

- 2026-11-16 (my call): a rewrite the engine makes on its own — `applyDiagramTheme`, a face landing
  (`remeasureText`), and the body relayout and sequence redraw both run — leaves a locked node as it stands, as
  layout and the route writers already do. A locked shape keeps its old theme colors and size; a sequence with
  any locked part is not drawn again. The alternative, writing through `scene.unlocked`, would treat a theme
  as part of the document rather than an edit of the node.
- Ruled 2026-11-16: a Mermaid flowchart node's `@{ … }` metadata that is not `key: value` pairs throws, naming
  the line, as a kanban card's does; the flowchart had read `shape` alone as a key with an empty value.
- Ruled 2026-11-16: the Diagram JSON reader refuses a file whose theme object does not check (`diagramThemeErrors`),
  rather than taking it as is and failing later in `diagramThemeFrom`.

## Audit round thirty (2026-11-16): the component kit

- 2026-11-16 (the fixer's call): `QuantityText` passes even an explicit `locale` through `fieldLocale`, as every
  number field does, so a locale whose numbers do not read back is drawn with Latin digits or in `en-US`.
- 2026-11-16 (the fixer's call): `liveSelection` keeps its second argument, now unread, rather than drop it in a
  breaking change.
- Open: whether `CharacterOptions` draws No fill as mixed over a `MIXED` fill. `RangeStyle` cannot say whether the runs
  disagree on having a fill or only on its color, and a test asserts it stays unlit.
- Open: `check:imports` skips type-only imports, so a package whose `.d.ts` names an undeclared sibling passes it.
  Counting them flags core's `math` entry re-exporting `@weasel-js/simulation` types (core does not declare it, and
  declaring it would put simulation in base's closure) and forge's `vite/ast.ts` (`@babel/types`, a dev dependency).

## Audit round thirty-two (2026-11-16): animator

- 2026-11-16 (the fixer's call): a `loop`, `tweenLoop` or `stagger` whose factory throws as one of its animations
  starts is canceled, with every animation it has started, and the throw goes on: to the caller for an animation that
  starts at once, and to the frame (which logs it) for a later one. The stagger's other items do not start, and no
  `onDone` comes. Counting the thrown item as done and starting the rest was the alternative.
- 2026-11-16 (the fixer's call): an `axes` name that is both one axis's name and the start of other axes' paths, as
  `arm.x` is on a skeleton with joints `arm` and `arm.x`, throws rather than answering both. A name on axes without
  `paths` keeps reading every dot as a step.

## Audit round thirty-three (2026-11-17): animator engine

- 2026-11-17 (the fixer's call): a hold's `value` or `weight`, or a target tween's `easing`, `interpolate` or
  `interpolator`, that throws as a frame or a `touch` reads it retires its animation (a timeline, for a track's hold)
  at the next frame, logged and with an `error` event, as a throwing `onTick` is; the hold weighs nothing from its
  first throw. A `touch` between frames no longer throws the error to its caller. A throw only at the call that
  starts it still goes to that caller.
- 2026-11-17 (the fixer's call): an animation whose cancel throws (its target's setter, as it commits what it showed)
  still leaves the table, with its completion and its `cancel` event, and `cancelAll` and a `cancelKey` interrupt go on
  to the rest; the first throw then goes on to whoever canceled. Retiring one whose own tick threw logs a second throw.
## Audit round thirty-three (2026-11-17): the chart app

- 2026-11-17 (my call): chart's File › Export keeps a whole-document format such as draw-style XML off while any page
  holds a kind it cannot write, rather than offering an export its writer would finish by leaving that page out with
  a warning. A one-page format such as DOT asks only about the page in view, which is all it writes.
## Audit round thirty-three (2026-11-17): the devtools extension

- 2026-11-17 (the fixer's call): `watchHookPresence` throws a `RangeError` on an empty `delays`, which used to probe
  in a tight loop forever. Falling back to the default delays was the alternative.
## Audit round thirty-four (2026-11-17): draw's recording and SVG files

- 2026-11-17 (the fixer's call): draw's Play recording, pressed while a recording replays, stops it (the action shows
  active while one plays); detaching the canvas stops it too. Play stayed disabled through a replay before, with
  nothing to stop one. A Record press during a replay still does nothing.
## Audit round thirty-four (2026-11-17): the forge app

- 2026-11-17 (the fixer's call): forge's Counter story is back, as `packages/forge/src/story/Counter.stories.tsx`
  (`forge-counter--counter`), so `apps/forge/e2e/smoke.mjs` has the story with a string control and kept state it is
  written around. It had been removed from `apps/forge/stories` on 2026-09-25 (`c1705be650`), leaving the smoke check
  unable to pass. Deleting the smoke check was the alternative.

## Audit round thirty-five (2026-11-17): draw's surfaces

- 2026-11-17 (the fixer's call): a command-row asset shown as a panel (Simplify and Offset, Fillet, Undo, and the
  rest of the row) has no hide button, since the View menu lists none of the command row and only Preferences
  could bring it back. Hiding one stays in Preferences. Listing the command row's assets in the View menu was the
  alternative.
## Audit round thirty-five (2026-11-17): the site's package pages

- 2026-11-17 (the fixer's call): two guide files of one package that give the same address (`1-setup.md` and
  `setup.md`) fail the site's build, naming both, rather than one shadowing the other's body. Keeping the first
  file and warning was the alternative.
- 2026-11-17 (the fixer's call): the API reference build fails on an export whose page would have the address of one
  of its package's entries (a root export `booleans` beside the entry `@weasel-js/geom/booleans`), since that
  address opens the entry's index and the export's page could never be reached. Giving such a page an escaped
  address was the alternative.

## Audit round thirty-six (2026-11-18): the platformer demo

- 2026-11-18 (the fixer's call): the platformer's spikes cost a life, as an enemy hit, a bonk and a fall do; they
  already played the whole hurt sequence and granted invulnerability, but took nothing. Taking the hurt
  sequence off spikes, so they are only a bounce, was the alternative.
- 2026-11-18 (the fixer's call): the platformer's `parseLevel` throws on a level with no `S` or no `G` unless passed
  `{ markers: 'optional' }`, which the geometry-only test fixtures use, and throws on a second `S` or `G` either way,
  naming both. Defaulting a missing marker to (0, 0), as before, was the alternative.
## Audit round thirty-six (2026-11-18): the theme editor's brand-colour generator

- 2026-11-18 (the fixer's call): `gen-brand-colors` throws, writing neither table, on a Copic marker with no name
  or a sampled colour that is not `#rrggbb`, and on a LEGO name holding a named HTML reference other than `&amp;`,
  `&lt;`, `&gt;`, `&quot;`, `&apos;` and `&nbsp;`. Skipping the row with a warning was the alternative.
  Extended 2026-12-25 (scour fix 1793): the same holds for every entry the generator wants and cannot read. A
  numbered Copic marker with a missing or empty sample throws, and so does a solid LEGO card with no title or no
  readable `rgb()` background; a card is read only to its own `</article>` (a card without one throws), and its
  material link decides whether it is wanted before its title is decoded, so an excluded card never stops the run.

## Audit round thirty-seven (2026-11-18): the audio graph

- 2026-11-18 (the fixer's call): an audio graph's `fadeMs` below 0 throws `RangeError` at construction, as a
  non-finite one does; clamping it to 0 was the alternative.
- 2026-11-18 (the fixer's call): a graph source whose `start` throws is left stopped and still in the graph. `start()`
  starts the rest and rethrows the first error, an `add` or `replace` while playing keeps the new def and rethrows,
  and `apply` treats it as it treats a throwing `set`: the rest apply, then the first error is rethrown. Removing the
  node again on a failed `add` was the alternative.
- 2026-11-18 (the fixer's call): an audio graph's `add` and `replace` throw on a def the graph still holds — any
  node's live def, one a `replace` is fading out, or a removed node's still fading — and `apply` refuses one before
  changing anything. `replace` with the node's own def, to retrigger its crossfade, is refused too; skipping it as a
  no-op was the alternative.
## Audit round thirty-seven (2026-11-18): brush

- 2026-11-18 (the fixer's call): `shareBrushSize` throws on an empty key, and on a size leaf with a `measure` or a
  `unit` other than plain `px` under `BRUSH_SIZE_PX`; a size in world units passes a key of its own, which is the
  override. A leaf naming neither a unit nor a measure passes, since it says nothing. Warning and sharing anyway
  was the alternative.
## Audit round thirty-seven (2026-11-18): clock

- 2026-11-18 (the fixer's call): a clock declared `start: 'end'` whose run is made endless at runtime (a loop toggle,
  `duration = Infinity`, an override) resets to the end of its declared run, standing at that pass's end, and
  `declare` throws a `RangeError` on a declaration whose run never ends for such a clock, keeping the last one.
  Resetting to 0 there, or letting `declare` through and throwing at Reset as before, were the alternatives.
## Audit round thirty-seven (2026-11-18): core's animation

- 2026-11-18 (the fixer's call): an `animateLifecycle` insert or removal whose tween cannot run (no pose target and a
  geometry with no `lerp`) throws as `tweenPose` does, leaving the inserted node at its own pose and the node to be
  removed in place and removable again. Falling back to an instant insert or removal without throwing was the
  alternative.
- 2026-11-18 (the fixer's call): `animateOnSetPose` and `animateLifecycle` take round nineteen's reduced-motion call: with
  no `ms`, they take no time under `prefers-reduced-motion`. A `spring` option, which the caller names, still springs.
- 2026-11-18 (the fixer's call): a `momentum` flick on pose targets that the animator cancels from outside (`cancelAll`,
  an unmount) is recorded where it stopped, as one undo step, since each canceled decay has already written that pose
  to the document. Putting the document back where the drag began was the alternative. Round six's line on the
  `previewPoses` path, which records nothing, stands.
## Parser fuzzing (2026-11-18)

- 2026-11-18 (the fixer's call): a weasel clipboard paste with any malformed item (not a node, a duplicate id, a layer
  the scene lacks, a pose with no finite bounds, a parent loop) pastes nothing, with a debug warning. Pasting the
  well-formed items and reporting the rest through `onOmit` was the alternative; it needs a new `PasteOmission` reason.
- 2026-11-18 (the fixer's call): `History.restore` refuses a snapshot of the wrong shape whole, throwing
  `HistoryRestoreError` when strict and warning with `restored: false` when best-effort, as `Scene.restoreHistory`
  already did for a snapshot of the wrong form. Dropping only the malformed entries under best-effort was the
  alternative.
- 2026-11-18 (the fixer's call): a tagged typed array whose data holds an object decodes that entry as `NaN`. Refusing
  the whole snapshot with `SnapshotShapeError` was the alternative.
- 2026-11-18 (the fixer's call): `resolveUnitExpr` refuses an expression nesting parentheses or signs past 1000 levels
  with its own `unitExpr:` error.

## Audit round forty (2026-11-19): SceneCanvas, part one

- 2026-11-19 (the fixer's call): two presets installing one shape painter at different priorities throw, naming
  both, as two presets giving one routing name or insert kind different values do; the same painter at one priority
  still counts once. The first preset's priority used to win silently, which a test pinned. Letting the refining
  preset's priority win was the alternative.
- 2026-11-19 (the fixer's call): two unrelated presets giving one chrome id different `chromeRules` throw, and a
  preset's own tool and another's built tool of one id are weighed together, a refiner winning and two unrelated
  presets throwing. Before, the last preset's chrome rule won and the own tool always won. Keeping either silent
  winner was the alternative.
- 2026-11-19 (the fixer's call): `<SceneCanvas>` no longer takes `gestureSource`, `previewPoseExtra` or
  `boundsOfPose`; a passed one replaced the dispatcher-backed one. Composing a consumer's value with the canvas's
  own was the alternative.

## Audit round thirty-nine (2026-11-19): SceneCanvas, part two

- 2026-11-19 (the fixer's call): a `<SceneCanvas scene>` that changes from a live `Scene` to serialized JSON keeps
  the last live scene and warns once, as a later change to a serialized `scene` is ignored. Baking the new JSON on
  that change was the alternative.
## Audit round thirty-eight (2026-11-18): core's animation

- 2026-11-18 (the fixer's call): `rigFromNode` and `useRigNode` leave out a joint the rig node's skeleton lacks, one
  renamed or removed while nodes under it still name it: a node bound to it is not bound, and a skin weighing it bends
  by its other joints. `useRigNode` warns, naming each such node and joint, once per change in that list. `bindRig`,
  whose caller passes the bindings, still throws on one. Throwing from `useRigNode`'s render, as before, was the
  alternative.
- 2026-11-18 (the fixer's call): `momentum()` throws a `RangeError` on a `friction` outside (0, 1). 1 threw at release
  over a scene adapter and coasted forever over any other; refusing it when the behavior is made gives one answer for
  both. Allowing 1 over an adapter without pose targets, stopped only by `bounds`, was the alternative.

## Audit round forty (2026-11-19): the render worker

- 2026-11-19 (the fixer's call): a render worker serving several ports (`hostSceneRender` once per port) asks each
  host's page in turn, oldest first, for an SVG or `bitmapSrc` image, until one answers with a bitmap; the image cache
  is the worker realm's, so a load cannot tell which host's scene wanted it. `hostSceneRender` and `serveSceneRender`
  return a function that stops the host. Refusing a second live host in one realm was the alternative.
## Audit round forty (2026-11-19): core's state

- 2026-11-19 (the fixer's call): `usePointerStylus(ref)` listens to nothing while `ref.current` is empty, and moves to
  each element the ref holds after a commit. Falling back to `window` for an empty ref, as before, was the alternative;
  it reported pointers from the whole page as the element's. No target, or `null` passed directly, still means `window`.
- 2026-11-19 (the fixer's call): a `layerOrder` naming a layer more than once draws it once, at its first place, and
  warns in development. Drawing it at each place it is named, as before, was the alternative.
- 2026-11-19 (the fixer's call): `stableStringify` writes an object of the caller's own with a `$type` key as
  `{"$type":"object","value":…}`, so `{ $type: 'bigint', value: '10' }` and `10n` no longer give one string. Leaving
  such an object as JSON writes it, and the two colliding, was the alternative.
## Audit round forty-one (2026-11-19): core's geometry

- 2026-11-19 (the fixer's call): `AUTO_POSE_DESCRIPTOR.lerp` throws for a Path pose and a rect pose, as
  `pathPoseDescriptor.lerp` already does for a rect Path and a polygon. Snapping to the nearer end was the alternative.

## Audit round forty-one (2026-11-19): pages

- 2026-11-19 (the fixer's call): `createPageRun` throws on a scene that already has a page run. A second run's pages
  drew and clipped, but `pageRunOf` finds only the first, so every page reader and edit missed them. Handing the call
  to `setPages` on the existing run was the alternative.
## Audit round forty-one (2026-11-19): core's scene

- 2026-11-19 (the fixer's call): a tween draws at most 4096 steps (`MAX_TWEEN_STEPS`), and warns in development when its
  `steps` or `distance` asks for more; a `steps` of `NaN` draws none. Drawing every step asked for, which ran out of
  memory or never returned on a tiny `distance` or an infinite `steps`, was the alternative.

## Audit round forty-one (2026-11-19): core's viewport

- 2026-11-19 (the fixer's call): `fitZoom`, `fitSize` and `useFitOnce` clamp the fit to the kit-wide zoom range
  (`DEFAULT_MIN_ZOOM`, `DEFAULT_MAX_ZOOM`) unless given a `clamp`, as `fitViewToBounds` and every other zoom path do;
  before, they were unbounded, and the first wheel or pinch snapped a fit past 8x back to 8x. A caller wanting the raw
  ratio passes `{ min: 0, max: Infinity }`. Leaving them unbounded as plain arithmetic was the alternative.
- 2026-11-19 (the fixer's call): `useDecayLoop`'s `start` and a `viewport.dragPan` binding's `inertia` throw a
  `RangeError` on a `friction` outside (0, 1) or a `minSpeed` that is not positive, as `momentum()` does (round
  thirty-eight); the pan checks at the press, so a bad option never throws from a release. Each coasted forever. Letting
  friction 1 through when `bounds` with `'stop'` or `'spring'` would end the coast was the alternative.

## Audit round forty-one (2026-11-19): the scene's history and tree

- 2026-11-19 (the fixer's call): `scene.loadState` throws while a journal is open, a suspended one opened on
  `scene.history` included; commit or cancel it first. Closing every open journal along with the history was the
  alternative; it would end a modality or an edit session from under its owner.

## Audit round forty-two (2026-11-19): core's domains

- 2026-11-19 (the fixer's call): a `PageRequest` names an end as `{ end: 'first' | 'last' }`, and `present.step`'s
  Home and End variants send that. A `{ to }` of `'first'` or `'last'` names the page with that id where one has it,
  and the end only where none does, so `present.go` reaches every page by its id and old callers keep working.
  Keeping the ends ahead of the ids, so such a page was unreachable by id, was the alternative; so was dropping
  `to: 'first' | 'last'` outright.

## Audit round forty-six (2026-11-20): diagram formats

- 2026-11-20 (the fixer's call): the Diagram JSON reader refuses a page with no string `id`, a `width` or `height` that
  is not a finite size of at least 0, or no `data` object, and a graph page whose data has no `nodes` and `edges`
  lists, a node, cluster, or container with no string `id`, or an edge with no string `from` and `to` (round 70), as it
  refuses a theme that does not check. Taking such a page and failing at draw time was the alternative.
- 2026-11-20 (the fixer's call): `writtenPage`, and so every one-page writer (DOT, Mermaid), throws a `RangeError` when
  `WriteOptions.page` names a page the document does not have, and `scenePageKinds` does the same for an `opts.page`
  its scene has no page for. Both had fallen back to the first page, so a stale id exported another page as if it
  were the one asked for. An unset `page` still means the first.
## Audit round forty-six (2026-11-20): draw-style XML

- 2026-11-20 (the fixer's call): a draw-style XML edge whose style names no `endArrow` or `startArrow` reads that end as
  unset, the diagram's own marker, as an unnamed color reads as the theme's; a named `classic` reads as `arrow-concave`.
  Reading the draw app's own default, `classic`, onto every such edge as an explicit `arrow-concave` was the alternative
  (`drawXml/readStyle.ts`, `markerAt`).
## Audit round forty-six (2026-11-20): diagram containers

- 2026-11-20 (the fixer's call): `diagramCanDropInto` refuses a lane moving into a pool that stacks along the other
  axis — a lane whose header side is not the pool's — so a lane dragged from a pool of columns into a pool of rows
  stays where it was. Letting it in and rewriting its header and layout key for the new axis was the alternative.
## Audit round forty-six (2026-11-20): the effect editor and live audio

- 2026-11-20 (the fixer's call): a live audio wire into a port its node lacks is cut from the graph alone, with
  `no input port "…"` on the stage it enters; the stage still plays from its other wires. Leaving the whole stage out,
  as a stage whose node fails to build is, was the alternative.
- 2026-11-20 (the fixer's call): an audio stage missing a discrete setting (`wave`, `color`, `type`, `seconds`) plays
  with its stage type's default from `AUDIO_STAGE_TYPES`, where a noise stage without `color` used to fail. Failing the
  stage with "no color" was the alternative.
## Audit round forty-six (2026-11-20): diagram's outlines

- 2026-11-20 (the fixer's call): `roundRectOutline` throws a `RangeError` on a negative or `NaN` radius, and takes
  `Infinity` as "a sixth of the shorter side always". Clamping a negative radius to 0 was the alternative.
- 2026-11-20 (the fixer's call): `outlineFromD` throws on path data or `detail` that does not parse or draws nothing,
  and a `RangeError` on a `content` with no area or a non-finite side, matching what a mark's `d` does. Building an
  outline that paints nothing, with a warning, was the alternative.
## Audit round forty-six (2026-11-20): diagram sequences

- 2026-11-20 (the fixer's call): a sequence whose root or any part is locked takes no edit. `placedSequences` leaves
  it out, so it offers no regions and an authoring press on it does nothing, and `commitSequence` returns without
  writing (`sequenceLocked`, `sequence/layer.ts`), as `redrawSequences` already did. Every edit builds all of a
  root's parts again, so one locked part holds the whole sequence. Throwing from `commitSequence`, or rebuilding
  through `scene.unlocked` around the locked part, were the alternatives.
- 2026-11-20 (the fixer's call): `insertMessage` and `setMessageArrow` throw on an arrow name `SEQ_ARROWS` does not
  hold as its own key (`'toString'`, a typo), naming it; the Message tool's `arrow` param, which can come from stored
  options, still falls back to a call. Falling back to a call in both, as the tool does, was the alternative.
## Audit round forty-six (2026-11-20): effect pipelines

- 2026-11-20 (the fixer's call): `runPipeline` and the effect runner hand a `many` input to its evaluator as an
  array of every reached wire's value, in the pipeline's wire order, and a bypassed stage passes the first of them
  on. Before, the evaluator got the first wire's value alone. Summing like the audio runner was the alternative; the
  image runner can't know how a value type combines, so the evaluator does.
- 2026-11-20 (the fixer's call): a stage or port id starting with `~` is reserved for the ids the looks make (the lanes
  look's lane nodes, the rack look's skip and tap ports). `checkPipeline` reports one as `reserved-id`, and `rack` and
  `lanes` throw naming it; before, lanes threw from `diagramScene` on a shared id and rack misread such a port. Giving the
  looks' ids a prefix no pipeline uses, found per pipeline, was the alternative; `laneTypeOf` reads a lane id on its own.
## Audit round forty-six (2026-11-20): diagrams, part one

- 2026-11-20 (the fixer's call): the connect action's default commit cannot draw with custom `routers` or a
  `frame`, since `EDGE_DERIVE_PATH` is the one registered function and a fresh one would not survive `toJSON`. It
  takes `edgeDerivePath` for the host's own registered one, and development warns once per action id when
  `routers` or `frame` is set with neither `edgeDerivePath` nor `commit`. Throwing was the stricter alternative;
  building and registering a derive path per `routers` table inside the action was the other.
- 2026-11-20 (the fixer's call): `DiagramView`'s connect previews with `'bezier'` when `portOptions.router` is unset,
  the router `diagramScene` draws an edge naming none with, and reports no `router`; set, it previews with it and
  `onConnect`'s edge names it. A host whose `diagramScene` call sets its own `router` sets `portOptions.router` to
  match. Always reporting the preview's router was the alternative, which would pin `'straight'` on every new edge.
- 2026-11-20 (the fixer's call): `useDiagramTools` keeps a tool for every shipped stencil, containers included, and
  `useStencilInsert` warns once per id in development when an insert names a `stencil:` kind it was not handed,
  then hands it to the insert dep it displaced as before. Dropping the container tools from the default list, or
  having `useStencilInsert` fall back to every shipped stencil, were the alternatives.
## Audit round forty-five (2026-11-20): devtools

- 2026-11-20 (the fixer's call): `DevtoolsPanel` throws a `RangeError` on a `tabs` list naming no tab (`[]`, or only
  ids it has no tab for). Showing every tab, as with `tabs` left out, was the alternative.
## Audit round forty-five (2026-11-19): diagram-elk

- 2026-11-19 (the fixer's call): `elkPlan` rejects a `Graph` naming two of its participants and clusters by one id,
  since an edge names its ends by id and could join either. Giving nodes and clusters separate id maps and resolving an
  edge's end to the node first was the alternative; `buildGraph` never produces such a graph, as scene ids are unique.
## Audit round forty-seven (2026-11-20): diagram themes

- 2026-11-20 (the fixer's call): `setDiagramStyle`, `setDiagramColor` and `setDiagramFontSize` leave a locked shape or
  connector, and locked text of an unlocked one, as `applyDiagramTheme` does, and edit the rest. They had thrown from
  `scene.update` partway through. Throwing up front on any locked id was the alternative. Narrowed 2026-12-23 for text
  size: `setDiagramFontSize` leaves a shape whole when a locked row keeps it from being laid out again.
- 2026-11-20 (the fixer's call): `setThemeValue` throws a `RangeError` on a path through a role, a lane body or a series
  color the theme lacks, past appending one color at the end of `series`; `addThemeRole` is how a role is made. It had
  made a role holding one field, or a sparse array, which painted `undefined` and failed `diagramThemeErrors`. Filling
  a missing role from the default role, as `addThemeRole` does, was the alternative.
## Audit round forty-seven (2026-11-20): editing's insert actions

- 2026-11-20 (the fixer's call): an insert's container is picked at one site, `InsertEnds.site`: the press, carried
  with the shape when Space moves it mid-draw, and a click-place's raw click, not its snapped center. The snap's scope
  and the preview's copies follow the same container. Picking it at the snapped start, as the dep did, was the
  alternative.
- 2026-11-20 (the fixer's call): a click-place builds its extras as a drag out from the click's center to the size's
  corner does, so a polygon's first vertex points at that corner unless the binding names a `rotation`, and a custom
  kind's extras carry `originMode: 'center'`. Inscribing a radial shape in the box unturned was the alternative.
## Audit round forty-seven (2026-11-20): font outlines

- 2026-11-20 (the fixer's call): GPOS pair kerning applies one LangSys's `kern` lookups per pair, trying `latn`'s,
  then `DFLT`'s, then the rest in ScriptList order, and taking the first whose lookups cover the pair. Layout knows
  no run's script, so picking one script for every pair was the alternative, and loses kerning other scripts' lookups
  alone carry.
## Audit round forty-nine (2026-11-20): geom booleans

- 2026-11-20 (the fixer's call): `pathFaceArrangement` throws a `RangeError` for a `flattenTolerance` that is not a
  positive finite number. Clamping it to some floor, or reading it as the default, was the alternative.
## Audit round forty-nine (2026-11-20): geometry, part two

- 2026-11-20 (the fixer's call): geom's `stepLine` throws a `RangeError` for a `step` that is zero or not finite, and so
  does a gesture whose `constrain: { step }` holds one; it had answered a line of `NaN` direction, which froze the drag
  at the press. Reading such a step as no rounding, the raw direction, was the alternative.

## Audit round forty-nine (2026-11-20): fill tessellation

- 2026-11-20 (the fixer's call): a nonzero fill whose resolved boundary would not close into loops draws its
  unresolved outline, as an even-odd one keeps the stencil, rather than drawing the loops that did close and dropping
  the rest. Since 2026-12-27 an outline whose loops stay open is cut again where its pieces now meet, up to eight times;
  only random outlines made to nearly meet at the contact tolerance are known to reach the fallback, under 1 in 1,000.
- 2026-11-20 (the fixer's call): resolving a nonzero fill's crossings has no work cap. The even-odd cap falls back to
  the parity stencil, and the renderer has no nonzero stencil to fall back to, so a cap would draw a wrong fill rather
  than a slow one. A nonzero stencil pass (increment front faces, decrement back) is what would let it have one.
## Audit round forty-nine (2026-11-20): guides' layouts

- 2026-11-20 (the fixer's call): `tileGrid` rounds `cols` and `rows` down, and a grid with either under one, or not
  finite, has no cells: it moves no child, offers no drop and refuses every arrival, under any `overflow`. This is
  `gridSlots`' rule, except that `rows` is required here and so has no default to fall back to. Before, zero wrote
  `NaN` poses and a fraction laid cells past the container.
- 2026-11-20 (the fixer's call): `tileGrid`'s resting arrangement keeps each child in the cell it sits in, so a drop on
  an empty cell, from inside or out, stays there through later edits to its siblings; only a departure closes the
  gaps, as before. A child off the grid, past its cells, or in a cell an earlier one holds takes the first free cell.
  Compacting every rearrangement, and so offering a drop only the cells at the end of the run, was the alternative.
  editing's drag-out preview now runs the source's `depart`, as its commit does, rather than `childPoses`. A resize
  still read each child's cell from its pose at the new pitch until 2026-12-14, when the layout pass began handing a
  strategy the pre-resize bounds as `LayoutContainer.previousBounds`.
- 2026-11-20 (the fixer's call): `quadtree` rounds `maxDepth` down and holds it to 0–7, so a 128 × 128 grid at its
  finest, the order of `snapPoint`'s 129 × 129 cap; `NaN` is the default 4. Past 31 the cell arithmetic overflowed and
  its scan never ended, and at 8 a container of point-sized children took seconds per edit.
## Audit round forty-nine (2026-11-20): history

- 2026-11-20 (the fixer's call): `Journal.suspend()` throws while a journal opened inside it is active; suspend that
  one first. Suspending the inner journals along with it was the alternative; `resumeJournal` would then have had to
  bring them back too.
- 2026-11-20 (the fixer's call): a raw `History`'s `apply`, `applyOps` and `recordEntry` throw while a
  journal is active, as `undo`, `redo` and `goto` do; a suspended journal still lets them through. `clear`, `prune`,
  `dropRedo` and `switchBranch` still run, since none leaves an entry describing a state the document is not in.
  Narrowed 2026-12-26 (the ruling's direction, scour fix 1917, `history_1` D33): `restore` throws while any journal
  opened on the history is unclosed, suspended included, as `scene.loadState` does; a suspended one kept over the
  restored stacks recorded its edits twice. Closing the journals was the alternative.
- Open: edits interleaved between suspended sibling journals (one edits, a second opens and edits, the first resumes
  and edits again) cannot be taken back exactly by the enclosing journal's `cancel`, which unwinds one journal at a
  time, latest edit first. Doing it exactly needs one log of edits across the siblings.

## Audit round forty-nine (2026-11-20): hud

- 2026-11-20 (the fixer's call): `attachHud` throws, attaching nothing, when its `font` pair (or the bundled atlas)
  differs from the URLs another HUD registered `weasel-hud-default` with, since every HUD on a page shares that one
  family. A host wanting another atlas registers it under a family of its own and passes the name. Swapping the
  family to the newest pair with `replace`, under every HUD already drawing it, was the alternative.

## Audit round fifty-three (2026-11-20): minimap

- 2026-11-20 (the fixer's call): `<MinimapCanvas>`'s `rootView` reads back the last view it wrote until the minimap
  next commits, so zoom samples landing before the host re-renders compound rather than overwrite each other. A host
  that drops a write without re-rendering has the next sample in the same frame start from the dropped view; the
  minimap's next render hands the camera back to the `mainView` prop. Holding the write until the prop itself changes
  was the alternative, which would keep a dropped write forever.
## Audit round fifty-three (2026-11-20): modes

- 2026-11-20 (the fixer's call): the shipped `ModeDefinition`s and `DEFAULT_MODES` are deeply frozen, so
  `NORMAL.allows.push(…)` throws; an app copies a preset to change it. `createModeRegistry` still neither
  copies nor freezes an app's own definitions, so mutating one after registering it leaves
  `createActiveModeReader` serving the old tags until the next `setMode`. Copying them on registration was
  the alternative, at the cost of `byId` no longer returning the object passed in.
## Audit round fifty-three (2026-11-20): path-tools.pathEdit

- 2026-11-20 (the fixer's call): `setAnchorField` asked `enabled` with params answers as its `run` would, so an
  entry that would change nothing is `NotApplicable`; asked with no params, as a listing asks, it answers for the
  anchor selection alone, since what a field would write only arrives with the entry.
## Audit round fifty-three (2026-11-20): pdf

- 2026-11-20 (the fixer's call): once a PDF face has given out every two-byte code, a glyph's further reading (other
  text, or another width) gets no code, so `writePdf` draws that glyph as an outline rather than as text. Reusing the
  glyph's first code, as before, copied out the wrong text and moved the pen by the wrong width.
## Audit round fifty-three (2026-11-20): plot

- 2026-11-20 (the fixer's call): `setGitCommandField` throws on a branch name another branch holds, the main branch
  included, and on a commit or merge id another command gives a commit, as `setGitMainBranch` and `setGanttTaskId`
  already do. Accepting either leaves a graph whose replay stops there. A gantt date is written held to the years its
  `dateFormat` reads back (`YYYY` 0 to 9999, `YY` 1969 to 2068, a format with no year 1970), so a drag past them
  stops at the edge rather than throwing.
## Audit round fifty-three (2026-11-20): plot

- 2026-11-20 (the fixer's call): `insertPacketField` throws on a field starting inside the field before it, as
  `setPacketStart` does, so the fields never overlap. Moving the new field along to the first free bit was the
  alternative.
- 2026-11-20 (the fixer's call): an xychart row edit leaves a series shorter than the rows short: a row past its end
  stays missing, and one that a move or a `setXyValue` puts inside it is `NaN`, drawn as no point. An inserted row is
  a zero in each series that reaches it. Padding every series with zeros to the row count first, which drew the
  missing rows as zeros, was what it did.
## Audit round fifty-three (2026-11-20): prefs

- 2026-11-20 (the fixer's call): an enum that can be auto is refused as a selector (`checkPrefScopes` code `auto`)
  unless its `auto.value` is one of its options, since while auto it otherwise reads `undefined` and every split
  leaf would read and write under no option, as a clearable enum would. Reading such a selector's auto as its
  `default` was the alternative.
## Audit round fifty-one (2026-11-20): labkit primitives

- 2026-11-20 (the fixer's call): `<Split width>` is controlled, as a React input's `value` is. A drag reports
  through `onWidthChange` and the sidebar then goes back to whatever `width` the parent renders: the dragged width
  if it adopted it, its own clamp if it clamped, the old width if it kept it. A parent that adopts the width
  asynchronously (after a debounce, say) sees the seam snap back until it does. Treating `width` as a starting
  point the seam may leave, as it did before, was the alternative; `defaultWidth` with no `width` still does that.
## Audit round fifty-one (2026-11-20): labkit's state

- 2026-11-20 (the fixer's call): a lab whose fold of old storage cannot confirm its records stops persisting for
  the session, keeping the old storage for the next open to fold again. Leaving `meta` out of the cache's seed, so
  the session's first write put it down, was the alternative; a fold record that never landed would then have been
  lost behind that `meta`.
- 2026-11-20 (the fixer's call): `<SingletonExperimentProvider>` keeps the trial id it mounted with and warns in
  development when `id` changes, as it does for `storageKey` and `storage`. Following the new id, opening a second
  synthetic trial, was the alternative. `initialConfig` and `initialState` are documented as read once but not
  warned on, since callers pass them as literals built each render.
## Audit round fifty-one (2026-11-20): labkit.surface

- 2026-11-20 (the fixer's call): `SurfaceHandle.registerTile` returns a release bound to the element it placed, which
  does nothing once another element holds the id; labkit's own tenants release through it. `registerTile(id, null)`
  still drops whatever holds the id, for a ref callback detaching. Making the null form refuse to drop a connected
  element was the alternative, but a ref callback whose id changed detaches an element still in the document.
## Audit round fifty-one (2026-11-20): labkit's trials

- 2026-11-20 (the fixer's call): an instrument declaring `dragDrop` without `canvas` throws, from `cameraOf`, as
  `orbit` beside `canvas` does: only a canvas mounts the drop target and the drag overlay, so the palette showed and
  nothing could be dropped. Mounting a drop target for `stage` and `orbit` cameras was the alternative; an `orbit`
  one needs a world point from a ray, which `onDrop`'s `Point` has no form for.
## Audit round fifty-one (2026-11-20): measure

- Open: a node with `data.measure` off its `Measurements.layer` (moved by a layers panel, or loaded that way) is
  still painted by `MEASURE_PAINTER` and offered as a snap target by `measureEndSource`, which read every node, but
  `measureIds`, and so picking, editing, Delete and Clear all, reads only `ms.layer`. Either `measureIds` reads the
  whole scene, which puts a walk of every node on each pointer move's hit test (`measureEndSource.test.ts` holds
  that it must not), or the painter and the snap source take only `ms.layer`'s nodes and the rest go undrawn.

## Audit round fifty-four (2026-11-20): the pref schema editor

- 2026-11-20 (the fixer's call): the schema editor's "Add pref" is disabled where the new leaf would land directly
  under a root that holds pages (nothing selected, or a loose root leaf selected), since it would be on no page.
  This follows the rule the tree and preview drops already keep. Adding it to the first page was the alternative.
## Audit round fifty-four (2026-11-20): prefs.edit

- 2026-11-20 (the fixer's call): a `weasel-bundles/1` export writes a bundle's change of package as
  `{ op: 'repackage', kind: 'bundle', from, to }`, and `move` always names bundles, an included bundle's as well. Giving
  the member move its own op instead was the alternative; a package move is the one change whose `from` and `to` are
  packages, so it is the one that took a new name.
- 2026-11-20 (the fixer's call): under a section root a leaf key that names a path inside the value of a leaf holding
  one (`grid.size` beside `grid`), or around it, is refused whatever the new node's kind, a label among them; a moved
  leaf that would clash is numbered after its first step (`grid2.size`). A bundle whose id takes another's tree key
  gets the next number (`editingShapes2`) and keeps its id.
## Audit round fifty-four (2026-11-20): renderer.draw

- 2026-11-20 (the fixer's call): a registered paint kind's program is handed the group's color matrix as
  `u_colorMatrix` and `u_colorBias` where it declares them, the convention the built-in programs use; one that
  declares neither draws unmapped and development warns once per program. Exposing the matrix on
  `PaintBindContext` for the kind to upload itself was the alternative.
## Audit round fifty-four (2026-11-20): renderer.gpu

- 2026-11-20 (the fixer's call): WebGPU's `writeBuffer` throws on a write that starts off a multiple of 4 bytes, or
  ends off one before the buffer's end; a queue write takes only whole words, so it used to zero up to 3 bytes past
  the write and dropped a write at an odd offset. WebGL still writes either. Keeping a CPU copy of every buffer, to
  fill the padding from what it holds, was the alternative.
## Audit round fifty-four (2026-11-20): renderer, part two

- 2026-11-20 (my call): a `chunks` tile scatters at most one chunk per pixel of its tile (`size²`), however small a
  `chunkSize` or large a `density` asks for more; past that count a scatter covers nothing more and only hangs the
  resolve. The cap could instead be a fixed count, or a warning.
## Audit round fifty-five (2026-11-20): text

- Ruled 2026-11-20 (my call, audit): a run grammar's delimiter is one UTF-16 unit, and `runsToMarkdown` and
  `markdownToRuns` throw for any other, an astral character or `'~~'` included. The reader finds delimiters one unit
  at a time, so the writer wrote what it could not read back; a doubled marker is spelled with `repeat`.
## Audit round fifty-five (2026-11-20): text-shaping

- 2026-11-20 (the fixer's call): text-shaping's `glyphD` throws a `RangeError` for an offset that is not finite. An
  infinite one threw `BigInt`'s own `RangeError` and a `NaN` one returned path data reading `NaN`; there is no
  override, since no such offset places a glyph. Passing the value through into the path data was the alternative.
- 2026-11-20 (the fixer's call): text-shaping's `shape` throws for a `language` holding a character outside ASCII
  (`'sr‑Latn'`), naming the tag, before it reads its cache. HarfBuzz threw its own "Expected ASCII text" for one
  and leaked the copy. No BCP 47 tag holds such a character, so there is no override; shaping as though no language
  were given was the alternative, which draws the default forms with no sign the tag went unread.
- 2026-12-22 (the fixer's call): text-shaping refuses embedded NUL in feature settings and language tags.
  HarfBuzz reads both as NUL-terminated strings, so accepting them silently applies only the prefix. There is no
  override. Treating the suffix as padding was the alternative.
- 2026-12-24 (ruled on scour text-shaping D12): text-shaping's `shape` refuses a `language` that is not
  hyphen-joined subtags of 1 to 8 ASCII letters or digits (`'sd,en'`, `'en_US'`, `'sr-'`), before it reads its
  cache. HarfBuzz reads a tag only up to the first other character, so `'sd,en'` drew the Sindhi forms of its
  prefix. No subtag registry is consulted, so a private-use tag still shapes. Checking only that the tag was ASCII
  was the alternative.
- 2026-12-22 (the fixer's call): a text-shaping face buffer keeps its bytes unchanged after first use. A caller
  with new font bytes passes a fresh buffer. Comparing font contents on each shaping, outline, or feature lookup
  was the alternative.
## Audit round fifty (2026-11-20): labkit annotations

- 2026-11-20 (the fixer's call): a mark store reads a target's marks against the last content box with an area it
  was given, so a target the instrument stops declaring, or whose element has not sized again, keeps reporting
  where its marks are. `add`, and an `update` that moves a mark (`frac` or `points`), throw on a target whose content
  box was never known or has no area; an `update` of meaning alone still lands. Skipping such writes silently, as
  an unknown id is, was the alternative.
## Audit round fifty (2026-11-20): labkit chrome

- 2026-11-20 (the fixer's call): every labkit chrome region lays its contributions out by `groupsOf`: a group's
  members together where the group first appears, a group `end` when any member sets `end`, and every `end` run
  after the rest. In the viewport, sidebar, and palette, which draw no spacer, "the far end" means last. The built-in
  FPS meter is ungrouped, so the scale bar it used to share `view` with stays at the status bar's near end. Keeping
  arrival order and the first member's `end` was the alternative, and contradicted `ContributionBase.end`.
- 2026-12-09 (ruled): `groupsOf` treats `start` as it treats `end`: a group is `start` when any member sets it, and
  start runs go first, then the rest, then `end` runs. A group with both a `start` and an `end` member counts as
  `start`. Before, a grouped unmarked member could land ahead of a `start` entry, contradicting
  `ContributionBase.start`.
- 2026-12-09 (ruled): `mergeContributions` refuses a contribution id holding `/`, which joins a contribution's id to
  the label of a section inside it (`settings/<group>`) in the keys folds are stored under, so no contribution can
  share a Settings group's fold.
- 2026-12-09 (the fixer's call): a trial throws on a declared contribution or tool whose id is one a built-in takes
  only at times (`TRANSIENT_BUILTINS`), whether or not that built-in is there yet and even where `suppress` names it.
  Checking only the built-ins present let a trial throw later, once it saved its first snapshot, say. Letting a
  suppressed built-in's id go to a consumer was the alternative, and `suppress` drops every contribution of an id.
- 2026-11-20 (the fixer's call): a toolbar or header group is announced by its `group` name (`history`, `view`), and
  an ungrouped contribution's bar group carries no name. A label of its own on a group is not offered.
## Audit round fifty (2026-11-20): labkit's trial clock

- 2026-11-20 (the fixer's call): a trial transport's Play, and `<TrialTransport replay>`, start a played-out run over
  in the direction it plays: a run played backward to its start seeks to its end and plays backward, and an ended
  clock is reset (`handle.reset()`) and played from where it opens, a seekable one from 0 when it opens at its `'end'`
  (2026-11-28; a seekable one had gone back to 0 always). Limiting `replay` to seekable
  clocks in its doc, and leaving Play inert there, was the alternative.
- 2026-11-20 (the fixer's call): a clock's transport hold takes each speed a redeclaration gives the clock until a
  transport sets a speed of its own; working the clock otherwise (a pause, a loop toggle, a seek) does not stop it
  following. Following only while the hold is untouched was the alternative.
- 2026-11-28 (the fixer's call): a clock's transport hold takes the speed and direction of each rate a playing clock
  is given, a direct `clock.rate` write included, without counting it as a speed a transport set; and a declared
  speed the hold follows is applied to a playing clock's rate at once. Showing the held speed beside a clock running
  at another until the next pause and play was the alternative.
## Audit round fifty (2026-11-20): labkit's config

- 2026-11-20 (the fixer's call): a field of `f.object`, the item of `f.list` or `f.map`, or a variant of `f.union`
  that says `.showIf`/`.enableIf` as a function, `.render`, `.dialog`, `.auto`, `.initial(AUTO)`, `.quote`,
  `.section`, or carries `f.custom`'s `validate` throws when the outer leaf is built, since none of those has a row
  to act on there. Dropping them silently, as before, or warning and dropping was the alternative.
## Audit round fifty-six (2026-11-20): badge shapes

- 2026-11-20: A `coffin` badge's `shoulderHalfHeight` is a half-height of its own, 2..50 like `headHalfHeight` and
  `footHalfHeight`, where it had been added to the head's. Its default became 50, which draws what the old default did;
  a caller who passed it as an increment now gets that number as the half-height.
- 2026-11-20: A badge shape's repeat counts (`sparkler` and `starburst` `points`, `receipt` `teeth`) stop at 256, and a
  `perforated` badge's `holePitch` at no less than 1px. Both bounds are picked to keep a render finite, not ruled.

## Audit round fifty-seven (2026-11-20): band editor

- 2026-11-20: A `BandEditor` range end stops one key step (1% of the track) short of the other end when no locked band
  holds the range open, for a drag as for a key. That gives Home and End, and `aria-valuemin` / `aria-valuemax`, a
  value the end can take; the alternative was leaving the inward bound open and Home and End unhandled there.
- 2026-12-09 (my call, scour fix 521): A `BandEditor` seam stops one key step short of its neighbor seam or range end,
  for a drag as for Home and End, as a range end does, so no band closes to zero width; a band given narrower than
  that keeps its width but cannot narrow further.
- 2026-11-20: A `BandEditor` given an empty `value` draws an empty strip, read as a list not yet loaded, rather than
  throwing or warning that a band list has at least one band.
## Audit round fifty-seven (2026-11-20): Bar

- 2026-11-20 (my call): Two children of one `Bar` that share a key, as two arrays mapped from lists sharing an id can,
  keep the first under that key; the later one is keyed by its place in the children, warns, and is not a unit a
  reorder moves, since an `order` naming that key could mean either.
## Audit round fifty-seven (2026-11-20): Button

- 2026-11-20 (the fixer's call): `domButton.draw` renders an unsized button at `md`, the size `measure` gives it,
  rather than at the nearest `ControlSizeScope`'s. A scope is React context, which `measure` has no way to read, so
  the two disagreed inside one; a scoped caller passes `size`.
- 2026-11-20 (the fixer's call): `domButton.measure` throws on a `link` Button. A link draws as inline text in the
  font around it, which no token in a `MeasureEnv` names, so a measured box would be the control box it never draws.
## Audit round fifty-four (2026-11-20): the renderer, part one

- 2026-11-20 (my call, audit round 54): a group or layer `composite` string that is no `CompositeOp` (`'multiply'`,
  or an inherited name such as `'constructor'`) throws a `RangeError` naming it and listing the operators, rather
  than being drawn as `source-over`. It still ends the frame, as the bare `TypeError` it replaces did.
## Audit round fifty-eight (2026-11-20): theme, part one

- 2026-11-20 (the fixer's call): `defineTheme` and `fromDtcg` throw on an axis whose default names none of its values,
  its parent's included, as `derive` reports one. A DTCG document with no base and no `dark` mode defaults its mode to
  its first. `axisScheme` answers no scheme for such an axis rather than recursing. Loading it and letting the default
  fall back to the first value was the alternative.
- 2026-11-20 (the fixer's call): an axis name takes only ASCII letters, digits, `-`, and `_`, the characters its
  `data-wzl-*` attribute and that attribute's selector both carry unescaped; `defineTheme` and `fromDtcg` throw on
  another, and `derive` reports it. `fromDtcg` refuses `theme`, `variant`, and `__proto__` as `defineTheme` does.
  Escaping the name in the selector was the alternative, but `setAttribute` refuses a space whatever the selector does.
- 2026-12-23 (the fixer's call, scour fix 1195): two axes whose names differ only by case are refused, a parent's and a
  child's included, as is `Theme` or `Variant`, because HTML lowercases an attribute's name and each pair would share
  one: `defineTheme`, `fromDtcg`, and `emitCss` (across every theme it writes) throw, and `derive` reports it. A single
  axis may hold capitals. Lowercasing the names silently was the alternative.
- 2026-11-20 (the fixer's call): a token's alpha is a number from 0 to 1. `fromDtcg` and `defineTheme` throw on
  another, `derive` reports one on a `ref` rule, and a hand-built theme's is held to that range wherever it is
  written, so `rgba()` and `color-mix()` agree. Clamping on read instead was the alternative.

## Audit round fifty-eight (2026-11-20): Badge

- 2026-11-20 (the fixer's call): a `Badge`'s `padding` prop, and padding given through `style`, is the badge's own
  padding, and its shape's insets add to it as they add to the default padding, so a `shield` given `padding={4}` keeps
  its point clear. Before, either one replaced the insets, so the label could run into the outline; the alternative was
  to keep that and stop a fitted base from counting insets the padding no longer held.
  Round sixty-one ruled the reverse the same day without seeing this change, and the fitted-base measurement followed
  it while the stylesheet kept adding; round eighty-one (2026-11-24) kept this call and measured to match it.
## Audit round fifty-eight (2026-11-20): LayerList

- 2026-11-20 (the fixer's call): `moveLayers` throws when the move's `parentId` names no layer in the tree, or names a
  moved layer or one inside it, where it had dropped the moved layers from the result. Returning the tree unchanged
  was the alternative.

## Audit round fifty-eight (2026-11-20): MenuBar

- 2026-11-20: A press on a disabled `MenuBar` title while another title's menu is open closes that menu, as a press
  anywhere off it does. The pointer moving onto a disabled title leaves the open menu as it is.
## Audit round fifty-eight (2026-11-20): motif frames

- 2026-11-20 (the fixer's call): `plaque({ mix })` throws a `RangeError` for a `mix` outside 0..100 or not a number,
  since `color-mix()` rejects such a percentage and the plaque loses its fill and ink. Clamping it was the alternative.
## Audit round fifty-seven (2026-11-20): badge shapes

- 2026-11-20 (the fixer's call): A `quatrefoil` badge's `samples` runs 24..1024 and a `beavis` badge's `points` 3..256,
  a `receipt` badge's `tearDepth` stops at 45 and a `house` badge's `peakHeight` at its `eaveY`. The bounds keep a
  render finite and an outline simple; the numbers are picked, not ruled.
- 2026-11-20 (the fixer's call): `NaN` in a bounded badge shape param reads as that param's default, where a repeat
  count reads it as its least. Reading it as the lower bound was the alternative.
- 2026-11-20 (the fixer's call): A shape that composes itself from a base pads by its own `insets`, fitted against the
  base's outline where the base fits its content; a `base` prop pads by that base's. `square` now declares the
  rounded-rect base's 0/4/0/4 it had been drawing with, and `beavis`, `cloud`, `plaque`, `postage` and `scalloped`
  pad by the wider insets they declared. Deleting the shapes' insets and padding by the base was the alternative.
## Audit round fifty-nine (2026-11-20): panel cells

- 2026-11-20 (the fixer's call, audit round 59): across several selected kinds, `SelectionPanel` draws a leaf only
  where every kind's leaf at that path means the same: they may differ in how they are drawn (name, description,
  icon, pair, control, conditions), never in a default, a bound, an option's value, a field, or a function such as an
  action's `run`. Reading and writing each node under its own kind's leaf was the alternative, and would keep such a
  leaf on the panel.
- 2026-12-25 (the ruling's direction, scour fix 1752): each kind's conditions, its defaults included, are judged only
  over the nodes of that kind, and a path several kinds hold is then disabled where any kind disables it, hidden only
  where every kind hides it, and active only where every kind has it active: the rule `selectionJudge` applies across
  records, applied across kinds. Each kind is walked keeping what it hides, so a leaf one kind shows and another hides
  survives the intersection, and only what every kind hides is left out after (ui.components.PanelCells.cells D13,
  D18, D8).
## Audit round fifty-nine (2026-11-20): segmented bars

- 2026-11-20 (my call, audit round 59): a `SegmentedBar` whose `steps` stop at the default `SWEEP_CAP` warns once,
  naming the bar, and draws the first 256; a bar given `cap` takes the cut as meant and does not warn. Showing a
  note in the bar, as `Sequence` does, was the alternative, and has no room in a row of segments.

## Audit round fifty-nine (2026-11-20): Select

- 2026-11-20: A `Select` whose `options` hold two values that read the same as text (`1` and `'1'`, or one value
  twice) throws a `RangeError` naming it, with no override: React Aria keys its rows by that text, so the two
  cannot be drawn apart.
- 2026-12-08 (my call, scour fix 414): a `ComboBox`'s `options` are held to the same rule, and throw the same way.
## Audit round fifty-nine (2026-11-20): ui's Timeline

- 2026-11-20 (the fixer's call): while a press on a `Timeline`'s lanes is held, an arrow step or a Delete or Backspace
  on a key or the root is refused, since the drag's release commits against the tracks it began from and would undo
  it; Escape still cancels. Edits from elsewhere during a drag (the inspector, the consumer) are not guarded. Ending
  the drag on any other edit, or committing against the tracks at release, was the alternative.

## Audit round fifty-nine (2026-11-20): TokenPanel

- 2026-11-20: Dragging a step of a `factors` scale that no factor can reach (the base is zero or negative, or the
  rule has no factor for that step) overrides the step through `onChange`, rather than writing an infinite or
  negative factor or doing nothing.

## Audit round fifty-nine (2026-11-20): ui's Tree

- 2026-11-20: Alt+Right refuses to indent a `Tree` row under a closed disabled branch, which cannot open to show it; a drag may
  still drop into one.

## Audit round fifty-nine (2026-11-20): ui components, part one

- 2026-11-20 (my call, audit round 59): a `ColorField` pick that closes, or loses focus, on the color it began from
  after `onInput` ticks calls `onCancel`, which until now meant only an abandoned opacity drag. A pick with no ticks
  calls nothing.
- 2026-11-20 (my call, audit round 59): a mixed `Switch` (`indeterminate`, and so a mixed item in a `CheckboxGroup`
  with `control="switch"`) writes `aria-checked="mixed"` on its input, though ARIA gives `switch` no mixed state and
  a reader may announce it as off; its thumb sits mid-track.
## Audit round sixty (2026-11-20): ui

- 2026-11-20 (the fixer's call): `useRovingTabIndex` leaves an arrow, Home, or End held with Alt, Ctrl, Meta, or Shift
  to the browser and the item, with no option to walk on one. Alt+Left is Back and Ctrl+Home scrolls the page, and an
  item binding Shift+Arrow for itself saw focus move on the same key. Walking on Shift was the alternative.

## Audit round sixty (2026-11-20): ui components, part two

- 2026-11-20 (the fixer's call): A `Dialog` in a contained portal puts `ModalOverlay`'s DOM attributes, handlers,
  `style`, `isEntering` and `isExiting` on its overlay, and warns that it ignores `onEnter`, `onExit`,
  `UNSTABLE_deferUntilEntered` and `render`, since it unmounts at once and draws its own overlay. Giving the
  contained modal an exit animation, so those work, was the alternative.
- 2026-11-20 (the fixer's call): A `CycleButton` given no `options` renders disabled, named and tooltipped by its
  `aria-label` alone, rather than throwing; a filtered rotation can come out empty. Throwing on an empty list was
  the alternative.
- 2026-11-22 (audit 73, the fixer's call): A `CycleButton` whose `value` none of its `options` holds draws no
  icon, is named `<aria-label> — click for <first>`, and a click goes to the first option, a shift-click to the
  last; it warns unless given `allowUnlistedValue`. Showing the first option as current, as it did, was the
  alternative.
## Audit round sixty (2026-11-20): ui components, part three

- 2026-11-20 (the fixer's call): `Disclosure` follows a `<Disabled>` scope and takes `disabledReason`, but not a
  `<ReadOnly>` scope: folding a section changes no value, so a read-only twisty still folds.
- 2026-11-20 (the fixer's call): a read-only `FillStrokeSwatch`'s chips still pick the target slot, since that
  changes no paint, and do not open the paint editor; a disabled one's chips pick nothing.

## Audit round sixty (2026-11-20): ui components, part four

- 2026-11-20 (the fixer's call): An `InlineMarkdown` mark (`*`, `**`, `~~`) opens before punctuation only after a space
  or at the start of the line, so `src/*.ts to lib/*.js` and `"*.ts" or "*.js"` stay literal; a code span, a
  shortcut, or an escape right after the mark does not count as punctuation. `x*"quoted"*` is therefore literal too.
  CommonMark's flanking rule, which reads `src/*.ts to lib/*.js` as emphasis, was the alternative.

## Audit round sixty (2026-11-20): ui's test helpers

- 2026-11-20 (the fixer's call): `painted` and `lineContrast` in `packages/ui/src/testing/paintedContrast.ts` throw
  when the ground is translucent, unless passed the `backdrop` it is drawn over. Measuring against the ground as if
  it were opaque was the alternative.
## Audit round sixty-one (2026-11-20): Badge

- 2026-11-20 (the fixer's call): A badge rendered `as="span"` never runs `onClick`, including on a removable one whose
  tooltip splits the label off, where the label had run it. A span badge has no role or key handling to make a click
  reachable; running `onClick` on every span badge was the alternative. Reversed the same day: a span badge runs
  `onClick`, with or without `onRemove` (d5ea1cd109).

## Audit round sixty (2026-11-20): the component kit, part eight

- 2026-11-20 (the fixer's call): A `SidebarPanel` with no `title` still draws its header row when it folds or is given
  `onHide`, `actions`, `trailing` or `headerRef`; its fold control is then named "Contents". Making `title` required was
  the alternative.
- 2026-11-20 (the fixer's call): `rulerTicks`, and so a `SpanStrips` ruler, throws a `RangeError` on a tick step that is
  not a positive finite number, and when no step spaces ticks 64 px apart it takes the least whole multiple of the last
  step that does, rather than every tick of the last step. Skipping bad steps was the alternative.
## Audit round sixty (2026-11-20): badge bases

- 2026-12-24 (the ruling's direction, scour fix 1721): every badge base fits its padding to the measured content, not
  only the four whose outlines scale with the box. `chamfered-rect`, `rounded-rect`, `polygon`, `ribbon` and
  `powerline` (and the shapes composed from them) pad further where a chamfer, radius, pinch, taper, notch or cap
  would cut into the content, read from the outline built at the badge's own size. Declared insets stay the floor, so
  a badge whose content already clears keeps its padding; a polygon that leaves out the center keeps its declared
  insets. The fit also moves content back inside a silhouette it sat wholly outside of.
- 2026-12-24 (the ruling's direction, scour fix 1721): a `rounded-rect` badge's `pinch` squeezes only the straight
  part of each end, `50 - ry` of a point's height, rather than the whole height times `1 - erosion`. A pinch of 1
  now collapses the ends to the centerline at any erosion, so eroded, pinched badges (the default erosion included)
  look pinched harder than before; a full pill still ignores it.
- 2026-11-20 (the fixer's call): A `ribbon` end other than `inward`, `outward`, or `flat`, or a `puzzle` edge other than
  `flat`, `out`, or `in`, throws a `RangeError` naming it. A ribbon had thrown a bare `TypeError`, and a puzzle drew
  it as a socket; reading it as the default was the alternative.
- 2026-11-20 (the fixer's call): An `octant-spline` or `octant-bspline` badge's `samples` runs 48..1024, the bound
  `quatrefoil` had, and a `puzzle` badge's `arcSamples` 6..256. The upper bounds are picked to keep a render finite.
- 2026-11-20 (the fixer's call): `NaN` in a badge base param reads as that param's default, as round 57 ruled for shape
  params, and an infinite `rotation` or powerline `depth`, which no bound holds, reads as its default too.
- 2026-11-20 (the fixer's call): `octant-spline` anchors within 1e-6 of one `s` are one point to the curve, which runs
  through the first of them at s = 0 and the last elsewhere, so the end anchor quadrant mode pins is the one kept.
  `octant-bspline` keeps them all, as coincident control points are well defined there. Averaging a run was the
  alternative.
- 2026-11-20 (the fixer's call): A `puzzle` badge's `tabSize` stops where two sockets would leave less than a neck of
  4 viewBox units (ruled 2026-12-24, scour fix 1721), about 29.6 with two opposite and 23.2 with two adjacent, rather
  than at 40. Shrinking only the sockets, so a tab keeps the size
  asked for, was the alternative.
## Audit round sixty-two (2026-11-21): Badge effects

- 2026-11-21 (the fixer's call): a `perforations` effect's holes sit at least 1 CSS px apart, and a negative
  `holeRadius` reads as 0, as the `perforated` shape's `holePitch` and `holeRadius` already did. A radius and a
  spacing of 0 had asked for holes without end. Throwing on them was the alternative.

## Audit round sixty-two (2026-11-21): text.layout

- 2026-11-21 (the fixer's call): `paintRuns` and `cachedPaintRuns` throw a `RangeError` for an `outlineMinSize` of
  `NaN`, which the paint cache read as a threshold no run reaches while every glyph drew as an outline. Omitting it is
  how to ask for no outlines; the renderer passes none when a degenerate transform makes its world threshold `NaN`.
  Reading `NaN` as omitted was the alternative.
## Audit round sixty-two (2026-11-21): sweeps

- 2026-11-21 (the fixer's call): a sweep's `at` throws a `RangeError` for a `NaN` fraction, from `rangeSweep`,
  `valuesSweep` and `framesSweep` alike, where it had answered `NaN` or `undefined`. Reading `NaN` as 0, the start,
  was the alternative.

## Audit round sixty-three (2026-11-21): font

- 2026-11-21 (the fixer's call): the canvas font tier draws a weight outside 1 to 1000 at the nearer end, and a weight
  that is not a number at 400 with a one-time warning, rather than throwing. A canvas ignores a `font` string with such
  a weight and measured the face in whatever font it last held.
## Audit round sixty-three (2026-11-21): renderer.draw

- 2026-11-21 (the fixer's call): a path's `vertexColors` beside a gradient or pattern `fill` draw the vertex colors at
  the paint's opacity, as `stroke.vertexColors` beside a non-solid stroke paint already did; the fill used to draw the
  paint and drop the colors. Having the stroke draw its paint and drop its colors was the alternative.

## Audit round sixty-three (2026-11-21): svg, part two

- 2026-11-21 (the fixer's call): `serializeSvg` warns when it writes a pattern paint with `units: 'bounds'`, which it
  still writes anchored at the user-space origin; the kit's export path resolves such a paint with
  `paintToLocalUnits` first and never warns. Writing a def per node, each placed against that node's box, was the
  alternative.
## Audit round sixty-four (2026-11-21): Properties, part two

- 2026-11-21 (the fixer's call): a boolean property field whose `value` is absent reads as not set, as `unset` does:
  an editable checkbox or switch draws off and dimmed with the "Not set" cue, and a read-only one the dash. Drawing
  it as plain Off in both, as the prop's doc used to promise, was the alternative.
## Audit round sixty-four (2026-11-21): Mermaid diagrams, part two

- 2026-11-21 (the fixer's call): The Mermaid state writer writes start and end shapes its `[*]` cannot keep apart (a
  second in one composite, a start a transition arrives at, an end one leaves, one with no transition) as before,
  with a warning; refusing the page was the alternative. A diamond with text is written as a plain state keeping its
  text, with a warning; writing it as a `<<choice>>` and dropping the text was the alternative.
- 2026-11-21 (the fixer's call): A chart writer (pie, packet, quadrant, radar, sankey, xychart, timeline) warns of a page name
  that is not its chart's title and writes none; writing it as front matter, which every chart reader takes as the
  chart's title where it has none, was the alternative. A Mermaid sequence page named `''` reads back unnamed, as an
  empty title statement names no page of any other kind.
## Audit round sixty-four (2026-11-21): diagram containers

- 2026-11-21 (the fixer's call): `addLane` throws a `RangeError` for a negative or fractional `index`, and still
  adds at the end for one past the last lane. Clamping a negative index to 0 and rounding a fractional one was the
  alternative.
## Audit round sixty-four (2026-11-21): text

- 2026-11-21 (the fixer's call): `markdownToRuns` reads a marker that turns on a flag nothing turns off again as
  literal text (`5 * 3`, `2**10`); where several are open at the end, the last one to open is made text and the input
  read again, until none is. `runsToMarkdown` now closes every flag it opens, fitting the spelling where the plain
  closing markers would misread, rather than leaving them off. Reading an unclosed marker as styling to the end, as
  the reader did, was the alternative; CommonMark's flanking rules were another, and need a design of their own.
- 2026-11-21 (the fixer's call): a run grammar whose delimiter is a backslash throws in `runsToMarkdown` and
  `markdownToRuns`, since the reader takes a backslash for an escape and loses the marker. Reading a backslash run as
  a marker before trying it as an escape was the alternative, which leaves no way to write a literal backslash.

## Audit round sixty-five (2026-11-21): animator

- 2026-11-21 (the fixer's call): `createTargetTable` throws for a `capacity` that is not a whole number (2.5, NaN,
  Infinity), naming `capacity`, and still treats one below 1 as 1. Rounding a fraction up was the alternative.

## Audit round sixty-five (2026-11-21): the platformer demo

- 2026-11-21 (the fixer's call): the platformer's `createEnemies` stands a walker placed in the air on the first floor
  below it, and leaves out one whose column has no floor below it at all, since walkers have no gravity. The swarm
  button can therefore insert fewer than forty. Giving walkers gravity, so they fall into a pit and die, was the
  alternative.

## Audit round sixty-five (2026-11-21): diagram-formats

- 2026-11-21 (the fixer's call): laying out a graph page that has some nodes placed and some not moves everything
  on it, placed nodes included, by one offset when layout puts a node above or left of the page, so every node
  lands on the page and the arrangement holds. Keeping each placed node at its `at` and leaving the rest off the
  page was the alternative.

## Audit round sixty-five (2026-11-21): forge

- 2026-11-21 (the fixer's call): a CSF list arg's entries get back what they could not send (a callback, an element)
  from the original entry their sent part still equals, so removing or moving an entry keeps each entry's own; an
  edited entry, which equals none, takes the unclaimed original at its index. An entry that equals more than one
  original once the list's length changed (two bare callbacks, both sent as `null`, one removed) gets nothing back
  rather than a guess. Pairing by index alone, as before, was the alternative.
- 2026-11-21 (the fixer's call): an isolated forge story's panel carries a leaf's `.auto()`, `.quote()`, and
  `autoResolve`, the last answered by the frame against the story's config as it stands, where labkit resolves it
  against a config with the other auto paths already resolved. A group's `motif` and a leaf's `.dialog` are not carried:
  each is a renderer that runs in the frame's document, as a custom `.render` is, and the workshop draws the plain card
  and row.

## Audit round sixty-five (2026-11-21): geom paths, part two

- 2026-11-21 (the fixer's call): `mergeRegion` throws a `RangeError` for a `tolerance` that is not a positive finite
  number, as `pathFaceArrangement` does for its `flattenTolerance`; a zero one had dropped every piece and answered an
  empty path. Clamping it to a floor, as `resamplePath` and `simplifyPath` do, was the alternative.

## Audit round sixty-five (2026-11-21): TokenPanel

- 2026-11-21 (the fixer's call): a `TokenPanel` scale's slider writes amounts to the most decimal places any step
  has, or to as many as move its smallest step by a third of itself, whichever is finer, capped at four; so
  `1rem 2rem 4rem` steps by 0.1rem and `3px 5px 14px` by 1px. Taking the resolution from the unit was the
  alternative.

## Scour fix 239 (2026-12-05): TokenPanel

- 2026-12-05 (the fixer's call, scour fix 239): canceling a factor drag on a `TokenPanel` scale puts back the steps
  the drag wrote and the generator's own steps, not every step it saw: an ordinary step the drag never wrote keeps any
  change the host made to it mid-drag. A factor drag that lands back on the factors it began from puts them back the
  same way. Putting back every step, as the ruling's direction read, was the alternative.
- 2026-12-05 (the fixer's call, scour fix 239): a `TokenPanel` scale starts a gesture on a press only while no other
  pointer holds one, told apart by pointer id, since `isPrimaryPress` counts any finger as primary. Its held track lets
  go on that pointer's release alone.

## Audit round forty-nine (2026-11-20): geom, part one

- 2026-11-20 (the fixer's call): in a length table, a subpath a drawing command opens after `Z` with no `M` has no
  anchor of its own at its start, so its first segment spans no anchor range: `anchorAtLength` along it answers the
  anchor it ends on. `lengthAtSegmentFraction` counts it as a segment like any other (2026-12-27). Its start had taken the closed subpath's first
  anchor, and the anchor queries answered on the wrong subpath. Numbering the implicit start, which would shift every
  later authored anchor, was the alternative.

## Audit round sixty-five (2026-11-21): Badge effects

- 2026-11-21 (the fixer's call): a `sheen`, `bevel`, or `rivets` effect throws a `RangeError` naming it for a
  `lightFrom` other than `tl`, `tr`, `bl`, or `br`, `constructor` and `toString` included, as a `ribbon` end or a
  `puzzle` edge does. Reading it as the default `tl` was the alternative.
- 2026-11-21 (the fixer's call): `NaN` or an infinite number in a `spikes`, `puffs`, `bites`, or `scallops` param reads
  as that param's default, as round 60 ruled for badge base params; `spikes`' `count`, and the `sunbeams` `count` and
  `woodgrain` `lines` and `knots`, are repeat counts, whole numbers up to 256 where `NaN` reads as the least.

## Audit round sixty-five (2026-11-21): CurveEditor

- 2026-11-21 (the fixer's call): a `'click-curve'` function layer with fewer than two anchors, which draws no curve to
  press, adds a point from a click anywhere in the plot until it has two. Holding `minPoints` at 2 in that mode, so a
  delete could never leave it there, was the alternative; it would not help a state the consumer passes in that short.

## Audit round sixty-six (2026-11-21): core's animation

- 2026-11-21 (the fixer's call): an `animateLifecycle` node inserted again while its exit runs replaces the leaving one:
  the exit ends, the node is removed as it stood, and the node given is inserted, so undo sees a removal and an insert.
  Skipping the insert and writing only the new pose, which drops the rest of the node given, was the alternative.
## Audit round sixty-six (2026-11-21): draw-style XML

- 2026-11-21 (the fixer's call): a draw-style XML placeholder filled into an `html=1` label is escaped first, so its
  value reads as the text it holds and never as markup. Letting a value carry HTML into the label was the alternative
  (`drawXml/cells.ts`, `filled`).
- 2026-11-21 (the fixer's call): reading draw-style XML leaves out a cell its `visible="0"` hides, every cell under it,
  and every connector with an end on one, with one warning. Importing them shown, or keeping a connector between a
  shown shape and a hidden one as a loose end, were the alternatives (`drawXml/pageCells.ts`, `shown`).
## Audit round sixty-six (2026-11-21): Mermaid diagrams, part two

- 2026-11-21 (the fixer's call): The Mermaid sequence writer writes a region with no fill as `rect transparent`,
  which reads back with no fill, so Mermaid draws it unshaded. Writing a faint gray, which shows in Mermaid but reads
  back as a fill the page never had, was the alternative.
- 2026-11-21 (the fixer's call): The Mermaid state writer writes what a pool holds outside its lanes (its own states,
  containers, and `[*]` transitions) as a concurrent region ahead of the lanes, with a warning, so it reads back as a
  lane of its own. Dropping it with a warning was the alternative.
## Audit round sixty-six (2026-11-21): diagram containers

- 2026-11-21 (the fixer's call): `addLane` returns null and changes nothing when the add would move or restyle a
  locked node (the pool, its title, a lane it shifts, or what that lane holds), as `releaseMembers` does; throwing,
  or adding the lane and leaving locked lanes overlapping it, were the alternatives.
## Audit round sixty-six (2026-11-21): path-tools, part two

- 2026-11-21 (the fixer's call): `facesAlong` throws a `RangeError` for a `step` that is not a positive finite
  number, as `mergeRegion` does for its `tolerance`; a zero one had looped forever, and a negative one sampled only
  each segment's ends. Falling back to one sample per segment was the alternative.
## Audit round sixty-eight (2026-11-22): prefs-schema

- 2026-11-22 (the fixer's call): `prefDisplayBounds` measures a nonlinear (function) unit's `step` as the display
  distance one step makes at the leaf's `default`, else at `min` or `max`, and leaves it as declared where none of
  those gives a finite one. Leaving a function unit's step unconverted everywhere was the alternative.
## Audit round sixty-eight (2026-11-22): renderer.gpu

- 2026-11-22 (the fixer's call): `createTarget` throws, on both backends, for a target with `ids` and more than one
  sample a pixel; neither can draw into one, since its two color attachments would differ in sample count. There is
  no override. Multisampling the ids attachment too was the alternative, which would blend ids at shape edges.

## Audit round sixty-eight (2026-11-22): tiles

- 2026-11-22 (the fixer's call): `planeFloor` throws a `RangeError` when its `tilePx` is not the tile size of the
  scheme it is given; mismatched, it had chosen a level for one size and keys from the other. Dropping the `tilePx`
  parameter and reading the size from the scheme was the alternative, but that breaks every caller.
## Audit round sixty-eight (2026-11-22): ui-canvas

- 2026-11-22 (the fixer's call): `CharacterOptions` draws No fill as indeterminate whenever the range's fill is
  `MIXED`, though a `RangeStyle` cannot tell runs of two colors from a range that is partly unfilled. Leaving it off
  for a mixed fill, which claims every character is filled, was the alternative.
- 2026-11-22 (the fixer's call): `SelectionPanel` leaves a node unchanged, with a dev warning, when a schema keys one
  field of a declared field (`units.drawnAt`) that the node does not hold, since the record it would store lacks
  `UnitScope`'s required `system`. Building the scope from the node's inherited one was the alternative.
## Audit round sixty-eight (2026-11-22): badge shapes

- 2026-11-22 (the fixer's call): a `perforated` badge's `holeRadius` stops at the box's longer side, so an infinite
  one draws as any radius that already masks the whole badge. Reading it as the default, as an infinite `rotation`
  does, was the alternative.

## Audit round sixty-eight (2026-11-22): ui components, part eight

- 2026-11-22 (the fixer's call): `scaleBar` (and so `ScaleBar`) throws a `RangeError` for an empty `lengths`, which
  had measured a NaN length; falling back to the 1-2-5 default, as for no `lengths`, was the alternative.
- 2026-11-22 (the fixer's call): a `Sequence` grid's `cap` bounds its cells, not each axis: an axis shorter than
  √`cap` keeps every step and the other takes what that leaves, else the rows keep ⌊√`cap`⌋ and the columns
  ⌊`cap` / rows⌋ (scour fix 301: four by four under a cap of 12 is 3 × 4, not 3 × 3). Two open sweeps had drawn
  `cap`² live cells. Capping rows alone, at ⌊`cap` / columns⌋, was the alternative.

## Audit round sixty-nine (2026-11-22): chart app, part two

- 2026-11-22 (the fixer's call): chart's `mountChartApp` test helper throws when the app is already mounted, so a test
  simulating a reload calls `unmountChartApp` first. Unmounting the earlier app silently was the alternative.
## Audit round sixty-nine (2026-11-22): geom paths, part two

- 2026-11-22 (the fixer's call): `resamplePath` caps the requested anchor count at 10,000. A tighter
  `spacing` uses the same target, spread by length. Fixed anchors always stay, and they or tolerance halving can
  take the result past the target. A spacing near 0 had hung the call. Throwing on either was the alternative; a slider dragged toward 0 should not throw. The number is mine.
## Audit round sixty-nine (2026-11-22): labkit.config

- 2026-11-22 (the fixer's call): `configFromPrefs` (`f.prefs`) merges a group's `object` leaf with the dotted keys
  under it in either member order, and throws where a plain leaf and a branch, or two leaves, claim one path, rather
  than letting the later member replace the earlier.
## Audit round sixty-nine (2026-11-22): labkit.loupe

- 2026-11-22 (my call, audit round 69): two loupes in one camera (`<CanvasStack>`, `<Stage>`) stay unsupported, since
  their actions share ids on the camera's registry and one hover runs one action; the second to mount warns once in
  development that only the newest aims, peeks and magnifies, rather than both being routed.
## Audit round sixty-nine (2026-11-22): ui components, part six

- 2026-11-22 (the fixer's call): `PageTabs` treats a rename committed blank, or only spaces, as abandoned and calls no
  `onRename`. Clearing the page's name back to its numbered label was the alternative, which `onRename`'s string
  argument cannot say.
- 2026-11-22 (the fixer's call): `PaintInput` with a mixed or missing value and `kinds` leaving out `solid` shows no
  body under the kind bar; a kind is chosen in the bar. Seeding the first offered kind from the picked color was
  the alternative.

## Audit round sixty-seven (2026-11-22): Badge effects

- 2026-11-22 (the fixer's call): a `bevel2` effect throws a `RangeError` naming it for a `lightFrom` that is not a
  finite number (`NaN`, `Infinity`, a corner such as `'tl'`), as `bevel`, `sheen`, and `rivets` do for one that is not
  a corner, where its other params read a non-finite number as the default. Reading it as the default 315° was the
  alternative.
- 2026-11-22 (the fixer's call): a `shadow` or `sunbeams` effect draws nothing on an `outline` badge, which has no
  fill for it to sit behind or light, as `bevel`, `sheen`, and the other drawn effects already did. Casting the shadow
  of the outline's stroke alone was the alternative.
## Audit round sixty-seven (2026-11-22): CurveEditor

- 2026-11-22 (the fixer's call): a context menu that opens while a curve layer's drag runs, as a touch long press
  does after its pointerdown grabbed an anchor, cancels the drag and goes to the layers from the state before it; a
  right-click in the middle of a mouse drag does the same. Ignoring the menu while a drag runs, which left a long
  press unable to delete an anchor, was the alternative (`LayeredCurveEditor.tsx`, `onSvgContextMenu`).
## Audit round seventy (2026-11-22): diagram formats

- 2026-11-22 (the fixer's call): the DOT reader leaves out a node or an edge whose `style` holds `invis`, and every edge
  to an invisible node, with one warning naming them, as draw-style XML leaves out hidden shapes. Invisible nodes still
  count toward the page's size when every node has a `pos`. Keeping them drawn, or drawn with no stroke and no fill, was
  the alternative.
- 2026-11-22 (the fixer's call): the DOT reader reads a `shape=point` node as Graphviz draws one: no label, whatever
  `label` says, a circle the smaller of its `width` and `height` across (0.05in when neither is set), filled with its
  `fillcolor`, else its `color`, else black.
## Audit round seventy (2026-11-22): geom, part one

- 2026-11-22 (the fixer's call): `boundsOfCoords` and `aabbOfPoints` skip a NaN coordinate, as they did, and answer
  null when an axis is left with none, where they had answered an inverted box of infinities. Propagating NaN, as
  `unionRects` does, was the alternative; skipping kept every answer that had been a real box.
## Audit round seventy (2026-11-22): prefs-schema

- 2026-11-22 (the fixer's call): a group's own test read from its group (`from: 'group'` in a group's `showIf` or
  `enableIf`) reads a leaf in that group, not in the group it is declared in, so a feature group can carry its own
  switch wherever it is mounted; a test on the group meaning a leaf beside it names it from the root.
- 2026-11-22 (the fixer's call): a number leaf's `minAt` and `maxAt` are held inside its declared `min` and `max`, and a
  `maxAt` below the `min` gives way to it, so crossed bounds collapse to one value rather than one of them being dropped.
## Audit round seventy (2026-11-22): ui's Timeline

- 2026-11-22 (the fixer's call): a `Timeline` key drag released on the time it began from, after `onInput` previewed a
  move, sends `onInput` the tracks it began from and then calls `onCancel`, as a canceled drag does and as `ColorField`
  does for a pick closed on its starting color. A drag that previewed nothing calls nothing. Calling nothing at all
  was the alternative.
## Audit round seventy-one (2026-11-22): core's default actions

- 2026-11-22 (the fixer's call): `container.scroll` leaves a wheel to the node the `hitAt` classifier finds at the
  point when that node is painted over a scroll container rather than inside it or holding it: only the containers
  holding that node scroll, and with none the wheel pans the view. Without `hitAt` wired, every container under the
  point is reached, painted over or not. Testing occlusion by bounds inside the action was the alternative.
## Audit round seventy-one (2026-11-22): diagram formats

- 2026-11-22 (the fixer's call): the DOT reader takes `pos` as points in a graph with a `bb`, which only layout output
  carries, and as inches in one without, as neato reads its input. A `!` pin says nothing about the unit; reading it as
  inches was the alternative, but Graphviz's own output pins nodes too.
- 2026-11-22 (the fixer's call): the DOT reader reads a cluster whose `style` holds `invis` as a container with a
  transparent fill and stroke and no label, holding its members as before, since Graphviz still lays an invisible
  cluster out as one. Leaving the container out, as invisible nodes are, was the alternative; it would lose the grouping.
- 2026-11-22 (the fixer's call): the DOT reader takes a node's `weasel_outline` only when it names an outline the
  outline registry holds; an empty one is unset, and any other is read from the node's `shape` with a warning. A
  document naming an outline its consumer registers later reads as the shape; taking any name on trust was the
  alternative.
- 2026-11-22 (the fixer's call): the DOT writer warns whenever a dash it writes is not one of the two patterns DOT's
  `dashed` and `dotted` read back as, the built-in themes' container dash included, since it reads back changed.
  Warning only for an element's own dash, not a theme's, was the alternative.
## Audit round seventy-one (2026-11-22): diagram containers

- 2026-11-22 (the fixer's call): `commitLaneResizeToScene` writes nothing where the resize would write a locked node
  (the pool, the lane, either title, or a later lane or what it holds), raises a size below `MIN_LANE_SIZE` to it, as
  the drag does, and throws a `RangeError` for a size that is not a finite number. Throwing for a locked node, as the
  scene's own lock guard does, was the alternative.

## Audit round seventy-one (2026-11-22): forge

- 2026-11-22 (the fixer's call): `weaselforge build` refuses an `--out` that is the vite root or holds it, as it
  refuses one holding the current directory, since the build writes its `index.html` and assets over the root's
  sources. Building there without emptying it, as vite itself does after a warning, was the alternative.
## Audit round seventy-one (2026-11-22): renderer's GPU layer

- 2026-11-22 (the fixer's call): a program's `setTexture` throws a `RangeError` for an index outside the sampler it
  names, on both backends, where WebGL wrote the next sampler's unit and WebGPU ignored it. A sampler the shader does
  not have is still ignored. Ignoring an out-of-range index on both was the alternative.
- 2026-11-22 (the fixer's call): a device's `writeBuffer` throws a `RangeError` for a write running past the buffer's
  size, on both backends, where WebGL dropped it with a GL error and WebGPU dropped it with a device error. Clipping the
  write to the buffer was the alternative.

## Audit round seventy-one (2026-11-22): renderer, part one

- 2026-11-22: `WeaselRenderer` throws when given both `gl` and a `canvas` that is not `gl.canvas`, rather than
  letting `gl` win and ignoring the canvas, or sizing and watching the wrong one as it did. A stand-in `gl.canvas`
  that is not a real canvas (a test double's) is not checked.
## Audit round seventy-one (2026-11-22): Badge effects

- 2026-11-22 (the fixer's call): an `aqua` effect's `equatorTint` or `baseTint`, or a `metal` effect's `topDarkness` or
  `baseDarkness`, throws a `RangeError` naming it outside 0..100, as round 58 ruled for `plaque({ mix })`, since
  `color-mix()` rejects such a percentage and the stop paints black. Clamping it was the alternative.
- 2026-11-22 (the fixer's call): a `sunbeams` beam leans at most 89° either way, its `angle` and the jitter
  `irregularity` adds to it alike, so a beam jittered past 90° no longer leans the other way and `angle: 90` draws
  thin near-horizontal beams rather than an infinite shear. Reading an angle past 90° as its equivalent mod 180° was
  the alternative.

## Audit round seventy-two (2026-11-22): default actions

- 2026-11-22 (the fixer's call): a context menu opened on the selection, by a right-click on a selected shape or by
  Shift+F10, names the kind every selected shape shares, and no kind when they differ. A right-click had named the
  clicked shape's kind and the keyboard only a lone selected shape's. Naming the clicked shape's kind on a
  right-click, which the keyboard cannot match, was the alternative.
## Audit round seventy-two (2026-11-22): Mermaid diagrams, part one

- 2026-11-22 (the fixer's call): every Mermaid reader throws, naming the line, on `accTitle {`, since only `accDescr`
  opens a block and Mermaid reads no other. Reading it as the accessible title was the alternative.
## Audit round seventy-two (2026-11-22): path-tools.pathEdit

- 2026-11-22 (the fixer's call): a double-click on an unselected body with no editable path, such as an image, is
  left to that body: `enterPathEdit` falls back to the selection only when nothing, or a selected node, is under
  the pointer. Opening the first selected path, as it did, was the alternative.
- 2026-11-22 (the fixer's call): a segment bend on a symmetric path whose segment a transform maps onto itself
  gives each handle the mean of where the bend and the transform put it, so the held point follows the pointer
  only as far as the symmetry allows, as an anchor on a mirror axis slides along it.
## Audit round seventy-two (2026-11-22): scale

- 2026-11-22 (the fixer's call): a time scale's weekly ticks fall on Mondays (UTC), starting ISO 8601 weeks, rather
  than on the Thursdays multiples of seven days from the epoch land on. Sunday, or a `weekStart` option, was the
  alternative.
## Audit round seventy-two (2026-11-22): tiles

- 2026-11-22 (the fixer's call): `planeFloor` throws a `RangeError` for a `floorTiles` under 2 (or not a number), and
  so does a tiled layer given `floorTiles: 1`: no level holds a box straddling a tile edge in one tile a side. There is
  no override. Keeping 1 and documenting the bound as `max(floorTiles, 2)` was the alternative.
## Audit round seventy-three (2026-11-22): audio

- 2026-11-22 (the fixer's call): `createAudioEngine` and `createBusGraph` throw on a bus name given twice in `buses`,
  before anything is made. Keeping the first and ignoring the repeat was the alternative.
- 2026-11-22 (the fixer's call): a pattern player's (and so a score's) `start()` on a disposed engine leaves it stopped
  and does not throw, as `play()` on one drops rather than throws; `isPlaying()` reads false once the engine is disposed.
  The engine gained `disposed()` for it. Throwing from `start()` was the alternative.
- 2026-11-22 (the fixer's call): an insert chain's crossfade that a suspension interrupts waits for the context to
  resume and the ramp to end, so `inserts.settled()` stays pending through the suspension; a close still ends it at
  once. Snapping the surviving link to its target and unlinking at the suspension was the alternative.
## Audit round seventy-three (2026-11-22): the effect editor and live audio

- 2026-11-22 (the fixer's call): a live audio level given as text, as a param with no `control` reads, plays as the
  number the text spells, and text that spells none (`"440 Hz"`, `"loud"`) fails the stage, naming the level. It had
  played at the stage type's default. Reading a leading number past a unit was the alternative.

## Audit round seventy-three (2026-11-22): hud widgets

- 2026-11-22 (the fixer's call): a HUD list's `setBounds` takes `height` as optional. A height given fixes the
  list's height, as `height` does at creation, so it clips and scrolls; one left out has it follow its rows, so
  `setBounds({ ...list.bounds, x })` now fixes the height it had. Ignoring `setBounds`'s height on a list made
  without one, as before, was the alternative.
## Audit round seventy-three (2026-11-22): labkit.part1

- 2026-11-22 (the fixer's call): a palette item activated from the keyboard (Enter or Space, a click with `detail`
  0) drops at the world point under the center of the canvas view, through the same `onDragOver` check, event and
  `onDrop` as a release there. There is no override. A keyboard-moved placement cursor was the alternative.
- 2026-11-22 (the fixer's call): a lightbox opened inside another, sharing its `<LightboxLayers>`, leaves a shared
  `below` layer where the outer one put it and raises a shared `above` layer over itself, then back over the outer
  one when it closes. Giving the inner lightbox no shared layers at all was the alternative.
## Audit round seventy-four (2026-11-22): labkit.part1

- 2026-11-22 (the fixer's call): a trial whose instrument declares `dragDrop.pickUp`, which labkit never calls,
  warns once per instrument in development. There is no override, since the warning goes once the option is wired
  or removed (the open `pickUp` entry in `docs/TODO.md`). Leaving it silent was the alternative.
## Audit round seventy-four (2026-11-22): ui components, part two

- 2026-11-22 (the fixer's call): a color pick on a `mixed` or `unset` `ColorField` with `alpha` emits `#rrggbb` until
  its opacity slider moves, and a property color field with its alpha held apart reports no alpha for it, so each
  target keeps its own opacity. There is no override. Composing the pick with a fully opaque alpha, as before, was the
  alternative.

## Audit round seventy-four (2026-11-22): audio

- 2026-11-22 (the fixer's call): `createAudioEngine`'s `voiceLimit` and `createVoicePool`'s `limit` throw a
  `RangeError` on a number that is not whole, `Infinity` included, as they already did on one below 1. Flooring a
  fractional limit was the alternative.
## Audit round seventy-four (2026-11-22): Mermaid diagrams, part one

- 2026-11-22 (the fixer's call): a Mermaid block diagram throws, naming the line, on a group id given twice or also
  given to a block, as the architecture reader does for a name given twice. There is no override. Merging the second
  into the first was the alternative.
- 2026-11-22 (the fixer's call): the Mermaid C4 writer still writes every boundary on a deployment page as
  `Deployment_Node`, a `[system]`, `[container]`, or `[enterprise]` one keeping its type, and now warns that such a
  boundary comes back a deployment node, since a page cannot tell `System_Boundary` from a deployment node typed
  `system`. Writing the fixed boundary macro for those types was the alternative, and loses typed deployment nodes.

## Audit round seventy-five (2026-11-22): diagram themes

- 2026-11-22 (the fixer's call): `setThemeValue`, `addThemeRole` and `renameThemeRole` throw a `RangeError` when the
  theme they return would fail a `diagramThemeErrors` check its input passed: a size that is not above 0, a string
  that is not a color, an empty font family, or an empty role name. A document saving such a theme read back `night`.
  Normalizing the value (clamping the size, trimming to a default name) was the alternative.
- 2026-11-22 (the fixer's call): `setDiagramFontSize` throws a `RangeError` on a size that is not a finite number above
  0, before it writes anything, holding a hand-set size to the bound a theme's font size has. Clamping it to 1, as a
  theme step does, was the alternative.
## Audit round seventy-five (2026-11-22): Mermaid diagrams, part one

- 2026-11-22 (the fixer's call): a Mermaid class diagram throws, naming the namespace's line, on a namespace sharing a
  class's name, as the block and architecture readers do for a name given twice. There is no override. Renaming the
  container, as the flowchart reader does for a subgraph, was the alternative; the class writer names a namespace by
  its id, so the renamed one would not read back under its own name.
## Audit round seventy-five (2026-11-22): the viewport

- 2026-11-22 (the fixer's call): `useDecayLoop`'s `start` ends a coast at once, calling `onEnd`, when its velocity is
  `NaN` or infinite, where `friction` and `minSpeed` throw: the velocity is measured at a release, and a release
  never throws. Throwing a `RangeError` as for the options was the alternative.
## Audit round seventy-five (2026-11-22): text-dom

- 2026-11-22 (the fixer's call): `useTextEdit`'s `startEdit` on another node while an edit is open commits the open
  edit before opening the next, as a click away does, rather than dropping what was typed. There is no override; a
  host that means to discard calls `cancelEdit()` first.
## Audit round seventy-six (2026-11-22): the theme editor

- 2026-11-22 (the fixer's call): the theme editor's `writeAt` and `clearAt` throw for a variation whose axis the
  selection does not choose, where `writeAt` returned the bare leaf and dropped every branch. `leafAt` reads no
  value there, so the editor never offers that field; writing to whichever branch comes first was the alternative.
## Audit round seventy-six (2026-11-22): forge's vite plugin

- 2026-11-22 (the fixer's call): forge's capture endpoint refuses a box past 16384 device pixels on either side
  (`box × dpr`, Chromium's largest texture) with a 400, so a story taller than 5461 CSS pixels cannot be captured
  at dpr 3. Clamping the box and capturing part of the story was the alternative.
## Audit round seventy-six (2026-11-22): prefs-schema

- 2026-11-22 (the fixer's call): a condition reads a field an object leaf, or a list's or a map's entry, holds
  without as a form draws it: the default of the field's own leaf, and absent where no leaf describes it, as `repair`
  keeps it. The object's own `default` answers only while nothing at all is held. Reading the field from the object's
  `default`, as before, was the alternative, and showed rows for a value the form drew otherwise.
## Audit round seventy-seven (2026-11-23): prefs-schema

- 2026-11-23 (the fixer's call): a group or section's `enableIf` that reads a field of an object leaf directly in it
  (`feature.opts.on`) spares that leaf and the way down to the field, and nothing else in it: the object's other
  fields stay disabled with the group. Sparing the whole object, every field included, was the alternative.
- 2026-11-23 (the fixer's call): an alias with a name of its own drops the target's access letter along with its
  short forms, and takes only an `access` it gives itself. Keeping the target's letter, which its own name may not
  hold, was the alternative.
## Audit round seventy-seven (2026-11-23): forge's vite plugin

- 2026-11-23 (the fixer's call): forge's static indexer reads a meta or story key that a later spread may override
  (`{ title: 'ui/A', ...shared }`) from what the spread carries when the spread is an object it can read, and takes a
  spread it cannot read (an import, a call) to set nothing. Treating that key as unknown was the alternative, and
  sent the title to the file's auto title in the common case, where the spread carries no title.
## Audit round seventy-eight (2026-11-23): prefs-schema

- 2026-11-23 (the fixer's call): a leaf drawn through an alias drops the target's `pair` and `heading`, which place
  the target among its own neighbors, and takes only a `pair` or `heading` the alias gives itself. Keeping the
  target's, whose `pair.with` names leaves not drawn beside the alias, was the alternative.
## Audit round seventy-eight (2026-11-23): the theme editor

- 2026-11-23 (the fixer's call): "Reload from disk" and "Discard this unsaved theme" leave the draft open and say why
  when the browser refuses to remove the stored draft, since it would otherwise open again on the next load. Opening
  the file anyway and leaving the stale draft stored was the alternative.
- 2026-11-23 (the fixer's call): the theme editor keeps undo histories across a reload for only the two themes saved
  most recently, forgets every other theme's when the browser refuses one for room, and forgets a theme's at load once
  the server's list no longer names it. A total character budget evicting the oldest steps across themes was the
  alternative.
- 2026-11-23 (the fixer's call): each layer in the theme editor's rail counts what its page lists: every token of the
  chain for ramps, scales, semantics, and components, and the seeds with a value at the selection. The header's
  "N of M overridden" still counts the theme's own tokens. Counting only the theme's own tokens in the rail too, and
  listing only those on the pages, was the alternative.
## Audit round seventy-eight (2026-11-23): tiles

- 2026-11-23 (the fixer's call): the plane scheme's `levelFor` (and `planeFloor`'s level) stops at the deepest level
  where every tile index near the view is an exact integer, and its `keysMeeting` throws a `RangeError` for a box
  whose indices are not. There is no override. Answering a level past `maxLevel`, so the layer draws live, was the
  alternative; a pyramid does draw live at a level that is not finite.
## Audit round seventy-eight (2026-11-23): forge's vite plugin

- 2026-11-23 (the fixer's call): `watchRecovery` throws a `RangeError` for a `quietMs` of 0, a negative value, or
  `NaN`. Clamping it to a floor, or reading it as "check only as served" the way `Infinity` reads, was the alternative.
- 2026-11-23 (the fixer's call): where TypeDoc's paths match a component's file equally well in more than one
  package and none of them is the file's own package (by the nearest `package.json` name), the API panel shows no
  TypeDoc comments for it. Taking the first match, as before, was the alternative, and could show another
  component's descriptions.
## Audit round seventy-eight (2026-11-23): ui's Timeline

- 2026-11-23 (the fixer's call): a key double-clicked onto an empty sampled track takes the track's target's value,
  or 0 when the track has no `interpolate` or `interpolator`, and a track with either and no target takes no key and
  warns, naming `seedKey`, the `Timeline` prop that seeds one. Seeding 0 whatever the track's values, as before, was
  the alternative.
- 2026-11-23 (the fixer's call): a `Timeline` drops its selected key or segment once the track it is on changes by an
  edit the timeline did not send (a key inserted, removed, or moved there, or another track now at its path), reporting
  `null` to `onSelectionChange`; a controlled `selection` so stranded selects nothing until another is given. A track
  is told apart by its object, its key's object, or its callbacks where the new list still has them, and as a copy by
  its kind, label, target, and key times, with the values of keys sharing a time. Following the key to its new index, which an edit from outside
  does not say, was the alternative.
- 2026-11-23 (the fixer's call): a `Timeline` remembers which nested rows are open by each timeline's label down to
  the row (its kind for one with none, counted among same-named siblings of the same kind), so a track the consumer inserts or removes
  beside it leaves it as it was, and renaming a nested timeline shuts it. Deleting one shuts it too: one of its name added
  later starts closed. Keying by index path, which shifted every
  later row's fold, was the alternative.

## Audit round seventy-eight (2026-11-23): audio

- 2026-11-23 (the fixer's call): `createAudioEngine` and `createVoicePool` throw a `RangeError` on a `steal` other
  than `'oldest'` or `'quietest'`, and `setListener` on a `rolloff` other than `'inverse'` or `'linear'`, as every
  other engine option throws. There is no override. Running an unknown value as the default was the alternative.
- 2026-11-23 (the fixer's call): `spatialize`'s linear rolloff stops falling at `maxDistance`, as a `PannerNode`'s
  does, so a `rolloffFactor` below 1 holds `1 − rolloffFactor` there and beyond (one above 1 is read as 1, as the
  node clamps it, from 2026-12-10). Stretching the slope to reach 0 at
  `maxDistance` for any factor was the alternative, and would part from the Web Audio model.
- 2026-11-23 (the fixer's call): a node-built synth voice that starts after its `when` plays its whole envelope and
  gate from when it starts, as a worklet or buffer voice does. Keeping it on the original clock, so a late note
  enters at its sustain and ends on time, was the alternative.
- 2026-11-23 (the fixer's call): a bus heard again partway through its own `setGain` ramp, after a mute or another
  bus's solo, ramps on to that ramp's original end, as a voice's `place` does. Stepping to the ramp's target was the
  alternative.

## Audit round seventy-eight (2026-11-23): gestures

- 2026-11-23 (the fixer's call): a finger lifting or canceled from a hand of three or more ends its multitouch
  gesture and then dispatches the geometry of the fingers still down, so a two-finger binding can start on them,
  as a finger landing does going from two to three. Leaving the remaining fingers with no gesture until another
  lands was the alternative.

## Audit round seventy-eight (2026-11-23): renderer, part two

- 2026-11-23 (the fixer's call): text with no pose maps a `'bounds'` paint onto a box at its `x` and `y`, as wide as
  its `width`, else a finite `maxWidth`, else its laid-out text, and as tall as its `height`, else its laid-out text.
  Placing such a paint at the text's origin with no size, as `'local'`, was the alternative.

## Audit round seventy-nine (2026-11-23): audio

- 2026-11-23 (the fixer's call): `patternVoicePeaks` throws `RangeError` on an event that sounds for a time that is
  not finite and 0 or more, including a `hitMs` answer of `Infinity` for a looping hit. Counting such a voice as
  held from its start through every pass was the alternative.
## Audit round seventy-nine (2026-11-23): core

- 2026-11-23 (the fixer's call): an `AnchorState` with `extensions` requires `getNode`, which answers the node each
  extension's parts read; the type refuses one without it, and at run time `createPathAnchorAffordances` warns once
  and offers no parts. There is no override. Building the parts with no node, which `PathEditTarget` does not allow,
  was the alternative.
## Audit round seventy-nine (2026-11-23): loupe

- 2026-11-23 (the fixer's call): loupe's `nearestStopIndex` throws a `RangeError` on an empty list of stops. Answering
  `-1`, as `indexOf` does for nothing found, was the alternative.
## Audit round eighty (2026-11-23): loupe

- 2026-11-23 (the fixer's call): the loupe model's `holdPin` takes the pin even over a point `pinAt` refuses (one the
  lens covers, or any while it is hidden), so a pin put back after a canceled gesture is never lost; it samples the
  aim only once the aim can be seen. Refusing such a pin, as `pinAt` does, was the alternative.
## Scour fix 141 (2026-12-02): loupe

- 2026-12-02 (the fixer's call): the loupe model's `pick` answers `null` and reports nothing while the lens is hidden,
  with or without a point, as `resample` ignores a hidden lens. Sampling `p` itself, as `sourceAt` answers for a
  hidden lens, was the alternative.
## Audit round seventy-nine (2026-11-23): renderer, part two

- 2026-11-23 (the fixer's call): a paint kind declaring a program id that a kind of another id, registered and not yet
  disposed, declares with other source throws `ExtensionConflictError`, as `registerProgram` does; an override under
  the same kind id still replaces it. Letting the later kind take the program, or restoring the earlier holder's when
  it is disposed, were the alternatives.

## Audit round eighty (2026-11-23): forge's vite plugin, part two

- 2026-11-23 (the fixer's call): forge's API panel gives no definition to a type name that a component's props and ref
  use for two different declarations, since the panel shows only the name. Showing the first one found, as before, or
  keying definitions by declaration and naming each apart, were the alternatives.

## Audit round eighty-one (2026-11-24): Badge

- 2026-11-24 (the fixer's call): the badge catalog's lookups (`badgeShapeDefaults`, `badgeBaseDefaults`,
  `badgeEffectDefaults`, `badgeShapeRendering`, `badgeEffectZone`) throw a `RangeError` naming a key no shape, base, or
  effect has, where `Badge` itself falls back for one. Answering an empty default or a fallback, as `Badge` does, was
  the alternative.
## Audit round eighty-one (2026-11-24): the component kit, part eight

- 2026-11-24 (the fixer's call): an `indeterminate` `Switch` gives its input role `checkbox` with `aria-checked="mixed"`,
  since ARIA has `switch` treat mixed as off. Keeping role `switch` and saying "mixed" in a description was the
  alternative.

## Audit round eighty-two (2026-11-24): SceneCanvas, part one

- 2026-11-24 (the fixer's call): two presets giving one layer slot, tool, chrome rule, `selection` or `selectionChrome`
  different values throw whenever neither refines the other, even when a third preset agreeing with one of them
  refines the other; before, whether they threw hung on preset order and on which of the two was weighed. Letting the
  value the refining preset backs stand, unreported, was the alternative.
## Audit round eighty-two (2026-11-24): path booleans

- 2026-11-24 (the fixer's call): `pathFaceArrangement` throws a `RangeError` for a `flattenTolerance` so fine that a
  segment would need more than 1024 chords, naming the finest tolerance it can honor. Lifting the cap, or coarsening the
  tolerance quietly as before, were the alternatives.
## Audit round eighty-two (2026-11-24): geom, part one

- 2026-11-24 (the fixer's call): `lengthTable` throws a `RangeError` for a `LengthRun` segment whose `controls` hold
  anything but one or two points, since nothing past a cubic is measured or evaluated. Measuring higher degrees was the
  alternative.
## Audit round eighty-two (2026-11-24): labkit's lenses

- 2026-11-24 (the fixer's call): a lens comparing in Split shows one pair at its first DPR, as Difference does, so both
  sides of the seam are at the same DPR; its other DPRs show again in Swap or with no comparison. A seam inside each
  DPR's cell, with a seam line and grab strip per cell, was the alternative.
## Audit round eighty-three (2026-11-24): path booleans

- 2026-11-24 (the fixer's call): when `polygon-clipping` throws on a boolean's inputs, the retry grid is never coarser
  than 2^-10 of the inputs' extent, and the boolean throws when no grid that fine succeeds. Snapping on, so a small
  shape far from the origin comes back collapsed with no error, was the alternative.
## Audit round eighty-three (2026-11-24): history

- 2026-11-24 (the fixer's call): `resumeJournal` throws for a top-level journal another history opened, leaving it
  suspended. Routing it to the history that opened it, as a nested journal is routed, was the alternative.
- 2026-11-24 (the fixer's call): `createHistory` throws a `RangeError` for `historyLimit: NaN`. Treating it as `0`, as a
  negative limit is, or as unbounded, as an omitted one is, were the alternatives.
- 2026-11-24 (the fixer's call): a history made without `branching` drops a restored snapshot's branches, warning
  through its `debug` logger, and restores the rest. Refusing the snapshot, or keeping the branches as before, were
  the alternatives.

## Audit round eighty-three (2026-11-24): labkit's lenses

- 2026-11-24 (the fixer's call): a Live lens's copy drops every `id` in it, so a trial styled by `#id` selectors shows
  without those styles in the lens. Renaming the copy's ids and rewriting its own references, which loses the same
  styles, or a shadow root, which loses the page's stylesheets, were the alternatives.

## Audit round eighty-four (2026-11-24): forge's vite plugin, part one

- 2026-11-24 (the fixer's call): forge's API panel documents the component the dependency graph picks for a story
  file, and shows no table when the graph picks none: a meta's `component` declared in the story file itself or in a
  dependency gives way to the title's import, and with no such import the panel is empty. Prop controls still read the
  meta's `component` wherever it is declared. Showing the wrapper's or the dependency's props, as before, was the
  alternative.
- 2026-11-24 (the fixer's call): forge's issues endpoint answers 400 for a component name holding a comma, a double
  quote, or a control character, since `gh` splits `--label` at commas and the search link quotes the label. Quoting
  the label for gh's CSV reading and escaping it in the link was the alternative.
## Audit round eighty-four (2026-11-24): history

- 2026-11-24 (the fixer's call): a branching history's `historyLimit` also caps the entries its kept branches hold
  together, evicting the oldest branch (and every branch forking from it) through `onEvict` once they exceed it. A
  separate branch limit, or bounding only the undo stack as before, were the alternatives.
## Audit round eighty-four (2026-11-24): routing's menus

- 2026-11-24 (the fixer's call): a menu leaf drawn as several rows (an action with several variants, an `actions`
  leaf, an enum's options) puts its access letter on none of them, since one letter picks one row and the leaf names
  no row to pick. Putting it on the first row, which runs that variant or sets that option, was the alternative.

## Audit round eighty-five (2026-11-24): registry

- 2026-11-24 (the fixer's call): `createWarnOnce` throws a `RangeError` for a `cap` that is not a positive integer,
  `Infinity` included, rather than clamp it: `NaN` never forgot a message and `0` warned every time. A cap meaning
  "never forget" is the alternative left open.
## Audit round eighty-six (2026-11-25): registry

- 2026-11-25 (the fixer's call): `deepEqual` over values that hold themselves compares them by shape:
  a pair of containers met again while still being compared reads as equal, so two cycles that unfold alike are
  equal. Throwing on a cycle was the alternative.
- 2026-11-25 (the fixer's call): a child extension registry's registration of the value its parent already resolves
  the id to is held through the parent, with no copy of its own: it follows the parent's replacement (and stops
  holding the id, as a displaced registration does), and the child takes the id over only if the parent drops it.
  Taking an own copy at once, which then shadows the parent's later replacement, was the alternative.
- 2026-12-23 (the fixer's call): a child that took over an id its parent dropped answers with the parent's value as soon
  as the parent registers the id again in that tick, and gives its copy up then, before any later listener reads it.
  Handing it back at the end of the tick, as before, was the alternative. A parent that is not `createExtensionRegistry`'s
  own cannot say a value was replaced and then put back between two looks, so a hold through one survives that.
## Audit round eighty-five (2026-11-24): routing's interactions

- 2026-11-24 (the fixer's call): a release the document never saw (a move reporting no button held) cancels a carry,
  a `useDragHandle` drag, and a `startThresholdDrag` press still below its threshold, reporting `'missedrelease'`,
  since where it was let go is unknown; a `useHandleDrag` drag, a threshold drag past its threshold, and the dispatcher's
  drags still end there, released at that move. Dropping or clicking at the move's point, as before, was the
  alternative. `openPointerSession`'s `missedRelease` option picks either.
- 2026-11-24 (the fixer's call): every `openPointerSession` cancels on a window blur, reporting `'blur'`, unless
  opened with `blur: false`. Leaving blur to each caller, as only carry and the dispatcher did, was the alternative.

## Audit round eighty-six (2026-11-25): renderer.cache

- 2026-11-25 (the fixer's call): a texture id that names both a font atlas and a registered texture warns once, and
  each upload under it rewrites the texels in its own alpha convention (straight for the atlas, premultiplied for the
  image); the last to upload also decides whether a registry sweep may delete it. Keeping the two in separate
  namespaces was the alternative, which would change how every draw looks a texture up.
## Audit round eighty-six (2026-11-25): routing's actions

- 2026-11-25 (the fixer's call): only a last-operation adjust writes an action's session params; a plain run, and the
  params a gesture's handle reports from what it edited, do not. Remembering every kept run's values, which hid an
  `under` tuning's later values, was the alternative.
- 2026-11-25 (the fixer's call): moving a modifier role that declares no keys widens no binding, since no binding can
  be told to have been written with `roleMods` for it; such a binding names the new key itself.
- 2026-11-25 (the fixer's call): a binding override putting an action binding on the `'&'` channel leaves it unbound
  with a warning, as an override that is not a route is skipped; `tune` throws, as `register` does.
## Audit round eighty-seven (2026-11-25): editing's move action

- 2026-11-25 (the fixer's call): a reparent-on-drop or page drop that lands a node in the parent it already has, with
  no sibling to land just above, keeps its place in that parent's paint order. Raising it to the top, as `'into'` did
  when it was dropped over a sibling mark, was the alternative.
- 2026-11-25 (the fixer's call): `clampMove` holds the dragged nodes where they started while its `bounds` has a
  singular `transform`, since nothing is inside a box drawn flat. Clamping to the box as if untransformed was the

## Audit round eighty-seven (2026-11-25): routing's tools

- 2026-11-25 (the fixer's call): `<SceneCanvas toolOptionValues>` wins over a store a child publishes with
  `useToolOptionValues`, whichever mounted first; the child's store answers only when the canvas is given none. The
  hook's doc had said both; the child's store always winning was the alternative.
- 2026-11-25 (the fixer's call): `toolOptionsPrefs` throws where two tools name one shared key as leaves of different
  kinds (an enum and a string), since no prefs leaf takes both. Keeping the first tool's leaf, as before, was the
  alternative.

## Audit round eighty-eight (2026-11-25): registry

- 2026-11-25 (the fixer's call): `ExtensionRegistry.register` throws a `TypeError` for an `undefined` value, with no
  override, since `get` answers `undefined` for an id nobody holds and a registered `undefined` could not be told from
  none. Storing it, so the next registration of any value overwrote it without `replace`, was the alternative.

## Audit round eighty-nine (2026-11-25): renderer.cache

- 2026-11-25 (the fixer's call): `GLTextureCache` keeps whichever came first where one id names both a glyph page
  (`uploadR8`, `uploadRGBA`) and an image (`upload`, `uploadRegistered`), and warns once; an image is never written
  over a page, and a sweep never deletes one. Rewriting the texture with the later upload, as the font-atlas and
  registered-texture collision does, was the alternative.

## The viewport coast on blits' glide (2026-11-26)

- 2026-11-26 (the fixer's call): `useDecayLoop`'s coast is a blits `glide`, so a `'bounce'` or `'spring'` edge
  met mid-frame turns the view back for the rest of that frame, landing where the exact path is, rather than
  pinning it to the wall for the frame; the path no longer depends on the frame rate. A coast no longer caps a
  frame at 64 ms: a long frame moves it as far as that much time does (a hidden tab still pauses it).
- 2026-11-26 (the fixer's call): the frame whose speed falls below `minSpeed` still moves the view as far as the
  coast went before the coast ends, where the old loop ended it without that last step. Landing exactly on the
  glide's rest, a jump of up to `minSpeed × τ` on the last frame, was the alternative.
- 2026-11-26 (the fixer's call): a coast let go past an edge springs back to it (blits' critically damped spring,
  stiffness 170) unless it is heading in fast enough to coast in, where the old loop jumped it to the edge on its
  first frame.
- 2026-11-26 (the fixer's call): registry's `createPart` throws when `make` reads the part it is making for the same
  owner, since no part exists yet to return. Returning a second part, or one stored by the inner read, was the
  alternative; either leaves two callers holding different parts for one owner.
## Audit round scour fix 7 (2026-11-27): core's viewport

- 2026-11-27 (the fixer's call): `fitViewToBounds` returns `currentView`, with a development warning, when the fitted
  camera position falls past the double range (finite bounds in a huge finite viewport at the zoom floor), as it does
  for a viewport with no area or a `NaN` or infinite size. Clamping the position to the largest double was the
  alternative; it shows nothing of the bounds either.
## Audit scour fix seven (2026-11-27): core's viewport

- 2026-11-27 (the fixer's call): a camera runner (`useViewAnimation`, `useViewAnimationOn`) stops its own move when its
  component unmounts, though the animator it runs on is shared and lives on. An animation another caller started on
  `viewTarget` goes on. Letting the move finish on the shared animator, writing a channel its starter no longer owns,
  was the alternative.
## Audit scour (2026-11-26): ui's Timeline

- 2026-12-23 (the fixer's call): a `Timeline` key drag whose owner replaces the key with a copy carries on only while the
  copy agrees with it in what the drag edits or in everything else, and ends with `onCancel` otherwise, and where the
  track there now animates another target. Carrying on by index alone was the alternative, and edited another key.


## Scour round seven (2026-11-27): core's viewport

- 2026-11-27 (the fixer's call): `useDecayLoop`'s `start` throws a `TypeError` for `viewBounds` with a `boundary` but
  neither a `position` nor an `initialPosition`, with no override. Checking the bounds from the origin, as before, was
  the alternative.
- 2026-11-27 (the fixer's call): `fitSize` and `fitZoom` throw a `RangeError` for a viewport with no area (zero,
  negative, or non-finite on either side), with no override. `fitViewToBounds` keeps its current view there because it
  has one to keep; these have none, and `null` already means there is no content. Returning `null`, which the
  viewport's owner resolves to the reset view, was the alternative.
- 2026-11-27 (the fixer's call): `fitSize` throws a `RangeError` for a `fill` outside (0, 1], with no override; a
  `fill` past 1, which would fit content larger than the viewport, is refused with the rest. Letting a `fill` past 1
  overfill was the alternative.

## Audit scour fix fifteen (2026-11-27): animator's timeline
- 2026-11-27 (the fixer's call): a root timeline's `loop` (and `setLoop`) throws a `RangeError` for a count that is
  not a whole number, `NaN` included, with no override. A root timeline counts whole laps; playing a fraction of a
  last lap, as a nested timeline's blits clock does, was the alternative.
- 2026-11-27 (the fixer's call): `bindClip` refuses a clip whose keys or events on a track go back in time, naming
  the first one out of order, rather than sorting them. Keys at one time stay allowed.
## Scour fix fourteen (2026-11-27): the animator's engine

- 2026-11-27 (the fixer's call): `animator.cancel(handle)` cancels through `handle.cancel()`, so another animator's
  handle cancels its animation in that animator. Ignoring a handle this animator did not make was the alternative;
  nothing on a handle says which animator made it once a loop, stagger, or timeline rewraps it.

## Audit scour fix eighteen (2026-11-28): select

- 2026-11-28 (the fixer's call): `holderOf`, and `outermost` through it, throw a `RangeError` naming an id when
  `parentOf` leads back to one the walk already passed, with no override. Stopping at the cycle and answering
  `null` was the alternative; it would hide a broken tree as an unselected node.
  `holderOf` stops at the first selected id it meets, so a cycle beyond it goes unseen; `outermost` walks every listed
  id's ancestry to its root on its own (2026-12-24, scour fix 1728), so a cycle through selected ids throws there too
  rather than dropping each of them as held by another.
- 2026-12-24 (the ruling's direction, scour fix 1728): an id is never `null` or `undefined`. `Selection`,
  `SelectContext`, `select`, `rangeOf`, `ParentOf`, `holderOf` and `outermost` constrain `K extends
  NonNullable<unknown>`, so an id type that would collide with "no anchor", "no parent" or "nothing holds it" is a
  compile error rather than a silent wrong answer. A tagged anchor (`{ id: K } | null`) and a tagged holder result were
  the alternative; they would keep nullable ids at the cost of every reader unwrapping one, and `ParentOf` would
  still need a sentinel. `SelectionStore` stays unconstrained: it holds ids and gives none of them a meaning.

## Audit scour fix twenty-one (2026-11-28): scale

- 2026-11-28 (the fixer's call): `stepTicks` throws a `RangeError` for a step that is not a positive finite number
  (a negative step included), and for more ticks than its `limit` argument, `MAX_TICKS` (1,000,000) by default.
  Ticking at `|step|`, or returning none, were the alternatives; a caller wanting more raises `limit`.
- 2026-11-28 (the fixer's call): `spacedTicks` throws a `RangeError` for a negative `inset`, and a `minSpacing` that
  would lay more than `MAX_TICKS` ticks takes a coarser step rather than throwing; a scale's `ticks(count)` holds
  `count` to a quarter of `MAX_TICKS` the same way.

## Audit scour fix twenty-three (2026-11-28): rig

- 2026-11-28 (the fixer's call): a node under a rig whose data has a `skeleton` of its own is a rig of its own. The
  outer rig binds that node (its `joint`, its `skin`) but nothing under it: `rigFromNode`, `useRigNode`, the bone
  tool's joint removal, and the weight brush all stop there (`rigMembersOf`). Reading every descendant, so that two
  rigs share the paths under the inner one, was the alternative.

## Audit scour fix twenty-seven (2026-11-28): diagram-formats

- 2026-11-28 (the fixer's call): the Diagram JSON reader refuses a document in which two pages share an id, or two
  nodes, containers, lanes, or clusters share one anywhere in the document, with no override. A page may share an
  item's id, since a scene renames a page node whose id is taken. Reading it with a warning was the alternative;
  `documentSpecs` would then build two scene nodes under one id.

## Audit scour fix thirty-four (2026-11-28): SceneCanvas, part one

- 2026-11-28 (the fixer's call): a canvas whose presets refine each other in a cycle throws, naming them, even where
  none of them disagree on a value. Throwing only when the cycle leaves a key with no winner was the alternative.
- 2026-11-28 (the fixer's call): `describePresets` files a preset under the package whose list holds it, even when a
  preset of an earlier package includes it; only a preset no package lists takes its includer's package. Filing it
  under the first package to reach it, as a test pinned, was the alternative.

## Audit scour fix thirty-eight (2026-11-28): labkit's clock

- 2026-11-28 (the fixer's call): a `<HeldClock>` over a clock that is not seekable, held before the time the clock
  opens at, warns once per declaration and shows where it opens. Throwing was the alternative. `<ClockFrames>` starts at
  the clock's opening instead (scour fix 2168, below).
- 2026-11-28 (the fixer's call): a `<HeldClock>` over a clock that is not seekable runs a time past a run that ends to
  its end, and throws a `RangeError` for `Infinity` on an endless run, as `seek` does there. Running it as far as some
  cap of frames was the alternative.
## Audit scour fix thirty-two (2026-11-28): core's animation

- 2026-11-28 (the fixer's call): while `useRigNode`'s node is deleted, or its data holds no `skeleton`, the hook keeps
  the last rig it bound, silently, and reads the node again when it comes back. Mounting it on such a node still
  throws. Throwing during render, which unmounted the tree on a delete an undo could reverse, was the behavior before.
- 2026-11-28 (the fixer's call): `useRigNode` leaves out a node under the rig with a `skin` and no path for it to bend,
  with a warning, as it leaves out a node naming a missing joint. `bindRig` and `rigFromNode` still throw on one.

## Audit scour fix forty-three (2026-11-29): forge's vite plugin

- 2026-11-29 (the fixer's call): forge's issues panel takes a remote host that is a single label `github` or
  `github-<word>` (`git@github-work:owner/repo.git`) for an SSH alias of github.com, so an Enterprise host reached by
  such a bare name is misread. Taking it for an Enterprise host, which made gh fail on the common alias, was the
  alternative.
- 2026-11-29 (the fixer's call): forge's story index orders a file's stories by its `__namedExportsOrder` and keeps a
  story the list leaves out, after those it names, in source order. Dropping an unlisted story, as Storybook's
  `sortExports` does, was the alternative; the runtime loader still loads every export.

## Audit scour fix forty-five (2026-11-29): renderer tiles and sprite sheets

- 2026-11-29 (the fixer's call): a tile pattern's `size` is held to 2048, the texture side every WebGL2 context
  supports, in both `createTilePattern` and the built-in specs, so a larger one draws and exports a 2048-pixel tile
  repeating at that period. Declining the paint, so the fill draws nothing, was the alternative.
- 2026-11-29 (the fixer's call): `frameRect` throws a `RangeError` for a `columns` that is not a positive whole
  number, and for an `index` that is negative or not whole, rather than give a NaN rect or one straddling two cells.
  Flooring a fractional index was the alternative; an index past the last cell still runs below the sheet.
## Audit scour fix forty-four (2026-11-29): editing's move action

- 2026-11-29 (the fixer's call): a move repeats as a translate only when its commit was the default translate or a
  reparent-on-drop. One that a swap, a delete, a layout slot, a page drop, `snapToContainer`, or any binding
  behavior's own ops answered calls `forgetTransform`, so "transform again" has nothing to repeat. Leaving the
  earlier transform in place, or letting a behavior declare that it kept the delta, were the alternatives.

## Audit scour fix forty-six (2026-11-29): the live audio runner

- 2026-11-29 (the fixer's call): when the graph refuses a live audio edit's structural batch, the param writes to nodes
  that batch would not add, remove or replace still go, and the runner keeps their new levels; only the structure
  stays as it was. Holding every write until the structure lands, as before, was the alternative.
## Audit scour fix forty-seven (2026-11-29): routing's actions

- 2026-11-29 (the fixer's call): tuning, session and binding params layer a plain object by its leaves, so
  `{ fill: { color } }` given over `{ fill: { color, opacity } }` keeps `opacity`, matching the nested shape the
  last-operation panel stores. Arrays and class instances still replace. A param whose value is a whole object
  meant to replace another (a discriminated union, say) now merges with it; replacing groups whole, or merging only
  along the action's `params` form, were the alternatives.
- 2026-11-29 (the fixer's call): a menu row whose key is both an action's id and another action's variant key
  (`align:left` beside `align` with variant `left`) resolves to the action of that id, and warns once in dev. Throwing
  at registration, or picking the variant, were the alternatives.
## Audit scour fix fifty-two (2026-11-29): WeaselChart's pipeline mode

- 2026-11-29 (the fixer's call): Run › Run and Run › Step are disabled for a pipeline whose stages are all audio, since
  a live audio graph has no pass to run once or step through; Play starts it. Having Run play the audio, and Step do
  nothing, was the alternative.
- 2026-11-29 (the fixer's call): the image and audio halves pipeline mode hands its runners carry stages, wires and
  types but not clusters, which neither runner reads, so renaming or regrouping leaves a stepped pass where it was.
## Audit scour fix seventy-three (2026-11-29): diagram-elk

- 2026-11-29 (the fixer's call): `elkPlan` rejects `elk.edgeRouting: SPLINES` under any id, since ELK's spline bend
  points are Bézier control points off the curve and a plan's route is a polyline. Sampling each Bézier into a polyline
  was the alternative. `POLYLINE` stays allowed, its end legs carried on along their line onto a margin node's box.

## Audit scour fix seventy-five (2026-11-30): core's canvas

- 2026-11-30 (the fixer's call): `watchThemeOf` hears a change to any attribute on the element or above it, since any
  attribute can be what a theme's selector matches (`data-theme`, `data-mode`), except `width`, `height`, `title`,
  `tabindex` and `aria-*`, which change often and restyle nothing a theme reads. It used to hear only `class` and
  `data-wzl-*`.

## Audit scour fix ninety-eight (2026-11-30): devtools' page side

- 2026-11-30 (the fixer's call): `get-history`'s `position` describes the scene's own stack while an ongoing edit holds
  a journal open, `canUndo` and `canRedo` included, to agree with `index`, `total`, the stack listing and the recorded
  steps. Reading all four from the journal, which `scene.canUndo()` answers from, was the alternative.
## Audit scour fix one hundred eleven (2026-11-30): routing

- 2026-11-30 (the fixer's call): when the selection publisher that wrote the ambient slot unmounts, the slot goes to
  the live publisher that published most recently before it, rather than being cleared until that one next changes.
  Clearing it was the alternative; the slot is still cleared when no publisher is left.
## Audit scour fix one hundred thirteen (2026-11-30): theme's token values

- 2026-11-30 (the fixer's call): `serializeTokenValue` writes a `fontFamily` item already quoted whole (`'Helvetica
  Neue'`) as it is, and one spelled as a `var()` or `env()` bare, since token files written by hand carry both. A
  family whose real name is wrapped in quotes or reads as such a call can no longer be stored; quoting it was the
  alternative, and that names a family nobody installs.
## Audit scour fix 116 (2026-11-30): icons-plugin

- 2026-11-30 (my call, scour fix 116): a dev server's walk for icon tables stops at the root of the git repository
  holding the app (a `.git` file or directory) when no workspace root comes first, rather than at the app's own
  package root, which would drop the `node_modules` of an enclosing project the app genuinely resolves from.

## Audit scour fix 126 (2026-12-01): geom paths, part one

- 2026-12-01 (the fixer's call): geom's `regularPolygonPath` throws a `RangeError` unless `sides` is a whole number of at
  least 3, and `starPath` unless `points` is a whole number of at least 2. `Infinity` looped without end; a fraction drew
  a wedge with a short last edge, and fewer sides a line or nothing. Core's shape generators already round and clamp to
  3–32 before calling.

## Audit scour fix 128 (2026-12-01): diagram, part one

- 2026-12-01 (the fixer's call): a data pool whose `box` is too small for its lanes grows along its stack to hold them,
  each lane at least its least size and a given `size` kept whole, rather than keeping the box and cutting the last lane
  down or running it past the box. A box with room to spare still gives the spare to the last lane.
- 2026-12-01 (the fixer's call): a connection starts from or lands on a body only when it has a port `showsPort` shows,
  and a body end is drawn to one of those, as a port end already was.

## Audit scour fix 132 (2026-12-01): GradientEditor

- 2026-12-01 (the fixer's call): a `GradientEditor` holding its own selection keeps the selected stop's index when
  `value` changes, since it cannot tell another document's gradient from an undo of its own edit. A host that shows
  one editor for one document after another gives it a `key` per document, or owns `selectedStop`.
- 2026-12-01 (the fixer's call): a `GradientHandles` or `MeshHandles` edit that sent `onInput` and then changed
  nothing (a drag released where it began, a key step the value refused) ends as a cancel: `onInput` hears the
  value it began from and `onCancel` follows, so a caller that opened something on `onInput` closes it.
## Audit scour fix 131 (2026-12-01): MenuBar, part two

- 2026-12-01 (the fixer's call): with several `MenuBar`s mounted, F10 focuses one: the bar sharing the deepest
  ancestor with focus, so the bar holding focus keeps it and a pane's bar answers from that pane's fields, and the
  first in document order on a tie. It focused the first bar mounted, wherever focus was.
## Audit scour fix 125 (2026-12-01): renderer's GPU layer

- 2026-12-01 (the fixer's call): reading the canvas back from a WebGL context made without `preserveDrawingBuffer`
  warns once in development that a read after the browser has shown the frame answers transparent black, and still
  reads; a read inside the frame's own task is correct. Refusing such a context when a renderer opens it, as one
  without a stencil is refused, was the alternative, and that breaks a caller that never reads back.
- 2026-12-01 (the fixer's call): a straight `ImageBitmap` upload on WebGL keeps its texels exactly only when its data
  says `bitmapAlpha: 'straight'`; without it the bitmap still goes through a premultiplying 2D canvas, silently. WebGL
  has no way to learn what a bitmap holds, and warning on every untold straight upload would fire for every font atlas.

## Audit scour fix 134 (2026-12-01): text layout

- 2026-12-01 (the fixer's call): under `direction: 'auto'` with a bidi engine, a blank line aligns as the line with text
  before it reads, and blank lines opening a text as the first line with text after them. UAX #9 gives an empty
  paragraph level 0, which set a blank line in a right-to-left text on the opposite edge from its neighbors.
## Audit scour fix 136 (2026-12-01): icons registry

- 2026-12-01 (the fixer's call): `IconEntry.owner` is the namespace's owner as `IconRegistry.owner` answers it, so an
  overridden icon stays filed under the package that owns its namespace; `overridden` and the reflection's sources
  say who replaced it. An override in a namespace no table claims reports the override's source, since `owner` is a
  string and nobody else owns it.
## Audit scour fix 138 (2026-12-01): path-tools, part three

- 2026-12-01 (the fixer's call): an Add Pin click on text whose face is still loading does nothing and warns through
  `notices`, rather than waiting for the face or pinning only the selected paths. The click starts the face's load, so
  the next click converts the text.
## Audit scour fix 139 (2026-12-02): clock

- 2026-12-02 (the fixer's call): a clock declared `seekable: false` keeps its `elapsed` through a `declare`, an
  `override`, and a `duration` or `loop` write, clamped to the run, so only a run that now ends before it moves it
  back. A seekable clock still keeps its pass and the time shown within it. Refusing such a change on a clock that
  is not seekable was the alternative; a lab's config edit redeclares a running clock, so a throw would land there.

## Audit scour fix 143 (2026-12-02): UnitField

- 2026-12-02 (the fixer's call): a `UnitField` holding an endless end submits `Infinity` or `-Infinity` under its
  `name`, which JavaScript's `Number()` and most float parsers read, and its docs say so. Submitting it empty was the
  alternative, and that reads back as no value.
- 2026-12-02 (the fixer's call): a `UnitField` unmounted while holding typed text settles it as blur would: it commits
  text that reads as a value and gives back the starting value otherwise. Reverting it, as Escape does, was the
  alternative; a field left mid-typing by a click elsewhere commits, and a panel closing by shortcut now matches it.

## Audit scour fix 146 (2026-12-02): editing.actions.insert

- 2026-12-02 (the fixer's call): an insert behavior answering the release with `[]` counts as no commit: the selection
  the press cleared is put back and `onSettled` hears `false`. Committing the selection clear alone as an undo step was
  the alternative; that leaves a draw with no visible result holding an undo entry.
- 2026-12-02 (the fixer's call): a scene-less insert hands a behavior's ops to `applyOps` (tracked, `transient`
  ignored, since there is no scene to apply untracked into), and with no `applyOps` warns and commits nothing.

## Audit scour fix 149 (2026-12-02): core's stream and selection

- 2026-12-02 (the fixer's call): `streamScene` adds a cell's nodes and removes a dropped cell's with the lock guard
  lifted, since loading and unloading are not the user's edits. A locked layer still streams; keeping every locked
  streamed node for good (adopting it) was the alternative, and it grows the scene with every locked cell the view passes.

## Audit scour fix 151 (2026-12-02): animator's holds

- 2026-12-02 (the fixer's call): a hold released with a commit, while the other holds on its target leave the committed
  value less than 1% of an axis, no longer keeps what that axis shows exactly. The committed value eases from the
  move that would keep it (capped at 100 times what the holds add) to the released hold's own value as the others
  reach full cover. Keeping it exactly moved the committed value up to a billion times as far, then jumped to the
  hold's value at full cover.

## Canvas prop cleanup (2026-12-04)

- `ROTATED_POSE_DESCRIPTOR` was deleted outright (major changeset), not deprecated: it was `RECT_POSE_DESCRIPTOR`
  with a stricter type, and every caller cast it.
- `SceneCanvas`'s `selection` prop tells an api from options by whether it has a `get` method (`isSelectionApi`,
  internal). A canvas handed an api no longer seeds from options beside it.
- The demo sweep removed `handleHitRadius` and handle `size` pinned to `DEFAULT_HANDLE_SIZE` in the compound-paths and
  debug-overlay demos (pinning it turned off touch scaling). `IDENTITY_POSE_COMPOSITION` in demos was left: it is not
  the default (`RIGID_POSE_COMPOSITION` is).
- Only a selection's `initial` takes plain strings. A scene's node specs (`initial: [{ id: asNodeId('a'), … }]`)
  still take `NodeId`.
- `docs/proposals/*` and `docs/editing-sessions.md`'s "before" example keep `selectionOptions`, as history.

## Audit scour fix 199 (2026-12-04): diagram containers

- 2026-12-04 (the fixer's call): Release members asks the `canDropInto` dep whether a container's members may land
  where the release puts them, and a container it refuses is not released (`canReleaseMembers` false, the command
  disabled). Edges and labels among the members are not asked about. With no dep, nothing is asked, as before.
- 2026-12-04 (the fixer's call): no lane is less than `MIN_LANE_SIZE` along its pool's stack. A pool's layout raises
  every lane below it, not only the last, so a boundary drag on a lane stored smaller starts from a size the layout
  would not keep, and its first move takes the lane to the least size rather than keeping the smaller one.

## Audit scour fix 201 (2026-12-04): theme prefs

- 2026-12-04 (the fixer's call): a color token is a `color` leaf in the theme prefs schema only where its hex holds
  every value it takes; an `oklab()`, `oklch()` or `color()` value, or one whose channels fall between 8-bit steps,
  makes it a `string` leaf, and a pinned value of that kind reads as no hex. Alpha may still round to its nearest
  byte, so the built-in theme's `rgba(…, 0.18)` tokens stay color leaves. Rejecting those too was the alternative.

## Audit round 205 (2026-12-04): chart file selection

- 2026-12-04 (the fixer's call): File › Open and File › Import share the latest file selection for a chart.
  Canceling a picker leaves the pending selection in place. A superseded read is discarded even if the
  newest selection fails, and only the newest selection can report a read failure.
## Audit scour fix 203 (2026-12-04): symmetry

- 2026-12-04 (the fixer's call): the symmetry guide's center handle wins a press that is as near a step or row handle,
  and is drawn on top of them. A repeat or wallpaper with a zero spacing has its step or row handle on the center, so
  that handle cannot be pressed from the guide until its spacing is set some other way; a short spacing is reached by
  zooming in. Before, the step took the tie and the center could not be moved.

## Audit scour fix 221 (2026-12-05): forge's story shell

- 2026-12-05 (the fixer's call): a global that follows the app falls back to App only when no explicit option is
  shown and enabled. While one is, its stored choice falls back to the nearest one, as before; App is never a
  candidate for "nearest".
- 2026-12-25 (the ruling's direction, scour fix 1748, replacing this round's call to keep what the last pass left): a
  resolution of the lab's globals whose `shows` never settles from the offered values goes on from the values held
  then, moving one only while it is itself hidden or disabled at the rest, under a cap of its own, so an applied value
  is one the toolbar and menu offer whenever that search finds one (forge.shell.info D28).
- 2026-12-05 (the fixer's call): moving focus to another trial of the same story resets an open issue draft rather
  than carrying it along; the Issues list is kept. The report form asks for a screenshot alone, "Take a screenshot of
  the trial to paste.", on a trial that takes no marks.
- 2026-12-05 (the fixer's call): a report opens GitHub without `noopener`, under which `window.open` answers null
  whether or not the tab opened, and sets the new tab's `opener` to null itself, so a blocked tab can be told apart.
- 2026-12-05 (the fixer's call): Get Info prints a bigint inside an object arg as `"1n"`, and an object JSON cannot
  write (one that holds itself) as `stableStringify` writes it. `enableIf` is not consulted.
- 2026-12-25 (the ruling's direction, scour fix 1748, replacing this round's stored-config call): Get Info walks the
  resolved schema and asks `isRowVisible` of every group and leaf against the trial's config with its unpinned paths
  resolved, the values its controls read and its frame's answers are keyed by; it reads each arg's kind from the
  resolved leaf, and prints an unpinned arg that resolves to nothing as undefined, as the story receives it
  (forge.shell.info D26, D33, D36, D39).
## Audit scour fix 222 (2026-12-05): geom path transforms

- 2026-12-05 (the fixer's call): `spiroToPath` splits a segment into as many cubics as its `tolerance` needs, up to
  1024, and warns when even that many miss it, where it stopped at 16 and returned them silently. A `tolerance` that is
  not positive and finite throws `RangeError`.
- 2026-12-05 (the fixer's call): `transformPath` and `translatePath` give an origin-free path that draws before its
  first `M` an origin where its implicit start (0, 0) lands, even under `autoOrigin: false`, since that start is the
  path's origin and only an origin moves it. Inserting an `M` instead would have added an anchor and shifted corner
  indices.
- 2026-12-05 (the fixer's call): `zigzagPath`, `roughenPath`, and `puckerBloatPath` keep a subpath with no segment (a
  lone `M`) where it was, unmoved, where they dropped it. Zigzag has no normal to push it along; roughen and pucker
  could move it as they move other anchors, but leave it, so the three treat it alike.
- 2026-12-05 (the fixer's call): a closed spiro contour whose last point lands on its first, reached by a curve, is
  written with that point's anchor folded into the first, as `pathToAnchors` reads it back, and its `at` index names
  the first anchor (`at` falls back to the contour's first index there). `spiroContoursOf` accepts that one fall and
  no other; the spiro insert action stops its scan at it.

## Audit scour fix 223 (2026-12-05): tiled layers

- 2026-12-05 (the fixer's call): a tile budget of `tiles: 0` or `ms: 0` pauses bakes: nothing missing is baked, what
  is held still draws, and a tile still wanted owes no frame while paused. Any other `ms` still lets the first bake of
  a frame run however long it takes. Documenting a floor of one tile a frame was the alternative.

## Audit scour fix 225 (2026-12-05): the prefs store

- 2026-12-05 (the fixer's call): a store opened over a `list` or `map` leaf that declares no `item` warns at open
  (`"<path>" is a list with no \`item\``) and stores its value as given, encoding no infinity inside it; writing a
  nonempty one threw. Reading one still needs a validator for its kind. Refusing the schema at open was the
  alternative.
## Audit scour fix 228 (2026-12-05): gantt layout

- 2026-12-05 (the fixer's call): a gantt's section names take at most half the chart's width inside its padding, so the
  timeline always keeps the other half; a name wider than that runs over its section's rows rather than being cut,
  since editing a name in place starts from the text drawn.
- 2026-12-05 (the fixer's call): a gantt task's name that fits neither inside its bar nor beside it on either side is
  drawn right-aligned to the timeline's right edge, over its bar, where it used to hang left of the bar into the section
  names or off the chart. A name wider than the whole timeline is set smaller until it fits the timeline, and written
  whole, as a chart title is (scour fix 1768, plot.gantt D41); it used to start at the left edge and run past the right.

## Audit scour fix 231 (2026-12-05): text runs

- 2026-12-05 (the fixer's call): where flags are left on at the end, `markdownToRuns` reads as text the fewest markers
  whose flags together are the ones left on, taking the last marker of each kind, so `*intro ***bold italic***` keeps
  its bold-italic pair and reads the lone `*` as text. This replaces the 2026-11-21 rule of making the last marker to
  open a flag text and reading again, which broke the later pair and read the input once per marker it made text.
## Audit scour fix 236 (2026-12-05): ItemList cuts

- 2026-12-05 (the fixer's call): in a read-only `ItemList` with `onCutsChange`, each cut stays focusable and keeps its
  `aria-valuenow` range but reads `aria-disabled="true"`, since a separator takes no `aria-readonly`. Dropping it to a
  fixed cut (no tab stop, no value) was the alternative.
## Audit scour fix 234 (2026-12-05): ui's Timeline

- 2026-12-05 (the fixer's call): under right-to-left, a `Timeline` graph lane draws its value labels inside the plot,
  along its left edge, since the plot only hangs outside labels off its physical left and that edge meets the lanes'
  scrollport there, not the label column. Teaching the plot to hang them off its right edge, into the column the lane
  reserves, was the alternative; it needs a new placement on `Plot2D`'s ticks.
## Audit scour fix 244 (2026-12-06): labkit's records

- 2026-12-06 (the fixer's call): a trial's saved undo history whose configs the instrument's migration, defaults, or
  schema throws on is left out with a warning, and the trial opens with nothing to undo. Failing the whole trial as
  unreadable, as a throw on its current config does, was the alternative.
- 2026-12-06 (the fixer's call): `<Persistence>` shows its `fallback` for as long as a failed first read keeps failing,
  never its children on their initial values. Rendering the children read-only meanwhile was the alternative.
- 2026-12-06 (the fixer's call): a record cache whose writing stopped for good drops each later write rather than
  queuing it, and its `flush` and `close` resolve false once one was dropped.
## Audit scour fix 248 (2026-12-06): forge's story shell

- 2026-12-06 (the fixer's call): a story capture draws a mixed checkbox the story leaves to the platform's look as a
  stand-in, a box in the checkbox's accent color (the platform's accent where it sets none) with a short bar across
  it, since no markup asks for the platform's own mixed checkbox. The story's own `:indeterminate` rules still apply,
  but for what the stand-in draws: its box and margins, border, padding, and background (2026-12-27, scour fix 2244).
  A disabled one is gray.
  Leaving it as the plain checked or unchecked box markup would draw was the alternative.
- 2026-12-06 (the fixer's call): an export of a story's marks whose trial swaps to another story while the capture
  waits for the story to paint fails, `the story changed while its capture waited`, rather than capture the old story
  (gone by then) or the new one under the old story's marks.

## Audit scour fix 249 (2026-12-06): quantity's instants

- 2026-12-06 (the fixer's call): an `instant` display reading text with no year, month or day (a time-only `14:32`)
  takes the missing fields from its `origin` in its `timeZone`, so its own text reads back; a two-digit year reads as
  the year ending in those digits nearest the current one. A locale whose calendar is not the Gregorian (`th-TH`'s
  Buddhist) reads only ISO text, and its own form is NaN. (Replaced by the 2026-12-25 entry below.)
- 2026-12-25 (the fixer's call, scour fix 1741): localized `instant` text reads in the calendar its display writes.
  A field it does not show comes from the origin's date in that calendar, as in the Gregorian: the origin's year, its
  month's place in the year, its day of the month (clamped to the month). A two-digit year is the year ending in those
  digits nearest the calendar's current one. A year shown only by its place in a 60-year cycle (Chinese, Korean) is
  taken from the origin forward, then back, within the years a yearless text is looked for in, and is NaN outside
  them. Reading every year as far as Intl counts was the alternative, at a cost of one search per cycle.
- 2026-12-23 (the fixer's call, scour fix 1376): localized `instant` text reads as an instant its display writes with
  every field the text shows, and is NaN where none is: a time the zone skips, a weekday or zone name the date does not
  have, hour 25. A date field the display never shows comes from the origin, a missing day clamped to the shown month
  (`February 2026` from an origin on the 31st is February 28). Where that date disagrees with the rest, the nearest later
  one that agrees is taken, then the nearest earlier: `Tuesday` alone is the first Tuesday on or after the origin.
- 2026-12-23 (the fixer's call, scour fix 1376): a narrow month or lone narrow weekday that several share (`J 2026`)
  is NaN unless the rest of the text settles it, so a display writing only that cannot be edited in place. Taking the
  one nearest the origin was the alternative.
- 2026-12-23 (the fixer's call, scour fix 1376): a repeated hour with no zone name shown keeps the instant it already
  read as, the first in New York and the second in Berlin. A date alone starts at its first instant.
## Audit scour fix 253 (2026-12-06): geom's snapping and port curves

- 2026-12-06 (the fixer's call): `portCurvePoints` throws a `RangeError` for `samples` that is not a non-negative safe
  integer, through its 2D and 3D wrappers too. An infinite count looped forever, and a fractional one stopped short of
  the far end. Rounding the count was the alternative.
- 2026-12-06 (the fixer's call): `resolveSnap`'s `members` keeps a required member the others imply when it is the only
  required one, so the smallest-set rule of 2026-10-19 gives way to the rule that the result includes a required
  candidate. Ranking the combinations without pruning first was the alternative.

## Audit scour fix 254 (2026-12-06): ResizeHandle, RecentColors, and Ruler

- 2026-12-06 (the fixer's call): a `ResizeHandle` press released, or a drag returned, at its press point leaves the pane
  at the size it had, off the `step` grid or not, rather than snapping it onto the grid. Bounds still clamp it.
- 2026-12-06 (the fixer's call): an infinite recent-colors `limit`, either sign, reads as the default 12, as a NaN does,
  rather than throwing; a store with no bound was what `Infinity` gave before.
## Audit scour fix 259 (2026-12-06): storage

- 2026-12-06 (the fixer's call): a record cache's `close` sends a write made, or a flush asked for, while its own
  flush is on its way, flushing again until nothing is queued or on its way, and resolves once all of it has landed.
  Leaving such a write unsent and resolving `close` false was the alternative.
## Audit scour fix 270 (2026-12-06): draw's recording replay

- 2026-12-06 (the fixer's call): draw puts back the drawing, the view, and the tool from before Play once a replay
  ends, finished or stopped, so playing a recording no longer loses an unsaved drawing. Since 2026-12-24 (the ruling's
  direction) it puts back the undo stack too (apps.draw.src.replay D40). Preferences › Input recording › When a replay ends › Keep the replay's drawing leaves the replay's result
  open, as before. A confirmation before Play was the alternative. `RecordingHost.restore` may return the put-back.
- 2026-12-06 (the fixer's call): a recording that began under a tool this build lacks plays under the tool now
  active, with a console warning, rather than being refused.
## Audit scour fix 284 (2026-12-06): Button

- 2026-12-06 (the fixer's call): a pressed `link` Button stays inline text in its accent and shows its held state as
  a 2px underline, the thickness a hovered link already takes, rather than the boxed pressed surface and bevel.
  A different color or weight for a held link was the alternative.
## Audit scour fix 285 (2026-12-06): Slider's hooks

- 2026-12-06 (the fixer's call): without `regionDrag`, a press on a control a `Slider` region drew (a button, a link,
  any `CONTROL_SELECTOR` match) is left to that control, and a press elsewhere on the region is still a track press.
  Refusing every region press as a track press was the alternative, and would leave a one-thumb slider whose regions
  only paint a fill with no track click at all.

## Audit scour fix 287 (2026-12-06): forge's component graph and history

- 2026-12-06 (the fixer's call): forge follows a name destructured off a namespace import (`const { Button } = ui`)
  to `ui`'s `Button` only from a `const`. From a `let` or `var`, which a later assignment may rebind, the name is the
  file's own binding, so a never-reassigned `let` loses the link too. Following a `let` unless the file assigns it was
  the alternative.

## Audit scour fix 291 (2026-12-06): preference form selection

- 2026-12-06 (the fixer's call): a press in a `PrefsForm` picks a row only with the primary button and never as a
  context press, so a right-click, and a Mac's Ctrl-click, leave the selection as it stands for the menu to act on.
  A Mac's Ctrl-click had been a plain pick since 2026-11-14, which collapsed a multiple selection under the menu.
## Audit scour fix 292 (2026-12-06): DataGrid and CommandPalette

- 2026-12-06 (the fixer's call): without `rowExpandable`, a `DataGrid` row offers its disclosure only when
  `renderDetail` draws something for it, so the grid renders every row's detail to find out; `rowExpandable` given,
  it is trusted and detail stays rendered only when open. Keeping every row expandable and drawing the disclosure
  as having nothing to show was the alternative.
- 2026-12-06 (the fixer's call): while a column sorts a reorderable `DataGrid`, its drag handles refuse moves, held
  with the reason "Clear the sort to reorder rows", since the sort state is the grid's own and a moved row would draw
  back in its sorted place. Clearing the sort when a drag starts, or reporting the target in input order, were the
  alternatives.
- 2026-12-06 (the fixer's call): an open `CommandPalette` reads the registry again whenever it changes, so an action
  registered after the palette opened (by the same mount, say) appears and one unregistered drops out, along with every
  row's `enabled` state; a registry that does not change leaves the list as read on opening. Checking only at selection
  whether the chosen action still exists was the alternative, and would have left the mount's own actions missing.

## Audit scour fix 295 (2026-12-06): preference conditions

- 2026-12-06 (the fixer's call): a condition reads a value shaped like a split one (`{ $by, $in }`) as split where its
  leaf declares `scopes`, or where the leaf's own values are never plain objects (a number, a string, an enum), and
  then by each stored scope's own selector, declared or not, as the store does. An `object`, `map`, `union`, or
  app-defined leaf without `scopes` reads it as the value it holds. The store still reads such a value as split, so
  the two disagree on that shape until this is ruled. Reading every such shape as split was the alternative.
## Audit scour fix 299 (2026-12-06): forge's vite plugin

- 2026-12-06 (the fixer's call): forge's API panel takes no TypeDoc comments from an `Omit` or `Pick` whose keys it
  cannot read (a `keyof` of a type outside the project, a generic `K`), so those props show their own reader's rows
  without descriptions. It reads `keyof` of a project interface, class, or object type. Taking the whole source type,
  as before, was the alternative, and laid a dropped prop's docs on a same-named prop of the component's own.

## Audit scour fix 307 (2026-12-06): animator's composites and rig

- 2026-12-06 (the fixer's call): a stagger item or loop pass whose factory returns an animation whose id its animator
  never issued throws, naming the item or pass, and ends the composite as a throwing factory does. The ruling asked for
  a set of the handle objects the animator issues; that would refuse a wrapper of the animator's own handle, such as
  core's rewinding pose spring that `staggerSpringPose({ rewind: true })` returns. Since scour fix 473 (2026-12-09)
  each animator issues ids from blocks of its own, so another animator's id never matches one this animator issued.
- 2026-12-06 (the fixer's call): `solveIk` throws a `RangeError` on an `iterations` that is not a whole number, as it
  does on a negative one. Taking the floor, so `0.5` runs no sweep, was the alternative.

## Audit scour fix 320 (2026-12-06): ui's DOM focus scope

- 2026-12-06 (the fixer's call): `createDomFocusScope` leaves an SVG element with a `tabindex` out of its tab order,
  as its `FocusScope<HTMLElement>` type says its targets are HTML elements, so `focused`, `moveFocus`, and
  `subscribeFocus` agree. Widening the targets to `HTMLElement | SVGElement` was the alternative, and would change
  the type every caller reads.
## Audit scour fix 318 (2026-12-06): quantity's units

- 2026-12-06 (the fixer's call): a tone ramp placed `over` a range with an infinite end places a finite value at the
  finite end (`rarityTones([-Infinity, 100])` tones 50 legendary, `[0, Infinity]` tones it common), and halfway when
  both ends are infinite; an infinite end itself is 0 or 1. Leaving a finite value untoned was the alternative.
- 2026-12-06 (the fixer's call): `spinKey` brings a value already past a bound back to that bound first, for an arrow
  or page key heading back toward the range, endless bound or not, as a native spin button does: ArrowDown from 10.5
  under a `max` of 10 is 10, where it was 9.5. A step from one far past the bound already landed there.
## Audit scour fix 323 (2026-12-06): renderer's retained surfaces and baked tiles

- 2026-12-06 (the fixer's call): `tiles.bake` and `tiles.begin` throw a `RangeError` for a tile side past the device's
  `MAX_TEXTURE_SIZE`, where GL only logged the failed allocation and handed back a tile with no image. Returning null,
  as for a lost context, was the alternative, and would read as a loss to a caller that starts over on one.
## Audit scour fix 332 (2026-12-07): ui's transport, zoom control, and tooltips

- 2026-12-07 (the fixer's call): `AnimatedTransport`'s Play on an endless timeline played backward from 0 resumes it
  where it stands and seeks nothing, so it stays stopped and the button stays Play. Disabling the play button there
  was the alternative, and `Transport` has no way to disable one control alone.
- 2026-12-07 (the fixer's call): a slider arrow key on a value past its outermost stop leaves it where it is
  (`stepStops`), rather than stepping it back to that stop; `ZoomControl` also puts stops at its range's ends, so its
  arrows go on to them.

## Audit scour fix 330 (2026-12-07): svg's SMIL import

- 2026-12-07 (the fixer's call): a SMIL or CSS `stroke-dasharray` animation between patterns of different lengths
  interpolates, each pattern repeated out to the least common multiple of their lengths (as CSS interpolates the
  property), where it used to step. Patterns whose multiple passes 1024 entries keep their lengths and step.
- 2026-12-07 (the fixer's call): a morphing arc's flag partway between 0 and 1 is written 1, set wherever either end
  sets it, as Chromium blends one; it is 0 only where both ends are 0 or the morph is at an end that has 0.
- 2026-12-07 (the fixer's call): a SMIL `min` past an animation's active duration is warned of and left out, rather
  than holding the value through the extension as SMIL does; `max` caps the active duration.
- 2026-12-07 (the fixer's call): a `<use>` copy takes animated paint from an element inside the referenced subtree that
  is animated itself, as it takes it from the `<use>` and its ancestors, so animating the referenced element's `fill`
  recolors every copy that does not set its own.
## Audit scour fix 331 (2026-12-07): ui's overlays

- 2026-12-07 (the fixer's call): `OverlayPortalProvider` sets React Aria's portal container as well as weasel's, so a
  bare `Popover` under it portals into the nearer of it and an enclosing overlay, as overlays that call
  `useOverlayPortal` do. React Aria's own overlays below one now portal into its container too, where they went to
  the body. Telling which of two different contexts is nearer, without making them one, was the alternative.
## Audit scour fix 334 (2026-12-07): geom's corners, drape, and curvature combs

- 2026-12-07 (the fixer's call): geom's `measureAnchorPath` throws a `RangeError` for a `samples` count that is not a
  finite number. `NaN` measured every curve as length zero and `Infinity` failed allocating; falling back to the
  default count was the alternative.
- 2026-12-07 (the fixer's call): `curvatureComb` and `combTeeth` throw a `RangeError` for a `samplesPerSegment` that is
  not a finite number, as `measureAnchorPath` does for its `samples`. `Infinity` stood teeth until memory ran out, and
  `NaN` gave none.
- 2026-12-07 (the fixer's call): geom's `withCorner` throws a `RangeError` for an index that numbers none of the
  path's anchors: not a whole number, negative, or past the last. `Infinity` padded the corner list until memory ran
  out, and a finite index past the end stored a spec no anchor reads. Returning the path unchanged was the
  alternative.
## Audit scour fix 343 (2026-12-07): path-tools' constraints, anchor commands, bridge, and comb

- 2026-12-07 (the fixer's call): Bridge Anchors is unavailable above a tension of 0 on a node drawn through a path
  representation, such as a spiro, which rebuilds its curve from the anchors and keeps no handle the bridge adds; at
  0 it joins with a straight segment as before. Carrying the tension into the representation's own form was the
  alternative. Since scour fix 1710 (2026-12-24) it is refused only where the bridge would add a handle, read as the
  join at its tension differing from the same join at 0: ends that meet merge with none, at any tension.
## Audit scour fix 1710 (2026-12-24): path-tools' pen and constraints

- 2026-12-24 (the ruling's direction, scour fix 1710): `EditPathEffectParams` is a union discriminated by `kind`: a
  call naming a kind takes that kind's settings only, so `{ kind: 'repeatAlong', steps: 8 }` no longer typechecks; a
  call naming none keeps every kind's settings together, for a mixed selection. Keeping one intersection with an
  independent `kind` was the alternative (`path-tools.constraints` D25).
- 2026-12-24 (the ruling's direction, scour fix 1710): `ConstrainAnchorsParams` is a type alias for a union in which
  only `{ kind: 'length' }` takes a `length`, so `{ kind: 'horizontal', length: 40 }` no longer typechecks, and the
  type can no longer be extended as an interface. Keeping `length` optional on every kind was the alternative
  (`path-tools.constraints` D30).
- 2026-12-24 (the ruling's direction, scour fix 1710): `PathEditMarksCtx.drawnPath` is the stroke the node paints,
  beside `path`, what path edit edits; they differ only for a node shown through a representation such as a spiro, and
  the field is worked out only when read. The curvature comb reads it; anchor-indexed marks stay on `path`. A spiro
  case in the comb was the alternative (`path-tools.constraints` D34).
- 2026-12-24 (the fixer's call, scour fix 1710): broken constraint links draw as their entry's `overlay` in every view,
  and core gained `CanvasExtensionApi.canvasKey` with `canvasKeyFrom(data)` so one overlay installed in several canvases
  finds each canvas's scene; a link is skipped in a view that does not paint every node it ties. Letting a registered
  layer opt into view passes was the alternative (`path-tools.constraints` D26).

## Audit scour fix 347 (2026-12-07): symmetry

- 2026-12-07 (the fixer's call): where a wallpaper's row handle sits on its step handle, a press takes the row, and
  the row is drawn on top. Dragging the step keeps the row on it, since the row angle is measured from the step, so
  only the row can pull a collapsed lattice open; the step is grabbable again once it has. Before, the step took
  the tie.
- 2026-12-07 (the fixer's call): baking a scrolled symmetry group stores its originals and copies where they showed,
  the scroll folded into their stored poses, rather than carrying the scroll offset onto the replacement group as
  D30's ruling directed: the replacement derives its pose from its children, so it is no frame and a scroll offset on
  it moves nothing (`definesFrame`).
## Audit scour fix 357 (2026-12-07): ui's inline markdown, foundations, history list, and icons

- 2026-12-07 (the fixer's call): An `InlineMarkdown` mark closes after punctuation only where a space, the line's end,
  or more punctuation running to one follows, so the second star of `*.ts;*.js` or `src/*.ts` stays part of its glob.
  `*"this"*s` is therefore literal; a code span or `<kbd>` span before the close counts as no punctuation.
  CommonMark's flanking rule, which closes there, was the alternative.
- 2026-12-07 (the fixer's call): An `InlineMarkdown` link label holds balanced pairs of brackets, but not a link, so
  `[a [b](/x) c](/y)` reads as text around the inner link, as CommonMark reads it. Before, the label ended at the
  first `]` and that line read as a link labeled `a [b`.
- 2026-12-07 (the fixer's call): `HistoryList` scrolls its current row back into view whenever its box or its list
  changes size, even when the user had scrolled away from it; and treats entries replaced by others with the same ids
  as the same list, revealing nothing unless the geometry moves. Revealing on every new `entries` array, which a host
  that builds one per render would turn into a snap back on each render, was the alternative.
## Audit scour fix 380 (2026-12-07): registry

- 2026-12-07 (the fixer's call): a reflectable's `push` throws a `RangeError` for a `NaN` rank, which no rank orders
  against, so a rank computed from bad input cannot put a lower tier live over a higher one. Reading `NaN` as the
  default rank of 0 was the alternative.

## Audit scour fix 393 (2026-12-08): labkit's config nodes

- 2026-12-08 (the fixer's call): an instrument's `ctx.over.read(path)` gives an encoded setting in its stored form,
  the one `ctx.over.set` takes and the trial's writes compare against, and its doc now says so, rather than the
  decoded value its control shows (`prefDecodedValue` reads that). Decoding in `read` was the alternative, which
  would leave `read` and `set` speaking different values.
- 2026-12-08 (the fixer's call): `f.union` throws on a variant declaring a field named for its tag, rather than
  letting the variant's field and the tag's string disagree over one key. Letting the tag overwrite the field's
  schema was the alternative.
- 2026-12-08 (the fixer's call): a boolean or enum that can go auto (`prefCanAuto`) does not fit a heading
  (`prefFitsHeading`), in `PrefsForm`, `PanelCells`, and labkit's `ControlPanel` alike, and stays a row whose label
  carries its Auto toggle. Drawing an Auto toggle beside the lifted control was the alternative.
- 2026-12-08 (the fixer's call): `f.curve().range()` throws on equal ends, and `f.number().step()` and
  `f.curve().step()` on a step that is not a finite number above 0, rather than drawing a flat curve or snapping
  to `NaN`.
## Audit scour fix 395 (2026-12-08): guides' layout strategies

- 2026-12-08 (the fixer's call): `rowSlots`, `gridSlots`, and `ringSlots` give a count that is not finite no slots, so
  `slots` refuses every child, as `gridSlots` already does for columns that are not finite. An infinite count looped
  until the array failed. Throwing a `RangeError` was the alternative; an arrangement runs on every drag frame.
- 2026-12-08 (the fixer's call): `ringSlots` holds each radius at zero once its `inset` would pull that axis past the
  container's center, so a ring inset 30 in a container 20 high lays its slots along the horizontal center line.
  Declining the arrangement, which would make `slots` refuse every child, was the alternative.
- 2026-12-08 (the fixer's call): `createPerContainerStrategy` throws a `RangeError` for a `max` that is `NaN` or
  negative, as `createTraceRing` does for its limit, and keeps every container's strategy for `Infinity`. A `NaN` max
  never evicted. Falling back to the default 256 was the alternative.
## Audit scour fix 396 (2026-12-08): the HUD

- 2026-12-08 (the fixer's call): the HUD tells one gesture from another by the affordance object the dispatcher hands
  every event of a gesture (`createOpenPresses` keys each press by it), since a HUD widget event carries no pointer. A
  pointer id threaded through the dispatcher's action params was the alternative.
- 2026-12-08 (the fixer's call): a HUD widget hidden while pressed hears `cancel` when the click or drag ends, not
  `up`, and nothing more from the pointer meanwhile; the HUD's bindings stop claiming a hidden widget's gestures.
  Delivering nothing at all, which would leave a press-lit widget lit when it shows again, was the alternative.
- 2026-12-08 (the fixer's call): HUD focus moving to another widget mid-composition clears the first edit's preedit and
  drops the rest of that composition, committing it nowhere. Committing it into the first edit, no longer focused, was
  the alternative.

## Audit scour fix 406 (2026-12-08): path-tools' path-edit host, Knead, and handle snapping

- 2026-12-08 (the fixer's call): handle snapping counts its angle steps from 0 up to one whole turn, so with a step
  that does not divide 360° (70°) the directions offered are 0°, 70°, …, 280°, whichever sign `atan2` gives the
  handle. Counting from 0 both ways, which offers every multiple of the steps' common divisor with 360°, was the
  alternative.

## Audit scour fix 415 (2026-12-08): path-tools' outlines, path commands, Knead, and path effects

- 2026-12-08 (the fixer's call): a path effect's count read from action params (a tween's `steps`, a repeat's
  `count`, Roughen's `detail`, Zigzag's `ridges`) is held within its form's bounds, so `steps: 1e7` makes a tween of
  200. A document that stores a larger count is read as stored (a tween's steps capped at 4096 by the core). Clamping
  only below, as before, was the alternative.

## Audit scour fix 421 (2026-12-08): SwatchStrip

- 2026-12-08 (the fixer's call): a swatch label's opacity rounds to a whole percent held between 1% and 99% for a color
  neither opaque nor clear, so `#ee6c4dfe` reads `99% opacity` and `#ee6c4d01` reads `1% opacity`. A decimal place
  near the ends was the alternative.
- 2026-12-08 (the fixer's call): `SwatchStrip` marks the first swatch exactly its `value`, channel for channel, and
  only failing one the first that matches at eight bits a channel, so `rgb(255 0 0 / 50%)` still marks `#ff000080`.
  Matching exactly or not at all was the alternative.
- 2026-12-08 (the fixer's call): an uncontrolled `SwatchStrip` keeps the palette id it was given or last picked while
  that palette is not on offer, showing the first meanwhile, and shows it again once it returns, so a `defaultPalette`
  naming a palette that loads later shows when it does. Left as is; adopting the fallback as the choice was the
  alternative.
- 2026-12-08 (the fixer's call): `STANDARD_PALETTE`'s Green is the RGB primary `#00ff00` and its Orange `#ff8800`,
  not CSS's `green` and `orange`, which `BASIC_PALETTE` offers. A label names the color for a listener, not a CSS
  keyword. Left as is.
## Audit scour fix 418 (2026-12-08): Badge

- 2026-12-08 (the fixer's call): a solid `Badge` flips its label from white to near-black ink at OKLab L 0.58, where
  the two inks tie in contrast on a neutral fill, so a fill of L 0.64 takes near-black (5.6:1) rather than white
  (3.4:1). Some mid fills that kept white for its look, such as a danger fill in that range, turn dark. Keeping the
  flip at 0.65 for that look was the alternative.

## Audit scour fix 423 (2026-12-09): ui.components.part7

- 2026-12-09 (question, not fixed): should `QuantityText`'s `mute` also hide its visible text from screen readers, or
  only drop the spoken copy? Three tests pin today's behavior (only the spoken copy goes); the fixer's change
  (e225c235f4) was reverted in c4c7a1b4e2 before landing. D2 stays open.
- 2026-12-09 (question, not fixed): a drag handle advertises Alt+Arrow without knowing whether an ancestor handles it.
  A real fix needs a new prop, a published type change. D13 stays open.

## Audit scour fix 431 (2026-12-09): ui.components.Badge.effects_2

- 2026-12-09 (question, not fixed): D7, `BadgeEffectSpec` lets any `type` carry any `params`. The fix is a union that
  pairs each `type` with its own `params`, a change to a type `@weasel-js/ui` publishes. D7 stays open.
## Audit scour fix 429 (2026-12-09): Slider readouts

- 2026-12-09 (the fixer's call): a straight `Slider`'s below-thumb readouts take no presses, as its curved ones already
  did, so a press inside the track's slop over a readout reaches the track. A control drawn by `renderReadout` there
  no longer takes clicks; leaving readouts pressable and moving them past the slop was the alternative.

## Audit scour fix 433 (2026-12-09): labkit's annotation calibration

- 2026-12-09 (the fixer's call): the calibration picture's text exercise passes a label whose origin is within 2 px
  of the dot on any side. Requiring the origin inside the guide box too, which failed a label 1 px left of the dot
  and passed one 1 px right of it, was the alternative.
## Audit scour fix 436 (2026-12-09): editor.shell

- 2026-12-09 (the fixer's call): `openSessionRecords` resolves `undefined`, leaving the session where it was, when a
  newer session in `fallback` fails to move in, so the app opens that newer one from `fallback` rather than the older
  one `storage` still holds. Opening the older one with a warning was the alternative.
- 2026-12-23 (the fixer's call, scour fix 1366): `openSessionRecords` also resolves `undefined` when the newer scene
  moved but a dependent did not land, or a dependent in `fallback` could not be read. The app then opens the complete
  session in `fallback`, and the next open finishes the move. Opening `storage` without the undo stack was the alternative.
- 2026-12-23 (the fixer's call, scour fix 1366): the same scene in `storage` and `fallback`, with a dependent missing
  from `storage`, counts as an unfinished move; so does one whose missing dependent cannot be read from `fallback`,
  which leaves the session there. A dependent `storage` already holds is kept over the one in `fallback`.
- 2026-12-23 (the fixer's call, scour fix 1366): `openSessionRecords` reads every `fallback` key again before clearing
  and leaves all of them when any changed. A write landing between that read and the delete can still be lost; closing
  that needs a conditional delete on `StorageAdapter`.

## Audit scour fix 439 (2026-12-09): SceneCanvas hooks, presets, props, and providers

- 2026-12-09 (the fixer's call): a partial `actions` entry with no action to merge onto warns once the actions
  registry has gone 500 ms with no change and the id still unregistered, rather than one microtask after the
  resolver's effect. A grace tied to the canvas handle's `ready` was the alternative.
- 2026-12-09 (the fixer's call): a preset whose `build` offers a tool id and whose own `tools` lists a different tool
  of that id throws, naming the preset and telling it to give the id once. Letting the `build`'s tool win was the
  alternative.
- 2026-12-09 (the fixer's call): where a preset's `includes` and `refines` ask for opposite orders, as for a preset
  that includes one it refines, `refines` wins and the include is placed after its includer. A refinement that the
  placement still cannot honor, reached through an include its preset does not refine, throws. Throwing for every
  contradiction was the alternative; the shipped `resize` and `rotate` presets refine `selection`, which their
  included `selectionChrome` includes.
## Audit scour fix 448 (2026-12-09): apps.draw group, open questions

- `apps.draw.src.dev.toolkit` D15: `ResolutionView` (`packages/devtools/src/toolkit/`) builds its own tool map, so
  preset contributions are missing. Resolving through the canvas needs the canvas to publish its resolver: on the
  SceneCanvas handle, or as a dep?
- `apps.draw.src.document` D2 (`packages/font/src/machineFonts.ts`): no width probe tells a real Helvetica from
  Chromium's metric-compatible Arial alias. An alias table, keep one of two families that draw identically, or check
  `queryLocalFonts` once permitted?
## Audit scour fix 452 (2026-12-09): the theme editor

- 2026-12-09 (the fixer's call): the palette lab's preset Save reads Replace, with a note saying it overwrites, once
  the typed name matches a saved custom preset. A confirm dialog, or undo for the preset list, was the alternative.
## Audit scour fix 465 (2026-12-09): scene history and serialization, open questions

- `core.core.scene.history` D18 (`packages/core/src/core/scene/inheritedPaint.ts`): `ResolvedPaintFields<T>` is
  published. Should it widen `fill` and `stroke` to admit `PaintedFill | null` and `DrawnStroke | null` where `T` admits
  `'inherit'`, a change to a public type, or stay as it is? Left unfixed (round 408's open question too).
- `core.core.scene.history` D9: while a journal is open, `canUndo` and `canRedo` answer from the journal, but
  `undoDepth`, `redoDepth`, `entries` and `historyIndex` from the scene's own stack. Which side should move? Moving the
  counts breaks the devtools session's `index`/`total`; moving `canUndo` breaks the tests that keep the scene's stack
  untouched. Tried and backed out in the fix (de2c4b9658); round 408's open question too.

## Audit scour fix 475 (2026-12-09): core's canvas

- 2026-12-09 (the fixer's call): `checkPixelRenderRect`, and so `renderSceneToPixels` and a headless render request, refuse
  an output side past 2^31 - 1 pixels, the most a canvas's `width` and `height` take, and nothing smaller. A browser's
  own canvas limits are lower and vary, so a render under this cap can still fail there.
- 2026-12-09 (the fixer's call): `regionAround` cuts a region larger than its target down to the target, so a loupe
  over a pane narrower than its sample reads fewer pixels and stretches them, rather than reading the next pane's.
## Audit scour fix 485 (2026-12-09): pages

- 2026-12-09 (the fixer's call): deleting a paged scene's last page keeps the page run, so the scene stays paged with
  no page; what is added meanwhile sits at the top of the tree, and the next page edit that gives the run a page puts it
  on the pages, as a new run does (`setPages`). Unpaging the scene with its last page was the alternative.
## Audit scour fix 473 (2026-12-09): animator's engine

- 2026-12-09 (the fixer's call): an empty array has no axes, as an empty object already had none, so `createTarget`,
  `spring`, `decay`, and a numeric `tween` refuse `[]` as they refuse `{}`, and a sampled track of `[]` keys needs an
  `interpolate` between keys, as one of `{}` keys does. Moving a value of no axes on a voice of none was the
  alternative.
## Audit scour fix 473 (2026-12-09): animator's engine, open questions

- `animator.engine.codec` D5 (`packages/animator/src/engine/codecVoice.ts`): a spring that interrupts under a key takes
  the velocity blits' `mix.velocity` reads, which blits gives per second of voice time, unscaled by the voice's rate,
  for every voice: a paused, sped-up, or backward tween or path lends its 1× forward speed. Should blits read velocity
  per second of mix time (times the voice's rate), or should the animator scale what it carries? Left unfixed; the
  codec's own `own(id).velocity` for a path is read by nothing.
## Audit scour fix 505 (2026-12-09): labkit's control panel

- 2026-12-09 (the fixer's call): a `ControlPanel` folds the whole panel when `collapsed` holds the root key `''`,
  without `collapsible`, but not for `onCollapse` or section keys alone, so a lab remembering only its sections gets
  no panel twisty. Letting any controlled fold prop imply it, as `useCollapse` does, was the alternative.
- 2026-12-09 (the fixer's call): a leaf lifted into a heading by `.heading()` shows its `changed` mark as an accent
  dot before its control and its error as an alert beside it. Keeping such a leaf a row while it has an error was
  the alternative.
## Audit scour fix 535 (2026-12-09): DataGrid, CycleButton, ControlSize, and Dialog

- 2026-12-09 (the fixer's call): a `DataGrid` sorts only by a sortable column, so a `defaultSort` naming a
  `sortable: false` column sorts nothing and its header shows no arrow or `aria-sort`. Honoring such a `defaultSort` as
  a fixed order the user cannot clear was the alternative.
- 2026-12-09 (the fixer's call): a `DataGrid` column's `className` stays on its header cell as well as its body cells,
  and its documentation now says so: devtools' tables size and align whole columns by it. Dropping it from the header
  and adding a header class of its own, a change to a published type, was the alternative.
- 2026-12-09 (question, not fixed): `Dialog`'s `title` documentation promised a custom header passed as children, which
  has no render path: children always scroll in the body. The documentation now says so (ui.components.part3 D35). Should
  `Dialog` take a `header` slot, a change to a published type, that replaces the default header and keeps the close
  button beside it?
- 2026-12-09 (question, not fixed): `DialogProps` takes no `aria-describedby` or `aria-labelledby`, so an `alertdialog`
  cannot point its description at a paragraph by id; a `<Text slot="description">` in its body is the only way, and
  only outside `inline`. Adding them, passed to the element with the dialog role, is a change to a published type
  (ui.components.part3 D37).

## Audit scour fix 584 (2026-12-09): ten apps.* areas, open questions

- 2026-12-09 (question, not fixed): `apps.draw.src.dev.toolkit` D15, now in
  `packages/devtools/src/toolkit/ResolutionView.tsx` (8a83adc85e): `entriesById: new Map(tools.map(...))` misses preset
  contributions and keeps the registry entry over the ambient one. The ruling ("resolve through the canvas's own
  resolver") needs a public surface that hands out the live dispatcher's `resolveAll` with the canvas's context:
  a `SceneCanvasApi` method, a `ToolsApi` member, or a devtools channel? (Same as 448's open question.)
- 2026-12-09 (question, not fixed): `apps.draw.src.document` D2, `isInstalled` now in
  `packages/font/src/machineFonts.ts`: Arial is metric-compatible with Helvetica and an alias draws identical pixels,
  so no synchronous probe tells them apart. An async check (a `local()` `FontFace` load, making `registerAvailableFonts`
  async, a published signature change), or a per-platform alias table (Windows maps Helvetica to Arial)? (Same as 448's
  open question.)

## Audit scour fix 598 (2026-12-09): devtools' handshake

- 2026-12-09 (the fixer's call): devtools' client gives up a handshake after a fixed 5 seconds with no `sup`, kept
  private rather than an option on a published type (devtools D23, 7febcde7ad).
## Audit scour fix 587 (2026-12-09): soft-mode discard on a capped history

- 2026-12-09 (the fixer's call): discarding a soft mode with `journalSoftModes` off, after a `historyLimit` history
  evicted some of the mode's edits, takes those back with one new undo entry labeled `Discard`, so the document returns
  to where it stood at entry though the history cannot. Keeping them applied and reporting a partial discard was the
  alternative. Since 2026-12-23 edits a `clear()` dropped from the history are taken back the same way.
## Audit scour fix 594 (2026-12-09): Menu, Tree, and open questions

- 2026-12-09 (the fixer's call): a `Tree`'s `onRowKeyDown` is not called for a key on a disabled row, or on any row of
  a disabled tree, since what a consumer binds there (a rename, a delete) acts on the row as an activation would.
  Calling it and leaving the consumer to check `disabled` itself, as `LayerList` does for a held tree, was the
  alternative (ui.components.Tree D1).
- 2026-12-09 (question, not fixed): should a drag begun in a `Tree` and let go off the tree's box land nowhere, as a
  drop from outside does (`useOutsideDrop`)? Today it snaps to the nearest row and moves. Refusing it also refuses a
  drop in the empty space below the last row, a common way to move a row to the end, and every jsdom drag test that
  leaves the tree's box unmeasured (`LayerList`'s, `prefs-editor`'s) would need one (ui.components.Tree D4).

## Audit scour fix 610 (2026-12-09): diagram edges and layout, open questions

- 2026-12-09 (question, not fixed): `diagram.effect.runner` D3: `runPipeline`'s documentation says a throwing `show` or
  `preview` sets its stage's error and withholds its outputs from the stages after it, so a run's results depend on
  whether `previews` is on. Should valid outputs flow downstream even when their preview fails, reversing that
  documented contract?
- 2026-12-09 (question, not fixed): `diagram.layered.placement` D1: chains can cross an unheld pin's real box. Should
  unheld pins become obstacles during ordering and placement, or should other chains be rerouted around a pin's box
  afterward? Dropping the waypoints of chains that cross a pin would not guarantee clearance.

## Audit scour fix 617 (2026-12-09): diagram's sequence authoring and themes

- 2026-12-09 (the fixer's call): `addBox` taking members out of the middle of another box gathers them just past
  that box's last member, so the box they left keeps its remaining members side by side; splitting the old box, or
  refusing the new one, were the alternatives (diagram.sequence.authoring D1).
- 2026-12-23 (the fixer's call): a connector's `ownLine` lists the end markers and trim its data's `colors` set, `null`
  included, and applying a theme leaves those. Ends with no recorded owner, a diagram type's or an older document's,
  move to the new theme's only where they still match the theme it was in (`diagram.theme~b2` D6).
## Audit scour fix 624 (2026-12-09): DOT, draw-style XML, and Mermaid formats

- 2026-12-09 (the fixer's call): DOT export writes a page's name as the root `label`, which Graphviz draws as a title,
  as well as the graph id, so a graph named only by its id gains a drawn title on export. A name across lines stays
  the id alone, with a warning (diagram-formats.dot D6, b8c2adef04).
- 2026-12-09 (the fixer's call): draw-style XML cells sharing an id read as separate cells, the later ones renamed
  `<id>-<n>`, and a parent, source, or target naming the shared id resolves to the last such cell before the referrer,
  else the first, as mxGraph's decoder resolves it (diagram-formats.drawXml D1, 443ea14a00).
- 2026-12-09 (the fixer's call): Mermaid architecture export warns when it trims spaces off a title line, rather than
  keeping them as no-break spaces, which would read back as different characters (diagram-formats.mermaid.architecture
  D1, 393d3adf07).
- 2026-12-09 (the fixer's call): Mermaid mind map export warns when it drops a plain node's id the reader would not
  give again, rather than writing the node in square brackets to keep it, so a page from another kind warns on export
  (diagram-formats.mermaid.charts D3, 1868115329).
- 2026-12-09 (the fixer's call): a Mermaid radar curve naming one axis twice throws, naming the line
  (diagram-formats.mermaid.charts D2, 144a5924dc).
- 2026-12-09 (question, not fixed): `diagram-formats.dot` D1: a neato node with `pos` and no `width` is placed from a
  top-left worked out from the default 54×36 size, and the diagram grows the box from that corner to fit its label, so
  the node sits right of and below its `pos`. Centering it needs either the drawn size at import (a measure in
  `readDot`, which takes none) or a center anchor on `DataNode`, a published type. Which should it be?
## Audit scour fix 630 (2026-12-09): editing's actions, chrome, and selection

- 2026-12-09 (the fixer's call): distributing by gaps leaves every box where it is when the boxes overlap so much that
  the shared gap would carry one box past the next, rather than reordering them, after which each repeat moved a
  different box. Spacing them by left edges instead was the alternative (editing.actions D26).
- 2026-12-09 (question, not fixed): `editing.booleans` D2: `createActivePaints`' `initial` (and `defaults`) paints are
  only what the swatch reads while the shared tool options hold no `fill` or `stroke`; the shape tools read those
  options and fall back to their own default (`DEFAULT_SHAPE_PAINT`), so the first shape can disagree with the swatch.
  Should the active paints write their starting paints into the shared options when it is made, which in draw writes a
  persisted pref at startup, or should the shape tools read the active paints? draw lines them up today by giving its
  shared tool option prefs the same defaults.

## Audit scour fix 610 (2026-12-09): diagram edges, effect runs, and item drops

- 2026-12-09 (the fixer's call): an effect pass's value kind whose `dispose` throws is reported as an uncaught
  error (`queueMicrotask`), and the pass goes on disposing the rest, so `runPipeline` still resolves with its run;
  rethrowing after the loop was the alternative (diagram.effect.runner D1, c589558617).
- 2026-12-09 (the fixer's call): `canDropItem` is asked at every move of a carried item, since its target carries the
  pointer, where it was asked once per target, container, and index (diagram.labels D1, 5792f38e34).
- 2026-12-09 (the fixer's call): an edge's end handles route with the options its own `edgeDerivePath` was made
  with, `EdgeEndOptions` laid over them where both set one (diagram.edges D2, 0fffbbecdb).

## Audit scour fix 687 (2026-12-10): labkit's auto config and jobs

- 2026-12-10 (the fixer's call): an `.auto(fn)` resolver reading its own key gets `undefined`, as `in` says, where it
  threw `auto resolver cycle`; reading another key still being resolved is still a cycle (labkit.config.auto D7,
  156700dc65).
- 2026-12-10 (the fixer's call): a job whose `begin` the state setter never applies ends with status `'error'` once
  the commit showing it running has passed; launching from the state as it stands was the alternative
  (labkit.instrument D4, c2d28723fc).
## Audit scour fix 679 (2026-12-10): geom's hit tests, warp, and booleans

- 2026-12-10 (the fixer's call): every path hit test counts boundaries in, a polygon path's outline as a rect path's
  edges already were: `pathContainsPoint` answers true on the outline, a box flush with a shape's edge is contained,
  and a region touching a shape meets it. Making the rect path half-open instead was the alternative (geom_3 D7,
  17af6d834e).
- 2026-12-10 (the fixer's call): `meshGridFrom`, and so `meshGridOver`, `clothOver`, and `resizeCloth`, throw a
  `RangeError` for a `rows` or `cols` that is not finite, rather than building a grid of no points or looping without
  end (geom.warp D2).
## Audit scour fix 673 (2026-12-10): forge

- 2026-12-10 (the fixer's call): a component page leaves out a story whose export its module lacks, from its tags,
  gallery and lab ids, and descriptions as well as its stories, and rejects like the story opened alone when none of
  its exports loads; failing the whole page on any one missing export was the alternative (forge.story D1, eb9084cb9a).
- 2026-12-10 (the fixer's call): a hash change to the same story with no `t` moves a paused playhead to the span's
  start; opening the route with no `t` still leaves the clock where it stands (forge.timeline D7, 28c46892e9).

## Audit scour fix 691 (2026-12-10): labkit, open questions

- 2026-12-23 (the fixer's call, scour fix 1194): a canceled edit in a `ControlPanel` given its `auto` set writes the
  stored value back through `draftConfig`, then `AUTO` there where the path was auto, so a trial's setting goes back as
  the edit found it. Leaving an auto row pinned at the value it showed was the alternative.
- 2026-12-21 (the fixer's call): routing's `keysOf` option supplies the keyboard window for dispatchers without a
  canvas. The lab passes its root so page shortcuts work in its own document (labkit.lab.page D6).
- 2026-12-10 (question, not fixed): should the menu's Zoom in and Zoom out read as disabled at the camera's limit, as
  the header's do? They share `lab.zoom`'s `enabled` with Mod+= and Mod+-, so those keys would pass to the browser's
  page zoom there, which Mod+0, the lab's actual-size reset, could not undo (labkit.lab.page D14).

## Audit scour fix 707 (2026-12-10): prefs defaults, asset drafts, and conditions

- 2026-12-10 (the fixer's call): an asset-set draft reopened on a moved source drops each undo or redo step, and every step
  beyond it, in which one asset changed when saved but carries to no change now while another asset still changes,
  rather than keeping a step that would undo a layout alias without the dialog rename it followed
  (prefs.edit.assets D23).
## Audit scour fixes 700 and 704 (2026-12-10): labkit undo, path-tools, open questions

- 2026-12-10 (question, not fixed): a branching history keeps set-aside branches that neither `entries()` nor
  `branches()` lists in full, and evictions (the history limit, the branch cap, a non-branching push dropping its redo
  stack) never reach `observe`, so `stampEdits` cannot tell a kept branch's entry from an evicted one. Should
  `@weasel-js/history`'s published `History` list every entry it holds, or report evictions through `observe`?
  (labkit.undo D1)
- 2026-12-10 (the fixer's call, minor changeset): `constraintConflictsOf` takes the extensions as an optional second
  argument and reads `pathEditPathOf` (path-tools.constraintLinks D9, 7e114cfb92).
- 2026-12-10 (the fixer's call, patch changeset): `GirthGrip` gains an optional `origins` (path-tools.girth D7,
  db2df2196d).
- 2026-12-10 (the fixer's call): `nearestStrokeEdge` measures the gap past an open end radially only for a round cap;
  a butt cap, the default, or a square cap no longer gets the radial gap (path-tools.girth D17, 027523f4f5).

## Audit scour fix 717 (2026-12-10): routing, new public API

- 2026-12-10 (the fixer's call, minor changeset): `@weasel-js/prefs-schema` exports `prefSwitchOf`, so an object leaf
  gets its own owner (routing D31, D37, D47; 8466b4ad7a).
- 2026-12-10 (the fixer's call, minor changeset): routing and core export the type `EveryActionParams`, naming the
  intersection of every action's params, since an inlined one stopped checking union ids and a private alias failed
  `check:unnameable` (routing.interactions.actions.bindings D10, 8074684812).
- 2026-12-10 (the fixer's call, minor changeset): `Dispatcher.beginUiOngoing` takes an optional `admit` callback
  (routing.interactions.actions.bindings D21, 3ee26059b7). What it answers changed on 2026-12-23, below.
- 2026-12-10 (the fixer's call): a held shortcut's run params, and a direct shortcut's through `immediateRunParams`,
  carry `viewId: null` when no view is routed (routing.interactions.actions.bindings D9, fea6083448).

## Audit scour fix 710 (2026-12-10): renderer, new public API

- 2026-12-10 (the fixer's call, minor changeset): `GpuLimits` gains an optional `horizontalTieUp` (false on WebGPU),
  carried on `WindowMap`, since WebGPU's stencil keeps a hull's top edge and drops its bottom, the reverse of WebGL
  (measured on Metal, teitou; renderer.batch D5, 67059a79d1).
- 2026-12-10 (the fixer's call): the WebGL/WebGPU parity case "text filled with a gradient, a pattern and a translucent
  solid" allows a difference of 3 rather than 2, since the premultiplied gradient ramp moves one anti-aliased
  gradient-text edge pixel by a unit (renderer.cache D15).

## Audit scour fix 723 (2026-12-10): labkit control bar

- 2026-12-10 (the fixer's call): a number cell cut off ends in an ellipsis, where it used to clip with none by an
  earlier deliberate choice, and every number cell's tooltip leads with its full reading (labkit.controls.controlBar
  D7, 86ca66ac79).
- 2026-12-10 (the fixer's call): an auto-capable leaf in a bar is drawn as its row, keeping its auto readout and pin
  toggle but losing the compact bar look and fusing with neighboring flags (labkit.controls.controlBar D10,
  b3d4d85958).
- 2026-12-10 (the fixer's call): ui's `DialogRow` puts its body in a `Disabled` scope that follows the row's own
  `disabled`, for every dialog row (labkit.controls.controlBar D12, 9a1c6e99be).

## Audit scour fix 725 (2026-12-10): ui testing

- 2026-12-10 (question, open): the teardown check flushes a leaked timeout before it looks (ui.testing D29). A strict
  check (16a884775f, reverted in 6f90009834) failed 17 teardown stories, every one deferred work meant to outlive the
  unmount: the prefs write queue's 300 ms `after`, storage `remote.settled`'s 30 s wait, `swallowNextClick`'s 500 ms,
  `hoverCursor`'s `refreshSoon`, ActionLeaf's simulated 1500 ms action (and 32 more from React Aria's tooltip and
  announcer timers). Fixing it needs a ruling on how a timer declares it may outlive its owner.

## Audit scour fix 727 (2026-12-10): geom constraints

- 2026-12-10 (the fixer's call): a lone vertical constraint on a horizontal edge now holds by turning the edge, so a
  conflict names its other members too; path-tools' `editAnchors.constraints.test.tsx` expectations went from `[1]` to
  `[0, 1]` and `[3]` to `[0, 1, 3]` (geom.constraints D26 and D32, 32208ba2d9).
- 2026-12-10 (the fixer's call): a group's rerun replaces the joint answer only when fewer of its constraints fail once
  judged, or as many by a smaller margin (geom.constraints D16, 9d3596fe66).

## Audit scour fix 729 (2026-12-10): diagram outlines

- 2026-12-10 (question, open): the published `growToBody(pose, floor)` still grows each axis to its plain max, so an
  outside caller's body can overflow a non-rectangular outline; fixing it changes a published type (`BodyFloor` or
  `growToBody` taking the outline). Inside weasel, `buildBody`, relayout, and `fromData` use the new internal
  `growToFit` (diagram.outlines D12, 530129134e).
- 2026-12-10 (the fixer's call, following the ruling): start and end dots sit over a label strip as tall as the dot
  (`figureOver`, share 0.5), so their stencils, Mermaid's start/end states, and architecture junctions place a box
  twice as tall (20×40, junctions 12×24); a dot in an existing 20×20 box, such as a drawio import, now draws at 10 px
  (diagram.outlines D11, 5f5972961f).

## Audit scour fix 733 (2026-12-10): geom snap

- 2026-12-10 (the fixer's call): where a view scales its axes differently, the resolver's base move under a
  constrained `H` (Shift) is the nearest point on screen, through the unexported `snap/screenMetric.ts`; equal-scale and
  3D views keep world units (geom.snap D28, 946756f4a5).
- 2026-12-10 (the fixer's call): a rect with zero width or height under a rounding-level turn becomes a polygon rather
  than staying a rect (geom.snap D16, 8daff61cf0).
## Audit scour fix 731 (2026-12-10): menu

- 2026-12-10 (the fixer's call): a number row with no value and a `min` lands on `min` at its first step either way,
  as an HTML number input does; ArrowUp used to land a step above it and ArrowDown went nowhere, and
  `menuNumberCanStep` now says both directions move such a row, so the hud draws its minus chip live (menu D6).
- 2026-12-10 (the fixer's call, 5ef9eca124): a value row redrawn through `setEntries` keeps what was set while the
  menu is open, unless the redrawn row brings a value other than the one its predecessor opened with, which wins as
  newer (menu D10).
- 2026-12-25 (the ruling's direction, scour fix 1794): a held number carried to a redrawn row is clamped to that row's
  bounds, an endless infinity it still allows kept, without calling the row's `set`, since a redraw is not a user's
  write; the clamped value is not yet the host's, so a later `setNumber` of it still reaches `set` (menu D14).
- 2026-12-26 (the ruling's direction, scour fix 1933): one entry object shown in several submenus. A captured entry
  still shown anywhere is itself, and every occurrence redrawn as another row gives that row the held value in a row
  of its own. When every occurrence was redrawn, a captured entry means the row they were all redrawn as, or with
  different rows the one in the submenus the stack had open, since only those were drawn; when that is not exactly one,
  its row is gone and it writes through its own setter. `onCarry` and the pointer pair rows by the same rule. A captured
  entry whose row was removed acts on itself thereafter, and is itself again when shown again (menu D40, D36, D42).
- 2026-12-26 (the ruling's direction, scour fix 1933): a rejected write restores what its row held, refit to the row's
  bounds as they are after any redraw the setter made, unless a nested later write or a redraw bringing a newer value
  has replaced it; a text row redrawn with a shorter `maxLength` holds its text cut to it, untold, as a clamped number
  is (menu D33, D31).

## Audit scour fix 735 (2026-12-10): replay

- 2026-12-10 (the fixer's call): `fieldChord` and `typedWithAltGraph` moved into gestures, routing re-exporting them,
  so replay's recorder can use them without pulling routing and React into replay's main entry (replay D26,
  496f1b5cb5).
- 2026-12-10 (the fixer's call): `RecordedEvent` gains `isPrimary?: boolean`, recorded `false` only on a press,
  release, or cancel of a non-primary pointer; a press without it falls back to inference by pointer type, and
  `deserializeRecording` refuses a non-boolean `isPrimary` or `repeat` (replay D10, dcbfe5870b).

## Audit scour fix 742 (2026-12-10): minimap view

- 2026-12-10 (question, open): a single stroked `PathDrawCommand` cannot keep its width and dash in screen pixels on
  both axes under a non-uniform fit scale; the fix returns a group or per-edge commands from `computeIndicatorCommand`,
  changing its published return type (minimap.view D4, and D1, its duplicate).
- 2026-12-10 (question, open): `createMinimapContribution` still draws layers with their camera; the fix wants a
  per-view "draw flat" option on core's `<CanvasView>`, which the scene layer, pickers, and chrome inside a
  `<SceneCanvas>` would all have to honor. `<MinimapCanvas>` is fixed through `<SceneViewCanvas>`'s new `camera` prop,
  `null` drawing every layer flat (minimap.view D8, 242d89da8f).
- 2026-12-10 (the fixer's call): `<SceneViewCanvas>` gains optional `input` (D5, 25dedafdcb) and `camera` (D8) props,
  core `minor` changesets.
## Audit scour fix 743 (2026-12-10): headless

- 2026-12-10 (the fixer's call): headless's host gives up a render its page has not finished in 120 seconds,
  closing the page so the next render opens another, as one waiting on a load that never ends would otherwise
  hold every later render. The wait is fixed; whether `NodeRasterHostOptions` should take it is unsettled
  (headless D11).
- 2026-12-10 (the fixer's call): headless's page reports itself unusable whenever its session gets no WebGL2
  context, its first one included, so the host opens another page for the next render rather than failing every
  render on the same one. On a machine with no WebGL2 at all, each render now opens a page, and in a browser the
  host launched, a browser, before failing (headless D7).
## Audit scour fix 736 (2026-12-10): ui's quantities, tree drags, row controls, and text fields

- 2026-12-10 (the fixer's call): a drag begun in a `Tree` and let go off the tree's box lands nowhere, unless
  `onDragOutside` takes it, as a drop from outside already did; it used to snap to the nearest row and call `onMove`.
  A release just past the last row of a tree whose box ends there drops nothing too (ui.components.Tree D4).
- 2026-12-10 (question, not fixed): should `useDebouncedText` wait for an owner that applies a write on a later tick,
  or keep reading a `value` unchanged after a write as a refusal (0dbdd8d6aa, pinned by "falls back to the value when
  the owner refuses the write")? The hook cannot tell the two apart without `write` saying whether it took the text,
  a change to its contract. Its one caller, `StringControl`, never shows `local`, so what is lost is `onInput` previews
  typed in that window. ui.part2_1 D1 stays open.
- 2026-12-10 (question, not fixed): should the ui teardown audit count a timeout a story leaves pending past its
  unmount, which its flush now runs and so forgets? Counting every one (89db93f42a, reverted in c413f22a13) failed 31
  stories on bounded one-shot timers, among them `swallowNextClick`'s 500 ms guard, a 1500 ms one in the ActionLeaf
  story, and 7000 ms ones. A rule by delay, or an allowlist of owners, is the call. ui.testing D29 stays open.
- 2026-12-10 (question, not fixed): should a text field that unmounts mid-edit commit its draft or drop it? Committing
  it in `useTextDraft` (b32043ca20, reverted) broke `SelectionPanel`'s cancel of edits in flight on unmount
  (3d54da6ccc), while `useDebouncedText` still sends its last keystrokes through `onInput` there, a preview no
  `onChange` or `onCancel` follows. ui.part2_2 D2 stays open.

## Audit scour fix 745 (2026-12-10): tiles

- 2026-12-10 (the fixer's call): a box with a side of no length meets no tile, wherever it lies: the plane scheme's
  `keysMeeting` and `shownCount` answer none for it, and `boxesMeet` answers false for it, or for a box whose max is
  below its min. `planeFloor` already widened such a side for this reason. Counting the tile a line or point lies in,
  and both tiles where it lies on their shared edge, was the alternative.
- 2026-12-10 (the fixer's call): the plane scheme's `childrenOf` throws a `RangeError` where a child's tile index, or
  the index of its far edge, is past `Number.MAX_SAFE_INTEGER`, as `keysMeeting` does for a box. Answering no children
  there was the alternative.

## Audit scour fix 744 (2026-12-10): prefs-schema kinds

- 2026-12-10 (the fixer's call): the `clearable` rule moves into `UnsetValueOf`, so one type says when any leaf can
  read `undefined` (prefs-schema.kinds D12, 24c54513a9).

## Audit scour fix 747 (2026-12-10): d3

- 2026-12-10 (the fixer's call): a hole in the data `d3Bind` joins is no datum: the join skips it, and the index
  every mapper, the selection, and its transitions see counts only the data present (d3 D21).
- 2026-12-10 (the fixer's call): a d3 transition's `.remove()` the scene refuses (the node's layer locked by the
  time the transition ends on it) leaves the node in place and logs an error, and the transition ends as it would
  have; nothing retries the delete after unlocking (d3 D14).
- 2026-12-10 (the fixer's call): prefs-schema's entry exports its recursive helper types, as `PrefPathKey`,
  `PrefPathJoined`, `PrefKeyNamed`, `PrefFlatFieldsOf`, `PrefNestedFields`, `PrefDottedHead`, `PrefHeldValueOf`, and
  `PrefUnsetValueOf`, so its public declarations name nothing unexported; a `minor` changeset (80fcc869df).
- 2026-12-22 (the fixer's call): d3 transition delays run on the animator's clock, so suspension and
  time scaling apply while an item waits. Canceling or disposing of the animator settles waiting items,
  including those with infinite delays.

## Audit scour fix 748 (2026-12-10): react hooks

- 2026-12-10 (the fixer's call, against the ruling's direction): react.hooks D11's ruling said to watch the element's
  own size with `watchResize`, but a ResizeObserver on every watched element raised "ResizeObserver loop completed
  with undelivered notifications" in labkit's panes and failed 62 browser tests. `watchElementMove` instead watches a
  second intersection frame one pixel inside the box once the move frame holds it whole, so a box shrinking inside
  the outer frame changes how much the inner one holds and is reported (689debfde9).
- 2026-12-10 (the fixer's call): `scheduledFrame` runs a target's frames on that target's own window, so a popout's
  frames come from the popout's `requestAnimationFrame` (react.hooks D19); `useTiledSurface`'s popout test now fakes
  that window's frames too (bff599c8a6).

## Audit scour fix 752 (2026-12-10): audio

- 2026-12-10 (the fixer's call): a stream voice ends when its element is paused from outside the engine (its own
  controls, the page, the OS's media keys), as it ends when the element ends: `onDone` fires and its slot frees, and
  playing the element again plays nothing through the engine until another `stream` call. Holding the voice through
  the pause, so a resume plays on through it, was the alternative (audio.score D12).

## Audit scour fix 757 (2026-12-10): stroke

- 2026-12-10 (the fixer's call): a join is forced to bevel by a segment meeting it whose width tapers along it past
  `varyingWidthJoinThreshold`, as the tessellator has always decided; two segments of even but different widths keep
  their join. The `Stroke` docs said the opposite and now follow the code (stroke.ribbon D6).
- 2026-12-10 (the fixer's call): a miter's limit is measured as SVG measures it, from where the inner edges meet to
  the tip, against the wider of the two widths at the corner, so a corner between a nib's thin and thick sides joins
  the same drawn either way; with a `{ left, right }` pair, the taper that forces a bevel is the outer edge's movement
  against the stroke's half-width (stroke.ribbon D5, D8).
- 2026-12-10 (the fixer's call): a nib whose `ratio` is NaN draws round, as 1, and one whose `angle` is not finite
  reads it as 0, rather than drawing nothing (stroke.ribbon D7).
## Audit scour fix 760 (2026-12-10): rig

- 2026-12-10 (the fixer's call): the rig tools' `subscribe` option (`useRigTools`, `useBoneTool`, `useWeightTool`) is
  to be kept stable across renders, as their docs now say: a new function is taken for a new source, moving every
  listener to it and repainting the overlays, so an inline arrow repaints them on each render (rig D6). Forwarding
  through a ref, so only the first function's identity counts, was the alternative; it would stop following a
  `subscribe` given or changed after mount, which a test pins.
- 2026-12-10 (the fixer's call): `rigOfSelection` makes no rig of a selected path (a node whose `data.path` exists)
  with no skeleton above it, and answers `null`, so the rig tools have nothing to edit until the path is grouped: a rig
  weighs only the nodes under it, so a skeleton on the path itself could never weigh that path (rig D7). Falling back
  to the path's parent, which would put the skeleton on a group the user did not select and weigh its siblings too,
  or counting a rig's own path among its members, which `rigMembersOf` in core would have to change for, were the
  alternatives.
## Audit scour fix 758 (2026-12-10): diagram effect runs and formats

- 2026-12-10 (the fixer's call): an effect stage whose value kind's `show` or `preview` throws still feeds what it
  made to the stages after it, its run entry keeping its cost and `taken` beside the `error`, so a run's results no
  longer depend on whether previews are on (diagram.effect.runner D3). Failing the stage and leaving what it feeds
  unreached, as an evaluator that throws does, was the alternative.
## Audit scour fix 763 (2026-12-10): labkit zoom

- 2026-12-10 (the fixer's call): `lab.zoom`'s Zoom in and Zoom out answer `enabled` from the focused camera's range,
  as the header's buttons do, so View → Zoom in disables at the camera's maximum and its key (Mod+=) goes unhandled
  there and passes on, as it does over a trial with no camera (labkit.lab.page D14). Keeping the keys handled at the
  limit as a step the camera clamps back, with only the menu row disabled, was the alternative; it gives the menu and
  the action two rules.

## Audit scour fix 767 (2026-12-10): simulation

- 2026-12-10 (my call, scour fix 767): a simulation on a clock runs at most 64 steps in one clock frame
  (`MAX_STEPS_PER_FRAME`) and forgives the rest, after a seek or a stalled main thread alike, rather than catching up
  every owed step at once. A small `step` at a high rate can owe more than that each frame, and then runs slower than
  its clock.

## Audit scour fix 767 (2026-12-10): machine fonts

- 2026-12-10 (my call, scour fix 767): `installedFamiliesIn` (and so `registerAvailableFonts`) leaves out a family that
  draws the same pixels as a family listed after it, taking it for that family's alias (Chromium on Windows draws
  Helvetica as Arial). Which of the two is real cannot be measured, so the later one is kept, and
  `MACHINE_FONT_CANDIDATES` lists Helvetica before Arial. A machine where both alias a third face keeps the later.
## Audit scour fix 766 (2026-12-10): loupe

- 2026-12-10 (the fixer's call): `LoupeModel.pick(p)` answers `null` for a `p` outside the box `surface.lens()` gives,
  as for one whose source stands under the lens, rather than extrapolating the lens mapping to it (loupe D11). Sampling
  `p` itself was the alternative; `covers` cannot tell the two apart, since a surface whose lens is painted over the
  picture (labkit's) answers `false` everywhere.

## Audit scour fix 766 (2026-12-10): editing's active paints

- 2026-12-10 (the fixer's call): `createActivePaints` writes its initial fill and stroke into the shared `fill` and
  `stroke` tool options that `values` holds none of when it is made, so the first shape drawn takes what the swatches
  show (editing.booleans D2). With no `initial`, that is `DEFAULT_ACTIVE_PAINTS` (a white fill and a black stroke) in
  place of each shape tool's own default. Leaving `values` alone and giving the shape tools a default to read from
  the active paints was the alternative; nothing in routing's tool options offers such a hook.

## One edit session, stage 1 (2026-12-15)

- 2026-12-15 (the builder's call): a `useActionEdit` run still going when the hook unmounts or takes another
  `actionId` ends unkept, and the rest of the control's drag does nothing, as the edit session's endings table has it
  for every control. `useOngoingAction`, which it runs on, still commits in both cases for its other callers.
- 2026-12-15 (the builder's call): `useActionEdit` takes every commit its control sends as a change, rather than
  comparing it with `value`, which may be one of several values a mixed selection holds.
- 2026-12-15 (the builder's call): an edit's start is the value as its first input finds it, not as the press did, so
  a value the owner changes between the two is what a cancel puts back.
- 2026-12-15 (the builder's call): a press on a held gradient or mesh handle starts no drag at all, so an Escape
  during it reaches whatever else listens, such as the dialog around it.

## One edit session, stage 2 (2026-12-15)

- 2026-12-15 (the builder's call): a `TokenPanel` scale slider with no `onInput` draws its drag and commits once, as
  "Edit callbacks" has it for every control. It used to call `onChange` on every move, and its docs said so. The theme
  editor relied on that and now passes the same handler as `onInput`.
- 2026-12-15 (the builder's call): a thumb, region or pane dragged back to the exact point it was pressed at is back at
  its start, so it cancels, even where the step grid would round that point to another value. The step beside an
  off-grid start is still reachable by any other point.
- 2026-12-15 (the builder's call): `Slider` keys a thumb with an `id` by it, so focus follows the thumb through a
  reorder, and a drag on it also survives thumbs being added or removed around it.
- 2026-12-15 (the builder's call): a `UnitField` preview that ends in an offset or a clear is canceled before `onOffset`
  or `onClear` runs, so each is an edit of its own.
- 2026-12-15 (the builder's call): an outer edit does not send a start its nested control has just put back, unless the
  owner has written something else since.
- 2026-12-15 (the builder's call): `ColorField` still composes its color and its opacity itself, on its own drafts, over a
  chip and a range that are both edits. One edit over both would refuse the opacity slider while a picker window is open.
## Ownership tokens, stages 3 and 5 (2026-12-16)

- 2026-12-16 (my call): `useClaim` takes `null` for its `claims`, not its `value`, where the spec's comment reads "`null`
  claims nothing": a slot may hold `null` as a value, as the field label's target does.
- 2026-12-16 (my call): when a claim is made or changed over a value an app wrote while the attribute was claimed, the last
  release gives back the app's value, not the one from before the first claim. Ruling 1 covers only a release.

## One edit session, stage 3 (2026-12-16)

- 2026-12-16 (the builder's call): a `Timeline` refuses its keys from the press on a key or an easing handle, and no
  longer from a press on an empty part of a lane or a segment, which starts no edit. The 2026-11-20 call said any press
  on the lanes.
- 2026-12-16 (my call): a `Timeline` lane is drawn under its row's fold, not its index, so a drag carries on in its own
  lane when a track before it is removed. One whose track is given another label mid-drag is canceled.
- 2026-12-16 (my call): an owner that copies the tracks it is sent, or rebuilds them mid-drag, keeps its drag: the key is the one at the same place,
  while its track keeps its kind, label and key count, and the list around it its length.
- 2026-12-16 (the builder's call): `CurveEditor` still draws the pointer rather than `value` while an anchor is held, and
  commits what the caller last wrote back, as it did. The edit under it is of the one point that moved.
- 2026-12-16 (the builder's call): pressing an anchor or a key previews it as active through a built-in curve layer's
  `onInput`, so a canceled press there still calls `onCancel`. `CurveEditor` and `Timeline` report none, having sent none.

## Own elements, stage 4 (2026-12-16)

- 2026-12-16 (the builder's call): a `Bar` is a nested instance only while it reorders. One with no `onReorder` inside a
  reorderable bar is still moved with the unit holding it, as before; one with it takes the drags and Alt+arrows on its own
  units, and the outer bar's shortcuts are not named on its controls.
- 2026-12-16 (the builder's call): an editor's keys pressed in a `BandEditor` nested in another, in its label or a band,
  are the inner one's alone.

## Pointers and documents, stage 6 (2026-12-16)

- 2026-12-16 (my call): the ambient-input lint rule also lists mouse, touch, wheel and click events and a window's `blur`,
  past the pointer, key, focus, selection, scroll and context-menu events the spec names. `resize` stays unlisted.
- 2026-12-16 (my call): a context menu closing returns focus to the innermost focused element, inside an open shadow
  root too, where it returned it to the shadow host.
- 2026-12-16 (my call): a dev HUD follows the pointer of its canvas's document alone, so one in a popout no longer
  moves with the opener's pointer.
## One edit session, stage 4 (2026-12-16)

- 2026-12-16 (the builder's call): `useControlDrags` calls every drag's `begin` at the press, one that opens on travel
  included, and ends that one with `'cancel'` when the press was a click. Asking past the threshold instead would leave
  a timeline's keys live under a held key and let a later drag in the list take the press first.
- 2026-12-16 (the builder's call): a root of `useControlDrags` is not a dispatcher surface. A press in it that no drag
  takes goes to the dispatcher around it, and a press there activates the canvas around it, as though it ran none.
- 2026-12-16 (the builder's call): a control drag hears no move until the pointer first leaves the press's point, so
  Shift pressed over a held thumb that has not moved does not snap it to its step.
- 2026-12-16 (the builder's call): an action bound to `pointerDown` ignores `dragThresholdPx`, its own and its binding's.
- 2026-12-16 (the builder's call): a resting pointer shows the cursor of an ongoing `pointerDown` action ahead of the
  drag's, since the press would go to it.
- 2026-12-16 (the builder's call): a `sweep` function is asked at the press, so a click on a segment asks it too.

## The drawn walk, stage 5 (2026-12-16)

- 2026-12-16 (the builder's call): a pick learns what a container paints over its children from the view's record
  (`LodState.paintedOver`), since a scene source has no painter to ask. A pick with no record, as in a `<CanvasView>`,
  ranks by tree order there. Where a worker paints, the page takes it to be the kit's own label.
- 2026-12-16 (the builder's call): that paint only moves a container the query already hits. A label reaching past its
  group's box is not a hit there, and it is tested by its box, not its glyphs.
- 2026-12-16 (the builder's call): `topmostOf` still prefers a child to its own container, so a plain click on a group's
  label over a child still resolves to the child; only `pickEvery`'s order changed.
- 2026-12-16 (the builder's call): a marquee's and a lasso's hits come in paint order too, not tree order.
- 2026-12-16 (the builder's call): a region select in a `<CanvasView>`, and a shift range, still ignore level of detail.
## What is drawn, stage 4 (2026-12-16)

- 2026-12-16 (the builder's call): an SVG export writes the children of a hidden container on a layer not exported, each
  marked hidden, so the file keeps them.
- 2026-12-16 (the builder's call): a page on a hidden layer is exported as its content inside the page's clip, without the
  mark that makes it a page again on reopening. It used to lose the content.
- 2026-12-16 (the builder's call): a region SVG asks whether the one box over a node and all its copies meets the region,
  as the spec says, so a node can be written whose copies lie on either side of the region and none in it.
- 2026-12-16 (the builder's call): the reach of a symmetry group's knob leaves out the operands of a node that consumes
  them, which it used to count.
## What is drawn, stage 3 (2026-12-16)

- 2026-12-16 (the builder's call): the painter paints what a container's copies hold once and places it under each copy,
  where it painted it again per copy. The commands nest one group deeper under a copying container; what they draw, and
  in what order, is the same.
- 2026-12-16 (the builder's call): `RemovedNode` gained `data` and `alpha` beside `node`, which still holds the stored
  data, since a listener may be saving it.
- 2026-12-16 (the builder's call): nodes leaving at different fades carry their fade on each node, so they are one walk.
  Nodes leaving together still fade as one group.
- 2026-12-16 (the builder's call): a level-of-detail rung on a container above a ghost's root is left out, as a clip and
  a boolean group above it are.

## Format coverage, the sweep (2026-12-23)

- 2026-12-23 (the fixer's call): the coverage sweep faults a `lost` field that changes the output, and one whose sentence the
  item gives without it. A writer that uses a loss to draw another way (PDF's filled outlines, P-touch's rasterizing) says so with
  `fallback` on what it gives the sweep, not in its table. A new kind of rule for such a field was the alternative.
- 2026-12-23 (the fixer's call): the sweep asks that one value of a `'warned'` field warn, not each that changes the output, since
  it cannot tell a value written whole from one written near.
- 2026-12-23 (the fixer's call): a text format says nothing of a slot row 0 high, which holds no space, and the DOT and flowchart
  tables call a container's role `'warned'`, since a pool is written in a pool's colors.

## Format coverage, stages 6 and 7 (2026-12-16)

- 2026-12-16 (the builder's call): `writeLottie` writes a stroke's dashes, where the spec kept them among its losses, since
  Lottie holds them and the reader already read them. Lottie starts a dash where a trim does, not where the path does, so a
  dashed stroke trimmed at its start warns.
- 2026-12-16 (the builder's call): Lottie's markers are a clip's `ranges`, both ways. A marker with no length is a range of
  no length, so it comes back as it was.
- 2026-12-16 (the builder's call): `writeLottie` says in one sentence that what nodes hold in other XML namespaces was
  dropped, though it draws nothing, as DOT says of pins.
- 2026-12-16 (the builder's call): a hidden or null Lottie layer, and one of a type the import skips, has none of its fields
  reported, since nothing of it is drawn.
- 2026-12-16 (the builder's call): an effect is still reported whatever its kind, though a slider or other control, which only
  an expression reads, draws nothing.

## Format coverage, stage 4 (2026-12-16)

- 2026-12-16 (the builder's call): a chart page's width and height are not reported when it is written as Mermaid, though it reads back
  at its kind's own size. The text has no size; whatever draws it picks one, as for a graph page.
- 2026-12-16 (the builder's call): `async` on a message whose head is not open is reported as lost in Mermaid, though nothing draws it, as
  pins are.
- 2026-12-16 (the builder's call): a box's or region's border width and dash go unreported, since a sequence draws both thin and solid
  whatever they say.
- 2026-12-16 (the builder's call): `autonumber` that starts, stops or restarts partway still numbers every message or none, as the last
  one says, and now warns.
- 2026-12-16 (the builder's call): a Mermaid gantt's excluded day holding a space or comma is left out with a warning, where it was written
  and read back as several.

## Format coverage, stage 5: SVG (2026-12-16)

- 2026-12-16 (the builder's call): a text's caret and selection colors are reported as lost when a text setting them is written,
  following the ruling that settings only editing reads do warn. A scene that sets none, the default, says nothing.
- 2026-12-16 (the builder's call): `parseSvg` names CSS properties and SVG attributes no table lists, but not ones whose value is
  `none`, `normal`, `auto` or a CSS-wide keyword, since those are the default of nearly every property.
- 2026-12-16 (the builder's call): CSS that lays out a page's boxes (`margin`, `position`, `flex`, …) goes unreported on any element, and
  the root's `background` is reported, since a browser paints it.
- 2026-12-16 (the builder's call): `shape-rendering` and `text-rendering` are called inert, as hints. `image-rendering` is reported at
  `pixelated` and `optimizeSpeed`, where the picture looks different.
- 2026-12-16 (the builder's call): a nested `<svg>`'s `clip-path` is taken in the space its content is drawn in, after its `x` and `y`.
  SVG 2 can be read either way; Chromium draws it so (`nestedClip.browser.test.ts`).
- 2026-12-16 (the builder's call): a `pathLength` is not read where its dash is animated, which is reported, since a clip's samples
  would not be scaled with it.
- 2026-12-16 (the builder's call): an unused `<filter>` or `<mask>` is no longer reported; each element that uses one is.

## What is drawn, ruling 1 (2026-12-16)

- 2026-12-16 (the builder's call): each child is cut to a clip by itself rather than the box around all of them, so a
  child out of the clip widens nothing and a fit matches `svgBoundsOf`. Past 4,096 places the copies under a clip are cut
  as one box.
- 2026-12-16 (the builder's call): copies still compose up to the nearest clip above rather than one container at a time,
  since boxing each level widens nested turned copies that no clip touches.
- 2026-12-16 (the builder's call): a group that clips and has a label keeps its box in a fit. A group under another
  `drawOne` is asked of that `drawOne`; under a render worker, or a scene slot that is one layer, it keeps its box.
- 2026-12-16 (the builder's call): a box whose edge is all that touches a clip adds nothing. `svgBoundsOf` still counts it.
- 2026-12-16 (the builder's call): a fit of a document with pages still frames every page, through the page run's own box,
  and no longer what hangs over a page's edge.
- 2026-12-16 (the controller's call, not Mike's): a container's own paint is boxed apart from what its children cover
  (`ownBoxOf`), and only the children's part is cut by its clip; its own paint takes only the clips above it, as the
  painter clips.
- 2026-12-16 (the controller's call, not Mike's): a clipping container that paints nothing itself counts as what its clip
  leaves of its children, not as its pose box. One that does not clip keeps its pose box.
- 2026-12-16 (the controller's call, not Mike's): clips apply from the bottom up, each before its own container's copies:
  the innermost clip cuts first, the cut boxes are then carried through that container's copies, and the next clip up
  cuts those.
- 2026-12-16 (the builder's call): a saved document reports a function that keeps working only in the scene (copies, a derived path or pose,
  a shape's own clip) though its picture is written, since the reopened node no longer follows. One that reopens as itself, such as a path
  effect or a boolean group, is not reported.
- 2026-12-16 (the builder's call): which layer a node is on is reported, not written, where the document uses more than one, since the TODO
  entry on draw's measurements leaves what a file says of layers to the maintainer.
- 2026-12-16 (the builder's call): a file shrunk to fit on drop loses its containers' layouts, and says so to the `ingest` debug channel, since a
  registered layout's gaps cannot be shrunk with it. `units` are left as they are: they hold ratios, and no length.
- 2026-12-16 (the builder's call): a page node's own lock, `units`, `lod` and layout are reported (`NODE_LOSSES.page`), not written, and its hiding is
  handed to what is on it (`NODE_LOSSES.hiddenPage`). A
  `Page` holds none of them, and a reopened page node is made by `createPageRun` from the page list, not from a draft, so carrying them
  needs a reader of page fields beside `svgDocumentPages` and a caller applying it: new API, left for a ruling.

## One edit session, stage 5 (2026-12-16)

- 2026-12-16 (the builder's call): a `'press'` control drag begun on something inside its root never captures the
  pointer, so that element keeps its own click and cursor; one begun on the root itself captures at once.
- 2026-12-16 (the builder's call): a timeline key's drag captures the pointer once past the threshold, where it captured
  nothing before. A band's and a key's drag show their cursor on the captured root through CSS.
- 2026-12-16 (the builder's call): a curve layer's gesture still gets its pointer's own `PointerEvent` on each move and
  at the release, heard on the window ahead of the drag, rather than `ControlDragRun` gaining an event, which would
  have added to `routing`'s API in a stage the spec gives none.
- 2026-12-16 (the builder's call): a slider's readouts below their thumbs restagger the frame after one of them resizes,
  not inside the observer, whose write to the row's height is a ResizeObserver loop. A render still staggers at once.

## One edit session, stage 7 (2026-12-16)

- 2026-12-16 (the builder's call): a HUD window, a lens's zoom or its pin goes back where it was the moment it is hidden or
  removed during a drag, and tells its owner so. A hidden one used to go back only at the release, and a removed one stayed.
- 2026-12-16 (the builder's call): a press on the thumb of a lens's HUD zoom, at a factor between two stops, changes
  nothing, as `Slider` does. It used to set the stop the thumb was drawn on.
- 2026-12-16 (the builder's call): a pin dropped where its last move put it is pinned there again, so it lands under the
  pointer even where the camera moved during the drag. Windows and the zoom place a release only where the pointer moved.
- 2026-12-16 (the builder's call): a canceled drag of labkit's lens zoom takes back its own undo entry rather than running in a
  history journal, which would also take back whatever else was recorded on the lenses during it. An entry undone before the drag can no
  longer be redone, as before.
- 2026-12-16 (the builder's call): labkit's lens zoom hears its press end through `openPointerSession`, since a press that
  moved nothing still has to hand the keys back and the slider tells nothing of one. Focus now goes back as soon as the drag's
  undo entry is made, not after every other listener of that release.
## One edit session, stage 6 (2026-12-16)

- 2026-12-16 (the builder's call): a control drag that opens on travel and whose release the page never saw, short of the
  threshold, is canceled rather than committed where the pointer comes back. The spec's endings table says so for an
  edit with nothing input; this holds it for every such drag.
- 2026-12-16 (the builder's call): Escape over a pressed dock handle or palette tool that has not moved yet ends the press and goes no
  further, as it does for every control drag. It used to pass on to the page and leave the press able to become a drag.
- 2026-12-16 (the builder's call): `useDockHandle()`'s props no longer hold an `onPointerDown`. The dock hears the press on its root
  and knows a handle by the `data-dock-handle` the same props carry, so a handle drawn by spreading them works as before.
- 2026-12-16 (the builder's call): a palette press that never became a drag tells its owner nothing however it ends; an interrupted one
  used to send `onDrag(null)`. A drag's opening move is sent once, where it was sent twice.
- 2026-12-16 (the builder's call): `SpanStrip` captures the pointer itself from the press, as it did, since a control drag begun on something
  inside its root does not.
- 2026-12-16 (the builder's call): `ToolPalette/useToolCarry.tsx` stays off the driver, since `startCarry` owns its pointer and its only session
  watches for the release after an Escape. `Properties/sliderStops.ts` stays too: it watches a native range and starts nothing.
- 2026-12-16 (the builder's call): drags the driver cannot express are left as they were rather than watched by listeners of their own
  beside it, as the curve layers and the segmented sweep do for their one missing fact each.
## One edit session, protocol runs (2026-12-16)

- 2026-12-16 (the builder's call): text typed into a slider row's readout and still held when the row unmounts commits, as a
  `UnitField`'s does. A field given its own `readOnly` mid-typing draws a plain readout instead, which is an unmount, so it commits
  too; held by a scope or `disabled`, it cancels.
- 2026-12-16 (the builder's call): text typed into a control that `useActionEdit` drives is dropped when the two unmount
  together, since the hook ends its run unkept before the field can settle. Only the field unmounting still commits.
- 2026-12-16 (the builder's call): `InlineRange` gained a public `unset`, as it could not tell a value from a place to draw its thumb.
- 2026-12-16 (the builder's call): a native range refuses its stepping keys while a pointer is down on it, and after an Escape until
  that pointer is let go.
- 2026-12-16 (the controller's call): a press on a stop's handle or opacity holds a `GradientEditor` from the moment it lands: the other
  stops' keys, adding and removing, and the kind and blend-space switches do nothing until it is let go. Of two presses the
  first holds it. A typed position still commits, since the press that takes its focus is what commits it.

## One edit session, the rest of stage 6 (2026-12-16)

- 2026-12-16 (the controller's call): `ControlDragRun.end` takes a third argument, why the drag ended: `'release'`, `'missed'`, `'click'`,
  `'escape'` or `'lost'`. `'click'` is only a `'travel'` drag released short of its threshold; a `'press'` drag let go in place is a
  `'release'`, as it was a commit.
- 2026-12-16 (the controller's call): `useControlDrags` answers `start(press, drags?)`. The drags to offer the press to are the caller's
  argument (the builder's call), since a list's handler knows which row it was given for and a drag's `begin` hears only the
  element pressed. A root given no drags of its own adds no listener.
- 2026-12-16 (the builder's call): a press started from a handler is left to a drag inside the root that already has it, where two
  pointer sessions used to follow the one press.
- 2026-12-16 (the controller's call): `phase: 'capture'` on a `ControlDrag`. One that begins there keeps the press from every control
  drag and dispatcher surface inside the root (the builder's call), or two drags would run on it. The element pressed still hears
  its `pointerdown`, so a press that becomes no drag clicks it. A pointer session a handler inside opens for itself runs beside it.
- 2026-12-16 (the builder's call): Escape over a pressed tree row, list row, floating box, bar unit or preview node that has not moved
  yet ends the press and goes no further, as for every control drag. It used to pass on, and the press could still drag or click.
- 2026-12-16 (the builder's call): `TimeRuler` seeks, so it runs no `describeEditProtocol`. Pressed on its bare ground it captures the pointer, as
  a control drag on its own root does; pressed on a tick or the playhead it still does not. A pointer that has not moved no longer
  seeks again when the window under it has changed; it seeks at its next move.
- 2026-12-16 (the builder's call): a run scrolls only from a press no control on it has taken for a drag of its own. It hears the press on
  the way back up, so the two compete, where both used to run.
- 2026-12-16 (the builder's call): a page strip that cannot reorder takes its press from the tab's click, not a list drag that never
  starts. A press let go off the tab is then no press, and a scroll begun on the lit tab no longer selects it.
- 2026-12-16 (the builder's call): a Cmd-press on a control in a `Bar` that has a drag of its own never reaches that drag, even let go short of
  the threshold, so a Cmd-click on a slider's track there no longer sets it. The press goes to one owner, settled as it lands.
- 2026-12-16 (the builder's call): a second finger still takes a floating box or a scrolling run over from the first, as before, rather
  than being ignored as it is for an edit. Neither previews a value.
- 2026-12-16 (the builder's call): `Bar`'s reorder and a run's scroll place the point of a release the page saw. Both dropped it.
- 2026-12-16 (the builder's call): `browserReservedChord` reads a Cyrillic letter on the Russian, Ukrainian and Belarusian layouts,
  not the Serbian or Bulgarian ones. Those put most letters on other keys, so a union over them all would list nearly every Cyrillic
  letter under Mod as taken.
- 2026-12-16 (the builder's call): action entries sharing a key that an `actions` leaf's `order` does not name stay where the registry
  lists them, in a menu, a settings form and the schema editor alike. The form and the editor used to draw them together.
- 2026-12-16 (the builder's call): `ToolOptionValues.batch` and `ToolOptionPrefsStore.batch` are optional, since hosts implement both
  interfaces and a required member would break them. Over a store without one, its subscribers hear a paint swap as two sets.
- 2026-12-16 (the builder's call): a row inside a looping nested track draws its keys in the first pass only, and is shaded past it, while
  the track's own bar covers every pass. A remap's curve is read as a straight line between its ends, as its events' booking reads it.
- 2026-12-16 (the builder's call): an arrow key steps a timeline key 10 ms on the ruler, whatever its track's rate, so right is always right.
- 2026-12-16 (the builder's call): a graph lane draws no key that lies outside the window, where a dope lane still draws the part of one
  that the track's margin shows.
- 2026-12-16 (the builder's call): a `Timeline` with no label is named "Timeline", in English, as its Graph switch is.
- 2026-12-16 (the builder's call): a `SidebarPanel` fold whose animation is stopped part way ends where the fold was going, and one for a
  reader who asked for less motion never reaches `easeFold`.
- 2026-12-16 (the builder's call): the test for a containing block is `isContainingBlock` in `@weasel-js/react`, not gestures: gestures stopped
  reading styles for it on 2026-12-08, and ui, routing, and react each held a copy.

## Labkit targets, clocks and reloads (2026-12-16)

- 2026-12-16 (the builder's call): what a mark target's picture depends on besides config is handed over as values
  (`positionValues`), not named as paths into the state: `targets` already has the state, and a value can be computed. A value that is
  `undefined` is not kept, so going from `undefined` to something leaves a mark solid; `null` is compared.
- 2026-12-16 (the builder's call): `TrialInfo` gained a required `mount`, so code building a `TrialInfo` by hand, as a test of
  `targets` does, no longer compiles without one. `<AnnotationTargets>` takes a trial without it and stands in its own.
- 2026-12-16 (the builder's call): an op left out of a saved history says so itself (`sessionOnly`), rather than guide ops taking
  names a scene rebuilds as no-ops, which would leave an Undo step after a reload that does nothing. Such an entry is not
  counted in `droppedEntries`.
- 2026-12-16 (the builder's call): `runTo` is on `ClockHandle`, and works on a seekable clock too. A time the clock has passed pauses it
  where it stands rather than throwing.
- 2026-12-16 (the builder's call): an export of a `canvas` target draws the layers the trial shows, its `timed` ones where the
  clock has them, and not the hidden ones. The guide's step 34 used to leave its moving marker out; it is now in the picture.
- 2026-12-16 (the builder's call): `labStale` still reloads for an HTML page's edit, and for a page with no lab or a lab held `still`.
  It does nothing for a page whose HTML never went through vite's `transformIndexHtml`, which then neither reloads nor says so.
- 2026-12-16 (the builder's call): pressing a toast's action dismisses the toast, and a toast with one still goes after `ttlMs`.

## Near-viewport rechecks, theme prefs aliases and labkit's declarations (2026-12-16)

- 2026-12-16 (the builder's call): while a clip hides an element, `useNearViewport` reads its box once a second on one timer per
  document, rather than holding observers on it and its clip: six observers a tile took an idle frame of 1,000 tiles from 0.4 to 4.1 ms.
  Its answer can lag a layout move by a second, on content nobody can see.
- 2026-12-16 (the builder's call): in `themePrefsSchema`, a token that follows one edited as text is a text leaf itself, though its
  own value is a number or a color today. The other way was for the form to swap the row's leaf, which left nowhere to store a pinned `calc()`.
- 2026-12-16 (the builder's call): labkit's declarations are emitted by TypeScript 7, where the rest of the packages' come from 6.0
  through tsup. Its bundle differs from 6.0's only in quote style and the order of two unions.

## Transform Again in 3D, stale replay, measured direction and interpolator throws (2026-12-16)

- 2026-12-16 (the builder's call): what an op remembers between replays (`Op.replayMemory`) belongs to the op, and `packages/history`
  carries it unread. The alternative, the engine skipping the return of any op that reported a no-op, would have silenced
  `onSkip` for a placeholder on the way back.
- 2026-12-16 (the builder's call): only adds and removals tell a node from a replacement under its id. An edit of one (`kit:setPose`,
  `kit:setData`) still replays onto whatever holds the id, so an untracked edit that rebuilds a node keeps its older entries.
- 2026-12-16 (the builder's call): a HUD reads the direction its canvas element computes unless told otherwise, so a HUD already on a
  right-to-left page changes sides. Its windows, labels and loupe stay as they were.
- 2026-12-16 (the builder's call): a tween's interpolator is made from where the interrupt will leave the target, and made again only
  when the target turns out to stand elsewhere, as under a setter that rounds. One that throws only then leaves the key canceled.
- 2026-12-16 (the builder's call): duplicating a group in a scene that stores world poses (`IDENTITY_POSE_COMPOSITION`) leaves the
  copied children where the originals are, as dragging the group does.

## Core paths, the P3 pass (2026-12-16)

- 2026-12-16 (the builder's call): `clipRibbon` and `clipWindow` change shape rather than gaining a second form: lengths per
  subpath, `ranges` for one window, `trim` at three floats. The 2026-12-06 ruling asked for the layout change; that it breaks a
  shader written against the old one was not raised.
- 2026-12-16 (the builder's call): `cullDrawCommands` culls text commands, by their laid-out glyphs, on every canvas that culls and
  not only in a region render. It always kept them before.
- 2026-12-16 (the builder's call): a marquee or lasso over a text node's overflowing glyphs takes it, as a click there does, and the
  `centers` lasso still reads the pose box's center. A text node with a background counts the lines past it as its
  silhouette too, so `clip: 'outline'` on one no longer cuts them.
- 2026-12-16 (the builder's call): `textLineBounds` allows a line a tenth more than its characters' advances and their
  positive kerning (added pair by pair since scour fix 1709), and half an em for what a shaper adds. Text it will not bound (a joined or reordered script with a shaper registered, small capitals, a
  script run, a case change past ASCII, an emoji made by a variation selector) is laid out by the first pick that misses it.
- 2026-12-16 (the builder's call): a node whose pose box stands wholly in a region or a culled view is painted without asking its
  `paintBounds`, so a command such a node draws far outside its box is kept where it used to be dropped.

## Voice limit on the audio thread (2026-12-16)

- 2026-12-16 (the builder's call): the engine's pool still picks the voice to steal whenever the main thread runs ahead of a start.
  The voice processor picks only for a start the main thread missed, and the pool then takes its answer. Making the processor the
  one arbiter would have cost the steals of node voices their sample-exact handoff.
- 2026-12-16 (the builder's call): in a stall, a worklet note on a bus full of node voices still starts, one past the limit, since
  nothing on the audio thread can stop a node. The other way was to drop the note.
## Variable font instances, the P3 pass (2026-12-16)

- 2026-12-16 (the builder's call): `MVAR`'s line metrics change `OS/2`'s fields and not `hhea`'s, as the specification and
  fontTools have it. A font that varies its line but does not set `USE_TYPO_METRICS` keeps one line height at every weight.
- 2026-12-16 (the builder's call): an instance with `CFF2` outlines still offers no embedding. A PDF embeds no CFF face at
  all, so cutting one would serve SVG export and shaping alone.
- 2026-12-16 (the builder's call): giving an instance an embedding also makes it shaped, since a shaper reads the same
  bytes. The first layout of such a face cuts the font then: 140 ms for SF Pro's 7.9 MB, measured once.
- 2026-12-16 (the builder's call): a glyph of the variable font that cannot be read is empty in the cut font, where a
  static face with one is refused by the PDF writer and drawn as outlines.
## Nodes a gesture would add (2026-12-16)

- 2026-12-16 (the builder's call): a gesture shows the nodes it would add through a member of its own,
  `OngoingHandle.previewAdds`, rather than by `previewIds` naming ids the scene lacks, so every reader of `previewIds`
  can still look each one up.
- 2026-12-16 (the builder's call): such a node shows in every view that shows the gesture's other changes. The gesture's own view
  ghosts it; the rest, detached and worker views included, draw it in place from `scene.overrides.proposed()`. A tiled
  layer in another view leaves it out, and a gesture in a `<CanvasView>`, which publishes nothing, shows it there alone.
- 2026-12-16 (the builder's call): `insertPreview` stays an overlay. It is an outline drawn as chrome, with an anchor dot, and a 3D
  host reads its box as a screen rectangle; showing the node instead would change how every drawn shape previews and
  ask a consumer's node factory for a node on every frame.

## Imported SVG markers (2026-12-16)

- 2026-12-16 (the builder's call): an imported marker is kept in the stroke that uses it (`MarkerRef`'s `drawing`), not in the scene's
  document values as the TODO entry's design had it. In the document, every reader of a marker would need the scene handed to it
  (the ribbon's inset, bounds and picking, PDF and SVG export, the render worker), and a paste would have to carry the marker along.
  The cost is size: a save repeats a marker's data for each stroke end that uses it.
- 2026-12-16 (the builder's call): an imported marker no longer joins the marker list in the node inspector, so it can't be picked for
  another stroke there. A stroke that has one shows "Custom", disabled, as a custom dash does.

## Snap reach on screen (2026-12-16)

- 2026-12-16 (the builder's call): `SnapCollect.reachWorld` is gone, replaced by `reachBounds(probe)` and `inReach(probe, target)`. In
  3D both count only where the gesture's plane or line lets the probe land, so a target drawn within reach but off that plane is not
  offered. The resolver could never land on one.
- 2026-12-16 (the builder's call): over ground seen at a grazing angle a 3D move now snaps several units into the view, where a few
  pixels cover that much. Reach and ranking were already specified in screen px; only the cull had kept it from happening.

## Ports beside a line figure (2026-12-16)

- 2026-12-16 (the builder's call): an actor's or user's east and west ports sit at the sides of its painted box, level with its middle,
  not on its spine. Rounding used to pick between the two by where the node was; on the spine, both ports land on one point.
## Tiled layers in other views (2026-12-16)

- 2026-12-16 (the builder's call): a tiled layer in another view now shows a node a gesture would add, drawn live over
  the spots it paints in, where the section above has it left out. It is still in no tile.
- 2026-12-16 (the builder's call): every view bakes its own tiles and has its own budget, 256 MiB by default, since a tile
  is a texture of one renderer. A page of many tiled views lowers each one's `tileBudget.bytes` itself.
- 2026-12-16 (the builder's call): a change of level keeps the old level on screen until every tile of the next that was on screen
  is in, then fades the whole view. A costly layer zoomed into therefore stays soft until its last tile lands, where it
  used to sharpen from the center outward with a seam between the two levels.
- 2026-12-16 (the builder's call): an unset `fadeMs` is 0 under `prefers-reduced-motion`, for a tile's own fade and the level's
  alike, as the kit's other default durations are.
- 2026-12-16 (the builder's call): a layer with a node clipped or copied by a container on another parallax plane draws live
  rather than baking the cut as one camera saw it.

## Level of detail past text and picking (2026-12-17)

- 2026-12-17 (the builder's call): "diagram containers" covers containers, pools, lanes, and a body whose first row is a header, since
  that is what `collapsed` folds. A body with no header row always draws in full, and so does a cluster's box, whose members are not
  its children. A headed body under 80 device pixels on its longest side now shows its header alone, at 100% zoom on a 1x display too.
- 2026-12-17 (the builder's call): connectors keep their routes and go on drawing when what they join folds, as the 2026-11-19 design
  had it, so a folded container's inner connectors draw over it.
- 2026-12-17 (the builder's call): only an xychart draws as a summary. Every other kind's marks each say something of their own. A bin
  shows least, greatest and mean rather than a count, so a spike stays in sight. Axes and grid lines draw over the summary, where they
  draw under the marks, so that what a user added to the chart stays on top.
- 2026-12-17 (the builder's call): a chart with more than about one value per two device pixels is a summary at 100% zoom, which is how
  it opens. Its drag handles are off there.
- 2026-12-17 (the builder's call): `registerPlotShape` is opt-in for a host with a canvas of its own, as `registerDiagramShape` is.
  `PlotView` and WeaselChart call it.
- 2026-12-17 (the builder's call): a ladder's `fadeMs` defaults to 0, as the design had it, so nothing fades unless asked. The two
  drawings are laid over each other rather than mixed in a buffer, since a buffer for each fading node costs more than the fade is
  worth; a translucent node is denser halfway through.
- 2026-12-17 (the builder's call): in 3D a folded container's own box is no snap target, only its contents' absence is honored.

## The scour optimizations (2026-12-17)

- 2026-12-17 (my call, delegated by Mike): a `number` is finite by contract. NaN and `Infinity` are checked only where outside data enters
  (`isFiniteNumber`, `finiteOr`), `Infinity` is allowed only where a field's doc says so, and there is no branded type. `docs/conventions.md`
  has the rule.
- 2026-12-17 (my call): a labkit group whose function `enableIf` fails keeps its own switch live in the panel, as the rail already did. The panel
  used to disable it.
- 2026-12-17 (my call): a hold refuses an edit at its start, and still delivers the cancel that ends an edit already begun, with the preview
  restoring the old value sent just before it. `FillStrokeSwatch` gained `onCancel(slot)` for this, and a text field held mid-typing now puts its
  preview back.
- 2026-12-17 (my call): every mark in a held control shows `not-allowed` while disabled and `default` while read-only. A disabled timeline's
  ruler and a disabled gradient handle showed `default` before.
- 2026-12-17 (my call): devtools' `ActionTable` still words its own key specs, since it shows forbidden and optional modifiers that
  `describeGesture` leaves out.

## The releases page, icon dropdowns, and forge's Globals (2026-12-02)

- Releases page: fixes and internal changes are unlisted behind a switch (`?verbose=1`); a `fix` that is also `api`,
  `perf`, `behavior`, or `data` counts as a fix, and one that is also `breaking`, `deprecates`, or `new` does not;
  a `visual` change alone is Changed; a release of only fixes keeps its row.
- Dropdowns: any `Select` or `ComboBox` list holding one icon is a table, whatever the trigger's alignment; a list
  without icons is as it was.
- forge: the subpanels are Appearance and Typography, since labkit lifts a section's first row into a heading of the
  same name; Devtools is in neither; the toolbar and Globals menu are unchanged.
- The sweep option is named `refill`, and a sweep fills as it ends, not mid-drag; `menu` and `radio` enums draw no ramp,
  as they draw no icon; a ramp is an enum leaf, not a new pref kind.

## ClockFrames over one run (2026-12-18)

- `<HeldClock>`'s mix is read-only too where its clock is not seekable, as a `<ClockFrames>` frame's is: the two open
  the same way, and reading a run back is what fixes a frame-stepped patch's first read in both. Leaving it a live mix
  that takes `cue`, with that read still wrong, was the alternative.
- A subject whose state a patch steps by the frame costs a pass of its own after the first, since a mix cannot say
  which subjects will be read. `stepMs` on the mix avoids it.

## Read-only editing sessions (2026-12-19)

- Read-only is an option on an editing session, not a `<SceneCanvas>` prop, so a 3D host and an action's `scene` dep
  get it the same way. A prop would have been a second switch that a panel over the same scene could not see.
- A read-only session throws from a named edit and answers `false` from `applyBatch`, as a locked node and a refused
  batch do. Ignoring edits silently was the alternative; it would hide a viewer wired to editing code.
- Every node answers `isLocked` in one, so a panel over it shows its nodes as locked.
- A drag bound on a read-only canvas still previews, then goes back when let go. Leaving out the editing presets
  avoids it.
- A journal open when a session turns read-only may finish, since its edits are already in the document.
- A session `useEditingSession` makes from another session, with no `readOnly` option, follows that session's switch
  live, with no host render. `createEditingSession` still takes the source's value only when it opens. A host's own
  `setReadOnly` on the held session stands until the source turns or the option changes.
- The hook turns its session's switch before any layout effect of the commit that changes it, a child's included, and
  tells the session's subscribers in its own layout effect afterward.

## Minimap markers, resize behaviors, and drops beside connectors (2026-12-19)

- A minimap's `markers` are its other views; the main one keeps the indicator rather than becoming a marker.
- `FeaturePreset.resizeBehaviors` joins the `resizePolicy` dep rather than the resize binding, so `transform.again`
  replays them, and a source a child of the canvas publishes for that dep drops them.
- A dragged mark with `derivePath` and no `derivePose` never reparents on a drop, in any scene and into any container,
  a plain group included. Before, a canvas with no `canDropInto` reparented one into a group. A page drop still moves
  it to another page with what it follows.

## Audit scour fix 768 (2026-12-19): SwatchGrid

- 2026-12-19 (the fixer's call): palettes sharing one ring too short for them all each take a swatch's room first, and
  the rest goes by how much longer each is; the space between them narrows, to nothing if it must, before either has less
  than a swatch. Each taking a share in proportion to its length alone, with the space held fixed, was the alternative.

## Audit scour fix 819: text run grammars

- 2026-12-22 (the fixer's call): The Markdown reader and writer reject duplicate marker spellings in a run grammar. Each delimiter and repeat count identifies one marker.

## Audit scour fix 851: forge global pins

- 2026-12-22 (the fixer's call): `defineShellConfig` rejects a global name containing a dot. The lab uses dots to
  separate path segments, so such a name cannot identify a single global pin.
- 2026-12-22 (the fixer's call): `defineShellConfig` rejects duplicate option values within a global. A pin stores
  the value alone, so every option in the same global needs its own value.

## Audit scour fix 862

- 2026-12-22 (the fixer's call): a drag handle yields at the threshold to a session inside it that already
  holds the pointer. An inner handle that returns no payload ends its session so the enclosing handle can drag.
- 2026-12-22 (the fixer's call): A layer group buffers members whose composites read the backdrop, so those
  composites apply inside the group before the group's result joins the stack.

- 2026-12-22 (the fixer's call): An empty visible layer participates in its group when the composite changes
  uncovered pixels. A hidden layer or a layer whose draw failed contributes no pass.

- 2026-12-22 (the fixer's call): A tiled layer whose commands blend against the layer's backdrop draws live
  until its content changes. A blend inside its own isolated buffer can still be tiled.

- 2026-12-22 (the fixer's call): A pose-write listener receives departures as shown by the session it
  subscribed through. Each departure retains its last shown position when a removal changes its report frame.

## Audit scour fix 893 (2026-12-22): devtools requests

- 2026-12-22 (maintainer ruling): Requests sent by the client carry the greeting's session tag. The page ignores
  requests naming another session and accepts untagged requests from released panels using protocol 1.
## Custom shader uniform arrays (2026-12-22)

- 2026-12-22 (the fixer's call): WebGL custom shader arrays report the linked active length, which can be shorter than the declaration when the shader leaves its tail unused. WebGPU reports the declared length.
- 2026-12-22 (the fixer's call): Whole-array uploads drop extra elements with a development warning. A declared-length upload can include elements WebGL optimized away. Partial elements still throw in development, and short values zero-fill the remainder.
- 2026-12-24 (scour fix 1735, D23): An array of WGSL records is written member by member through GL's active-uniform paths (`lights[1].pos`, `a[i].b[j]`, `s.b`), which WebGPU now resolves by walking the reflected struct, rather than as a flat run of mixed members under the bare name. One `uniforms` map then means the same on both backends, and each value keeps its member's type (f32 beside i32 or u32); a flat mixed run has no WebGL equivalent. The bare name of a plain array or a one-member wrapper struct still fills it whole.

## Marker draw commands (2026-12-22)

- 2026-12-22 (the fixer's call): `markerDrawCommands` returns groups for a head’s own paint so its paint turns with the head, as in the renderer. Keeping the path-only return type would leave a bounds-relative gradient aligned with the axes of the placed bounds.

## Text edit commit callbacks

- 2026-12-22 (scour fix 931): `UseTextEditOptions` requires `setText` or `onChange` to persist committed text.
  Both callbacks are allowed, and `onChange` takes precedence when supplied.
## Audit scour fix 936 (2026-12-22): routing interactions

- 2026-12-22 (the fixer's call): a control sweep whose release the page missed commits its last held point.
  The next move proves that the button was released, but does not tell the sweep where that happened.
## Audit scour fix 939 (2026-12-22) geometry corner interpolation

- 2026-12-22 (the fixer's call): `lerpCorners` takes the two polygon paths so it can interpolate a
  corner shared by the same pair of anchors at both ends as one corner. Editing either alias clears
  the other's spec. A sharp endpoint keeps its stored shape while the interpolated radius is zero.
- 2026-12-22 (the fixer's call): `resolveCorners` preserves the path variant in its return type.
  Polygon refinements can be lost when corner expansion replaces their fields.
- 2026-12-22 (the fixer's call): Drape measures and draws along the expanded outline, with the position
  of a cut anchor at the arc-length midpoint of its corner. Each half-cut and trimmed run maps to its
  corresponding part on the live outline.

## HUD menus on narrow canvases

- 2026-12-22 (the fixer's call): HUD panels fit within the canvas width. Labels and trailing content share
  the available width, and number steppers share their column when it is too narrow for full-size buttons.
## Audit scour fix 943: Forge story tests

- 2026-12-22 (the fixer's call): When another `runStory` starts in the same document, the earlier run rejects and
  releases its host. Resolving the earlier run would let a test pass even if its play or check never finished.
## Curve editor keyboard context menus

- 2026-12-22 (the fixer's call): A keyboard context menu belongs to the layer and anchor containing the focused mark.
  A pointer context menu goes to the topmost layer that hits the pointer.

- 2026-12-22 (the fixer's call): A drag on a built-in curve layer uses the current interaction options on each
  move. A function layer that becomes noninteractive stops applying movement while the pointer is held.
## Audit scour fix 946 (2026-12-22)

- 2026-12-22 (the fixer's call): the DOM ItemList adapter accepts an explicit empty message size inside its padding,
  as it does for group heads. A size override covers line breaks, icons, and custom components without having
  measurement infer their layout from a React node. Null and undefined still select the default dash.
- 2026-12-22 (the fixer's call): an ItemList overlay is container content and remains mounted when the last row
  disappears. A caller can use it to offer a drop into an empty list.
- 2026-12-22 (the fixer's call): the first pointer to press a movable cut owns the list's drag until it releases or
  cancels. A simultaneous press on another cut cannot replace its preview.
- 2026-12-22 (the fixer's call): a horizontal ItemList draws the drop seam just inside the marked row at its
  logical edge. The seam follows the list's CSS direction and stays visible at either end of the scrollport.

## Shared tile bake budget

- 2026-12-22 (the fixer's call): Layers waiting for the shared bake budget take turns with the first bake allowance, in the order they started waiting.

## Scrolled pose adapters

- 2026-12-22 (the fixer's call): `viewPoseAdapter` returns the `PoseAdapter` interface. Consumers can keep the original adapter to call subtype-specific methods.

## Gradient stop insertion from the keyboard (2026-12-22)

- 2026-12-22 (the fixer's call): Add stop inserts halfway to the next stop along the gradient. At the last stop,
  it uses the previous stop, so the button inserts within the gradient's existing span. A gradient needs two stops
  to offer this insertion.
## Audit scour fix 951: d3 animation geometry

- 2026-12-22 (the fixer's call): an animated `d3Bind` for non-rect poses requires an explicit
  `poseDescriptor`. Bindings without an animator can omit it, and animated rect bindings keep
  the rectangle default (d3 D40).

## Audit scour fix 963: EffectList edits

- 2026-12-22 (the fixer's call): `EffectList` widens edited names and enabled flags in `onChange` while preserving each item variant's other fields. Callers with literal names or enabled flags validate edited items before storing them in a narrower type.


## Audit scour fix 963: FitLabel form changes

- 2026-12-22 (the fixer's call): `FitLabel` refits when form content changes, including rendered element types, keys, and comparable props. A caller can change the label's key to refit changes hidden in state, callbacks, or class instances.


## Audio test fixtures (2026-12-22)

- 2026-12-22 (the fixer's call): the fake buffer source starts no earlier than the context clock and
  keeps the buffer position already reached when playback rate or detune changes. Recomputing position
  from the latest rate would rewrite elapsed playback. A zero rate pauses the playhead, and a negative
  rate moves it toward the beginning.

- 2026-12-22 (the fixer's call): the spectrum helper requires at least one full window and throws
  on a shorter clip. A zero-padded partial frame would use a different amount of signal from the
  full frames that the measurement averages.
- 2026-12-22 (the fixer's call): graph test fixtures reject repeated input port names before
  creating nodes. A named port identifies one input gain.

## React element refs (2026-12-22)

- 2026-12-22 (the fixer's call): Element ref hooks reconcile on owner commits and on child-list mutations in
  known roots. Suspended frame loops also reconcile on requests. A ref assignment with no DOM mutation, or an
  initial target mounted in a document that nothing yet names, needs an owner commit or an explicit frame request.
## Audit scour fix 1203 (2026-12-23): storage

- 2026-12-23 (the fixer's call): an edit to URL fragment storage made over an anchor, while `hashchange` events are
  still to be delivered, is replayed over the records of the last fragment those events name, and the fragment is
  written again. Keeping the edit on the older records it was made over was the alternative.
- 2026-12-23 (the fixer's call): `cloneEqual` and `cloneEqualNow` count the order of an object's keys, and of an
  array's named ones, as a structured clone keeps it and as JSON stores already do. Ignoring order was the alternative.
- 2026-12-23 (the fixer's call): `pickFile` called while a pick from the same user gesture is open resolves null at
  once with a warning, as it does with no gesture. The next trusted `pointerdown` or `keydown` lets another pick open,
  without settling the one that never reported. Queuing the second pick until the first settles was the alternative.

## Audit scour fix 998 (2026-12-22): storage

- 2026-12-22 (the fixer's call): URL fragment storage rejects writes when there is no window. Resolving without
  persisting was the alternative.
- 2026-12-22 (the fixer's call): reads and subscriptions retain the last records while the fragment holds an anchor
  or other foreign text. Reporting the records as deleted until the next write was the alternative.
- 2026-12-22 (the fixer's call): IndexedDB subscriptions retry failed reads of announced changes. Delivering the
  announcement payload when the database cannot confirm it was the alternative.
- 2026-12-22 (the fixer's call): JSON storage warns when a record contains shared object references. JSON
  writes a separate copy at each reference, so reading it back loses the shared identity.

## Mesh gradient rendering (2026-12-22)

- 2026-12-22 (the fixer's call): The mesh gradient predicate exposes the mesh fields on a `Paint`. Its
  predicate omits the extension's discriminant so the built-in `Paint.kind` union stays closed.

- 2026-12-22 (the fixer's call): A mesh color matrix applies only where patches cover the shape.
  Its alpha bias can reveal a transparent patch, and gaps between patches stay empty.
## Audit scour fix 1035 (2026-12-22): renderer.testing.parity~b1

- 2026-12-22 (the fixer's call): The fake WebGPU device advances canvas frames through explicit presentation.
  Submitting GPU commands leaves current canvas textures available for later submissions in the same frame.
## React kit settings snapshots (2026-12-22)

- 2026-12-22 (the fixer's call): declarative settings readers use the provider's render snapshot.
  A changed effective leaf updates all readers so render and layout use the same values in one commit.
  Equal effective settings reuse the previous snapshot.

## React element movement (2026-12-22)

- 2026-12-22 (the fixer's call): A movement frame that cannot detect motion by intersection ratio
  shares a once-a-second geometry recheck while the document is visible. A move can be reported
  about a second late in that case.
## Registered image reloads (2026-12-22)

- 2026-12-22 (the fixer's call): A successful load on a registered image element refreshes its texture and invalidates retained surfaces even when the URL and natural size are unchanged.
## Preference control and unit inputs

- 2026-12-22 (the fixer’s call): `unitScopedPrefUnit` requires a scope chain starting with the root and throws for an empty chain.
- 2026-12-22 (the fixer’s call): Preference choice bindings use `null` for no selection so a control remains controlled. A deselect clears only a clearable leaf.

## Aligned glyph strokes

- 2026-12-22 (maintainer ruling): Each aligned glyph stroke clips against its own glyph outline, including when vertex colors paint the ribbon.

## Registered paint fragment coordinates

- 2026-12-22 (maintainer ruling): Registered paints can subtract the renderer's fragment origin to keep their screen position across offscreen passes. Paints that read raw fragment coordinates bypass retained tiles and use the destination's pixel coordinates when painted through atlas text.
## Effect reach in culling

- 2026-12-22 (the fixer's call): `cullDrawCommands` accepts per-axis device scales so effect reach follows independently rounded buffer dimensions. A numeric scale still applies to both axes.

## Aligned glyph strokes

- 2026-12-22 (the fixer's call): inner and outer outline strokes clip against each glyph's fill, including when their paint uses per-anchor colors.

## Omitted custom uniforms

- 2026-12-22 (the fixer's call): shader commands, effect passes, and paint bindings read omitted custom uniforms as zero and omitted samplers as unset. Kit uniforms keep the values the renderer supplies.

## Effect program handles

- 2026-12-22 (the fixer's call): effects require a handle from `registerEffect`, which retains its effect discriminant through structured cloning and still works with shader precompilation.
## Focus reveal on curved rows

- 2026-12-22 (the fixer's call, scour fix 1092): An item wider than its curved scroll run keeps its position while it
  covers the run. If it leaves either edge uncovered, reveal aligns that edge. Aligning alternate edges on successive
  focus events within the same item made the row move back and forth.
## Diagram reorder release

- 2026-12-22 (the fixer's call): Reorder previews check drop permission on each move. Release checks permission again against current state and uses the release point to decide whether it is inside the reorder region.

## Diagram curved waypoint reversals

- 2026-12-22 (the fixer's call): When successive axis-aligned waypoint legs reverse direction, each leg follows its own tangent at the reversal.

## Diagram router commands

- 2026-12-22 (the fixer's call): Router commands reflect the effective router. An unavailable router key uses Straight and makes its command active when every selected connector uses that fallback.

## Diagram layout route writes

- 2026-12-22 (the fixer's call): Layout applies a planned label position only to the label whose room it measured. If that label is missing or locked, layout leaves the remaining labels where they are.
- 2026-12-22 (the fixer's call): An edge ranked against a containing region gives up prior layout-owned ports, waypoints, and label placements. It draws from its actual endpoints, as in the data builder.

## Diagram orthogonal port facing

- 2026-12-22 (the fixer's call): Orthogonal routes honor the sign of each port's dominant axis, including on aligned legs. A leg that cannot honor its port directions directly jogs outward, using endpoint bounds for clearance when supplied.

## Diagram route snapping

- 2026-12-22 (the fixer's call): A route bend snaps along the resolved facing of a port, including the diagonal of an unrotated corner port. Ports without a facing and neighboring stops offer both canvas axes.
## Audit round 1102 (2026-12-22): WebGL render targets

- 2026-12-22 (the fixer's call): A WebGL target keeps its logical dimensions when either dimension is zero and
  allocates at least one texel on that axis, matching WebGPU. When its attachment formats share no multisample
  count, WebGL uses single-sample storage.

## Audit scour fix 1127 (2026-12-23): geom's length tables

- 2026-12-23 (the fixer's call): `pointAtLength` on a path that covers no distance answers the first subpath's point,
  even when that subpath is a lone `M` and a later one of no length has a segment. The later one used to answer.

## Audit scour fix 1123 (2026-12-22): forge's loupe captures

- 2026-12-22 (the fixer's call): a Pixels lens gives up on a capture after 208 s, `no answer within 208 s`. That is the
  longest a working endpoint takes, plus the 10 s a status ask allows for the transport: 30 s for Chromium to start
  (`LAUNCH_DEADLINE_MS`, Playwright's own default, now passed to it), then a full queue of 8 captures at 20 s each and
  1 s to close. A shorter limit would fail captures that are only waiting their turn.
## Audit scour fix 1128 (2026-12-23): geom's warps and constraints

- 2026-12-23 (the fixer's call): A perspective plane warp of a path whose outline reaches the map's horizon, where it
  would divide by zero, warps bilinearly, as one with non-convex corners does. The alternative was a `RangeError`.
  Shapes sharing one warp decide this each for themselves (geom.warp D16).
- 2026-12-23 (the fixer's call): `applyPathWarp` warps a path's drawn outline, so a warped rounded corner is plain curves
  and carries no corner spec; `warpPath` still keeps specs unless `expandCorners` is set. A held warp keeps its source's
  specs, and one saved with them on its result still resolves; its next edit stores the new result (geom.warp D15).
- 2026-12-23 (the fixer's call): A constraint link made in a reference frame measures everything but `fixed` in that frame:
  horizontal, vertical, lengths, and angles as well as coincidence. A link whose anchors were level only in the world now
  reads as broken where its projections differ (geom.constraints D49).
- 2026-12-23 (the fixer's call): A dragged anchor that several `onPath` constraints bind settles where their segments
  cross, near where it was dragged, and the segments stay put. Where they share no point it can reach, it stays where it
  was dragged and their free ends move (geom.constraints D50).

## Audit scour fix 1141 (2026-12-23): input still in progress when its view closes

- 2026-12-23 (the fixer's call): a pending long-press, a multitouch, a WebKit pinch, or a carry's leave whose view has
  closed runs on no view, unless the closed view's dispatcher still holds its handle, which then hears it. The first
  three used to go on in the root view, or in a new view with the closed one's id.
- 2026-12-23 (the fixer's call): `yieldKeys` stands aside for a canvas on its own registry only when that canvas is in
  the same window, as it does for an open keymap.
## Audit round scour 1129 (2026-12-23): keymaps

- 2026-12-23 (the fixer's call): a `closeInnermost` queued in a raw input closes the level that was innermost when it
  was called. A level opened later in that input stays open, even above the closed one.
- 2026-12-23 (the fixer's call): `describeGesture` words a multitouch `Two-finger touch` and `Two-finger tap`, and a
  drop, carry, and paste `Drop`, `Drag in`, and `Paste`. Hover alone has no word.
- 2026-12-23 (the fixer's call): a keymap key's chip always names its keymap, whose leader's `shortcut` is absent when
  the leader is unbound, needs Ctrl or Meta as such, or is a pointer gesture. `ShortcutInput.leader[].shortcut` is
  optional for it, a breaking type change.
- 2026-12-23 (the fixer's call): while `captureGesture` waits, a keyboard's context menu goes to the page unless
  `contextMenu` is among its kinds. It takes only what a press it holds or just saw released raises, for up to 500 ms.

## Audit scour fix 1145 (2026-12-23): actions, their scopes, and the last operation

- 2026-12-23 (the fixer's call): a root or a yoke resolves through the mounted canvas activated last, so when the active
  one unmounts the one used before it takes over, as it does for the keys, rather than the newest mounted. Using an
  outer canvas after one nested in it makes the outer one active.
- 2026-12-23 (the fixer's call): a gesture held as the last operation can be adjusted only while the descriptor it
  started from is still the one registered. An action registered under its id since, a rebuilt copy included, refuses the
  adjustment and dismisses the panel; a retune does not. A command's rerun still runs whatever is live for the id.

## The loupe's color readouts

- 2026-12-22 (the fixer's call, scour fix 1110): Token and Contrast read past an element whose `opacity`, or whose
  ancestor's, is 0, to what is drawn beneath it, though a hit test finds the faded one first. Contrast takes
  `-webkit-text-fill-color` for the text where it is set, since that is what paints it.
- 2026-12-25 (the ruling's direction, scour fix 1904): Token and Contrast read one list of what is painted at the
  point, built from the whole hit stack. Token names the topmost paint that contributes there, as declared and with its
  own alpha: a translucent overlay is named over what it covers, never passed for its backdrop, while a fully
  transparent box is passed through. Where that paint is an image, a gradient, a replaced or SVG element, or a clipped
  background, Token says the color is undetermined rather than naming a fallback color it hides.
- 2026-12-25 (the fixer's call, scour fix 1904): Contrast composites a translucent paint lying over the chosen text
  onto both the text and its background, as the eye sees them through it, rather than reading only what lies beneath
  the text. Where what lies over the text is opaque, it reports no text.

## The loupe's comparisons

- 2026-12-25 (the ruling's direction, scour fix 1904): a comparison's arg applies only where the story under the lens
  has a value-holding leaf at its path that takes its value: the leaf's kind, and one of its options where it lists
  them. Elsewhere the story renders as it is, and the lens's label says the arg is not in this story. The comparison
  stays on the lens, so moving back to a story that takes it applies it again. It is decided once, in
  `resolveComparison` from the trial's schema, for Live copies and Pixels captures alike; an unknown schema leaves the
  args as they are. Scoping a comparison to the story it was chosen on was the alternative.

## Audit scour fix 1144 (2026-12-23): Safari's trackpad pinch

- 2026-12-23 (the ruling's direction): a claimed WebKit pinch holds back ctrl-wheel for 250 ms after its last sample, and
  only over the surface it runs on, where it had held every ctrl-wheel in the page until `gestureend`. The end may never
  come. The cost: after a pause longer than that, a wheel copy arriving ahead of the next `gesturechange` zooms once.
- 2026-12-23 (the ruling's direction): a surface whose only pinch binding names a `direction` keeps Safari's page zoom off
  for the whole gesture, in both directions, since a start is prevented before its direction is known. It claims the pinch
  only at a change its binding takes, so a surface around it may still run the other direction.
## Audit scour fix 1136 (2026-12-23): fill tessellation

- 2026-12-23 (the fixer's call): `tessellate` and `tessellateStroke` number a mesh's `anchorA` and `anchorB` by the
  path as authored. A point a cut corner adds is on that corner's anchor. `extractPolylines` keeps numbering the path
  with its corners cut, since curve positions count that outline's segments; its doc says so.
- 2026-12-23 (the fixer's call): a `Polyline` carries the `origin` its points are measured from, as `Mesh` and
  `LengthTable` do, and `points` stay offsets from it. Adding the origin into the points was the alternative; the
  readers that pair them with the path's origin would then count it twice.
- 2026-12-23 (the fixer's call): where a rebuilt fill boundary passes from one outline's edge to another's, each edge
  keeps its own anchors' colors to the corner, which takes two mesh vertices at one position. A triangle on both
  edges is split at a point inside it that carries a neighboring corner's color. One vertex a corner, colored by
  the edge leaving it, was the alternative; the arriving edge then blended toward the other outline's color.

## Audit scour fix 1151 (2026-12-23): text run grammars

- 2026-12-23 (the fixer's call): a run grammar marker that lists a flag twice turns it on, as if listed once, in
  `markdownToRuns` and `runsToMarkdown` alike. Reading each listing as a toggle, so a doubled flag cancels, was the
  alternative; `RunMarker.flags` names the flags a marker turns on, and that list has one reading, so it does not throw.
- 2026-12-23 (the fixer's call): a run grammar whose delimiter is a line break (LF, CR, VT, FF, NEL, U+2028, or U+2029)
  throws in `markdownToRuns` and `runsToMarkdown`, since the format keeps line breaks as text inside a run. Letting a
  custom grammar consume them as markers, and saying so in the contract, was the alternative.
- 2026-12-23 (the fixer's call): where `runsToMarkdown` respells a change its grammar cannot say directly, it measures
  the styling it drops in grapheme clusters of the text shown, and may open or close a flag between two clusters of a
  run. On equal loss it makes fewer changes inside runs, then writes the shorter string. Keeping runs whole and
  counting escaped output was the alternative, which let an escape or where a run happened to be cut decide how much
  styling survived.

## Audit scour fix 1159 (2026-12-23): a stagger's `onTick` form

- 2026-12-23 (the fixer's call): `animator.stagger(items, delay)`'s `.tween` and `.spring` refuse, in the types, their
  `onTick` form for items whose type a target fits: `unknown`, `object`, `{}`, or an interface a target satisfies. A
  target among them would be moved, by values typed apart from its own. Such a caller names a `target` or uses `.each`.

## Audit scour fix 1161 (2026-12-23): reading Lottie

- 2026-12-23 (the fixer's call): where parameters of a built shape, or shapes joined into one path, move in a way no one
  easing of the outline says, `readLottie` keys the outline at every whole frame of the file, straight between frames, and
  warns. The other choice was to keep the file's sparse keys, wrong between them, with the same warning.
- 2026-12-23 (the fixer's call): a Lottie path whose first key has no vertices is laid down as the first key that draws and
  hidden until then, where lottie-web throws on one. An importer reports or draws what it reads, never drops it unsaid.

## Audit scour fix 1163 (2026-12-23): Stoat's Save during a color drag

- 2026-12-23 (the fixer's call): Chapter 11's Save refuses while a journal is open, saying `Finish the color edit first`,
  as `loadState` and `jumpToHistoryIndex` do. Committing the journal first was the alternative; it would end the user's
  edit from another control. Core's `encodeSceneDocument` still writes a scene whose journal is open.
## Audit scour fix 1138 (2026-12-23): dispatch prediction and press ownership

- 2026-12-23 (the fixer's call): `resolveAll` gives an action whose invoker does not run on the input a verdict of its
  own, `cannot-run` with `reason` `'wrong-stage'` or `'misbound'`, and a dispatch record's walk names a carry stage an
  action does not run at `wrong-stage`. Both used to read as outranked or as an empty handle.
- 2026-12-23 (the fixer's call): `resolveAll` and `explain` mark every binding a hover would run `would-fire`, so a hover
  may have several, since a dispatch runs them all. `resolveOnly` and the record's `fired` name the first.
- 2026-12-23 (the fixer's call): an ongoing action started by a drop or a paste reads its items from a new
  `InvocationCtx.arrival`, `{ items, via }`. Like any one-shot input's, its handle commits at once (2026-12-25).
- 2026-12-23 (the fixer's call): when an action is begun again from inside a `beginUiOngoing` of it (from its `start`, a
  subscription, or the prior handle's end), the later begin keeps the action and the earlier returns `null`. A nested
  begin inside `start` used to be committed in favor of the outer one.

## Audit scour fix 1147 (2026-12-23): the gesture dispatcher

- 2026-12-23 (the fixer's call): a release that first crosses a drag's threshold is a move to that point and then a
  release. An action that declines or passes there hands the drag to the next candidate, which starts at the press,
  hears the move, and commits. It used to end the drag, and a pass was ignored.
- 2026-12-23 (the fixer's call): every pointer drag's trail ends at the point it lifted, with no stylus state unless a
  move had reached that point. A drag already started hears no extra move for it.
- 2026-12-23 (the fixer's call): a drag that a new press on its pointer replaces commits with its own last point, delta,
  and trail. It used to commit at the new press with no travel.
- 2026-12-23 (the fixer's call): a wheel activates the surface whose dispatcher handled it, wherever inside it landed: an
  outer canvas that takes a nested wheel first, or once the nested one left it, gets the keys. They go to that
  surface's first attached dispatcher with its keyboard on. With none, handling moves no keys, though a nested canvas
  that left the wheel to it keeps those it took when the wheel reached it. A wheel nobody handles still activates the
  innermost surface running the channel.

## Audit scour fix 1149 (2026-12-23): route conflict reflection

- 2026-12-23 (the fixer's call): `ToolScopes.ruleContext`, also an option on `useContributions` and `useTools`, says
  whether the dispatcher has a `getRuleCtx`. It defaults to true, as `<SceneCanvas>` mounts one. False, the route
  conflict check reads no `eligible` rule and no capability, and ties a gated binding with an ungated one.
- 2026-12-23 (the fixer's call): a hotkey action and a held tool that tie on some presses, and meet on another where the
  tool is the active one, report both the tie and the shadow, since they are different presses with different outcomes.
  A shadow is left out only when every press the pair shares is one the tie was found on.

## Audit scour fix 1146 (2026-12-23): routing's actions and bindings

- 2026-12-23 (the fixer's call, major changeset): `Dispatcher.beginUiOngoing`'s `admit` answers the action and deps to
  start, or `null`, where it answered a boolean. When the prior handle's commit makes another scope active, the edit
  begins there, on that scope's dispatcher (routing.interactions.actions.bindings D36, D37).
- 2026-12-23 (the fixer's call, minor changeset): outside dispatch, an `eligible` rule is asked in the view the run's
  params name, as `enabled` already was; with none named, the rule context is read as published
  (routing.interactions.actions.bindings D46).
- 2026-12-23 (the fixer's call): an action item's key escapes `:` as `~1` and `~` as `~0` in its variant's part, as a
  JSON pointer does `/`, so the last colon parts id from variant. A saved key naming a variant whose own key holds
  either character no longer resolves (routing.interactions.actions.bindings D47).
- 2026-12-23 (the fixer's call, minor changeset): a shortcut list adds a chip for a keycap only a spec's `code` names,
  and gestures exports `usKeyNameOf` and `isLayoutKey` for it. Beside a listed non-ASCII character, a letter or
  punctuation `code` adds none: it is read as where that character sits (routing.interactions.actions.bindings D43).
- 2026-12-23 (the fixer's call, major changeset): `Action` and `CommandOptions` are unions admitting `variants` or
  `settings`, not both, and an `actions` prop entry giving one drops the other from the action it overrides
  (routing.interactions.actions.bindings D40).

## Audit scour fix 1139 (2026-12-23): geom's corners and crossings

- 2026-12-23 (the fixer's call): `cornerAt` answers for a corner the first anchor and the end of a closing line both
  name under either index, with the spec it is drawn by: null under both where the first anchor holds a zero radius
  over a cut stored on the closing line's end. It used to read the one slot it was asked for, as `cornerSpecAt` still does.
- 2026-12-23 (the fixer's call): `crossingsAmong`, behind `mergeRegion` and grown outlines, reports two curves as crossing
  only where they meet to within their coordinates' rounding and pass to each other's other side, or one ends on the
  other at an angle. Curves within four millionths of their size of each other used to count, and so did a touch, two
  curves running along each other, and a curve that ends running along another.

## Audit scour fix 1171 (2026-12-23): diagram off-page tags and outlines

- 2026-12-23 (the fixer's call): the off-page pass owns a tag by what it is, not where it sits: a node whose
  `diagram.offPageTag` names an end and whose first dependency is the connector. A node that only holds a tag's
  generated id is never retexted or deleted, and the pass inserts the tag under the next free id (`…-2`). A copied tag
  that depends on a copied connector is adopted, its trait's `edge` rewritten. Trusting the id was the alternative.
- 2026-12-23 (the fixer's call): an off-page tag takes its connector's layer and its `hidden` flag, the connector's own
  or an ancestor's; a hidden layer is not copied, since the tag shares the layer. A locked tag is left as it is, as a
  locked connector is.
- 2026-12-23 (the fixer's call): a port cast onto a custom outline closes an open run of three points or more exactly
  when the path's own `openFill` says a fill closes it (`fillsOpenSubpaths`), and otherwise meets only the drawn line.
  It never reads the node's paint, since layout and port labels resolve ports with no node data. An open outline that
  draws no fill sets `openFill: 'none'`.
## Audit scour fix 1166 (2026-12-23): ui's inline markdown

- 2026-12-23 (the fixer's call): An `InlineMarkdown` star directly after `/` never closes a mark when anything but
  punctuation follows it on the line, so `*Copy src/* to backup*` keeps the wildcard inside the emphasis; at the line's
  end, or before only punctuation to it, it may still close, as in `*see src/*`. Closing on it whenever whitespace
  followed, as other punctuation does, was the alternative.
- 2026-12-23 (the fixer's call): `InlineMarkdown` pairs `*` and `~~` runs on a delimiter stack, CommonMark's way, with
  its rule of 3 for star runs that could both open and close, so `**a*x*b**` holds emphasis inside strong text. An
  opener that a pair uses only part of keeps the rest as text before the mark, so `~~~a~~` reads as `~` and struck
  `a`; it used to read as struck `~a`. The glob rules above still decide which runs open and close.

## Audit scour fix 1166 (2026-12-23): forge's trial theme

- 2026-12-23 (the fixer's call): forge's frame publishes the Theme, Density, and Mode globals' theme to every story
  but labkit's through `ThemeContext`, with no wrapper element, so `ModeScope` galleries show the selected theme in both
  modes. Any story component that reads `useThemeOptional`, such as `useHud`, now follows the selected theme too
  rather than its built-in fallback.
- 2026-12-23 (the fixer's call): the theme forge publishes to a story, labkit's included, carries the Font globals'
  families and keeps the selected theme's name, so `useThemeUiFont` draws the face the page shows. Weight, width, and
  italic stay in the page's CSS alone, since no theme token holds them.

## Audit scour fix 1173 (2026-12-23): weasel copies on a canvas that cannot paste

- 2026-12-23 (the fixer's call): on a canvas that cannot paste a weasel copy (`ingestion.clipboard.enabled` false, or an
  adapter without `commitPaste`), a `text/plain` SVG carrying the copy in its `<metadata>` lands through `kit:svg` as a
  picture, while the raw weasel JSON flavors (the custom MIME, and `text/plain` JSON) are still claimed and declined
  inert, so they never land as a text node. A content handler's predicate `match` is handed the arrival's ctx to decide
  this, and none when `couldClaim` asks.
- 2026-12-23 (the fixer's call): `SelectionApi.get()` and `adapterMethods.getSelection()` answer the store's own array
  typed `readonly NodeId[]`, and every selection getter and setter in core's adapter contracts reads and takes
  `readonly` arrays, rather than `get()` handing out a copy per read: stores keep their array's identity on purpose for
  readers that compare by it, as `applyClick`'s range anchor now does. A caller that sorts or pushes copies first.

## Audit scour fix 1180 (2026-12-23): labkit's lenses

- 2026-12-23 (the fixer's call): a clone source's root selector that matches a shape inside an inline SVG copies the
  whole SVG, since a shape copied out of it draws nothing. Skipping the match for the next one out was the alternative.
- 2026-12-23 (the fixer's call): labkit's own Pixels cells are drawn at the screen's density whatever DPR the lens asks
  for, so the pixel grid over them lines up. The pixels enlarged are the canvas's own either way.
- 2026-12-23 (the fixer's call): with Grid on in Difference, which draws no grid, the toggle reads "Grid does not show in
  Difference". Drawing a grid there was the alternative.
- 2026-12-23 (the fixer's call): a lens's own reticle takes a press where it lies over that lens's toolbar or zoom, as a
  later lens and its reticle do, since a reticle is painted after its body. Keeping a lens's chrome above its own
  reticle was the alternative.
- 2026-12-23 (the fixer's call): a lab loupe given more than `MAX_LENSES` parked lenses (`createFullLoupe({ lenses })`,
  `<LabLoupe lenses>`) throws a `RangeError` as it mounts. Parking the first eight and warning was the alternative.
## Audit scour fix 1177 (2026-12-23): what an in-place text edit saves, and which edit wins

- 2026-12-23 (the fixer's call): `useTextEdit`'s `onInput` drafts and its commits carry only what the configured writers
  save: everything with `onChange`, else `runs` only with `setRuns` and `style` only with `setStyle`. With `setText`
  alone, bolding a word still shows in the overlay but sends no draft and writes nothing. Declining the styling was the
  alternative.
- 2026-12-23 (the fixer's call): when `startEdit` on another node commits the open edit and that commit's callbacks open
  an edit of their own, theirs stays open and the outer call opens nothing, as a standalone commit already behaves.
  The outer call winning was the alternative, and closed the callback's edit before it ever had an overlay.
## Audit scour fix 1178 (2026-12-23): TokenPanel's scale and value fields

- 2026-12-23 (the fixer's call): a `TokenPanel` font weight outside the nine stays among the options, after them, for as
  long as its row is drawn, once the token has had it. A free-text weight field was the alternative.
- 2026-12-23 (the fixer's call): retyping the text a `TokenPanel` number field shows commits the amount shown, so 1.23456,
  shown as 1.2346, becomes 1.2346. A field focused and left untouched still commits nothing.
- 2026-12-23 (the fixer's call): while focus is in a `TokenPanel` group's rows, its swatch family, or (since 2026-12-25,
  scour fix 1781) its scale, each of the group's tokens stays in the section and the arrangement it was drawn in,
  whatever its value or type now says, and a family or scale stays one however few of its tokens are left, until focus
  leaves them. A scale still lets go of a step that is no amount. A window that loses focus does not end this.
- 2026-12-23 (the fixer's call): `TokenPanel`'s `onChange` and `onInput` take a list of `{ name, value }` changes, one call
  per edit, rather than a call per token. A second, optional callback for group resets was the alternative, and would have
  left the per-token path losing resets in a host that writes from its rendered state.
- 2026-12-23 (the fixer's call): the ends of a `TokenPanel` scale's track round outward to amounts its slider writes, so
  5px, 8px, and 12px run from 3px to 18px; a step finer than it writes is still the low end. Where fewer than two amounts
  it writes fit on the track, the scale draws its fields alone. Raising the four-place cap was the alternative, and the
  fields would not have shown it.
- 2026-12-23 (the fixer's call): `Slider` thumbs at one place on the track, to the pixel, share the topmost one's hit area
  evenly in list order along the track, for a press and a right-click alike; one press used to reach only the last. Partly
  overlapping thumbs keep the parts they show. The focused thumb now draws over the rest. On a whole ring 0 and 1 are one
  place (2026-12-25, scour fix 1743): a pile there gives the side before the seam to the thumbs at 1 and the side after it
  to those at 0, the side each can move toward, list order deciding within each end. The ends of a nearly closed arc are
  partly overlapping thumbs and keep the parts they show.
- 2026-12-23 (the fixer's call): a `TokenPanel` scale switched to another rule is fitted in one unit: that of its first
  step standing where the rule puts it, else of its first step with an amount. A step in another unit counts as what the
  rule gives it, and forge counts one as the theme's own value. Converting rem or em would have meant guessing a font size.

## Audit scour fix 1185 (2026-12-23): `ListEditor` entries

- 2026-12-23 (the fixer's call): when its owner changes a `ListEditor`'s list so that there are more or fewer entries
  alike than before, nothing says which came or went, so a draft open on one of them is dropped. Keeping it on the entry
  at the same place was the alternative, and could write it over a different one.
- 2026-12-23 (the fixer's call): Enter in a `ListEditor` text entry opens the add menu when there are several kinds, and
  the kind chosen goes in after that entry; it used to add the first kind. A declared default kind was the alternative.
## Audit scour fix 1186 (2026-12-23): core's pose animations

- 2026-12-23 (the fixer's call): `AnimationHandle.cancel` and `Animator.cancel` take `{ commit?: boolean }`, as
  `Target.stop` and `HoldHandle.release` do, and a stagger, loop, or timeline hands it to what it runs. `cancelKey` and
  `cancelAll` take nothing and commit, as before.
- 2026-12-23 (the fixer's call): a node an undo brings back after its removal is a new node to what was animating it, as
  one `loadState` builds is: the old flight stops, and the node shows at its stored pose. Resuming the flight was the
  alternative. Its pose target is made afresh, so it takes the descriptor the next lookup names.
- 2026-12-23 (the fixer's call): a `rewind` tween given a `from` away from the document's pose runs back to that `from` when
  undone, then rests on the undone pose, the exact reverse of how it opened. Bending the way back to end on the undone
  pose was the alternative.
- 2026-12-23 (the fixer's call): a `rewind` move that turns keeps the size of its time scale and not its sign: one played
  backward and then undone travels toward the undone pose at the same pace.
- 2026-12-23 (the fixer's call): a pose animation that records its op travels to the pose the scene stored for it, which a
  `quantize` rule may have rounded. Its own unrecorded commit used to write the unrounded pose over that. With
  `recordOp: false` the pose is written as given, since edit passes run on recorded edits only.
- 2026-12-23 (the fixer's call): each `rewind` move records an entry of its own that no coalesce window merges, since it
  follows its own undo. A move without `rewind` still merges with the last one on the node, as nudges do.
## Audit scour fix 1182 (2026-12-23): index pages whose stories fail or stand apart

- 2026-12-23 (the fixer's call): a custom index page is handed only the stories that loaded, and forge lists those that
  failed, each with its error, ahead of the page. Handing the failures to the page on `IndexContext` was the
  alternative, and left them silent on every page that did not read them.
- 2026-12-23 (the fixer's call): a custom page's `Variants` for an isolated story shows the reason and link once,
  rather than once per value.

## Audit scour fix 1187 (2026-12-23): rigs

- 2026-12-23 (the fixer's call): `Rig.bake` throws, before it writes anything, when a skinned node is shown and the rig
  has a `restPath` of its own with no `storePath` to put the bent path back where that reads it. Writing `data.path`
  regardless was the alternative, and left the node showing its old outline. Posing and baking whole-node bindings still
  need no `storePath`.
- 2026-12-23 (the fixer's call): a `useRigNode` rig's `bake` stops every animation and hold on its target, and any still
  running on a target it took over from, committing none of them. Letting them run on, relative to the baked rest, was the
  alternative, and moved the nodes off the frame just baked. A `bindRig` or `useRig` rig's bake still leaves them running.
- 2026-12-23 (the fixer's call): a `Skeleton` has an optional `frame`, a matrix ahead of every root joint, and
  `placeSkeleton` sets it to the node's drawn box frame and leaves the binds as stored. Folding the frame into each root's
  bind was the alternative, and a turn and two scales cannot hold the skew. A delta on a root joint now acts along the
  node's axes, and a root the bone tool draws on a turned node is turned with it. `frame` is never written to node data.

## Audit scour fix 1187 (2026-12-23): animating adapter wrappers

- 2026-12-23 (the fixer's call): on an adapter without `poseTarget`, a `setPose` through an `animateLifecycle` wrapper
  ends the node's entrance, and the pose written stands. Letting the entrance run on was the alternative, and wrote over
  the pose on the next frame.
## Audit scour fix 1189 (2026-12-23): devtools' transport, session, and serializer

- 2026-12-23 (the fixer's call): object keys count toward `serialize`'s `chars` limit, and keys that read the same once
  cut are numbered (`long…`, `long… (2)`), so no entry is lost. Leaving keys whole, past the stated cap, was the
  alternative.
- 2026-12-23 (the fixer's call): `createWindowPageTransport` and `createWindowPanelTransport` take no `target` window.
  Each hears only what its own window posted to itself, so that a cross-origin frame cannot steer a canvas, and a
  handshake with another window could never complete. Accepting same-origin frames was the alternative.
- 2026-12-23 (the fixer's call): `PageTransport` and `PanelTransport` hand their listeners `unknown`, and
  `isDevtoolsEnvelope` narrows to an envelope whose message is unchecked. Dropping malformed messages in the window
  transport was the alternative, and would leave the sender of a malformed request waiting on a page that never answers.
- 2026-12-23 (the fixer's call): `serialize` writes an object's enumerable symbol keys under `$symbols`, as
  `[symbol tag, value]` pairs, counted after the string keys against `items`. A string key per symbol was the
  alternative, and would confuse two symbols that share a description.
## Audit scour fix 1191 (2026-12-23): soft modes and the mode machine

- 2026-12-23 (the fixer's call): a mode machine is the only writer of its mode. `ModeMachine.registry` is a
  `ReadonlyModeRegistry` with no `setMode`, in the type and at runtime, and everything that only reads a mode takes
  that type. Making `setMode` on a machine's registry enter and leave modes was the alternative (`modes~b1` D18).
- 2026-12-23 (the fixer's call): discarding a soft mode with `journalSoftModes` off restores the redo stack it opened
  with, applying entries a push evicted again and undoing them, so those come back under new ids. It does not when the
  discard had to record a `Discard` entry, or for entries the host dropped with `dropRedo`. Leaving them lost was the
  alternative (`modes~b1` D11).
- 2026-12-23 (the fixer's call): `History.dropBranch(id)` cuts a kept branch at entry `id` wherever along it that
  entry is, where it had done nothing unless the branch started there (`modes~b1` D25).
## Audit scour fix 1874 (2026-12-25): soft-mode discard moves into the history

- 2026-12-25 (the ruling's direction, `modes~b1` F34): an unjournaled soft mode's discard is
  `History.beginSession()`, a required member of `History`, rather than modes rebuilding a rollback from `observe()`
  steps. The session logs each op that changed something before any listener hears of it, and `discard()` takes them
  back all or none, then notifies once with a new `'discard'` step whose `applied` holds what it applied. A required
  member was chosen over an optional one because the mode machine has no correct fallback without it.
- 2026-12-25 (the fixer's call, F34): a discard asked for while one runs, or after one, does nothing; `discard()`
  throws while a journal is active or one opened in the session is still open, and the session stays open. A journal
  opened before the session and committed during it is not taken back, since its writes were not made in the session.
- 2026-12-25 (the fixer's call, F34): what the 2026-12-09 and 2026-12-23 entries record stands: edits the history no
  longer reaches are taken back by one `Discard` entry, which then leaves the redo stack empty, and entries the host
  dropped (`dropRedo`, `dropBranch`) stay dropped. An entry a push or the branch cap evicted comes back under a new id
  only when `onEvict` reported it; with no `onEvict`, nothing heard it leave, and it comes back under its own.
- 2026-12-25 (the fixer's call, F34): the entries a session pushed and a discard removes are reported to `onEvict`,
  since they have left the history for good.

## Audit scour fix 1198 (2026-12-23): `UnitField`

- 2026-12-23 (the fixer's call): a `UnitField` step is available when it lands on another value than it starts from, and
  a field showing nothing starts from no value, so any landing is a step: with `minValue={0}`, ArrowDown, the wheel, and
  Decrease all commit 0 there. A step with nowhere to go is refused by all three, and text typed stays for blur or
  Escape. Refusing 0 from an empty field, as the wheel and the button did, was the alternative.
- 2026-12-23 (the fixer's call): a required `UnitField` with no committed value is invalid even while it shows typed
  text, with the browser's own message for an empty field, so a `requestSubmit` from a shortcut is refused rather than
  submitting nothing. Submitting the typed text was the alternative; it may not read, or the caller may refuse it.

## Audit scour fix 1196 (2026-12-23): paint, grouping, Duplicate, and Select All

- 2026-12-23 (the fixer's call): Group and Ungroup keep the paint a node shows. A new group holds `'inherit'` for a fill
  or stroke that a member inherits and the group's `data` does not state, when it lands in a container; a member that
  would still show another paint, and a child freed from the group it inherited from, has the inherited value written
  to it. Leaving `'inherit'` in place was the alternative, and repainted the node.
- 2026-12-23 (the fixer's call): a paint gesture previews and writes nothing while any of its remaining targets is
  locked, though it started unlocked, after the 2026-11-22 call for a locked target at the start.
- 2026-12-23 (the fixer's call): Select All clears the selection when the asking view has nothing to select. Leaving it
  as it was, which the guide described, was the alternative, and left Delete acting on artwork the view does not show.
- 2026-12-23 (the fixer's call): Select All leaves out a group with children that shows nothing in the asking view: no
  box of its own, and nothing drawn under it at any depth. A group with some visible content is selected whole, so
  Delete after it removes its hidden members too, as it does for a pressed group. A group with no children is selected.
- 2026-12-23 (the fixer's call): an Alt-drag clone makes no copies when a locked parent or layer would refuse them, as
  Duplicate, now disabled with `Locked`, does not.
## Audit scour fix 1199 (2026-12-23): the prefs schema

- 2026-12-23 (the fixer's call): where two leaves declare a `pair` with the same later leaf, that leaf joins the row of
  the later of the two, which can neighbor it (`prefPairRows`). Rejecting the schema as conflicting was the alternative
  (`prefs-schema.scope~b1` D25).
- 2026-12-23 (the fixer's call): `PrefLeaf` still admits a built-in `kind` missing a field that kind needs (a `union` with
  no `variants`), since the type cannot tell it from an app-defined kind. `prefLeafLacks` names the field at run time: a
  store warns of it at creation and keeps the value as stored, a form draws a placeholder, and a menu a disabled row.
  Closing `PrefCustom` was the alternative (`prefs-schema.scope~b1` D24).
## Audit scour fix 1200 (2026-12-23): affordance regions

- 2026-12-23 (the fixer's call): `AffordanceRegion` is a union pairing each shape with the paints that can be drawn over
  it, so a square over anything but a point, or a ring over anything but an annulus, does not typecheck. A layer still
  skips such a paint handed to it untyped. Drawing nothing and accepting the pair was the alternative
  (`core.affordances` D3).

## Audit scour fix 1201 (2026-12-23): the views of a prefs form

- 2026-12-23 (the fixer's call): `SelectionPanel` asks its renderers for an alias by the alias's own key before its
  target's path, as `PrefsForm` and `PrefsBar` do, where it had asked by the target's path alone.
- 2026-12-23 (the fixer's call): in a map's editor, a stored row whose key is retyped to one that cannot be stored
  stands for its old entry while the owner refuses the write, so that entry gets no second row. A write the owner takes
  late, after drawing once with the old record, brings back the rows as they were typed.
- 2026-12-23 (the fixer's call, rewritten 2026-12-25 by scour fix 1754's ruling): in a `TokenField` with a `maxLength`,
  pasted, dropped or composed text is split at its commas, and a token past the limit stays in the field to be
  shortened, as text `create` refuses does, a single pasted token included. The limit holds each token, not the
  field: typing cannot grow a token past it.
- 2026-12-23 (the fixer's call): a settings rail's resize handle runs from 120px to the widest rail its layout draws, at
  most 360px. A narrow form draws the owner's `railWidth` cut to that and reports nothing; a drag or a key there reports
  the narrower width, and one given up leaves `railWidth` as it was.

## Audit scour fix 1202 (2026-12-23): diagram themes

- 2026-12-23 (the fixer's call): applying a theme gives a lane no fill, and drops one an earlier theme change gave it
  unless its `ownStyle` lists `'fill'`, so a rethemed pool matches one built in the theme. Painting lanes with their
  bodies' fills in the builder too was the alternative (`diagram.theme~b1` D7).
- 2026-12-23 (the fixer's call): the shipped themes are frozen all the way down, so a write to one throws. A font object
  for each was the alternative, and left a shipped theme open to change under every document naming it by id (D21).
- 2026-12-23 (the fixer's call): `diagramThemeFromTokens` takes a new option, `rootFontSize`, for a `--wzl-font-size` in
  `rem`, and `paper`'s size where a `rem` comes without it. Assuming a 16px root was the alternative (D17).
- 2026-12-23 (the fixer's call): each diagram text but a container's, pool's, or lane's title records the theme size its own was last set against, as
  `data.themeFontSize`, and a theme change moves it from there. Text built in a `font` or `style` of a host's own, with
  no theme named, records none and moves from the scene's theme until a theme is applied (D9, D11).
- 2026-12-23 (the fixer's call): while a lock on a body or any of its rows keeps it from being laid out again, a theme
  colors its unlocked rows and changes no row's font; they catch up at the next theme after the lock is gone. Letting
  the unlocked rows grow in place was the alternative, and overlapped them (D15).

## Audit scour fix 1205 (2026-12-23): path-tools' constraint links and marks

- 2026-12-23 (the fixer's call): an edit that would renumber or drop a locked constraint link is refused, as a lock
  refuses any other write to the node. Writing the renumbering past the lock was the alternative
  (`path-tools.constraintLinks~b1` D25).

## Audit scour fix 1206 (2026-12-23): the lite loupe

- 2026-12-23 (the fixer's call): a lite lens stays on a still pointer while its host scrolls or moves under it, and goes
  away once a hit test finds the host no longer there. It used to ride along with the host (`labkit.loupe.lite~b1` D34).
- 2026-12-23 (the fixer's call): a lens's factor is client px per client px, whatever scales its host and the element it
  is drawn in. `LensSourceRequest` and `LensSlotProps` gain a required `slotScale` for it, a breaking change; a
  `LensCapture` that leaves out the new `drawn` is taken as drawn at `factor`, as forge's captures are
  (`labkit.loupe.lite~b1` D26).

## Audit scour fix 1230 (2026-12-23): the selection outline and its mask

- 2026-12-23 (the fixer's call): a shape-following outline goes round the ink a node paints, so a stroke with no fill is
  outlined inside as well as outside, and a hollow shape in front masks only where its stroke, as dashed and trimmed,
  paints. A shape with neither is outlined by its silhouette and masks nothing. Outlining the silhouette's outside alone
  was the alternative (`editing.chrome~b1` D18).
- 2026-12-23 (the fixer's call): with `outline.mask`, selected nodes still share one outline, so a selected node's ink
  also removes the faint copy `mask.hidden` draws of another's outline beneath it, as an unmasked selection does.
  Showing the faint copy through a selected node in front was the alternative (`editing.chrome~b1` D14).
## Audit scour fix 1204 (2026-12-23): text on a canvas

- 2026-12-23 (the fixer's call): `startEdit` on the node already being edited moves the caret where `caret` says and
  focuses the overlay, keeping the draft and its undo history. With no `caret` it leaves the selection alone, rather
  than selecting the whole text as an opening edit does (`text-tools~b1` D19).
- 2026-12-23 (the fixer's call): a text edit ends when its node, a parent, or its layer locks or hides: a lock cancels
  it, since a locked node takes no write, and a hide commits what was typed. Undoing a change so that the node hides
  commits too, which drops the redo stack. Canceling on both was the alternative, and would lose typed text
  (`text-tools~b1` D12, D21).
- 2026-12-23 (the fixer's call): a double-click opens the text a pick finds under it: on a text's lines, past its box
  included, inside its containers' clips. Blank space in a pickable text's box opens nothing, where the whole box did.
  A `pickable: false` text still opens from anywhere in its box, as Stoat's labels do, but only where no text's lines
  are under the point (`text-tools~b1` D20, D24).
- 2026-12-23 (the fixer's call): the text editing overlay is cut by its containers' clips while typing, as the canvas
  cuts the glyphs, so a caret can sit in text that does not show. Uncut while editing was the alternative, and showed
  text the canvas hides. Text edited for a path effect that hides it is not cut (`text-tools~b1` D25).
## Text editing (2026-12-23)

- 2026-12-23 (the fixer's call): a line break typed at a caret between two styled runs takes the run before it, as a
  typed character does. Leaving the browser to put it in the run after was the alternative (`text-dom.typing~b1` D52).
- 2026-12-23 (the fixer's call): a browser undo or redo that cannot be canceled runs, and then the edit's own step
  replaces what it left. With no step to take, what the browser did stands as a step of its own (D49).
- 2026-12-23 (the fixer's call): `isEditorChrome` is asked about a pressed or focused element and then about the host of
  each shadow root around it, so a toolbar built as a component counts by its own element (D39).
## Audit scour fix 1217 (2026-12-23): guides

- 2026-12-23 (the fixer's call): a `Guide` and the lists `useGuides` takes and hands out are read-only types, so a change
  goes through the store and reaches its subscribers. Copying the list on each read was the alternative, and would have
  cost `getGuides` its identity between changes (`guides.guides~b1` D26).
- 2026-12-23 (the fixer's call): `createReplaceGuideOp` between two ids removes `from`'s guide and puts `to` where it
  stood, or over a guide already holding `to`'s id. Refusing two ids was the alternative (D17).
## Audit scour fix 1218 (2026-12-23): isometric tile charts

- 2026-12-23 (the fixer's call): tile charts share a trace through an object from `useTileTrace`, passed to each as
  `trace`, which holds a claim per hovered or focused tile. `traced` overrides what one chart shows and `onTrace` hears
  every change of the trace, one made in another chart included; the pair is no longer documented as the way to share.
- 2026-12-23 (the fixer's call): `IsoTile`'s props refuse `onClick` without a `name` or a `title`, a breaking type change
  (D23). A generic fallback name was the alternative, and would have hidden the omission.
## Audit scour fix 1247 (2026-12-23): sliders

- 2026-12-23 (the fixer's call): a slider painter's `ctx.fractionToPosition` is an offset from the painted box's left
  edge in both directions, matching `ctx.shape`. An offset from the reading start was the alternative, and would have
  left a painter's `left:` wrong right to left (`ui.components.Slider.hooks~b1` D47).
- 2026-12-23 (the fixer's call): under `snap: 'strict'` an ordered slider thumb reaches any stop strictly between its
  neighbors, with no gap kept, and Home, End, and its aria limits name the outermost of those inside its bounds. A
  `keyStep` result takes the one nearest along the track. A drag of several ordered thumbs that would bring two onto
  one stop is cut back (D38, D41).
- 2026-12-23 (the fixer's call): `useDetents` items may repeat a value. The thumb stays on the item it last reported while
  `value` equals that item's, so an owner that turns down a move between two equal values cannot be told from one that
  took it. Requiring unique values was the alternative (D33).
- 2026-12-23 (the fixer's call): a `useDetents` drag released on the detent it last previewed commits that detent's value
  though the list changed under it, at its index now, and cancels where the value has left the list. A move to another
  detent reads the list as it is (D32).
## Audit scour fix 1227 (2026-12-23): canvas picking and raster sessions

- 2026-12-23 (the fixer's call): a raster session owns the canvas its `createCanvas` returns and loses that canvas's
  context on dispose; a caller keeping a context passes `gl`. Leaving a factory's context to garbage collection was the
  alternative, and could evict a canvas on screen (`core.canvas.viewHooks~b1` D63).
- 2026-12-23 (the fixer's call): where two pixels within the tolerance of a pixel pick show two nodes in opposite orders,
  the pixel nearer the point decides, and one read of the point's own pixel comes first. Nodes no pixel shows over each
  other rank by the view's layer order, then the document's (`core.canvas.viewHooks~b1` D64, D66).
- 2026-12-23 (the fixer's call): a caller's `geometry.pickEvery` is handed the view's layer order as `layerRanks`, and its
  answer is not re-sorted by it, since the order it returns is its own (`core.canvas.viewHooks~b1` D70).
- 2026-12-23 (the fixer's call): `regionOnCanvas` answers `null` for a region that covers none of the canvas's buffer,
  where it used to answer one pixel at the nearest edge, or past it (`core.canvas.viewHooks~b2` D68).
- 2026-12-23 (the fixer's call): a raster session's own canvas shrinks to the render at hand when its longest sides so far
  do not fit the context together, and only then. Failing the render, as a fresh session would not, was the
  alternative (`core.canvas.viewHooks~b2` D87).
- 2026-12-23 (the fixer's call): a tiled layer is baked again whole when its `drawOne` changes, so an inline `drawOne`
  bakes it on every render, and an edit under a custom `drawOne` with no `paintBounds` stales every tile. Keeping the
  tiles showed the old painter's ink, and default bounds missed what a custom painter drew outside them
  (`core.canvas.viewHooks~b2` D69, D77).
- 2026-12-23 (the fixer's call): a registered layer that `layerOrder` puts under a view no longer takes the view's
  presses. A view nested in one the canvas hides is still painted, and so still takes input
  (`core.canvas.viewHooks~b2` D52).
## Audit scour fix 1238 (2026-12-23): React hooks and their test helpers

- 2026-12-23 (the ruling's direction, built by the fixer): `actSettled` lets animation frames run while its function
  does, and holds only those still due once the function settles. Documenting that a function must not await a frame was
  the alternative (`react.hooks~b1` D57). When a held frame throws after `act` itself failed, the frame's error is logged
  and `act`'s is the one thrown (D64).
- 2026-12-23 (the ruling's direction, built by the fixer): a value handed to a `stubMatchMedia` setter from inside a
  `change` listener takes effect once every list has heard the running change, as a browser reports it in a later update
  (D58, D65).
## Audit scour fix 1251 (2026-12-23): renderer text

- 2026-12-23 (the fixer's call): a text command built while its face loads takes the face's own small capitals and script
  metrics when it is next laid out, its runs rewritten in place. Asking callers to rebuild it was the alternative
  (`renderer.text` D26).
- 2026-12-24 (the ruling's direction, scour fix 1736): a command `textCommandFromPose` built while its face loads
  takes the face's small capitals, script metrics and shrink-to-fit scale when it is next laid out, through the same
  remembered-runs mechanism as D26; a fitted pose's tracking and stroke weight follow the scale, its paints staying
  placed on the pose box. Asking callers who keep the command to rebuild it was the alternative (`renderer.text` D27,
  D30).
- 2026-12-23 (the fixer's call): a text's bounds are read from each glyph's outline and each decoration rule's own
  metrics, with the fixed margins kept as a floor for a face still loading. Wider margins were the alternative. A
  glyph's box is cached by its outline data, so nothing has to be dropped when a face loads (`renderer.text` D20, D23).
- 2026-12-23 (the fixer's call): `resolveStrokeLengths` returns a command typed with the numbers it wrote, not as the type
  it was given. That breaks a caller who declared the result as their own narrower type, whose `.px` read was already
  `undefined` (`renderer.text` D19).
## Audit scour fix 1262 (2026-12-23): labkit's trials

- 2026-12-23 (the fixer's call): a wheel over an annotation goes to the camera inside its target under the pointer, else
  to the innermost one whose element is or contains the target. A target related to no camera no longer drives one,
  where it drove whichever camera of the trial was used last (`labkit.trial.chrome` D5).
- 2026-12-23 (the fixer's call): `TrialChrome` takes its config writers as one `writes` object, `{ setConfig,
  draftConfig? }`, a breaking type change. Honoring a lone `draftConfig` was the alternative, and would have sent drafts
  to one writer and the settled value to another, splitting the undo step (`labkit.trial.chrome` D4).
- 2026-12-23 (the fixer's call): a sidebar section torn out into the workspace and then hidden, suppressed, or gone from
  its instrument keeps its stored undock record and its tile's extent, so showing it again brings its panel back where
  it was. Docking it as it hides was the alternative, and would have lost that place (`labkit.trial.chrome` D3).

## Audit scour fix 1273 (2026-12-23): forge's CSS Vars panel

- 2026-12-23 (the ruling's direction, built by the fixer): saving refuses to change a scale's rule between factors,
  ratio, and step when its base differs by an axis, as the font scale's does by density. A definition holds one rule
  for every density, so the switch would regenerate the others from bases set for the old rule
  (`forge.shell.cssVars~b1` D32).
- 2026-12-25 (the ruling's direction, built by the fixer, scour fix 1845): an edit of the same kind to a scale whose
  base differs by an axis branches the edited factor list, ratio, or step on that axis, keeping the old value at every
  other axis value, rather than refusing; likewise the base where the rule differs by an axis. The axes are those the
  param reads along the trial's path, through seeds; a param naming a seed is branched instead of writing the shared
  seed. A rule the definition already generates the same steps with at the edited base is not written, so switching
  the rule away and back saves nothing. A change of kind is still refused, since a kind cannot branch
  (`forge.shell.cssVars` D44).
- 2026-12-25 (the ruling's direction, built by the fixer, scour fix 1845): the CSS Vars panel shows a theme token
  at the value the trial's own root computes, which the frame's vars report now carries for every manifest token the
  root gives a value, marked `unreferenced` where no stylesheet reads it so the Story tab is unchanged. Having
  `ShellConfig.trialTheme` return a `Theme` was the alternative. Until a report arrives the value comes from the
  trial's theme as the page last wrote it, at the trial's axis values; a theme with no definition shows the token
  unset rather than weasel's value. An in-document trial's watch also observes the head, so tokens regenerated in
  place there are reported (`forge.shell.cssVars` D38, D39).
- 2026-12-23 (the ruling's direction, built by the fixer): saving an edited scale removes a pin on any step the scale
  generated, for the density or other axis values the trial shows, so the theme gives what the trial showed. Writing
  the generated value as another pin was the alternative, and would detach the step from its scale for good (D21).
- 2026-12-23 (the ruling's direction, built by the fixer): the CSS Vars panel saves only into the theme its trial shows,
  which the new `ShellConfig.trialTheme` names from the trial's globals. A trial on a theme with no definition file
  offers no save and says why. Its overrides and scale edits still work (D22).
## Audit round 1081 (2026-12-22): bars

- 2026-12-22 (the fixer's call): curved bars honor flexible spacers, including the spacer from `Bar.Group end`.
  Drawn spacers share unused run length equally, leaving one gap at the seam of a closed run. Treating the spacers
  as zero length for placement was the alternative and contradicted their push-to-end contract.

## Audit scour fix 1184 (2026-12-23): Bar

- 2026-12-23 (the fixer's call): a read-only `Bar` refuses a reorder, as a disabled one does, by its own props or a
  scope around it: it marks no units and names no shortcuts, and a drag under way ends unreported. Leaving the order
  editable while read-only holds the cells' values was the alternative (ui.components.Bar D19).
- 2026-12-23 (the fixer's call): `wrap` wins over `overflow="menu"` on a straight `Bar`: its cells take another line and
  none folds. Filling the lines its host has height for and folding the rest was the alternative, and `wrap` is
  documented as running on rather than overflowing (ui.components.Bar D20).
- 2026-12-23 (the fixer's call): `Bar`'s `rootAttrs` and `Bar.Item`'s `attrs` are typed `BarAttrs`, which leaves out
  `style`, `className`, `role`, and the bar's own `aria-label` and `aria-orientation`. Exposing a typed `style` and
  composing it with the bar's was the alternative, and `className` covers it (ui.components.Bar D48).
- 2026-12-23 (the fixer's call): a `Bar` draws its keyed children and its `Bar.Item`s with an `in` in `order`, with or
  without `onReorder`, by the rule a schema's settings follow: a key the order does not list keeps its place. Children
  with no key, dividers, and spacers stay put, and a group moves with its dividers. Leaving the order to the caller
  and saying so in the docs was the alternative (ui.components.Bar D27).
## Audit scour fix 1175 (2026-12-23): editing's Boolean operations

- 2026-12-23 (the fixer's call, scour fix 1175): under `strokes: 'unfilled'`, an unfilled operand whose stroke inks
  nothing (no paint, or a ribbon that covers nothing) keeps its path, so an unpainted cutter shape still cuts in the
  Pathfinder actions. Under `'include'` the same operand gives nothing.
- 2026-12-23 (the fixer's call, scour fix 1175): `commitBooleanPieces` refuses saved operands whose sources changed
  since they were resolved, answering `noop` with `operands-changed`: each source is resolved again with the options
  it was read with, and its path and paint compared by value. Recomputing the pieces was not open, since the caller
  cut them; committing them anyway would overwrite the edit.

## Audit scour fix 1175 (2026-12-23): editing's active paints

- 2026-12-23 (the fixer's call, scour fix 1175): `ActivePaintsProvider` reads `initialFill`, `initialStroke`, and
  `initialFocus` once, on mount, and reads `defaults` each time a reset or the none toggle uses it; its paints are
  new only when `paints` or `values` is. It writes the starting paints into `values` in a layout effect, so a render
  that never commits writes nothing. `createActivePaints` called directly still writes them when made, unless told
  `seed: false`.


## Audit scour fix 1339 (2026-12-23): quantity's kinds

- 2026-12-23 (the fixer's call, scour fix 1339): `zoom` picks percent or multiplier on the text it shows, so a readout
  commits back to itself: a factor shows as a percentage up to `205%` and as a multiplier from `2.1x`, and `2x` never
  shows. The ruling asked for the multiplier rounded to a tenth to decide (2.05 showing `2.1x`), but then 2.049 shows
  `205%`, which commits 2.05 and shows `2.1x`; whole percents and tenths cannot share a cutoff at 2.05.
- 2026-12-23 (the fixer's call, scour fix 1339): typed duration text reads days (`2d`, `1d 2h`), since a value may
  already be tagged `d`, though the display still writes no days. `m` is duration's own shorthand for a minute and
  never reaches the unit catalog, so `5 meter` is NaN rather than five minutes.
- 2026-12-23 (the fixer's call, scour fix 1339): every term of typed duration text, not only its seconds, reads a number
  with one mark and digits after it as a decimal in `.` or the locale's mark: `1.500ms` in `de-DE` is 1.5 ms, where it
  was 1,500. Reading the seconds term alone that way was the alternative, which would give one text two grammars.
## Audit scour fix 1318 (2026-12-23): prefs schema conditions and builders

- 2026-12-23 (the fixer's call): `visiblePrefSubtree` and `filterPrefSubtree` return a `PrefGroup` for a group and
  `visiblePrefSubtree` a `PrefLeaf` for a leaf, not the type they were given, since pruning removes keys that type
  names. A result type with every key optional was the alternative, and cannot describe nested object fields
  (`prefs-schema.conditions~b1` D33).
- 2026-12-23 (the fixer's call): `prefSectionLeaves`, `prefLeafAt`, and `prefLeaves` throw for two leaves sharing a key
  under one section root or in one object, in whichever sections they sit. The readers that answer a condition or a
  status do not check again and take the first. `PrefSchemaEditor` still opens such a schema, marks both rows, and says
  why it draws no preview. Letting the last leaf win was the alternative (`prefs-schema.conditions~b1` D22).
- 2026-12-23 (the fixer's call): `PrefAction` is a union, so a leaf naming no `action` must carry a `run`. A leaf left
  with neither, as one read back from JSON is, still draws, as a disabled button. Reporting it through `prefLeafLacks`,
  which would draw a placeholder in its place, was the alternative (`prefs-schema.conditions~b1` D19).
- 2026-12-23 (the fixer's call): a `pref` builder's options that change what its leaf holds (`auto`, `encoding`) are
  read only from the options passed, so `pref.enum<T>(…, { encoding })` does not compile: drop the type argument.
  A builder refuses `clearable`, and drops it from a wider object handed in untyped; write the literal for a clearable
  leaf. Typing the leaf by a defaulted type argument was the alternative (`prefs-schema.conditions~b1` D20, D21, D27).
## Audit scour fix 1319 (2026-12-23): editing's move action

- 2026-12-23 (the fixer's call, scour fix 1319): a move behavior that writes a node's data without changing the
  geometry in it leaves that geometry to follow the pose; one that changes the geometry has the last word on it. The
  geometry is each top-level field the `geometryProjection` changes. Taking any `setData` as the geometry's was the
  alternative, and left the path behind when only a label changed.
- 2026-12-23 (the fixer's call, scour fix 1319): in one release each dragged root lands as it would dragged alone: by
  its layout, the page rule, or reparent-on-drop. Letting the first of those to move any root claim the whole
  selection was the alternative, and left a mark nested in a group behind when a page child beside it changed page.
- 2026-12-23 (the fixer's call, scour fix 1319): a page child or pasteboard root whose dragged box lands on another page
  than the pointer's is not reparented at the pointer, and a page or group is asked only about the roots that would land
  in it, with what the release already sends it. A refusal counts only when some root would land there.

## Audit scour fix 1349 (2026-12-23): diagram edges

- 2026-12-23 (the fixer's call): double-clicking a connector whose middle label is hidden edits nothing, as for a
  locked one. It opened a text edit on the hidden label (diagram.edges D19).
## Audit scour fix 1350 (2026-12-23): diagram bodies

- 2026-12-23 (the fixer's call): `DiagramView` reports Release members as an `onMove` for every shape the region
  held, and a `box` for every container in it that has one, before the `release`. Storing them pins what was released
  where it stood. Reporting only the region's id was the alternative, and let the next build place its members afresh.
- 2026-12-23 (the fixer's call): a port on a body's `ports` row meets the outline straight across from its label, at
  its row's height. Where the outline has nothing at that height, as in a figure's label strip, it sits on the edge of
  the body's box, not of the padded row.
- 2026-12-23 (the fixer's call): `applyDiagramEdit` and `applyNodeResizes` with `pin: false` unpin what the edit
  moved, including an item the author had pinned. Leaving an existing pin alone was the alternative.

## Audit scour fix 1392 (2026-12-24): forge's accessibility sweep

- 2026-12-24 (the fixer's call): forge's focus-ring sweep reports a stop it could not compare focused and not, such as
  one in a trap that lets focus go nowhere else or one that goes when focus leaves it, instead of passing it as
  ringed. A stop that loses focus for good while compared ends the walk, which the sweep reports too. An entry in
  `apps/forge/a11y.known.ts` can excuse either. Only a visible difference counts as a ring, never a style change alone.
- 2026-12-24 (the fixer's call): forge's accessibility sweep follows the story tests' rule for an isolated story: it does
  not judge one, the test page not being a document of its own, and reports it as a skipped test holding its reason.
- 2026-12-24 (the fixer's call): the forge workshop's Weight global reaches the text of a labkit story, as Font, Width,
  and Italic already did. At the global's default of 400 those stories draw at 400, as every other story does, rather
  than at the light weight labkit gives a real lab. Leaving labkit's weight in place was the alternative.

## Audit scour fix 1362 (2026-12-23): the schema editor's attributes pane

- 2026-12-23 (the fixer's call): in the unit editor, an accepted suffix refused because another row holds it waits on
  screen and is stored as soon as that row is renamed or removed. Leaving it refused until it is typed again was the
  alternative, and would show a valid name that is not stored (`prefs-editor.PrefSchemaEditor.panes~b2` D22).

## Audit scour fix 1426 (2026-12-24): routing's menus

- 2026-12-24 (the ruling's direction): a menu's row for a list entry writes or removes only while the entry it drew
  still stands at its place: the entry is unchanged, or the list has the same length and no other entry changed.
  Anything else drops the write, and removing an entry from the menu itself drops the writes of the rows drawn after
  it. Counting places alone was the alternative, and edited the wrong entry after a deletion (routing.menus D42).
- 2026-12-24 (the ruling's direction): an enum that is an entry of a list or a map is a submenu named for the entry
  ("Quality 2", "Desktop") holding its options. Elsewhere in a menu an enum stays inline radio rows. A disabled heading
  row above each set of radio rows was the alternative (routing.menus D52).
- 2026-12-24 (the fixer's call): Backspace or Delete on a highlighted clearable number row clears it, in the DOM menu
  as in the HUD's, which has no field to empty. A clear chip in the HUD's row was the alternative (routing.menus D43).
## Audit scour fix 1444 (2026-12-24): paint's colors, gradients, and tweens

- 2026-12-24 (the fixer's call): `isPaint` narrows to `{ kind?: string; color?: unknown }`. It claimed a string `color`
  that nothing checks on a registered kind. Refusing a registered paint whose `color` is no string was the alternative
  (`paint.color` D10).
- 2026-12-24 (the fixer's call): `gradientForBounds` with `units: 'bounds'` ignores the box it is given and answers
  fractions spanning the painted node's box. Scaling the given box's own coordinates was the alternative, and placed
  the ramp outside the node (`paint.color` D9).
- 2026-12-24 (the fixer's call): a color past sRGB's gamut comes back at the most chroma the gamut holds below the one
  asked for, even where the ray leaves the gamut and returns, as at blue. The gamut is concave there, so hues beside
  blue differ from it by more than they did. Stopping where the ray first leaves was the alternative, and could not
  answer blue for blue's own hue and lightness (`paint.color` D14).
- 2026-12-24 (the fixer's call): `lerpStroke` against a missing stroke keeps the present one's `dashOffset`, as it
  keeps every field but the widths and the paint. It slid the offset from zero, which still holds between two strokes
  (`paint.color` D12).
- 2026-12-24 (the fixer's call): `lerpPaint` between gradients of one kind that blend in different spaces answers extra
  stops, 24 steps to a span, blended in sRGB, so nothing jumps halfway. Taking the nearer side's space, or holding each
  whole until halfway, were the alternatives (`paint.color` D18).
- 2026-12-24 (the fixer's call): an inner or outer stroke on a rect with a round, bevel, or limited miter join is cut
  from a centered ribbon twice as wide, as on any other path, so an outer round corner is an arc of the full width about
  the rect's own corner. Shifting the rect, which rounded a corner of its own, was the alternative (`paint.color` D16).

## Audit scour fix 1449 (2026-12-24): core's viewport

- 2026-12-24 (the ruling's direction): `fitViewToBounds` fits a rect with a negative width or height as the box it
  spans, as region hits and path bounds read one. Answering `null`, as for bounds with no extent, was the alternative.
- 2026-12-24 (the ruling's direction): a camera move started after `useViewAnimationOn` is given another animator stops
  whatever the old one was still adding to `viewTarget`, where it stands. Running the move on the old animator was the
  alternative, and tied the camera to a clock that may be paused.
- 2026-12-24 (the ruling's direction): a coast started from the `onEnd` of one a new `start` canceled replaces that new
  one, and one started from an unmount's `onEnd` never begins. Two coasts that each restart on `'cancel'` therefore
  replace each other without end. Letting the outer `start` win was the alternative.

## Audit scour fix 1466 (2026-12-24): labkit's stored records

- 2026-12-24 (the ruling's direction): a write made through a lab's or a `<Persistence>`'s records after it closed is
  refused, and a later `flush` or `close` answers false. It does not change the memory another holder of the same key
  still reads, as a closed cache's own late write does, since that holder would show a value that is never stored.
- 2026-12-24 (the fixer's call): two labs on one key in a page hear each other's writes in a microtask, as copies, the
  way two tabs do. Edits both make to one trial in the same task do not merge: the last one written stands in both.
- 2026-12-24 (the ruling's direction): where an instrument's `migrateConfig` throws on the config a trial was opened on
  but not on its current one, the trial loads and keeps that opening config as stored, with a warning. Leaving the
  trial out, as for its own config, was the alternative. Nothing is filled into it from the defaults, which would pin
  fields that open on auto.
- 2026-12-24 (the ruling's direction): opening a lab with no records of its own first folds any lab from before records
  whose unencoded keys sit among them (`a%3Ab` for `a:b`, `a:trial` or `a:save` for `a`) into that lab's own records. If
  that cannot be confirmed, the lab opens empty and does not persist. A layout with no `workspaces` beside it stays the
  opening lab's.
## Audit scour fix 1411 (2026-12-24): what an animated SVG shows

- 2026-12-24 (the fixer's call): a pose override's `hidden` is read by painting, picking, content bounds, and the live
  minimap fit. Snapping, select-all, exports, the lock guard, and `Scene.isHidden` keep the document's flag, so an element
  an animation reveals can be clicked and is not snapped to. Snapping to it was the alternative (`svg.smil~b1` D229).
- 2026-12-24 (the fixer's call): an animated `display` on an element also hides and shows each copy a `<use>` draws of
  it, as a browser does. Other SMIL animations of a `<use>` target still move only the element itself (D229).
- 2026-12-24 (the fixer's call): an imported `<marker>` cuts a filled shape at its viewport unless `overflow` shows it. An
  outlined shape whose ink reaches past the viewport is drawn whole, with a warning, even where a browser would only
  trim the outline's edge. Outlining the stroke first, then cutting that, was the alternative (`svg.smil~b2` D240).
- 2026-12-24 (the fixer's call): `opacity`, `clip-path`, `filter`, and `mask` on a `<marker>` itself are reported as lost
  rather than passed over in silence (D240).
- 2026-12-24 (the ruling's direction, scour fix 1411): `serializeSvg` writes a path that has an id and a stroke drawn by
  elements of its own in one `<g>` with the id, display, opacity, and fill, where the id was on the `<path>` and named
  only it. The animated writers skip a stroke track on such a path, and a fill or stroke track on a path written as
  several, with a warning. A `#id` rule setting `stroke` still misses the outline (`svg.smil~b3` D260).
- 2026-12-24 (the ruling's direction, scour fix 1411): with no `viewBox`, the animated SVG writers frame all the clip inks,
  so a drawing that grows opens smaller in its frame than it did. The resting box was the alternative, and crops it. A
  node written `display="none"` counts only where a `display` track shows it, since a `visibility` track cannot
  (`svg.smil~b3` D262).
## Audit scour fix 1435 (2026-12-24): the grid's layer, cells, and hover

- 2026-12-24 (the fixer's call): an empty scope `chain` on a `GridRegion`, or handed to `gridLines` or `containerLines`,
  reads as an absent one, the root alone, where it threw on every paint. Narrowing the type to a non-empty tuple was the
  alternative; `sceneUnitScopes` returns a plain array, so every caller would need a cast (`guides.grid~b1` D17).
- 2026-12-24 (the fixer's call): a grid axis with `from` equal to `to` draws the other axis's lines whole, as `{ at: [p] }`
  does, where they had no length and did not draw. Snapping to those lines is unchanged; dropping them from it was the
  alternative, but their crossings with the one line are real positions (`guides.grid~b1` D16).
- 2026-12-24 (the fixer's call): a grid's `accentEvery` and `subdivisions` are counts: a fraction rounds down, and an accent
  count under 1, a subdivision count under 2, or one not finite draws none. They were used raw as pitch ratios, which drew
  accents between cell lines. Rounding down matches `gridSlots` and `tileGrid` (`guides.grid~b1` D18).
- 2026-12-24 (the fixer's call): a grid layer clips everything it draws to `bounds`, so a line on their edge shows its inner
  half with or without regions. It overhung by half its width where there were no regions, and was cut where there were;
  letting it overhang in both was the alternative (`guides.grid~b1` D10, D15).
- 2026-12-24 (the fixer's call): where sibling grid regions overlap, only the later one's lattice draws, and none does where
  it has no grid, since `regionAt` answers that region. Drawing both grids over each other was the alternative.
  `GridCell` gained `outline` and `holes`, in world units, so a highlighted cell is cut as its lattice is, on the root
  too (`guides.grid~b1` D8, D11, D12).

## Audit scour fix 1475 (2026-12-24): action buttons, bars, and settings

- 2026-12-24 (the ruling's direction, minor changeset): outside dispatch, an `eligible` rule is asked in the view the
  run would take, an action's tunings included, as `enabled` already was. `trigger`, `begin`, `preview`, the last
  operation's rerun, buttons, palette rows, and menu rows all read it so. A tuning's thunk that throws names no view
  (ui.components.actions~b1 D24).
- 2026-12-24 (the ruling's direction): one edit of a `useActionEdit` control drives at most one run of its action. A
  change of actions registry cancels the run, as a change of `actionId` does. A run ended by anything else (Escape, a
  tool switch, another control beginning the action) ends the control's edit, and `shown` returns to `value` at once. A
  refused first preview refuses the edit to its end, even if the action could run by then. `useOngoingAction` still
  reopens on the next input for its other callers (ui.components.actions~b1 D28, D29, D35).
- 2026-12-24 (the fixer's call, minor changeset): `useOngoingAction` takes `onEnded`, and `UiOngoingControl` has an
  `onEnded(listener)`, the first told only of an ending its caller did not make, the second of any. `MenuSources.begin` asks only for `end` of
  what it is handed (ui.components.actions~b1 D29).
- 2026-12-24 (the ruling's direction, minor changeset): an `ActionButton`'s preview follows from whether the button is
  near, offers one, and has not been pressed since the last arrival, checked after every commit. `previewOf` is a new
  prop naming what is previewed, compared by value; a new `preview` function alone never restarts one. A press on a
  button that could not run counts as a press (ui.components.actions~b1 D22, D27).
- 2026-12-24 (the fixer's call, minor changeset): `ActionScope.target()` answers which scope an action runs in now, as
  part of `previewOf`: a shared toolbar's registry stays the same object as another canvas turns active
  (ui.components.actions~b1 D27).
- 2026-12-24 (the fixer's call): a touch shows no `ActionButton` preview, nor does the focus its tap brings. Focus from
  anything else does (ui.components.actions~b1 D32).

## Audit scour fix 1454 (2026-12-24): diagram outlines and clusters

- 2026-12-24 (the ruling's direction): a square stadium offers its rows the square inscribed in its circle, and its
  content never narrows as the box widens (diagram.outlines D15).
- 2026-12-24 (the ruling's direction): a vertical state bar lays its label out at its right. A strip at its foot was the
  alternative, and would shorten every unlabeled vertical fork (diagram.outlines D16).
- 2026-12-24 (the ruling's direction): `registerOutline` throws on a name starting with `~turned:`. Letting such a
  registration replace a turned outline was the alternative (diagram.outlines D19).
- 2026-12-24 (the ruling's direction): a component narrower than 58 px lays its rows out under its glyph when that
  region has more area than the one beside it (diagram.outlines D22).
- 2026-12-24 (the ruling's direction): the chain layout gives overlapping side runs tracks of their own even where the
  side gap grows by one. Two halves of a fan that only meet at a shared port still share (diagram.clusters D4, D10).
- 2026-12-24 (the ruling's direction): a reorder drop reports nothing when the held member's parent, or that parent's
  member set, changed mid-drag. Reporting the order captured at press was the alternative (diagram.clusters D7).

## Audit scour fix 1634 (2026-12-24): the platformer demo

- 2026-12-24 (the ruling's direction): the platformer's spike hurts where its triangle is drawn, so the air above the
  tip and beside the slopes is safe. Damage anywhere in the spike's tile was the alternative (platformer.physics D2).
- 2026-12-24 (the ruling's direction): the platformer's `playSound` takes no `rate` or `loop`, which some or all of a
  sound's voices would ignore. Implementing both for sounds made of several one-shots was the alternative
  (platformer.physics D4).
- 2026-12-24 (the ruling's direction): the platformer's `frameWorld` answers whether the run is live, true on a frame
  too short for a fixed step and false on the one that decides the run. Answering whether a step ran was the
  alternative, and would pause the footsteps between steps on a fast display (platformer.world D7).
## Audit scour fix 1649 (2026-12-24): chart pages, chart workspace, and what they stand on

- 2026-12-24 (the ruling's direction): once the page the view was last on is deleted and no other is in view, `usePages`
  holds the page that took its place in the order, or the new last page. The first page for `shown` and the last for
  `add`, as before, had Page Setup and Add Page act on different pages (apps.chart.src.pages D11).
- 2026-12-24 (the ruling's direction): `usePages` moves the view by as much as an edit, an undo, or a redo moved the
  held page, at once and without animating, unless the host moved the view in the same update. Leaving the view where
  it was showed whichever page landed there (apps.chart.src.pages D6).
- 2026-12-24 (the ruling's direction): in WeaselChart an undo or redo across New, Open, or Import fits the view to the
  first page of the chart it brings back, as the command itself does, and cancels a file still being read. The view is
  not in the history, so there is no earlier one to restore (apps.chart.src.pages D5, D10; apps.chart.src.workspace D10).
- 2026-12-24 (the ruling's direction): WeaselChart's page and zoom outlast a visit to Pipeline mode, held beside the
  document. They are not saved with it (apps.chart.src.workspace D8).
- 2026-12-24 (the ruling's direction): a layout of a paged scene lays out each page's shapes as a graph of their own,
  anchored where they are, with those off every page as another. An edge between pages keeps its route, and a live run
  does the same. Laying out only the page in view was the alternative (apps.chart.src.workspace D6).
- 2026-12-24 (the ruling's direction; which page is the fixer's call): with `usePageGrid`'s `pages`, a move snaps to the
  grid of the page a release there would put it on, a resize or a point edit to its node's own page, and a new shape to
  the page holding the middle of what is drawn so far. A selection spread over pages snaps as one, by its joint box
  (apps.chart.src.workspace D9).
- 2026-12-24 (the ruling's direction; which part a mark stands for is the fixer's call): deleting a chart's mark removes
  its data. A bar or a line's point removes its row from every series, a line its series, a radar point its curve, a
  tag or a title only itself, and a mark of a section its section. An axis line, a tick, an actor, or a git branch's
  line stays (apps.chart.src.workspace D15).
- 2026-12-24 (the ruling's direction): an in-place edit of a chart's or a sequence's text declines styling, since both
  keep their text as strings. Storing styled text in every sequence and chart spec was the alternative
  (apps.chart.src.workspace D16).

## Audit scour fix 1558 (2026-12-24): icons-plugin

- 2026-12-24 (the ruling's direction): icons-plugin takes the bundler's resolution of an `icons.gen` import, relative
  ones included, so where an `icons.gen.js` and an `icons.gen.ts` sit side by side the namespace is that of the file
  the bundler loads. A search on disk is left for a relative or absolute specifier the bundler does not resolve. Trying
  `.ts` first for every relative import was the alternative, and named a module whose `icon()` never runs. Since
  2026-12-27 (scour fix 2365) esbuild's own resolver answers too, so aliases, bare specifiers, and `resolveExtensions` hold there.
- 2026-12-27 (the ruling's direction, scour fix 2365): an `icons.gen` import the bundler makes external is read from the file
  the external names when that is an absolute path that exists; otherwise its `icon()` calls stay calls, with the warning an
  unreadable `icons.gen` gets. Reading the local file the specifier spells was the alternative, and could write a namespace
  the deployed module does not have (`icons-plugin` D43).
- 2026-12-24 (the ruling's direction): a custom icon variant, or an icon namespace, may be named with a `?`, a `#`, or an
  extension (`picker?raw`, `y.css`): `virtual:weasel-icons/<name>` resolves to an id holding each character outside
  `[A-Za-z0-9_-]` as `~` and four hex digits, so no bundler reads one as a query or a file type. Refusing such names
  when the plugin is created was the alternative.
- 2026-12-24 (the fixer's call): a watch build waits for a declared table that is not built by watching the nearest
  directory there is in its package, and does not when its own output goes there, since each build would start the
  next. Under rolldown and vite such an app reruns on that table only after a restart or another change.
- 2026-12-24 (the fixer's call): in a dev server, a table regenerated beside an `icons.gen` that neither the startup scan
  nor a transform met adds the glyphs its namespace lacks and overrides none; a table a package declares, once built,
  gives way glyph by glyph to that package's source table. Ignoring either file until a restart was the alternative.

## Audit scour fix 1483 (2026-12-24): the Girth tool

- 2026-12-24 (the ruling's direction, major changeset): the published `GirthFocus` holds the scene, the stroke's id, the
  hovered point, and a drag's edit, rather than marks already measured, and `GirthEnv.noteScene` is gone. Keeping the
  measured fields and refreshing them on a zoom was the alternative (path-tools.girth D21, D26, D34).
- 2026-12-24 (the fixer's call): a width point at a cut corner is marked, and cleared by an Alt-click, across the ink of
  the cut, where its line used to cross the corner the cut removed (path-tools.girth D38).
- 2026-12-24 (the ruling's direction): a Girth drag commits its width point onto the stroke as it stands at the
  release, so another change made meanwhile is kept, and commits nothing when the stroke is gone, locked, hidden, or has
  another path by then. A stroke unlocked again before the release is edited. Ending the drag at the first such change
  was the alternative (path-tools.girth D27, D35, D39).
- 2026-12-24 (the fixer's call): the Girth tool treats a closed curve's first anchor, which `vertexWidths` holds twice, as
  one width point: a drag or an Alt-click writes both entries, evening out two that differed. A stroke saved with widths
  the tool wrote after a closed curve before this keeps them where they were drawn.
- 2026-12-24 (the fixer's call): `GirthEdgeHit` is a union, an anchor's `index` or the `place` a new one goes, so an
  interface can no longer extend it (path-tools.girth D31).

## Audit scour fix 1508 (2026-12-24): ui's Tree

- 2026-12-24 (the ruling's direction): a disabled `Tree`, or a disabled row, disables whatever its rows' `controls`
  hold. With no reason the cell is `inert`; with one it stays reachable and refuses clicks, so a native text field or
  select there can still be edited. Read-only reaches kit controls alone, since a native one may only look, and a
  native control that makes a change reads `useControlAccess` (ui.components.Tree D24, D30).
- 2026-12-24 (the ruling's direction): in a `Tree` whose rows have `controls`, a linked row is a `div` whose first cell
  holds the link, where the row itself was the `<a>`. A Cmd-click in the controls' cell but on no control is the
  row's own press, and follows nothing. A disabled row's `<a>` has no `href` (ui.components.Tree D13, D23).
- 2026-12-24 (the ruling's direction): a `Tree` drag goes by the tree as it is now. A tree that loses its `onMove` ends
  it. A row that turned immovable or disabled is left behind, and nothing lands while a row picked up is missing. The
  release asks `onDragOutside` once more at its own point, and a render in between asks it nothing
  (ui.components.Tree D16, D17, D26, D29).
- 2026-12-24 (the ruling's direction): Alt+Right under a closed `Tree` branch asks for it to open, and moves the row only
  once a render shows it open. A refused expansion refuses the indent, as does one that takes longer than a frame, or
  another key or press before it (ui.components.Tree D19).
- 2026-12-24 (the ruling's direction): Alt+arrows on a `Tree` row beneath a selected one move that ancestor, with the rest
  of the selection where it shares the ancestor's parent and alone where it does not (ui.components.Tree D34).

## Audit scour fix 1487 (2026-12-24): commands that replace a node

- 2026-12-24 (the ruling's direction): Cut at Crossings, Join, Release Compound Path, Expand to Paths, Create Outlines,
  and Outline Stroke never delete an unselected node that derives from one they replace. Where one node stands in for
  the replaced one, what read it reads that instead. Where none does, the source is left whole, and the command is
  disabled when that leaves it nothing to do. Deleting the reader with its source was the alternative
  (path-tools.outlines D24, D25, D31, D33, D34).
- 2026-12-24 (the fixer's call): a constraint link never moves to a stand-in, since it numbers the anchors of the
  paths it ties, so a linked path is not cut, joined away, released, or outlined. Nor does a path effect take the group
  an outline makes, or a Text Along Path a path in place of its text. Dropping the link was the alternative.
- 2026-12-24 (the ruling's direction): Join wears the first path's paint, so the second path's per-anchor stroke widths
  and colors go where the first shows no stroke for them to shape. Taking the second path's stroke with them was the
  alternative (path-tools.outlines D53).
## Badge effects (2026-12-24)

- 2026-12-24 (the ruling's direction, scour fix 1665): a `metal` Badge effect multiplies `bezelAlpha` and `rimAlpha`
  by `specularity`, as its docs say, so 0 draws neither stroke and the default 0.6 draws both lighter than before.
  Keeping the old floors of 40% and 60% and rewriting the docs to match was the alternative.
- 2026-12-24 (the ruling's direction, scour fix 1665): a `scallops` Badge effect, and the `scalloped` shape drawn with
  it, bows each scallop out as a half-circle of `scallopRadius`, meeting the outline square at its ends, where it had
  drawn a sine lobe. Keeping the sine lobe and correcting the comment that called it a half-circle was the alternative.
- 2026-12-24 (the ruling's direction, scour fix 1665): a composed Badge outline stops each inward move (a negative
  `bloat`, a bite, the two summed) where it would come nearer another part of the base than its own edge, so a bite on
  a small circle stops at its center; and where a corner's two moved sides cross, the loop past the crossing is drawn
  as that one point. Capping the depth inside the `bites` effect alone, which leaves a negative `bloat` crossing at
  every corner, was the alternative.
- 2026-12-24 (the ruling's direction, scour fix 1665): a `perforations` Badge effect draws fewer holes where a tight
  corner would bring two neighbors closer than twice `holeRadius` in a straight line, at any point of their crawl, and
  one hole where two would sit closer than `holeSpacing`. Keeping the count from the spacing alone and letting holes
  merge at corners was the alternative.

## Audit scour fix 1671 (2026-12-24): the platformer demo's actors

- 2026-12-24 (the ruling's direction): in the platformer, a stomp needs the player's feet at or above the walker's top
  before the step that meets it. A descending player who comes in at its side is hurt, where feet above the walker's
  middle used to count as a stomp (platformer.actors D8).
- 2026-12-24 (the ruling's direction): the platformer's hurt pose lasts the whole clip, 0.4 s. Cutting the clip to the
  0.2 s it was held for was the alternative, and would drop the pose while the knockback is still in the air
  (platformer.actors D4).
- 2026-12-24 (the ruling's direction): a platformer coin is taken where the player's box meets its full circle, not the
  square around it, and not the narrower ellipse its spin draws (platformer.actors D13).
## Audit scour fix 1669 (2026-12-24): draw's recording replay and surfaces

- 2026-12-24 (the ruling's direction): draw holds its session autosave from Play until the replay's put-back, writing
  any save pending at Play first, so storage never holds a replay's drawing unless When a replay ends says to keep it,
  and a reload mid-replay opens the drawing from before Play. A baseline that fails to load is put back at once, and
  Play is refused while a mode keeps a journal open (apps.draw.src.replay D41).
- 2026-12-24 (the ruling's direction): a recording carries the mode it began in and the node it was on, and replays
  in it. One this build lacks, one whose node the recorded drawing lacks, or one only an edit opens (text-edit) plays
  in normal mode with a console warning, as an unknown tool does (apps.draw.src.replay D47).
## Audit scour fix 1672 (2026-12-24): the site's demos

- 2026-12-24 (the ruling's direction): an ARAP solve whose untangling pass runs out of rounds with a piece still
  turned over reports the result as a step of its own, `ArapStage` `'fallback'`, round 1, rather than as the last
  untangling round again. Inferring the fallback in the pin warp lab from a repeated round was the alternative
  (apps.site.demos_19 D21, D23).
- 2026-12-24 (the ruling's direction; the frame's height is the fixer's call): the pin warp solver lab's panel never
  lies over the canvas. It takes a column beside the canvas where the trial is 640px wide or more, by a container query
  on the trial's own width, and goes below a 340px canvas row where it is narrower. The lab's frame stays 460px tall and
  the trial scrolls to the panel, since no CSS rule on the frame can read the trial's width; growing the frame with it
  was the alternative (apps.site.demos_19 D17).
- 2026-12-24 (the ruling's direction): every corner drag in the rotated resize demo starts all four panels from green's
  committed pose, each in its own color, so a broken panel snaps back to green's pose at the next corner press, and
  the median recovers size and rotation on every resize. A body drag still moves each panel from its own pose.
  Rewording the median's caption to claim the first resize only was the alternative (apps.site.demos_19 D19).

## Audit scour fix 1677 (2026-12-24): the guide's routing lab

- 2026-12-24 (the ruling's direction): an elbow in Chapters 33 and 34 keeps its three legs where they clear both boxes,
  and otherwise goes around them, 24 units off, with a pinned side and stub kept. The automatic stub is half of any
  positive gap, rounded down. Shortening a pinned stub that overshoots was the alternative
  (apps.guide-stoat.src.steps.part1_3 D5, D12, D15).
- 2026-12-24 (the fixer's call): where a pinned stub ends inside the second box, so no way around is clear, the elbow
  goes around anyway rather than back over itself. Overlapping boxes keep the three legs (D15).
- 2026-12-24 (the ruling's direction): a link's sides stay the page's left, right, top, and bottom when its box is
  turned, and it ends where a line from the box's middle leaves the turned box. Sides that turn with the box, or ends on
  its bounding box, were the alternatives (D7).
- 2026-12-24 (the ruling's direction): the routing lab's Stub has a minimum of 0 and no maximum, so it is a typed field
  rather than a slider, and every stub the route picks can be pinned. Capping the automatic stub was the alternative (D6).
- 2026-12-24 (the ruling's direction): an arrow key on a box handle does nothing while either box is being dragged.
  Adding the nudge to the drag was the alternative (D13).
- 2026-12-24 (the fixer's call): two boxes dragged at once by two pointers make one undo step, settled when the last
  pointer lets go. A step per pointer was the alternative, and would leave an undo stopping at a half-dragged box (D3).

## Audit scour fix 1686 (2026-12-24): PDF gradients, rasters, and color matrices

- 2026-12-24 (the ruling's direction): what a PDF cannot draw goes to `rasterize` whole, inside one group holding the
  transform, alpha, and color matrix of every group around it, and its pixels are placed as they come. Folding those
  into the finished bitmap was the alternative, and wrong for a shader that reads them and for clear pixels under an
  alpha offset (pdf.objects D4, D5, D7, D11, D16).
- 2026-12-24 (the ruling's direction): an isolated group, or an image enlarged past its pixels, whose color matrix
  clips, reads alpha, or changes alpha is drawn through `rasterize`, so an isolated group's text is an image there. A
  matrix that does none of these, or only fades an isolated group, stays vector. With no hook the output is as before
  and reported (pdf.objects D3, D8).
- 2026-12-24 (the fixer's call): a group whose transform, alpha, or color matrix holds a number that is not finite is
  left out of a PDF whole and reported once, whatever way it would have been drawn. Reporting each child was the
  alternative, and left an empty group unreported.
- 2026-12-24 (the fixer's call): a raster that fails for one use of a command leaves out that use alone from a later
  composite's backdrop, so what is left out is known by place and not by the command object (pdf.objects D6).
- 2026-12-24 (the fixer's call): a linear PDF gradient whose first color differs from the ramp just inside it, as a
  transparent first stop does under an alpha offset, carries that color before its start, mirroring the ruled piece past
  its end (pdf.resources D5).
## Audit scour fix 1683 (2026-12-24): the scene's tree, poses, and path effects

- 2026-12-24 (the ruling's direction): `useScene` waives `composition` only for a pose the rigid fold gives back as its
  own type (`FoldsRigidly`): `x`, `y`, and a present `rotation` take any number, and `transform` takes any four numbers
  and may be absent. A `RectPose` subtype that narrows one of those, such as `rotation: 0` or a required `transform`,
  names its composition. Documenting the hole was the alternative. `loadScene`, `<SceneCanvas>`'s `composition`, and
  `specsFromSerialized` still take it as optional for every pose, since a pose the default cannot fold is refused there
  when a save loads (core.core.scene.tree D14).
- 2026-12-24 (the ruling's direction): an effect that paints in its source's paint (roughen, zigzag, pucker and bloat,
  bend along, repeat along, and text along's whole-shape item) runs over each painted part of a source drawn in
  several, such as a tween, each output keeping its part's paint, and every part in the frame of the whole source, so
  they deform as one shape. A tween over a source in several parts tweens its joined outline in the node's own paint,
  since two such sources have no defined pairing of parts. Roughening the joined outline in one paint was the
  alternative (core.core.scene.pathEffects D10).
- 2026-12-24 (the ruling's direction): whether a join bevels for its segments' taper is read once on each whole line,
  before any inset, trim window, or dash cuts it, and carried as `Polyline.bevels`, so a cut that shortens a segment
  never turns a forced bevel back into a miter. Reading the taper of each piece, as cut, was the alternative
  (`stroke.ribbon` D12).
## Audit scour fix 1692 (2026-12-24): plot's xychart, radar, timeline, and sankey

- 2026-12-24 (the ruling's direction): a setter for one explicit end of a chart's axis throws a RangeError when the
  value equals the other explicit end, through one shared check: `setXyValueBound`, `setXyRangeBound`, and
  `setRadarOption`'s `min` and `max`. `setXyXKind` turns a chart with no rows into a range from 0 to 1. Equal ends
  arriving in a file or from a host still compile: an xychart's range axis widens to [min, min + 1], as its value axis
  does, and a radar keeps the rim asked for and widens inward to [max − 1, max] (plot.xychart D29, D27; plot.pie D14).
- 2026-12-24 (the ruling's direction): `insertXyRow` given a label on a chart along a range axis throws, as
  `setXyCategory` does, rather than dropping the label or turning the axis to categories, which would lose its ends.
  With no label it inserts the row as before (plot.xychart D26).
- 2026-12-24 (the ruling's direction): a timeline's period labels and events are set smaller until each fits its own
  box, and a section name its header, inside a small inset, on top of the shrink a short timeline takes. A sankey's
  node name and value are set smaller until each fits between its anchor and the chart's padding on the side it grows
  toward, before the overlap pass. Both are written whole, as a chart title is (2026-12-23 above), through one shared
  `fittedFont` (plot.xychart D22, D23).
- 2026-12-24 (the ruling's direction): a summarized line bins each piece the plot leaves of it on its own, holds the
  first and last bin of a piece to the piece's own reach along the category axis, and draws all of a series' pieces as
  one reach path and one mean path. Only the line's own samples inside the plot count toward a bin's mean and count;
  where it crosses a bin's edge and where the plot's edge cuts it only widen the bin's least and greatest. A bin the line
  only crosses takes as its mean the mean of those crossings, so the line stays connected. A piece that is a single
  sample keeps its whole bin. `binXySeries` takes those crossings as an optional `reach`, whose bins count 0
  (plot.xychart D24, D31).

## Audit scour fix 1690 (2026-12-24): text layout and paint

- 2026-12-24 (the ruling's direction): a justified line with a tab that text follows widens only the gaps after its last
  such tab, which take all the slack, so the text past the tab stays on its stop. A line with no gap after that tab is
  not spread and keeps `align`. Recomputing the tab's advance after widening the gaps before it was the alternative; the
  tab could then jump a stop (text.layout D23).
- 2026-12-24 (the ruling's direction): a glyph rejoins an earlier paint group only where its ink overlaps no glyph of a
  group opened since; otherwise it opens another, so overlapping glyphs paint in visual order. Never rejoining (a draw
  for every change of color) and one box a group (highlighted text split at every line) were the alternatives
  (text.layout D25).
- 2026-12-24 (the fixer's call): an atlas glyph's ink is its quad less the blank margin the bake leaves around it. Whole
  quads were the alternative: 61% of Inter's letter pairs overlap by them at ordinary spacing, against 1% by ink, so
  most changes of color would open a group (text.layout D25).
- 2026-12-24 (the fixer's call): a stroke whose reach painting cannot know (a `{ px }` width, a marker, or
  `vertexWidths`) counts as overlapping every glyph, so such text groups only consecutive glyphs. Assuming a scale of 1
  was the alternative, and would paint in the wrong order in a view zoomed out (text.layout D25).
## Audit scour fix 1693 (2026-12-24): LayerList and Along

- 2026-12-24 (the ruling's direction): a `LayerList` with `onRename` is a treegrid from the start, with or without
  toggles, so its rename field sits in a gridcell rather than inside a treeitem. Switching roles only while a field is
  open was the alternative, and would remount every row and lose focus (ui.components.LayerList D8).
- 2026-12-24 (the ruling's direction): an Alt-click solo in a `LayerList`'s visibility column changes nothing when a
  container around the layer is hidden and has no checkbox (fixed, or `hideable: false`), since the layer could not be
  shown; `onVisibilityChange` is then not called. Hiding the other layers anyway was the alternative, and left nothing
  visible. The lock column is unchanged (ui.components.LayerList D9).
- 2026-12-24 (the ruling's direction): a `LayerList`'s fixed row is a wall at any depth: a drop into or out of a group
  is refused when a fixed row stands between its two ends in the deepest list holding both. An end inside a fixed row
  of that list is exempt, so a layer still moves between pages (fixed rows with children) past another page, and from
  the pasteboard onto a page (ui.components.LayerList D6).
- 2026-12-24 (the ruling's direction): `CurvedLabel` and the text-along path effect share one placement rule,
  `placeLineAlong` in `@weasel-js/geom`: which side is up is judged at the text's own middle, a line keeps its stretch
  when the run turns over, and a closed shape carries the text past its seam, a grapheme a whole lap on not shown
  (kept mounted and hidden in `CurvedLabel`, whose widths are measured from its spans). Turning each grapheme a half
  turn where its place is turned was the alternative, and reads the word backwards. A label long enough to cross 3 or
  9 o'clock still tips over toward one end (ui.components.Along.lab D7, D8).
- 2026-12-24 (the ruling's direction): an `Along`'s direct children take pointer input back from its box through a
  zero-specificity `:where(.along) > :where(*)` rule, so an ordinary control in an `Along` is clickable as the doc
  promises, while every curved control's root sets `pointer-events: none` itself and stays click-through. `Tabs`'
  own `.panel` override went with it. Patching each ordinary child was the alternative (ui.components.Along.lab D4).

## Audit scour fix 1701 (2026-12-24): diagram labels, Reset label

- 2026-12-24 (the ruling's direction): a label saved before `DiagramLabel.draggedFrom` existed has no recorded drag, so
  its placement counts as the author's, as an unmarked `near` point already does, and Reset label is not offered for it,
  `dodge: false` or not. Treating `dodge: false` as a drag back to `LABEL_PLACEMENT` was the alternative; an author may
  set it too (diagram.labels D6, D11).

## Audit scour fix 1708 (2026-12-24): the guide's lab pages and connection handles

- 2026-12-24 (the ruling's direction): a connect drag in Chapter 18 links nothing once its source box has left the scene,
  even when an opened document holds another box with that id. A source moved mid-drag is linked from where it is at the
  release. Linking whichever box has the id was the alternative (apps.guide-stoat.src.steps.18-picking D22).
- 2026-12-24 (the fixer's call): a connect drag let go while the boxes layer is locked links nothing and says nothing, as
  a box drawn there does (D22).
- 2026-12-24 (the ruling's direction): a mark on the routing lab's route goes stale only by the levers its style reads:
  Stub for an elbow, Tension for a curve. Comparing the drawn path was the alternative, and would make a corner radius
  change count (apps.guide-stoat.src.steps.34-lab-pages D14).
- 2026-12-24 (the fixer's call): a settings change in the routing lab's scene trial reroutes a locked link too, since the
  settings are the trial's. Leaving a locked link on its old settings was the alternative (D6).

## Audit scour fix 1697 (2026-12-24): a chart's redrawn marks

- 2026-12-24 (the ruling's direction): a redraw of a chart gives each new mark the `hidden`, `locked`, and `pickable`
  flags of the mark with its key, and a mark whose key is new starts with none. A locked mark is still redrawn, since
  its chart owns what it draws; refusing the edit was the alternative (apps.guide-stoat.src.steps.46-chart_1 D12).
## Audit scour fix 1709 (2026-12-24): text measure and glyphs

- 2026-12-24 (the ruling's direction, scour fix 1709): a grapheme cluster made only of default-ignorable code points
  (a zero-width space, a word joiner, a BOM, a soft hyphen that has not drawn its hyphen) takes no letter spacing in the
  2D, Markdown, and GL layouts, whichever tier serves it, as CSS letter-spacing skips zero-width formatting characters;
  a visible cluster ending in one, `A` and a ZWJ, is still tracked. Tracking every cluster but a soft hyphen was the
  alternative (text.measure D29).
- 2026-12-24 (the ruling's direction, scour fix 1709): a tab on a canvas Markdown line takes its advance from the width
  before it in logical order, the measure the wrap used, and only then is placed in visual order, as `breakLines` and
  `placeLine` do on the GL tier: a tab is a segment separator at the paragraph's level, so its stops count from the
  edge the paragraph starts at. Taking it from the visual pen was the alternative, and let a line overflow the width it
  was wrapped to (text.glyphs D14, text.measure D26).
- 2026-12-24 (the ruling's direction, scour fix 1709): `textLineBounds` cuts a shrink-to-fit text's bound to its box, grown
  by what tracking tighter than a glyph may pull a line; a box with no width or height keeps the whole bound
  (text.measure D32).
- 2026-12-24 (the ruling's direction, scour fix 1709): a rotated or letter-spaced Markdown run on a context without
  native letter spacing draws one letter at a time, at pens measured on prefixes of the whole run, and keeps a joined
  letter's form with a U+200D on each side where it joins a neighbor (the join `joiningRuns` decides); a lam and the
  alef after it stay one draw, since they form one mandatory ligature. Rotating a joined stretch rigidly was the
  alternative, and breaks `rotate`'s promise to turn each glyph about its own pen. Letter-spaced Arabic so shows the
  tracking the layout counted between its letters (text.glyphs D15).
- 2026-12-24 (the ruling's direction, scour fix 1709): with no bidi engine, a tracked or rotated Markdown run steps
  right to left when its strong characters are all right-to-left letters and it holds no digit, by the RTL block
  tables in `bidiRegistry.ts`; the context's direction is not read, since a Latin run on a right-to-left context
  still reads left to right. Text mixing directions stays in logical order, with the warning (text.glyphs D23).
- 2026-12-24 (the ruling's direction, scour fix 1709): `renderLabel`'s `renderText` also takes a `SizedTextRenderer`,
  `{ renderer, width, height }` as `createMarkdownRenderer` returns, which sizes the pill; explicit `width` and `height`
  still win, and a bare function keeps the measured one-line default, documented as needing both where it draws
  anything else (text.measure D27).

## The prefs kernel and the quantity kind (2026-12-24)

- Pref kinds live in one global registry (`registerPrefKind` in `prefs-kernel`), so `prefs-schema` declares `sideEffects`.
  Passing the kinds through every call was the alternative.
- A quantity's `min`, `max`, and conditions are in its base unit. Picking another unit keeps the amount. A bare number
  stays bare while it is in the base unit, and CSS leaves out a quantity whose unit CSS lacks.
- Reading a list of 100 colors through `repairPrefValue` is about 11% slower than before the split, and the minified bundle
  2.8 KB larger, the quantity kind included (`scripts/bench-repair-pref.runs.jsonl`).
- `ui` and `editor` depend on `prefs-kernel` in place of `prefs-schema`, which nothing they ship names.
- Nothing in CI repeats the check that every published type reaching the kernel's slots also reaches `prefs-schema`.
## Audit scour fix 1713 (2026-12-24): MotifFrame motifs

- 2026-12-24 (the ruling's direction, scour fix 1713): a stereo frame reads the writing mode it lays out in after
  each commit and puts it on its root as `data-writing` (`rl`, `lr`, or `lr-up` for `sideways-lr`; absent while
  horizontal, which is also the first render's guess), so `side` keeps naming a physical edge in vertical text.
  Top and bottom bars set `writing-mode: horizontal-tb` and read across there too.
- 2026-12-24 (the ruling's direction, scour fix 1713): a titlebar centers its title on the strip only while no
  `--wzl-prop-panel-actions-basis` is set. With one set the actions keep their share of the strip and the title
  centers in the room they leave, the same fallback browsers without style queries get.
- 2026-12-24 (the ruling's direction, scour fix 1713): `MotifFrame` wraps a drawn twisty in a `display: contents`
  span that carries keyboard focus across a move between the heading's ends (a new `twistyAt`), since every motif
  draws the two ends as different elements. Only focus is carried; the fold state stays the caller's. A key per
  motif was the alternative, and titlebar's two ends have different parents.
## Audit scour fix 1715 (2026-12-24): the text edit overlay

- 2026-12-24 (the ruling's direction, scour fix 1715): a text edit ends when focus lands, by `focusin`, on anything
  outside its overlay and its editor chrome, as a blur from the overlay and a press outside already did, so tabbing from
  a toolbar field to an unrelated field commits. A focused control unmounting or the window losing focus sends no
  `focusin` and leaves the edit open. Leaving the edit open until a press or a blur from the overlay was the
  alternative (text-dom.overlay D12).

## Audit scour fix 1716 (2026-12-24): minimap

- 2026-12-24 (the ruling's direction, scour fix 1716): two minimap contributions on one surface share the
  `minimap.zoom` and `minimap.touchZoom` actions, and each carries its own zoom limits on its zoom bindings as a
  `clamp` param, over the factories' `clamp` argument, rather than minting action ids per instance, so the exported
  `MINIMAP_*_ACTION_ID` constants stay true.

## Audit scour fix 1717 (2026-12-24): axis-held zoom and nested movers

- 2026-12-24 (the ruling's direction): a Fit Content held to one `axis` with nothing to fit goes to Cmd+0's view along
  the zoomed axis only, keeping the other axis's scale and translation, so both earlier calls hold (an empty fit goes
  to Cmd-0's view; Fit Content holds to `axis`). A `recenter` that sets the view itself leaves no target to hold. Cmd+0
  still resets both axes (core.interactions.actions.defaults.viewport D4).

## Audit scour fix 1718 (2026-12-24): labkit controls

- 2026-12-24 (the ruling's direction): a resettable group a bar draws as a run, at any depth, puts its reset at the end
  of the bar's line, after the bar's own, rather than at the end of its own run. A group the bar opens from a button
  keeps its reset in what opens (labkit.controls.controlBar D14).
## Audit scour fix 1724 (2026-12-24): guides' tile grid, quadtree and drop followers

- 2026-12-24 (the ruling's direction, scour fix 1724): a whole drop into `tileGrid` or `quadtree` judges each lead
  offer by picking every follower again among the offers left once the lead's place is held, as their docs promise,
  so a custom snap whose pick depends on what else it is offered gets the documented list. guides' own snaps
  (`noSnap`, `nearestSnap`, `nearestWithin`, `containedThenNearest`, `cellThenNearest`) are marked, by identity, as
  keeping a pick or a refusal when unpicked offers are taken away, and keep the one-pass shortcut; an unmarked custom
  snap costs one follower pick per lead offer that touches any follower's offers. Measured on teitou with two
  members, over a 129 × 129 tileGrid window and a depth-7 quadtree (about 16,500 lead offers each): 10–15 ms per
  `getDropTargets` under a marked snap, 5–9 s under an unmarked one. `snapPoint`, whose points members may share,
  picks its followers once for any snap (tiles D21, strategies D23, D24).
- 2026-12-24 (the ruling's direction, scour fix 1724): a `tileGrid` arrival keeps its pose, rather than being mapped
  into its cell again, only when its center is the cell's and it already holds every field the cell settles: the
  fields `cellToPose` gives the same value when applied to its own result. A field that moves on every mapping (a
  rotation a `cellToPose` adds 90 to) is the arrival's own. Comparing centers alone was the old rule, and kept the
  size of a child inserted exactly at a cell's center (tiles D20).
## Audit scour fix 1733 (2026-12-24): the platformer demo's run control

- 2026-12-24 (the ruling's direction, scour fix 1733): the side-scroller's run is one phase, `ready`, `running`,
  `paused` or `over`. Canvas focus starts a run only from `ready` and never resumes a pause, and starting or resuming
  from the toolbar moves focus to the canvas (apps.site.demos_12 D4, D5).
- 2026-12-24 (the ruling's direction, scour fix 1733): once a run is won or lost the toggle reads "run over" and is
  disabled, `restart` being the way on; the flagpole slide and the ending card keep moving, as `frameWorld` and
  `stepEnding` are documented to. Letting pause freeze the ending was the alternative (apps.site.demos_12 D10, D13).
## Audit scour fix 1736 (2026-12-24): renderer text and retain

- 2026-12-24 (the ruling's direction, scour fix 1736): `resolvePatternSpec` gives a tile refused for now (no 2D
  context to be had yet) its handle rather than `null`, so `resolvePaintPattern` keeps the paint and a command built
  meanwhile draws the tile once a retry rasterizes it; it draws nothing until then. `null` stays for a tile that can
  never rasterize. Keeping the documented `null` and asking callers to rebuild was the alternative (`renderer.text` D29).
## Audit scour fix 1739 (2026-12-24): Badge

- 2026-12-24 (the ruling's direction, scour fix 1739): `BadgeProps` requires `shape` in every member but pill's, and
  types `baseParams` by `base` in a union of its own, so params with no key, or another key's params, are compile
  errors. A params-free member takes the whole `BadgeShape` and `BadgeBase`, so a key held in a variable of the union
  type still typechecks. Leaving the discriminant optional, and the params silently dropped, was the alternative.
- 2026-12-24 (the ruling's direction, scour fix 1739): a split pill or plain `Badge` reads its root's computed writing
  mode, direction and `box-decoration-break` after each render, as `InlineRange`'s `rangeDirection` does, to lay out
  its label's hit area and to set `data-break`. A change made only in CSS (a class toggled, an ancestor's
  `direction`) shows at the badge's next render, not at once. Watching every ancestor for it was the alternative.

## Audit scour fix 1743 (2026-12-25): `Slider` drags and placement

- 2026-12-25 (the ruling's direction, scour fix 1743): every `Slider` drag follows the pointer from its press, each
  reading unwrapped about the last, rather than reading it afresh as a place. A thumb dragged past the seam of a whole
  ring, or into the gap of an open arc, stays at the end it reached instead of jumping to the other; an off-center grab
  keeps its offset past either end. Correctness picked this over the jump (ui.components.Slider.geometry D36, D41, D29).
- 2026-12-25 (the ruling's direction, scour fix 1743): thumbs a `Slider` moves together, a region's two or every one under
  shift-all, are placed by checking the values a landing leaves rather than by a chain of clamps and snaps: the landing
  nearest the request, no farther back than the start, at which every thumb rests on the track (in the finite range or
  exactly on an endless stop, never in the gap before one), inside its bounds and off its neighbors, keeps an ordered
  step apart, and a region keeps its span; the start where none is. No emitted value ever lies in a stretch a bound
  forbids, and a request beyond such a stretch may land beyond it, as strict drags already do (ui.components.Slider.geometry
  D25, D42, D35, D39, D40, D37, D28).
## Audit scour fix 1748 (2026-12-25): forge's accessibility panel and Get Info

- 2026-12-25 (the ruling's direction, scour fix 1748): the accessibility panel keeps the pointer and the keyboard focus
  as two sources, each naming a finding or one of its rows rather than holding nodes. Leaving or blurring clears only
  its own source; while both stand the one entered last is highlighted, and the other shows again once it clears. An
  item the current report no longer lists is dropped from its source, and a replaced connection starts with neither.
  Activating a row's Highlight button focuses the button, so a click that moves no focus still highlights through the
  focus source and blur ends it (forge.shell.a11y D5, D6, D9, D14).
- 2026-12-25 (the rulings' direction, scour fixes 1748 and 1749, joined in the batch that landed both): a forge history
  entry names the trial its story is in (`RouteEntry.trial`), and an in-place swap is also recorded for the session.
  A history step undoes or redoes the recorded swaps it crosses first, each in its own trial, even while another trial
  shows the routed story. With no record, as after a reload, a story some trial already shows stays put, and otherwise
  goes into the trial the entry left names, then the one showing that entry's story, then the focused one
  (forge.shell.a11y D15, forge.shell.story D13). labkit's `addTrial` and `swapTrial` return the id of the trial they
  made, or null.

## Audit scour fix 1746 (2026-12-25): followers nested in content that changes page

- 2026-12-25 (the ruling's direction, scour fix 1746): A follower nested under content an edit moves between pages is rehomed by the
  follower rule, not vetoed with it: `rehomedFollowers` walks under each landed root (the root itself left out) and
  moves a nested follower whose page by the rule is not the page its root lands on, to the run or that page. The
  admission check (`childVerdict`) keeps answering for the ids handed to it. A landing that changes neither the
  nested follower's page nor the page of anything it follows leaves it alone, so a same-page move keeps a wire in its
  group. The follower lands where the edit carries it (the drag, a swap, a layout drop, a snap into a container, a group's shift), written
  once: the move commit takes it out of its root's cascade, and swap out of its translate and reframe
  (core.interactions.actions.deps D4).

## Audit scour fix 1751 (2026-12-25): CurveEditor layers

- 2026-12-25 (the ruling's direction, scour fix 1751): a keyframe key drag decides each axis apart: an axis on which
  the pointer has not traveled from the press keeps the key's starting time or value, with no snap and no clamp, so a
  purely vertical drag never retimes a key and a drop at the press leaves it untouched. Skipping snap and clamp only
  when both axes are back at the press was the alternative; it lets a vertical drag snap a key's time.

## Audit scour fix 1751 (2026-12-25): InlineRange

- 2026-12-25 (the ruling's direction, scour fix 1751): an `InlineRange` press is decided at pointerdown and keeps
  that answer to its release. A hold makes any press dead to its release, one with no edit callbacks included, so the
  caller's native `onInput` and `onChange` stay muted after the hold lifts (commit 391e1eee93, 2026-12-23, said such a
  press is never made dead; that stays true of Escape and blur, which have nothing to cancel). Edit callbacks that
  arrive mid-press open no edit for a press that began without them. The pressed mark is a press whose button is known
  to be down on a range not held now, so it comes back when a hold lifts mid-press. Letting a press pick up the range's
  current props was the alternative (ui.components.InlineRange D29, D31, D35).
- 2026-12-25 (the ruling's direction, scour fix 1751): a `'pinned-x'` endpoint of a function layer keeps its own x
  when dragged or nudged and moves only in y; `xClamp` no longer pulls it to the bound. Snapping it to the bound
  clamped to the plot was the alternative; it let a y-only drag write x and cross the neighbor on a panned plot.
- 2026-12-25 (the ruling's direction, scour fix 1751): a curve layer's `onContextMenu` may return `false` to decline
  a hit that is no menu target, and the editor then offers a pointer menu to the next layer down claiming the point;
  the function layer declines a hit on its curve. Any other return keeps the claim, so a locked or pinned anchor still
  shields one beneath it. Inferring a decline from an unprevented event was the alternative; it would let menus through
  keyframe marks.
- 2026-12-25 (the ruling's direction, scour fix 1751): an `InlineRange`'s fill and marks follow its native thumb in
  every direction and writing mode, a vertical one included, and keep following when CSS alone changes either.
  `useRangeFlow` resolves the range's axis and start side from the computed `direction` and `writing-mode` and is the
  only writer of the sides the paint reads; it resamples after each render and on a `transitionrun` of the physical
  border-color longhands, which the skin's logical border colors (currentColor to within a thousandth of alpha, on a
  border with no width) flip with the flow. Chromium runs no transition on `scroll-margin`, the first candidate. A
  consumer that sets the range's `transition`, or every border color, drops that signal. Drawing the fill and marks in logically positioned boxes, which needs no
  sampling, was the alternative (ui.components.InlineRange D33, D34).

## Audit scour fix 1752 (2026-12-25): `UnitField` typing, naming and validity

- 2026-12-25 (the ruling's direction, scour fix 1752): a `UnitField` hidden by a Suspense boundary or an Activity is
  still mounted, so hiding neither commits nor drops its typed text: the text shows again on reveal, and the open
  preview is withdrawn meanwhile, the kept text committing through a new edit later. Only a removal settles it as blur
  would, as the 2026-12-02 call has it. An insertion cleanup, which hiding never runs, marks the removal (as
  `useLatestOnly` does); a passive cleanup settles a field removed while Suspense-hidden, and on React before 19.2.
  Committing on hiding was the alternative (ui.components.NumberField_2 D33).
- 2026-12-25 (the ruling's direction, scour fix 1752): an input method's text is provisional to every reader of a
  `UnitField`'s draft, not only the idle timer: the wheel and the steppers take no step during a composition, a held
  stepper stops, and a removal or `settleRef` mid-composition settles the text as it stood at `compositionstart`, or
  cancels the edit where there was none. A real blur is left alone, the browser ending the composition first. This
  keeps the 2026-12-02 unmount call and matches the 2026-12-08 HUD call (ui.components.NumberField_2 D26, D32).
- 2026-12-25 (the ruling's direction, scour fix 1752): Japanese number field steppers read `幅 拡大` and `幅 縮小`,
  without React Aria's `を`, for names by reference and by text alike: `aria-labelledby` joins references with a
  space, which would cut the particle off from its noun, and the space cannot be dropped without reading the label's
  text. Keeping React Aria's exact string was the alternative (ui.components.NumberField_2 D34).
- 2026-12-25 (the ruling's direction, scour fix 1752): a required `UnitField`'s input has one custom-validity slot and
  two owners, the caller holding it through `ref` and the missing-value check. While the hook holds the input it
  shadows `setCustomValidity` on it: the caller's message wins whenever it is non-empty, the missing-value message
  shows only while the caller has none, and neither one's clear removes the other's. A message set before the hook ran
  is taken as the caller's; on unmount the method is restored with the caller's message left in place. The 2026-12-23
  call that a required field with no committed value is invalid stands (ui.components.NumberField_2 D27).

## Audit scour fix 1752 (2026-12-25): panel cells and flag bars

- 2026-12-25 (the ruling's direction, scour fix 1752): a `resettable` section inside an object leaf offers its reset,
  as `PrefSection.resettable` promises, in `SelectionPanel` and in `PrefsForm` alike: beside its title, in a boxed
  frame's inline slot, at the end of a bar, or ahead of a tab's rows, always shown and disabled while nothing under it
  would change. It resets the fields under it (readouts, fields holding no value, and disabled fields left out) in each
  target's own object as one edit, a target holding no object left alone. Documenting the flag as unsupported there
  was the alternative (ui.components.PanelCells.cells D9).
- 2026-12-25 (the ruling's direction, scour fix 1752): a selection panel's flag bar is an `each` bar whose segments can
  be mixed. An Alt-click solo turns every other editable flag off in every node, a mixed one included. A sweep runs as
  one edit through the flags' drafts (each flag's `onInput`, under the edit callbacks every sweep reports through since
  scour fix 1841): its release commits each flag it changed, and
  Escape or a lost pointer drops the drafts, so each node gets back its own value, where the bar's own revert could
  only write the mixed flag off everywhere. This settles the round-thirty open entry on Escape over a mixed segment
  (ui.components.PanelCells.cells D12, D14).

## Audit scour fix 1756 (2026-12-25): animator colors and targets

- 2026-12-25 (the ruling's direction, scour fix 1756): a custom `ColorInterpolate` given to `tweenVertexColors`,
  `staggerVertexColors` or `cycleVertexColors` is called with its progress clamped to 0..1, as its type promises,
  so an overshooting easing holds at either end for it. The built-in lerp still takes the overshoot. Passing the
  easing's raw answer to custom interpolators too was the alternative; it breaks the documented contract.
- 2026-12-25 (the ruling's direction, scour fix 1756): a custom `ColorInterpolate` always receives complete color
  arrays. `staggerVertexColors` calls it with the whole `from` and `to` once per distinct anchor progress in a frame
  and takes each anchor's four numbers from the answer; `cycleVertexColors` calls it once with the two rotated
  arrays. Four-number slices per anchor, as before, was the alternative; it hid each anchor's index from the
  interpolator and broke the type's documented shape.
- 2026-12-25 (the ruling's direction, scour fix 1756): `animator.loop` refuses a pass whose factory returns the loop's
  own handle, or a live loop whose passes in flight lead back to it, with an `Error` that cancels the loop as any
  failed pass does. Rings through a stagger are still allowed. Letting such a loop wait, as before, was the
  alternative; it never advanced, and pausing or rescaling the ring recursed until the stack overflowed.
- 2026-12-25 (the ruling's direction, scour fix 1756): `ElementTargetOptions<T>` is a union of `ElementTargetHeld<T>`
  (`value`) and `ElementTargetKept<T>` (`get` and `set`) over `ElementTargetBase<T>`, and `createElementTarget`
  throws for `value` given beside `get` and `set`, which it used to ignore. Leaving the independent optional fields
  with only the runtime refusals was the alternative.

## Audit scour fix 1761 (2026-12-25): lab page and rulers

- 2026-12-25 (the ruling's direction, scour fix 1761): `<LabShell>` measures whether it is its document's page (its
  bar on, as tall as its own window and as wide as the body's content box, kept current by a `ResizeObserver` and the
  window's resize) and marks itself `lk-shell--page`; only that, or a framed presenting lab, takes the body's margin
  away. A headed lab in a sized panel and an inline presenting lab leave the host page's margin. A shell with
  `bar={false}` never takes it. Correctness picked measuring over a new prop, so existing embeds are fixed without
  opting in (labkit.lab.page D30, D31).
- 2026-12-25 (the ruling's direction, scour fix 1761): `document.title` has one owner, `useDocumentTitle`, which keeps
  every live claim on a document in order. The newest live claim is the title shown, releasing an older one changes
  nothing, and releasing the last puts back the title the page had before the first. `<Lab>` claims it above its
  fallbacks, so a custom `fallback` and an embed still loading hold the lab's title too. Newest-live-claim keeps the
  old outcome for labs mounted in order and never shows a lab that is gone (labkit.lab.page D29, D20).
- 2026-12-25 (the ruling's direction, scour fix 1761): providing a lab is one act. `LabContextProvider` sets both
  the lab's contexts from one value (with an optional `commands` that keeps its identity while only `trials` change),
  `useLabCommands` no longer falls back to `LabContext`, and the raw `LabContext` and `LabCommandsContext` are no
  longer exported. A provider nested in a `<Lab>` now gives `useLabContext` and `useLabCommands` the same lab. React
  says nothing about which of two contexts is nearer, and comparing them in the hook would bring back the re-render
  on every record change, so a breaking change to the public surface was taken over a fix in the hook (labkit.lab.page
  D36).

## Audit scour fix 1767 (2026-12-25): the render worker

- 2026-12-25 (the ruling's direction, scour fix 1767): a worker frame whose scene delta is refused holds every
  animator call from its first `play` on, folded, until a frame whose scene lands; calls ahead of that play steer runs
  that already exist and go at once, so a scene refused every time cannot stop a cancel. A refused size, override or
  scroll holds nothing. Running the play on the older scene was the alternative; it breaks "a program plays on the
  scene the page showed when it asked" (core.canvas.renderWorker D30).
- 2026-12-25 (the ruling's direction, scour fix 1767): a worker's color sample walks a reading view of the scene whose
  overrides leave out the nodes the sample's `alpha` names (the ones a gesture is ghosting) and every proposed node, so
  those read their stored pose, path, data and alpha; an animated pose or a rig stays as the last frame painted it.
  Clearing and restoring `scene.overrides` was the alternative; it notifies and stales tiles (core.canvas.renderWorker D23).

## Audit scour fix 1764 (2026-12-25): canvas reach, views and paint

- 2026-12-25 (the ruling's direction, scour fix 1764): `useElementSize` says whether it measured an element
  (`ElementSize.measured`), and a filling canvas reports a measured `0` to `onResize` like any other size, a collapse
  to `0` and the reopening after it included. One whose box is `0` at mount reports `{ width: 0, … }` at mount, which
  the contract ("every size the surface takes, once at mount") says; it used to wait for a nonzero measurement.
  Treating a measured `0` as unmeasured was the alternative (core.canvas.part4 D27).
- 2026-12-25 (the ruling's direction, scour fix 1764): a camera reclamps after any commit whose size or `viewBounds`
  numbers differ from those it last clamped for, a plain rect compared by its numbers, so new bounds at a fixed size
  hold the view as a resize does. Function bounds (`'content'`) are left alone. A derived (thunk) camera is clamped
  too: the clamped view for the current frame goes to `onViewChange` once per change of size or bounds, and with no
  `onViewChange` nothing happens. Excluding derived cameras, as before, was the alternative (core.canvas.part4 D45,
  D35).
- 2026-12-25 (the ruling's direction, scour fix 1764): `ViewMarkerHost` gains a required `canSetAim(id)`, a
  breaking change to an exported type, taken under "Correctness comes first" because without it a marker on a
  read-only view captured drags that could not move it. The registry answers it from each view's registration (a
  controlled or derived camera with no `onViewChange`, or a held aim with no `onAimChange`, is false) and from the
  surface handle's `canSetView` for the root, read live; both `setAim` paths and `grabViewMarker` use it. To tell,
  `useCanvasView` takes the glide's interrupt as a separate `onWrite` tap instead of a wrapped `onViewChange`
  (core.canvas.part4 D39, D30).
- 2026-12-25 (the ruling's direction, scour fix 1764): an id read (`readIds`, `readIdsSync`, `pickAt`) of a tiled
  frame whose commands are not built yet, made while a content redraw is pending, paints that frame in place first
  and reads it, so it answers for the pixels on the canvas; one that cannot paint now (hidden, context lost, or read
  from inside a paint) answers `null`. Commands already built are the painted frame's own and are read without
  painting. The frame loop tracks a paint's own follow-up frames (`repaint`: tiles baking or fading, a snapped view)
  apart from content requests, so hover reads do not force a paint each. The worker drops `painting.last` when a
  paint throws (core.canvas.part4 D25).

## Audit scour fix 1768 (2026-12-25): plot's marks, packet, pie, journey and gantt

- 2026-12-25 (the ruling's direction, scour fix 1768): `insertPacketField` moves the fields after the insertion point
  by the new field's width, or further only where a field given to it starts in the gap and would still overlap them,
  so a gap after the insertion point is kept and removing the field gives the packet back. Insertion used to fill the
  gap, which the removal it pairs with does not reopen (plot.marks D30, D22).
- 2026-12-25 (the ruling's direction, scour fix 1768): a packet field's label too wide or tall for the piece it is drawn
  in is set smaller until it fits, and written whole, never cut, as a chart title is; one that would come out under
  1 px is not drawn, and the table still edits it (plot.marks D26).
- 2026-12-25 (the ruling's direction, scour fix 1768): `lineMark` and `areaMark` keep plain arrays for their points
  and throw, naming the mark's key, on none; their docs say "At least one". A nonempty tuple type was the
  alternative, and it would make every caller cast an array it built or clipped (plot.marks D33).
- 2026-12-25 (the ruling's direction, scour fix 1768): an axis label that no range inside the chart's bounds keeps on
  the chart is not written: where even one of a gantt's or an xychart's axis labels cannot be, none is, its tick and
  grid line stay, and the range is left uninset rather than pushed past the chart for it. A gantt tries each tick count
  for one whose labels fit before settling for none (plot.gantt D50).
- 2026-12-25 (the fixer's call, scour fix 1768): a gantt duration's fraction of a month is that share of the way from
  the whole months before it to the next whole month on the calendar, where it used to be 30 days a month, so from
  January 31 `0.99M` ended after `1M`'s February 28 (plot.gantt D49).
- 2026-12-25 (the ruling's direction, scour fix 1768): a gantt's `dateFormat` is not changed to one that cannot write
  a date the chart holds as the same instant (an excluded date, the same day): `setGanttDateFormat` returns the chart
  as it was where the new format drops a time, does not read a date's year (`YY`, `MM-DD`), or writes a date as text
  that reads as another (`YYYYMD`). Applying the change and moving the tasks, or leaving dates that no longer read, were
  the alternatives; dates that did not read before still stay as typed and do not block it (plot.gantt D38).
- 2026-12-25 (the ruling's direction, scour fix 1768): a gantt duration whose plain text reads as a date in the chart's
  `dateFormat` (`2027d` under `YYYY[d]`) is written in a spelling that does not, the same amount with a decimal point
  (`2027.0d`) or a leading zero, by the End column and the Mermaid writer alike, since text that reads in the format is
  a date first. A format that reads every spelling as a date (`X[d]`) keeps the plain text (plot.gantt D39).
- 2026-12-25 (the ruling's direction, scour fix 1768): where a plot mark's own point and box handles both take a
  press, the one whose `at` is nearer it in the plot's coordinates does, and the box also takes the part of the
  point's reach nearer its `at`. So a gantt bar however narrow on screen moves from its left side and resizes from its
  right, where the end's reach used to cover the whole bar; a point handle of another mark still wins over a box
  (plot.gantt D40).

## Audit scour fix 1776 (2026-12-25): viewports

- 2026-12-25 (the ruling's direction, scour fix 1776): `CreateViewportLayerOptions` became a type alias that requires
  `data` unless the outer data type is assignable to the source layers' (`[TData] extends [TSource]`), so
  `createViewportLayer<Outer, Inner>` without a mapper no longer types. A breaking type change; the runtime is as it
  was. A call that names no outer type and draws typed layers infers the outer data as `unknown` and now needs `data`
  or an outer type (core.domains.viewports D9).
- 2026-12-25 (the ruling's direction, scour fix 1776): a rect aim is the axis-aligned box a 2D view shows. `AimRect`
  is now a plain `Rect` plus `flip`, and a rect handed in with a `rotation` or `transform` (`AimRectInput`, taken by
  `rectAim`, `viewForAim` and an aim-held `<CanvasView>`'s `aim`) is boxed once by `toAimRect`, so the marker's
  outline, the exact and contain cameras, a marker pan and a carried camera move all measure that box. Drawing the
  turned corners in the outline was the alternative; it would outline something the view does not show
  (core.domains.viewports D13).
- 2026-12-25 (the ruling's direction, scour fix 1776): a presentation step goes on from the page whose fit, under the
  presentation's `fit` options, is the camera's view already (its glide target first), and only where no page's is
  does overlap pick the page in view. Nothing is remembered on the camera. A view `viewBounds` clamps after a step is
  not that fit, so it falls back to overlap; the camera has no clamp to compare the fit through
  (core.domains.viewports D3).
## Audit scour fix 1773 (2026-12-25): labkit trial hooks

- 2026-12-25 (the ruling's direction, scour fix 1773): `TrialHistorySource` and the trial's `Steps` gain optional
  `undoId` / `redoId`, naming the step on top of each stack apart from its stamp. Snapshots, `sceneTrialHistory` and
  `trialHistoryOf` answer them with entry ids; the trial tells a new step from an undo or a redo by name where a
  source gives one, and by stamp where it does not, so two steps of a source without them in one millisecond still
  cannot be told apart.
- 2026-12-25 (the ruling's direction, scour fix 1773): a lab keeps one record of the writes made through its `over`
  that no commit has carried yet, which every trial reads and writes through, and drops every write up to a commit
  once it lands, whatever `values` then holds. So `LabOver.set` must have updated `values` by the commit its call's
  update lands in, as a React state setter does; a store that lands later reads as its old value until it does.
## Audit scour fix 1778 (2026-12-25): ui components

- 2026-12-25 (the fixer's call, scour fix 1778): a `ShortcutSheet` search's chords take a shortcut's strokes in the
  order they are pressed, except a chord of modifiers alone (`Ctrl`), which may fit any stroke from the segment's
  start on, as a key held through some stroke rather than a step. The ruling asked for order with `Ctrl L` still
  finding Alt+L then Ctrl+2, which strict order cannot give, since Ctrl is pressed only in the later stroke; `R G`
  still does not find G then R (ui.components.part7 D89).
- 2026-12-25 (the ruling's direction, scour fix 1778): a recent-colors store's `limit` bounds what its `get` answers,
  not what storage keeps. A write keeps the larger of its own limit and the length of the list already stored, so a
  compact picker sharing a key with a 12-color one never shortens the larger one's history, and the stored list never
  outgrows the largest limit asked of it; `clear` still empties it. A write builds on a fresh read of storage and is
  skipped only when storage already holds that list (ui.components.part7 D99, D83, D93).
- 2026-12-25 (the ruling's direction, scour fix 1778): a `ReorderHandle` sets `aria-keyshortcuts` only when it is not
  disabled, held with a reason included, and either has `onNudge` or is told by the new `ancestorNudges` prop that an
  ancestor moves the item on those keys, as ListEditor's and EffectList's rows do. This reapplies 39db1d7d29
  (2026-12-10), reverted only for adding a prop to a published type (ui.components.part7 D86).
- 2026-12-25 (the ruling's direction, scour fix 1778): `SidebarPanel` takes an optional `aria-label` that names its
  fold button, as docs/conventions.md has a component take its accessible name, since a `ReactNode` title cannot be
  checked for text before it renders. Unset, the title's content names it, or "Contents" for an empty title
  (ui.components.part7 D104).
- 2026-12-25 (the ruling's direction, scour fix 1778): `SequenceProps`' `caption` and `layout` belong to the list arm
  only; the grid arm (`across` given) types them `undefined`, so a grid refuses options it used to drop silently.
  A breaking change to a public type, made because it fixes a concrete wrong behavior (ui.components.part7 D95).
- 2026-12-25 (the ruling's direction, scour fix 1778): a `Sweep` takes an optional `key(value)` naming a step's
  identity apart from how it reads; `Sequence` keys rows and columns by it when given, and otherwise as before, an
  object step by its label. Keying objects by identity was not taken, since a sweep built inline makes new objects
  every render and would remount every cell (14e29961df). `valuesSweep` takes it as a third argument, and
  `sweepUntil` passes the inner sweep's through (ui.components.part7 D105).
- 2026-12-25 (the fixer's call, scour fix 1778): under forced colors an invalid checkbox, checked or not, draws a 2px
  CanvasText border, since no system color means error and the unchecked box's danger color is remapped too. Its
  focus outline moves 2px out to stay apart from it. The property rows share the sheet and look the same
  (ui.components.part1_2 D34, D40).
- 2026-12-25 (the ruling's direction, scour fix 1778): a held `Checkbox` (read-only, disabled with a reason, or held
  by an enclosing `Disabled` or `ReadOnly` scope) drops native `required`, so it never blocks a submit with an error
  the user cannot clear, as a natively disabled box already does not; `aria-required` stays, so it is still announced
  as required. Released, it blocks again (ui.components.part1_2 D28).
## Audit scour fix 1779 (2026-12-25): NumberField and UnitField

- 2026-12-25 (the ruling's direction, scour fix 1779): a `UnitField` given both `label` and `aria-label` is named by
  the `aria-label`, input and steppers alike; its visible label keeps `htmlFor`, so a click on it still focuses the
  input, and an `aria-labelledby` still outranks both (NumberField_1 D38).
- 2026-12-25 (the ruling's direction, scour fix 1779): a form reset returns a `NumberField` to its `defaultValue`, or
  for a controlled field to the caller's value at mount, even when it mounted mixed; it never resets to the NaN mixed
  shows. The wrapper hands that baseline to React Aria as `defaultValue` beside its controlled value, which
  `useNumberFieldState` prefers as its reset value (NumberField_1 D32).
- 2026-12-25 (the ruling's direction, scour fix 1779): a `UnitField` that turns mixed under typing begun while it was
  not mixed drops the draft and shows Mixed; the typing's edit ends under a new owner, so it reports to the callbacks
  it began with, and its pending idle settle stops. Typing begun mixed goes on through any later change to `mixed`,
  since its own preview can clear mixed and a clamp can set it again (NumberField_1 D37).

## Audit scour fix 1779 (2026-12-25): SegmentedBar sweeps

- 2026-12-25 (the ruling's direction, scour fix 1779): a curved `SegmentedBar` offers a press to its sweep and then
  to the row's scroll, in one list on the row's root, so a press the sweep declines (its `sweep` function says no,
  the segment is disabled, the bar is held) scrolls the row; and a bar marks itself `data-sweeps` (touch-action none)
  only while some segment can be swept now. `useRunRow` and `useRunScroll` take `drags` for this (Segmented D24, D31).
- 2026-12-25 (the ruling's direction, scour fix 1779): a form sees what blur would commit. A `UnitField`'s hidden
  input and its required check read one number, the one its text would settle to (else its value), with text that
  cannot be read missing; and a submit of the field's form settles the typing inside `flushSync`, from a capture
  listener on the input's root, before the form's own handlers and before the browser builds what it sends, so a
  caller's rounding and an update still pending from `onBlur` reach the form. A required field showing `12` it has not
  committed now submits 12 rather than blocking. `NumberField` commits its text the same way on submit
  (NumberField_1 D23, D29).

## Audit scour fix 1789 (2026-12-25): sequence fragments

- 2026-12-25 (departs from the ruling, scour fix 1789): a sequence fragment or box with no colors of its own keeps a
  solid border 1 unit wide, a default under its own colors, rather than taking the theme container's width and dash.
  The ruling said to draw them as the merged style holds them, but the theme's container is dashed, so every unstyled
  fragment would have turned dashed. Dividers stay dashed, at the border's width (diagram.sequence.tools D10, D17).

## Audit scour fix 1796 (2026-12-25): text runs, bidi, and the edit overlay

- 2026-12-25 (the ruling's direction, scour fix 1796): a patch names `fontWeight` or `fontSize` by holding the key at
  all, `undefined` included, as it already named `bold`, so clearing the weight drops a `bold` it shadowed and clearing
  the size drops a `fontScale` it hid, and the node's value shows rather than the stale key. `fontScale` stays named only
  by a value, since taking off a scale a size hides changes nothing. A pasted run's explicit `undefined` sets nothing
  where it lands (`styledFor`) (text.runs D15).
- 2026-12-25 (the ruling's direction, scour fix 1796): small caps stay settled by `resolveRuns` before layout, not moved
  into layout; `resolveRuns`, `resolveRunsInto` and `hasOwnSmallCaps` take an optional last `shaper`, defaulting to the
  registered one as `layoutRuns` does, and a caller overriding `layoutRuns`' shaper is told to pass the same one to
  both (text.runs D21).
## Audit scour fix 1795 (2026-12-25): export

- 2026-12-25 (the ruling's direction, scour fix 1795): `registerExportFormat` refuses, at compile time, a format whose
  `TOptions` requires a key, since `exportRegions` looks a format up by id and hands it whatever its caller passed,
  `{}` included. A way for a format to declare required options, checked against the caller's, was the alternative;
  the caller's options cannot be checked against a format named by a run-time id.

## Audit scour fix 1795 (2026-12-25): PDF fonts and texel color matrices

- 2026-12-25 (the ruling's direction, scour fix 1795): an enlarged, smoothed image, sprite, or texture fill under a
  color matrix stays an embedded image, its texels put through the matrix, wherever the matrix leaves alpha alone
  and maps none of its texels' channels outside 0 to 1, since an affine map commutes with linear filtering unless it
  clamps. One whose texels it does clamp, drawn larger than a raster's pixel, goes to `rasterize` inside a group
  carrying the matrix; with no hook it keeps the folded image and is reported. The renderer samples first and maps
  after (`PATTERN_PAINT_GLSL`), and this picks its order. Deciding on the matrix alone, whatever the texels, was the
  alternative, and rasterized images the matrix never clamps (pdf.fonts D28).
- 2026-12-25 (departs from the ruling, scour fix 1795): a composite's backdrop keeps leaving out what the stream
  does not hold through the record of what was dropped, keyed by each command's place (`replay.ts`), rather than
  a record of what each level wrote. The ruling described an older writer whose drops were a page-wide set keyed by
  object identity and filled at two sites; 06e7e09232 (2026-12-24) had already keyed them by place and recorded every
  skip that leaves a command or part of one out, so each symptom is met, and tests pin each (pdf.fonts D21, D23, D26).

- 2026-12-25 (the ruling's direction, scour fix 1795): an export waits for what it draws and reports exactly what the
  written file lacks. `warmRender` plans the render again after a wait that loaded something and loads what that plan
  asks for and was not waited for yet (faces, paint kinds, pictures, an SVG's raster at the size drawn), until a plan
  asks for nothing new, waiting for each at most once (a picture twice: its load, then a raster or a reload); it
  reports only what its last plan draws without. `reportCommandLosses` counts a picture still loading when drawn as a
  loss, so a strict export refuses a placeholder and a best-effort one says so. A loss reported by the warm's last
  plan still stands when a registration lands between that plan and the export's read.
## Audit scour fix 1800 (2026-12-25): Prefs leaves

- 2026-12-25 (the ruling's direction, scour fix 1800): a `MapEditor` row whose key is typed to repeat another stored
  row's key is held back, as an empty or `$` key is: the entry already stored under that key keeps it, whether the
  row typing it comes before or after, and the held row is stored once the other is renamed or removed. The later of
  two rows with one key winning was the old rule. A map entry's draft is the record its commit would write, and a held
  row has none (ui.components.Prefs.leaves D55, D48).
- 2026-12-25 (the ruling's direction, scour fix 1800): a map entry that the item's own condition disables keeps its
  remove button enabled while its key field is disabled, as a list's disabled entry can still be removed
  (ui.components.Prefs.leaves D58).

## Audit scour fixes 1804 and 1805 (2026-12-25): Stoat's Add page

- 2026-12-25 (departs from the ruling, scour fixes 1804 and 1805): Stoat's Add page is disabled, with "The pages are
  locked", while the page run is locked, and stays enabled while only the boxes layer is. The rulings asked for both to
  disable it, but the scene's lock guard passes over pages and the page run when a layer is locked, so the edit goes
  through (apps.guide-stoat.src.steps.26-text D6, apps.guide-stoat.src.steps.28-menus D13).

## Audit scour fix 1811 (2026-12-25): Stoat's diagram step

- 2026-12-25 (beyond the ruling, scour fix 1811): step 47's main canvas zooms out to 2%, so a page of its large
  document fits the narrowest canvas its panels leave. Its sidebar, and step 46's, goes no narrower than the 240 px
  overview it holds, and a narrower stored width reads as 240 (apps.guide-stoat.src.steps.47-diagram_1 D9).
- 2026-12-25 (a different mechanism than the ruling's, scour fix 1811): Auto layout keeps no pin list of its own, since
  `buildGraph` already pins a locked box. When a plan moves nothing, it plans again with the locked boxes free, and
  names the locks as the reason only if that would move something (apps.guide-stoat.src.steps.47-diagram_1 D3,
  apps.guide-stoat.src.steps.47-diagram_2 D7, D11).

## Audit scour fix 1831 (2026-12-25): Chapter 36's connect drag, links, box insert, and box painter

- 2026-12-25 (the ruling's direction): Chapter 36's `box` insert keeps a `minSize` its extras carry as the box's
  `data.minSize`, as the kit's own kinds do, so a resize and the W/H fields hold to it. Narrowing the kind's declared
  type to drop `minSize` was the alternative (apps.guide-stoat.src.steps.36-large D56). Chapter 27's `box` insert, and
  those of 30, 31, 32, 35, 40, 46, and 47, do the same (scour fix 1984, apps.guide-stoat.src.steps.27-clipboard_1 D34).
  type to drop `minSize` was the alternative (apps.guide-stoat.src.steps.36-large D56). Chapters 23, 25, and 26 do the
  same since scour fix 1992, and paint a box in the colors an insert's style names, None painting nothing
  (apps.guide-stoat.src.steps.26-text D35).
- 2026-12-25 (the ruling's direction): a Stoat box drawn as a block below 12 device pixels (Chapters 36, 40, and 47)
  is a rect in its fill when the fill shows, outlined in its stroke too while that outline is at least one device pixel
  wide (2026-12-26, apps.guide-stoat.src.steps.47-diagram_2 D21), a rect outlined in its stroke when only the stroke
  shows, and nothing when neither does; None, a width of 0, opacity 0, and a transparent color all show nothing.
  Filling the block with the outline's color, on the reading that a small box shows little but its outline, was the
  alternative, and is false for an outline in world units (apps.guide-stoat.src.steps.36-large D40).
- 2026-12-25 (the ruling's direction): Chapter 36's color slider and Paint change a box's fill color and keep its
  opacity, through `paintWithColor`, so a 30% `#9ecae1` sits on the first swatch, choosing that swatch changes
  nothing, and the slider announces the opacity beside the swatch. Reading a faded fill as outside the palette was the
  alternative, and would send the thumb to -1 for every swatch chosen on a faded box
  (apps.guide-stoat.src.steps.36-large D49, D61). The same holds in Chapters 23, 25, 26, and 27 since scour fix 1992
  (apps.guide-stoat.src.steps.26-text D30, D32).
## Audit scour fix 1815 (2026-12-25): menus

- 2026-12-25 (the ruling's direction, scour fix 1815): a resize no longer closes an open menu while a field of it is
  being edited, so a value row can be typed into where the on-screen keyboard resizes the page
  (`interactive-widget=resizes-content`). The DOM menu reads the focused element at the resize (`useDismiss`); the HUD
  answers `attachMenuDismiss`'s new `keepOnResize` from whether a text row is being typed into. A resize with no
  field being edited still closes, and the panel re-places itself on one (ui.components.Menu D98).
- 2026-12-25 (the ruling's direction, scour fix 1815): `MenuOpenRequest` and `OpenMenu` carry an optional `from`, the
  element a menu was raised on, whose window `client` (and an `under` given without a trigger) is measured in. The DOM
  menu maps them from that window into its panel's, as it already mapped a button menu's trigger, and counts `from` as
  the menu's owner for dismissal and pointer release. `useContextMenu` passes the element it handled, and core's
  `openContextMenu` the `inputSurface` dep. Without `from` nothing changes. The frame mapping now counts an iframe's
  padding as well as its border (ui.components.Menu D88, D95).
- 2026-12-25 (the ruling's direction, scour fix 1815): a color row's picker gets the diagonal allowance a submenu has.
  The controller takes the rect of a child hanging from a level's highlighted row that is no level of its own
  (`MenuController.setRowChild`, null when it goes), and `headingIntoChild` heads into it when no submenu level is
  open; it stands through a redraw that keeps its row and goes with the row's highlight. The DOM menu reports the
  picker's rect each frame React Aria moves it, and a pointer over the picker counts as over its row, which cancels
  the held-back hover. The picker is not a stack level: keys, `carryStack` and the HUD's picker submenu are unchanged
  (ui.components.Menu D84).

## Audit scour fix 1824 (2026-12-25): guides

- 2026-12-25 (the ruling's direction, scour fix 1824): `measureGaps` counts a gap between two boxes when either is
  the other's nearest on that side, so the gaps are the union of both sides' neighbor gaps and a layout's mirror image
  has the same gaps mirrored. Walking only each box's nearest to the right (or below) was the old rule, which `equalGaps`
  already disagreed with (guides.guides D40).
- 2026-12-25 (the ruling's direction, scour fix 1824): equal spacing reads every box it is handed as the box it covers,
  as `deriveAlignmentGuides` reads its targets: `measureGaps`, `matchSpacing` (its `bounds` and targets), the spacing
  snap source's `getTargets` boxes and `deriveAlignmentGuides`' `page` go through core's `axisAlignedBounds`, so a turned
  or transformed box counts as its axis-aligned extent and a flipped one as made positive. For a resize, `moving`'s
  `'min'`/`'max'` then name the lower and upper side of the box `bounds` covers, and `dx`/`dy` move that side
  (guides.guides D42, D37).
- 2026-12-25 (scour fix 1824, the ruling's direction): a dispatcher sweep (`createSweepAction`) whose release the page missed commits
  at its last held point, as `createSweepDrag` does, rather than entering the items across the gap to where the pointer came back.
  The fact reaches the action as `InvocationCtx.unseenRelease`, set on the ending (and on that release where it is fed to the drag
  as a move first), from a `pointerup` the pointer channel marks `unseen`. Every other dispatcher drag still ends at the returning
  move (2026-11-24); the flag only lets an action tell the two apart (routing.interactions D79).
- 2026-12-25 (the ruling's direction, scour fix 1824): where `matchSpacing`'s two axes' snaps together undo one's
  equal gap or run the box into a target it stood clear of (overlapping it on both axes where it lands), one snap is
  dropped and the other kept: the one that lost its gap when only one did, else the one with the smaller |delta|, x on
  a tie. The spacing snap source's `holds` makes the same collision check from `q.box` (guides.guides D35, D36).

## Audit scour fix 1827 (2026-12-25): ComboBox and ColorField

- 2026-12-25 (the ruling's direction, scour fix 1827): `ComboBox` takes none of React Aria's `items`, `defaultItems`,
  `value`, `defaultValue`, `onChange` or `selectionMode`, in its type or at run time, rather than supporting them:
  `options` or `children` and `selectedKey`/`onSelectionChange` are the kit's names for those jobs, and `children` is
  no row renderer for `items` (ui.components.part2_1 D54, D65).
- 2026-12-25 (the ruling's direction, scour fix 1827): a `ComboBox`'s rows come from `options` or `children`, and the
  type refuses both at once rather than merging them, since nothing says what order merged rows would take. `options`
  still wins at run time. `Select` takes the same `RowSource` type (ui.components.part2_1 D67).
- 2026-12-25 (the ruling's direction, scour fix 1827): a `ComboBox` option, and a `ComboBoxItem`, whose label is not a
  string or number must give `textValue`, through the `ComboBoxOption` type and `ComboBoxItemProps`, since a combo
  box's text is also its filter key and what its input shows. Text is never scraped out of elements, and the shared
  `ListOption` stays as it was for `Select` and `MenuButton` (ui.components.part2_1 D69).
- 2026-12-25 (the ruling's direction, scour fix 1827): a `ComboBox` shuts its list with React Aria's toggle when a hold
  arrives, not its close, which would commit the selection or the typed text; a selection change React Aria reports
  while held is dropped, and an uncontrolled key put back (ui.components.part2_1 D51).
- 2026-12-25 (the ruling's direction, scour fix 1827): a `ColorField` whose `value` is omitted reads as `unset`, drawn
  and locked that way, rather than as black, and `value` stays optional rather than a union with `mixed`/`unset`, which
  could not take `value={color} mixed={color === undefined}`. A value it cannot read is a placeholder too, but a held
  color: not `data-unset`, its clear button live (ui.components.part2_1 D57).
## Audit scour fix 1829 (2026-12-25): icons-plugin

- 2026-12-25 (the ruling's direction, major changeset): `WeaselIconsOptions` is a union on `mode`, with `variants`
  only under `app`, and creating the plugin throws when library mode is given `variants`, since library mode emits no
  virtual module a variant could fill. Accepting them and documenting that library mode ignores them was the
  alternative.
- 2026-12-25 (the ruling's direction): a package's declared table is dropped whole only when one of that package's own
  source tables of the same namespace is in play (its possibly stale build). Every other declared table, another copy
  of the same package included, is merged glyph by glyph beneath the source tables, in a build (rank 1 against the
  source tables' 0) and in dev (taken in as met, no longer discarded because its namespace and owner are held); of two
  declared copies, the one beside the later module id wins. The reference used to say a declared table gives way to
  any source table of its namespace and owner. Dropping it by namespace and owner was the alternative.
- 2026-12-25 (the fixer's call): the shadowing of a declared table is keyed by its package directory and namespace,
  not the package directory alone as the ruling worded it, so a package with two namespaces whose app imports one
  icons.gen still has its other namespace's built table read.
- 2026-12-25 (the fixer's call): a dev server reads a package a transform first meets as the startup scan reads an
  installed one (source tables only while its declared table is not built), not as a linked workspace package, whose
  source tables are read even beside a built table.
- 2026-12-25 (the fixer's call): a `pnpm-workspace.yaml` that will not parse is heard by `unreadable` and lists no
  packages, but still marks a workspace root, so the upward walk stops there. Walking on past it was the alternative.

## Audit scour fix 1829 (2026-12-25): diagram-elk

- 2026-12-25 (the ruling's direction): where the diagram would draw a straight ELK route's end at another place of its
  port than the route ends on (it aims a waypoint-less edge at the other node's center), the plan keeps a waypoint at
  the middle of the route's own line, so each end aims along it and `routes` stays the line drawn. Moving the end to
  the place the diagram would pick, which slants the wire off the line ELK routed clear, was the alternative.
- 2026-12-25 (the ruling's direction): an ELK route to or from a cluster is settled onto a port of the cluster's box as
  the diagram derives it after `moves` (its direct members' footprints, nested clusters' derived boxes among them,
  through `boxAround`), not ELK's box, and `ports` names that port, so `routes` is the line drawn. `GraphCluster` gains
  optional `ports` and `outline`, and a port an edge names at a cluster end rides on `GraphEdge.origin`. Narrowing the
  `routes` promise to node ends was the alternative.
## Audit scour fix 1832 (2026-12-25): the text edit overlay

- 2026-12-25 (the ruling's direction, scour fix 1832): the edit overlay hangs the spaces and tabs each line ends in
  before a hard break or at the end of the text, as the canvas does, by putting each such run in a presentation-only
  `<span data-hang>` piece (`packages/text-dom/src/overlayHang.ts`) whose negative margin, measured in the overlay's
  own pixels every time it is placed, takes the run's width back out of the line, on the side the browser lays the
  spaces out on. `writeRuns` and `normalizeSmallCaps` keep the pieces, so `domToRuns` and the caret offsets read them
  as plain text. A zero-width inline-block needed no measuring but set a tab from its own start, 2.2 px short of the
  line's stop. Accepting the shift, and transparent overlay text over the canvas's own, were the alternatives;
  `pre-wrap` and a single box width had been tried and reverted twice (text-dom.overlay D14).

## Audit scour fix 1872 (2026-12-25): audio.engine

- 2026-12-25 (the ruling's direction, audio.engine D35 D49): a timer pair is one option. `resolveTimers`
  (`packages/audio/src/audioTime.ts`) answers the caller's pair when both halves are given, the default when neither
  is, and throws a `TypeError` on half a pair, in the engine (before a context or worker is made), an insert chain and
  a patch graph. The option types stay `Partial<Timers>` with the rule in their docs: a both-or-neither union would
  turn three option interfaces into intersections. Falling back to `setTimeout`'s half, which cannot cancel another
  clock's handle, was the alternative. `atAudioTime` gives each arm a token, so a callback a `clearTimer` failed to
  stop is ignored.
- 2026-12-25 (the ruling's direction, audio.engine D33 D37): an engine's scheduler follows its context through the
  resume watch. Running, it runs; suspended, interrupted, or not yet unlocked, it is stopped with its queue kept; closed,
  every voice is torn down with `'stopped'` (each waiting one hears its `onDrop`), the scheduler is stopped and cleared,
  and `schedule()` drops a booking. On resume the stale floor moves before the scheduler starts, and its first pass is
  prompt (`Scheduler.start({ promptly: true })`, a zero-delay timer). State checks inside `schedule` were the
  alternative.
- 2026-12-25 (the ruling's direction, audio.engine D51): `StreamOptions` declares `when?: undefined` and
  `detune?: undefined`, so a wider options object stops compiling; `restream` throws a `TypeError` on a defined `when`
  before anything launches, and hands `launch` its options without `detune`.
- 2026-12-25 (the ruling's direction, audio.engine D39): each insert slot owns the end of its bypass crossfade
  (`Slot.bypassEnd`), written by `writeBypass` (none for a step) and cleared when its nodes are torn down. The pump reads
  a thunk, the latest end among the chain's slots, the graph's live ones and the one leaving, in place of `hold(at)`'s
  rising chain-wide time; a bypass, or a settle after an edit, that moves it cancels an armed wait and evaluates again.
  A wait that a closed context ended is not armed again for the same or an earlier time.
- 2026-12-25 (the ruling's direction, audio.engine D42): `resampleBuffer` divides each source frame's contribution by
  the total of its kernel weights that land on output frames, so the sum is kept for any buffer, and allows one more
  output frame where none lies within half a step of the last source frame. Rescaling the whole buffer by a ratio of
  sums, which breaks down for noise summing near 0, and delaying the output, which shifts wet against dry, were the
  alternatives.
- 2026-12-25 (the ruling's direction, audio.engine D48): `createReverbEffect` (and `createReverbNode` through it)
  throws a `RangeError` on an impulse with other than 1, 2 or 4 channels, first, before a node is made or the buffer
  resampled. `impulseResponse` keeps any channel count, its doc noting the convolver's limit. Downmixing, which would
  invent a room, was the alternative.
- 2026-12-25 (the ruling's direction, audio.engine D43): one table of a `DynamicsCompressorNode`'s ranges (threshold
  -100..0 dB, knee 0..40 dB, ratio 1..20, attack and release 0..1000 ms) and one check reading it, `checkCompressorParam`,
  run by `createCompressorEffect` before any node is made and handed to `createCompressorNode` as its `checkParam`.
  Clamping quietly, as the node does, was the alternative.
- 2026-12-25 (the ruling's direction, audio.engine D41): `level()` sums the raw float samples and returns
  `Math.min(1, rms)`, keeping D13's 0..1 result without clamping each sample.
- 2026-12-25 (the ruling's direction, audio.engine D32): a bus heard again partway through its own `setGain` ramp
  steps its fader to the level that ramp has reached and ramps on to the same end. The level comes from the ramp's
  own start (`BusState.rampFrom`, `rampStart`, set by `setGain` from the level the previous ramp had reached, heard or
  not), not from the fader, which a mute or another bus's solo holds at 0. Voices and buses share one helper,
  `rampedValue` (`packages/audio/src/ramp.ts`). A second gain node as the audibility gate was the alternative.
- 2026-12-26 (the ruling's direction, renderer.api D52): an id frame keeps the shader programs the last `render` drew
  with when asked (`RenderIdsOptions.drawnPrograms`), skipping the program refresh (pending replacements and the source
  scan) while still compiling a program never built. Core's `useIdReaders` asks on both readers, so a canvas pick
  answers the frame on screen; `renderIds` without it still draws as `render` would now. Dropping the refresh for every
  id frame was the alternative.
- 2026-12-26 (the ruling's direction, renderer.api D55, D57): the programs an id frame with `drawnPrograms` draws with
  are those the last `render` had, whatever has replaced or dropped them since: a plain id frame, a tile bake,
  `registerProgram`, or a released source. `CustomPrograms` keeps each until the next `render` takes over, at most one
  per id. Narrowing the option's contract to sources not yet compiled was the alternative.
- 2026-12-26 (the ruling's direction, renderer.api D60): on WebGPU `programsReady` is false while the GPU has yet to
  answer for any pipeline a draw made, so a draw in a new state can turn it false again. `registerProgramAsync` still
  resolves a first registration on its module alone. Documenting that it speaks of modules only was the alternative.

## Audit scour fix 1974 (2026-12-26): audio.part1 and audio.part2_1

- 2026-12-26 (the ruling's direction, audio.part2_1 D88): a restream hands the element to the new voice without
  pausing it. The earlier voice ends as any end does (its wait, listeners, chain and slot let go, its `onDone` or
  `onDrop` reported) but the element plays straight on, and the new voice's `play()` refused while the element plays
  (autoplay policy, say) is not a failure; it carries on a playback already heard, so its end is `onDone`. What can
  still end both is an error of the element itself. Documenting that a refused restream loses the earlier stream was
  the alternative; running both voices until the promise settled was ruled out, since they share one playhead.
- 2026-12-26 (the ruling's direction, audio.part2_1 D75): a resumed engine's stale floor is the clock's reading when
  the context was seen to stop running, not its reading when the `running` event arrives. The clock is frozen while
  suspended, so this is where the backlog ends; a play made after the resume but before that event (straight after
  `await engine.unlock()`, say) is booked at or past it and plays. The floor is still in place before `onRun` starts the
  scheduler (audio.engine D33 D37). Reading the floor at the event's delivery was the alternative.
- 2026-12-26 (the ruling's direction, audio.part2_1 D81): the scheduler bounds its end-of-task flushes by task, not
  by call stack: at most two flush rounds run between passes of its timer, counted from the last pass a timer ran,
  so a callback that rebooks after an `await` cannot hold the thread in microtasks. A third separate booking inside
  one interval waits for a zero-delay pass instead of the end of its task; `schedule`'s doc says so. Inferring a new
  task from `now()` having moved was ruled out, since a context's clock may move across microtasks.

## Audit scour fix 1905 (2026-12-25): audio.part2_1 and audio.part1

- 2026-12-25 (the ruling's direction, audio.part1 D78): the pattern event kinds exclude one another's fields, following
  `StreamOptions`' `when?: undefined`: `PatternHit` declares `length`, `pitch`, `noise`, `wave`, `envelope`, `glide` and
  `filter` as `?: undefined`, `PatternNote` declares `sound`, `noise`, `rate` and `loop`, and `PatternNoise` declares
  `sound`, `pitch`, `wave`, `glide` and `loop`. An explicit `undefined` still type-checks, so the player and
  `patternVoicePeaks` tell the kinds apart by `e.sound !== undefined` and `e.noise !== undefined`, not `in`. Giving a
  hit a gate (stopping its buffer at `length` steps) was the alternative.
- 2026-12-25 (the ruling's direction, audio.part1 D79): `patternVoicePeaks` returns `Partial<Record<string, number>>`,
  so a lookup for a bus the pattern does not use is typed `number | undefined`, as the null-prototype table already
  reads. Filling in zeros was the alternative; the function is not given the engine's bus names.
- 2026-12-25 (the ruling's direction, audio.part1 D83): a pattern step fired late, but less than a step late, keeps its
  events' phase by the rule the player keeps for steps: of the event times already past, only the latest plays, at once
  (every event due then, so a chord stays whole); those due before it are skipped, and those still ahead are booked at
  their own times. Playing every overdue event at once (the burst) and shifting the whole step later were ruled out.
- 2026-12-25 (the ruling's direction, audio.part1 D85): a pattern step a stall skipped to is booked again through the
  scheduler rather than captured in the late step's firing, so its `beforeStep`, events and `onStep` happen no further
  ahead than the lookahead. The player keeps no copy of the lookahead.
- 2026-12-25 (the ruling's direction, audio.part2_1 D58 D61): a mood reaches the first bar not yet booked whose line
  was still ahead when `setMood` was called. A bar is settled once booked, up to a lookahead before it sounds, so a
  mood set inside that window lands on the bar after; the docs said 'the next bar line'. `start()` at now puts bar 0's
  line at now, so a mood set in the same task lands on bar 1 and bar 0 keeps the mood `start` found; after a start at
  a later time a mood set before bar 0 is booked plays from bar 0 (530e0bb384). A stall that skips bar 0 whole resumes
  on a bar that takes the mood last set. Re-booking a bar already reported (as `onBar` said it plays) was ruled out.
  Extended 2026-12-26 (the ruling's direction, audio.part2_1 D73 D84 D68 D77): the score keeps each mood with the
  engine time it was set, and a bar takes the last one set strictly before its line, the line read from the booked
  step's time at the tempo the player counted with. So a bar whose line passed before the mood was set keeps the
  earlier mood though a stall left it unbooked, and bars a stall skipped whole each had a mood, which `cueBar` counts
  on through. `state()` stays on the last bar booked across a stop and a new `start` until the new run books one (bar 0
  of the opening mood before any), and a mood set while bar 0's line is ahead also gives the player bar 0's tempo, so
  a stall before it is counted in bar 0's steps.
- 2026-12-25 (the ruling's direction, audio.part2_1 D48): `ScoreBarOptions.gain` bounds the notes starting on one
  step. The releases still ringing take the total to about 1.4 times it for bars of one mood and about 2 times across
  a mood change at a bar line (a held chord's 800 ms release under a plucked bar's full layers). The figures come from
  a sweep over pairs of moods with layers built up, kept as `scoreBar.headroom.test.ts`. Cutting the old bar's
  releases at the bar line was the alternative, already turned down on 2026-11-23 (9d8a8db99e).
- 2026-12-25 (the ruling's direction, audio.part2_1 D47 D55): the mode gives a score's progression its roots and a
  triad its tones, and `spread` opens only a triad; quartal (0, 7, 12, 17) and cluster (0, 1, 6) chords are fixed
  stacks above the root that can leave the mode and ignore `spread`. The docs say so, and ScoreDemo shows `spread` as
  not applying beside such a chord. Forcing `spread` to 1 by harmony (breaking the one-axis-per-setting rule) and
  opening the fixed stacks (inventing voicings) were the alternatives.
- 2026-12-25 (the ruling's direction, audio.part2_1 D65): `Score.start` hands the start to its pattern player first and
  resets its own state only once the player is playing, so a refused start (a time that is not finite throws; a
  disposed engine or a closed context does nothing) leaves `state()` on the last bar booked.
- 2026-12-25 (the ruling's direction, audio.part2_1 D50): a stream whose element refuses `play()` or errors before
  playback began reports `onDrop('failed')`, never `onDone`; one stopped, paused, stolen or reset before `play()`
  resolved reports `onDrop('stopped')`; an error after playback began stays `onDone`. 'Began' means the element was
  seen playing: its `playing` event, which comes first, or `play()` resolving (corrected by scour fix 1974,
  audio.part2_1 D72 D89; the entry said `play()` resolving was the only signal). Keeping `onDone` for every stream end, against `types.ts`'s split between
  `onDone` (ended after it started) and `onDrop` (never began sounding), was the alternative.
- 2026-12-26 (the ruling's direction, audio.part1 D75 D82): every harmonic wave in a kernel goes through one band
  limit, `bandLimitedSum`: each partial's weight falls along a raised cosine to 0 between 0.373 and 0.47 cycles a
  sample, matching Chromium's `OscillatorNode` (measured in the `browser` project). Square and sawtooth stay on the
  polyBLEP form below 1/512 cycles a sample (folded partials -57 to -62 dB) and are the sum from 1/256, blended between;
  matching the triangle's 72 dB would need the sum down to about 1/4096, 2048 partials a sample on the audio thread.
- 2026-12-26 (the ruling's direction, audio.part2_1 D53): brown noise's pole is `exp(-2π·f / sampleRate)` with `f`
  chosen so 48 kHz keeps 0.997 (about 23 Hz), so `noiseSamples` takes the sample rate and the knee holds at every
  rate. Pink's coefficients are unchanged.
- 2026-12-26 (the ruling's direction, audio.part2_1 D49): each sound-cache epoch has an `AbortController` whose signal
  `load` passes to `fetchFn`; `clear` aborts it and pending loads and decodes reject at once, even when a custom
  `fetchFn` ignores the signal. A decode that cannot be canceled has its late result dropped and its late rejection
  swallowed.
## Audit scour fix 1901 (2026-12-25): editing.actions.insert

- 2026-12-25 (the ruling's direction, editing.actions.insert D56 D35 D61): `place` judges the size the binding asked
  for before `minSize` floors it, by one per-kind rule in `shape.ts` (`placeableSize`): finite, and positive on both
  sides, except that a line may be 0 on one side, never both and never negative. A minimum applies by the drag's rule
  (`takesMinimum`): a line or pencil is not floored and carries no `minSize`, since a line has no area and flooring a
  100 by 0 line would make it a diagonal. Flooring the line and keeping the minimum on it was the alternative.
- 2026-12-25 (the ruling's direction, editing.actions.insert D51 D48): the insert and place actions no longer judge
  a shape's extent (`isCommittableExtent` is gone). A custom `insert` dep now receives degenerate boxes, a zero-height
  screen box from a level drag included, and decides for itself. The kit's 2D dep declines what
  `isInsertPreviewDrawn(insertPreviewExtent(…))` calls undrawn, the preview's own rule (two samples for a pencil),
  and only when `ends` is given, so the pen's and spiro's straight paths, which arrive with a zero-height box and no
  ends, still commit. The diagram stencil dep declines the same. `createInsert3dDep` keeps its footprint and
  `minExtent`. Keeping the action's screen-space check, which refused a 3D host's valid footprints, was the
  alternative.
- 2026-12-25 (the ruling's direction, editing.actions.insert D50): `InsertDep.layer` takes the press, in the camera's
  world, and `inPlane` hands every `EditedLayerOf` the press (a drag's start, a click's `press` or `world`, `enabled`'s
  `at`). Pages are found from one world: `insertSite`, `insertParent` and `takingPage` take a `planeOf` and test each
  page where it shows seen from the point's world, its rect carried out of its layer's plane, rather than carrying the
  point into each plane. The commit carries `InsertEnds.plane`, the camera-to-drawn-plane map, so the kit's dep finds
  the page from the camera's world and stores a shape that lands on a layer of another plane in that plane
  (`insertExtentInPlane`; a factory is handed the carried box). Recording the edited layer's id on the ends, which a
  dep would have to turn into a map with a view it may not have, was the alternative.
- 2026-12-25 (the ruling's direction, editing.actions.insert D49 D60 D42 D69 D55 D66 D33 D63 D43 D32): an insert's
  move is a transaction. Its frame holds what a move changes (the site, the start unsnapped and snapped, the snap's
  landings, how far carries moved the shape, the end's offset from the pointer), and a move that is refused or throws
  puts the session's site, start and snap back at the last accepted frame (the snap's start is re-placed from the
  frame's unsnapped start), so the next carry goes the whole distance from there. A Space carry moves the last
  accepted shape with its start, at its size. A behavior's `start` answer during a carry is read as during a resize,
  relative to the start the carry put down (the behavior is handed that start and the shape at its size), and with no
  answer the start is where the carry put it: a behavior that shifted the start before the carry and stops answering
  loses its shift, as it would in a resize frame. Translating the previous frame's shaped start, so an unanswered
  shift stayed, was the alternative; it made a behavior that answers relative to what it is handed add its shift
  again on every carry frame. On resume the end's offset from the pointer is the carried end as the snap left it,
  before the behaviors, less the pointer, and it applies to every later move of the gesture.
## Audit scour fix 1933 (2026-12-26): draw's recording replay

- 2026-12-26 (the ruling's direction): Play is refused, as it is for an open journal, while a mode that records to the
  document history (Undo inside a mode: The document's history) holds edits its Discard would take back
  (`ModeMachine.holdsEdits`, from `HistorySession.holdsEdits`). Leaving it for the load would end its session, and the
  put-back's new one would begin after those edits. A soft mode with no edits of its own still plays and is entered
  again afterwards. Carrying the session across the load was the alternative, which its log of live entries rules out
  (apps.draw.src.recording D26).
- 2026-12-26 (the ruling's direction): a replay runs under the recorded preferences that change what a gesture or a
  key does (`view.snapping`, `view.grid`, `view.spacingHints`, `view.rulers`, `view.boundToContent`, `view.symmetry`,
  `view.pathEditing`, `modes.undo`), held in memory over the user's own by `PrefsStore.hold` until the replay ends, so a
  toggle inside it never reaches storage; and under the recorded guides, which `'restore'` puts back and `'keep'`
  leaves. The live state a replay depends on is one table of parts in `apps/draw/src/recording/replayState.ts`,
  which the snapshot, the load and the put-back all walk (apps.draw.src.recording D25, D27, D28, D29, D31, D33, D35).
- 2026-12-26 (the ruling's direction): a recording carries its undo stack, and the put-back restores one, serialized
  with `keepSessionOnly`, so guide steps stay in it: the guide ops carry a name and args (`GUIDE_OP_NAMES`) and are
  rebuilt over the live guide store by `rebuildGuideOp`, the guides being put back first. A saved document still
  leaves them out, as the 2026-12-16 `sessionOnly` ruling has it, since a reload has no guides. A recording whose
  drawing loads migrated plays without its stack, with a warning (apps.draw.src.recording D24, D34).
- 2026-12-26 (the ruling's direction, routing D67): `PointerWorldPos` is readonly throughout (`readonly world:
  Readonly<WorldPoint>; readonly viewId`). `get()` and `usePointerPosition()` hand out the store's own snapshot,
  the `useSyncExternalStore` value, so it keeps its identity and is not copied on read; an edit goes through `set`
  with a new value. Copying on every read, which would break the snapshot's identity, was the alternative.
- 2026-12-26 (the ruling's direction, routing D66 D76 D75): each object form of `Selector['mode']` and
  `Selector['capability']` takes one key (`{ not; in?: never } | { in; not?: never }`), as Rule nodes do since
  2f000998cf. The evaluator (`checkMode`, `checkCapability`) and the exclusivity prover read one normalized form,
  `modeTerms` / `capabilityTerms`, so they cannot disagree; an untyped object carrying both keys ANDs them, as a
  selector's keys AND, and one carrying neither matches nothing. Keys are tested by value, so an explicit `undefined`
  is no key. Picking one key's precedence for untyped input, as each reader used to on its own, was the alternative.
- 2026-12-26 (the ruling's direction, ui.components.IsoTile D31 D27 D36): a tile chart's tile keeps a hold record
  per holder, focus and each pointer by its `pointerId`, filed before its claim on the trace and taken out and
  marked ended before its release, so a claim's synchronous notification can end, replace or unmount it safely. A
  tile stays traced until the last pointer over it leaves. To know the pointers, `IsoTile` holds a set of pointer
  ids, passes each enter and leave its `pointerId` (`onPointerEnter(pointerId)`, `onPointerLeave(pointerId)`), and on
  unmount sends a leave for each pointer still in. Keeping one hover slot per tile, which let a second pointer's
  leave drop the first's claim, was the alternative.
- 2026-12-26 (the ruling's direction, routing D74): a client scale is signed. `shownLayoutOf`, `clientScaleOf` and
  `LayoutBox.scale` are negative on an axis a reflection runs backward (`scaleX(-1)`, `scale: -1 1`, a half turn),
  read from the transforms on the element and every element it is drawn inside (`accumulatedTransformOf` in
  gestures, which labkit's `elementMapOf` now uses too), the magnitude still the client rect over the layout box. A
  `LayoutBox`'s `left`/`top` is where the element's own (0, 0) is drawn, the far edge on a reflected axis, as
  `fixedSeat` adopted in 2e1bdf4263; `width`/`height` stay positive. So `clientToCanvasRect`, `canvasToClient` and
  `contentBoxOf` map unchanged, and `clientToCanvasRect` refuses only a zero or non-finite scale. A reader that uses
  the scale as a size takes its absolute value; one that wants the visual corner takes `drawnRectOf(box)`. A turn
  that lays one axis across the other reads as forward, the bounding-box approximation. The walk reads one computed
  style per ancestor on each measurement. Keeping a positive scale and mapping mirrored pointers backward was the
  alternative.
## Audit scour fix 1931 (2026-12-26): `Slider` drags

- 2026-12-26 (the ruling's direction, scour fix 1931): thumbs a `Slider` moves together, a region's two or every one
  under shift-all, find their landing by one search (`placeTogether`): the snapped landing at the request (an endless
  end, a magnetic stop, even one that leaves them where they are), then the request cut to what the track, neighbors
  and fixed `bounds` allow, on a step grid the stretches just back from it a few at a time, then the edge of legal
  itself, found by halving and taken exactly on a limit; a thumb on an end of the finite range wins where it is nearer.
  The cost no longer grows with the number of steps between the start and the request. The landing stays the nearest
  for the track, neighbors, an ordered gap and fixed bounds. A `bounds` function is opaque, so past a stretch one
  forbids the search may close on any legal edge of it, never an illegal one; so may shift-all on a non-linear track
  with a step, where thumbs rounding by themselves can open and close an ordered gap many times. A start that is not
  legal moves only to a legal landing at the request (ui.components.Slider.geometry D60, D49, D61, D55, D47, D56).
- 2026-12-26 (the ruling's direction, scour fix 1931): a dragged region on a free `Slider` is held only by the track and
  its two thumbs' own `bounds`, as a free dragged thumb is, and passes other thumbs; only under `constraint: 'ordered'`
  does it keep off its outer neighbors. Widening the free limits to where the thumbs already sit was the alternative,
  and would still stop a free region where a free thumb passes (ui.components.Slider.geometry D54).

## Audit scour fix 1931 (2026-12-26): Slider readouts and styling

- 2026-12-26 (the ruling's direction, scour fix 1931): a straight `Slider`'s track and inline readout share the row
  by one rule. The track is never narrower than `--wzl-prop-track-min` (64px), capped at the slider's own width; a
  value never breaks inside itself; when the track's minimum and the readout do not both fit, the whole readout moves
  to a line under the track, from its start edge; and only a readout wider than the slider breaks, between values,
  each separator staying after the value before it. The room below the track for a dot thumb's overhang and the stop
  labels is the track's bottom margin and the readout's, so a readout beside the track stays centered on it and one
  wrapped under it clears them; a wrapped readout keeps that room under itself too. An ellipsis, or letting the
  readout overflow, were the alternatives (ui.components.Slider.readouts D51, D56).
- 2026-12-26 (the ruling's direction, scour fix 1931): what a `Slider` hands out (`onInput`, `onChange`, and the thumb
  given to `keyStep` and `renderReadout`) is typed `RetaggedThumb<T>`, `T` with its value widened by quantity's
  `Retagged`: a literal or branded number comes back as `number`, and a tagged value as a tag around a plain number.
  `onAddThumb` still returns `T`. A plain `Thumb` or `Thumb<Tagged>` list still takes the result through a plain
  `setState`; a narrower value type no longer does, since an edit never kept it (ui.components.Slider.geometry D59).

## Audit scour fix 1963 (2026-12-26): modes, scene serialization, and the insert action

- 2026-12-26 (the ruling's direction, scour fix 1963): the mode with id `normal` is the resting mode whatever its
  `kind`. The machine, `canEnterModeOn` and the mode shortcuts all ask `isRestingMode`, so a `normal` declared
  `strict` opens no transaction and every entry key works from it; every other strict mode still binds no entry key
  (`modes` D50).
- 2026-12-26 (the ruling's direction, scour fix 1963): `useModeMachine` attaches in an insertion effect, so a child's
  mount-time edit is the initial mode's, and stops in a layout effect's cleanup; the accessor follows the host and
  the recording the machine, so a new host wrapper over the same history leaves the mode open (`modes` D32, D39, D42).
- 2026-12-26 (the ruling's direction, scour fix 1963): unmounting `useModeMachine` over a journal still open inside
  the mode's lands that journal in the mode's, keeping its edits, through the new `commitJournalsWithin` in
  `@weasel-js/history`, and then the mode's on the history. `ModeMachine.detach()` still refuses, so a caller can
  retry (`modes` D38).
- 2026-12-26 (scour fix 1963, found while testing `modes` D39): attaching in an insertion effect opens the initial
  mode's journal there, and a scene notifies as a journal opens, so a component already subscribed to the scene through
  `useSyncExternalStore` makes React log "useInsertionEffect must not schedule updates" (dev only; the update still
  lands). It happens only for a non-normal `initial`, or a machine remade over the same history with new modes, whose
  old journal must close before the new one opens. An unmount, and a machine remade over another history, close in a
  layout cleanup and log nothing. Silencing it fully needs a way to hold a scene's notices across React's commit
  phases, which no scene API offers.
- 2026-12-26 (the ruling's direction, scour fix 1963): a load with `unknownKeys: 'skip'`, or a replayed op, that lacks
  the `derivePose` of a container deriving from its children gives it a stand-in answering null, so it stays an
  envelope and its children keep their placement; the stand-in saves the original key back. Children's poses are not
  rebased (`core.core.scene.serialization` D37).
- 2026-12-26 (the ruling's direction, scour fix 1963): `changesSince` and `childrenVersion` take the conservative
  reach for derivations: a change reaches the direct dependents of every ancestor of the changed node, whether or not
  the derivation reads through `DerivedDep.children`, since the scene cannot tell which do. Over-reporting is accepted;
  a missed node is not (`core.core.scene.serialization` D38). Measured (`tests/perf/scene/changes-reach.bench.ts`,
  `tests/perf/ab.mjs`, 5 runs a side on teitou, medians of an edit plus `changesSince` and `childrenVersion`): no
  derivations 0.017 → 0.018 ms and a 20-mark scene 0.017 → 0.017 ms (noise); 1000 connectors over marks 6 or 12 groups
  deep 0.032 → 0.050 and 0.035 → 0.053 ms (+50%, the ancestor climb itself); 100 readers of a container 0.021 → 0.039
  ms, now reaching 40 nodes rather than 20; a 1000-child group drag 0.145 → 0.159 ms. The added ~0.02 ms a frame is
  kept: skipping it needs a cache of which sources have descendants, kept true across every structural edit.
- 2026-12-26 (the ruling's direction, scour fix 1990): Chapters 7 and 8 share one `StartColor`, which previews a drag
  through `scene.overrides.hold()` and records one Color entry on release, as Chapters 9 and 10 already do; a cancel
  only drops the preview, so history, redo and selection are never touched by a canceled drag, and the stop below the
  palette drops the preview. Chapter 7 now teaches `coalesceKey` with a nudge example rather than the slider
  (`apps.guide-stoat.src.steps.part1_2` D17, D18, D20, D24).
- 2026-12-26 (the ruling's direction, scour fix 1990): "Move group" refuses a move that would take any part of the
  group, turned corners included, outside the pan limit the view is clamped to, so the group can always be brought on
  screen; growing the view bounds to follow the content was the alternative. One check, `canMoveDown` in
  `05-tree/reach.ts`, serves steps 5 to 8 and every later `commands.ts`, against `PAN_LIMIT` (now in
  `03-view/page.ts`) or the step's limit around its pages. "Turn group" keeps its own check
  (`apps.guide-stoat.src.steps.part1_1` D12, `apps.guide-stoat.src.steps.part1_2` D19, D21).
- 2026-12-26 (the ruling's direction, scour fix 1990): a Stoat box's colors are params of the draw that made it. The
  box tool's binding passes the "New boxes" preferences as the insert's `fill` and `stroke`, read as the drag ends
  (`boxTool(colors)` in `21-surfaces/tools.ts`, mounted by `stoatPresetFor(prefs)` in Chapters 21 and 22), and
  `BoxInsert` paints from `extras.style`, falling back to the preferences only when the style names no color. A
  rerun from the last-operation panel replays what the draw recorded, so editing its Label after the preferences
  change does not repaint the box. The dep remembering the last draw's colors was the rejected alternative
  (`apps.guide-stoat.src.steps.part2_2` D93).

## Audit scour fix 1976 (2026-12-26): Stoat's lanes and pastes

- 2026-12-26 (the ruling's direction, scour fix 1976): a lane's layout centers each box on its slot but never puts its
  top above the lane's top plus its title row (20 units). A box taller than the room under the title (100 in the
  default lane) is still taken, and runs past the lane's bottom edge rather than being refused or shrunk
  (`apps.guide-stoat.src.steps.46-chart_2` D29).
- 2026-12-26 (the ruling's direction, scour fix 1976): a lane's layout refuses any edit that brings it a child that is
  not a box, Group as much as a drop, so grouping boxes inside a lane takes the Group back and records nothing, rather
  than counting the boxes inside the group against its four. A file whose lane already holds a group still opens, and
  the group can be ungrouped or moved out. Nothing tells the user why the Group did nothing; that stays with the
  `canDropInto` entry in `docs/TODO.md` (`apps.guide-stoat.src.steps.46-chart_2` D17).

## Audit scour fix 1976 (2026-12-26): Chapter 46's charts, menus, list, box insert, and Open

- 2026-12-26 (the ruling's direction, scour fix 1976): Add chart refuses a hidden page and a hidden boxes layer, with
  a reason, as it refuses a locked one, rather than adding a chart nobody can see (`apps.guide-stoat.src.steps.46-chart_1`
  D22, D28).
- 2026-12-26 (the ruling's direction, scour fix 1976): Add chart run from a context menu adds to the page under the
  menu's point; from the menu bar, a keystroke, or a menu opened off every page, to the page in view, as before
  (`apps.guide-stoat.src.steps.46-chart_1` D36, `apps.guide-stoat.src.steps.46-chart_2` D27).
- 2026-12-26 (the ruling's direction, scour fix 1976): Stoat's box insert, in Chapters 36, 40, 46, and 47, refuses
  an insert of any kind on a hidden boxes layer as well as a locked one; refuses a box from a drag that drew no area;
  and, for a replay that pins a container (`ends.parent`) that is gone or refuses the box, makes nothing rather than
  send it elsewhere, as the kit's own insert dep does (`apps.guide-stoat.src.steps.46-chart_1` D17, D23, D27).
- 2026-12-26 (the ruling's direction, scour fix 1976): a Boxes list row outside the entered group is disabled and
  declines a click, a Shift-click, and a range by key, by one test in `36-large/listReach.ts` (the scene's
  `selectable` and `reachableInGroup`) that Chapters 36, 40, 46, and 47 share. The order a Shift-click range walks
  reads it too, so a range never crosses those rows (`apps.guide-stoat.src.steps.46-chart_1` D34).
- 2026-12-26 (scour fix 1976, a choice within the ruling's direction): an Open gives up, once its picker answers,
  when a document asked for after the Open began has been put in the scene's place: a New, an Open large document,
  or another Open's completed load, as the ruling has it, but counted by when that document was asked for (an Open's
  by when its file was chosen). So an earlier Open whose file finishes loading while a later picker is up does not
  cancel the later one, whose file was chosen last (`apps.guide-stoat.src.steps.46-chart_2` D26).

## Audit scour fix 1995 (2026-12-26): Chapter 31's connection handle, stencil carry, and File status

- 2026-12-26 (the ruling's direction, scour fix 1995): Stoat's connection handle declares the box it is an edge
  midpoint of (`edgeOf`), in Chapters 18, 19, 31, 32, and 36, so on a box under six hit radii (48 px) across on screen
  it is neither drawn nor hit, as the kit's edge resize handles are. In the overview and when zoomed out far enough it
  disappears, rather than covering a neighbouring box and taking its press; a 120 by 80 box keeps it down to 60%
  (`apps.guide-stoat.src.steps.31-themes_3` D14).
- 2026-12-26 (the ruling's direction, scour fix 1995): a stencil carried over a spot where the release would write
  nothing shows so, as the kit's move shows a container it may not enter: the landing outline refused and a reason at
  the pointer ('The boxes layer is locked', or hidden). The answer is the box insert's own test, published as the
  `stoat.boxLanding` dep beside `insert` (`27-clipboard/boxLanding.ts`) and asked at every draw, in every step with a
  stencil carry (27, 28 and the steps importing it, 31, 46). Chapter 32's box insert, which made no such test, now
  refuses a locked or hidden boxes layer as Chapters 35 to 47 do. A connect drag or a drawn box on a locked layer still
  says nothing, as scour fix 1708 left them. This replaces fix 1984's carry that showed no outline at all on a locked
  layer (`apps.guide-stoat.src.steps.27-clipboard_2` D22): that ruling, the earlier, named a refusal mark as the
  alternative, and this one, the later, chose it (`apps.guide-stoat.src.steps.31-themes_3` D15).
- 2026-12-26 (the ruling's direction, scour fix 1995): Stoat's status line, what an Open, a New, a paste, or an Auto
  layout reports, is one `<output aria-label="File status">` under the canvas, outside every toolbar, in Chapters 30,
  31, 32, 35, 36, 40, 46, and 47, rather than the File bar's last cell, which a narrow bar folded into its closed More
  menu, inert and hidden. It is always mounted, one line tall whether empty or not, and cuts a long report short with
  the whole of it in its title, so its words coming and going move nothing (`apps.guide-stoat.src.steps.31-themes_3`
  D16).
## Audit scour fix 1985 (2026-12-26): Chapter 30's connect drag

- 2026-12-26 (the ruling's direction, scour fix 1985): a connect drag in Chapter 30 let go outside the canvas it began
  on links nothing, though the world point there may lie over a box: the box is clipped from view at that point, so
  linking it is the less correct behavior (`apps.guide-stoat.src.steps.30-kit_2` D20). A release with no client point,
  or a drag with no input surface, counts as inside.
- 2026-12-26 (the ruling's direction, scour fix 1985): a connect drag in Chapter 30 whose source became locked or hidden
  mid-drag links nothing at the release, since the kit gives a locked node no selection chrome and the handle the drag
  came from is gone (`apps.guide-stoat.src.steps.30-kit_2` D26). Chapter 36 does not check either of these yet.
## Audit scour fix 1982 (2026-12-26): Stoat's editor frame and the kit's zoom gestures

- 2026-12-26 (the ruling's direction, scour fix 1982): the stencil palette in Stoat's Chapters 31 and 32 settles each
  pointer press from its own carry: a press that never passed the drag threshold adds its stencil only when let go on
  the cell it began on, and the cell's click handler answers only a click no pointer raised (`detail` 0, what assistive
  tech and `element.click()` send). `swallowNextClick` and its replacement pointer session are gone from those steps
  (`apps.guide-stoat.src.steps.32-editor_1` D15, D10, D8).
- 2026-12-26 (the ruling's direction, scour fix 1982): Stoat's box insert declines, before minting an id, while the
  boxes layer is hidden as well as locked, rather than insert a box nobody can see; Chapters 32, 35, and 36
  (`apps.guide-stoat.src.steps.32-editor_1` D9).
- 2026-12-26 (the ruling's direction, scour fix 1982): `viewport.zoom` and `viewport.touchZoom` measure their limits from
  the view each zoom starts from, widened to take in the scale it already has (`widenZoomClamp`), so a zoom gesture
  never moves against its direction; a view past a limit stays past it until zoomed back. `zoomAt` still brings a view
  into the clamp it is given (`apps.guide-stoat.src.steps.32-editor_2` D17).
## Audit scour fix 1984 (2026-12-26): Chapter 27's clipboard, drop, and paste

- 2026-12-26 (the ruling's direction): a stencil carried over a canvas shows no landing outline while the layer its box
  would land on is locked, read every frame, so a lock taken or lifted mid-carry shows. Showing the outline and
  refusing at the release, or showing a refusal mark in its place, were the alternatives
  (apps.guide-stoat.src.steps.27-clipboard_2 D22).
- 2026-12-26 (the ruling's direction, its break the fixer's call): the open keymap's keys and the last operation's panel
  share one dock along the stage's bottom edge in Chapters 21 to 47, the keys at the start and the panel at the end.
  On a stage under 520px the panel goes under the keys and scrolls in the height they leave. The break is a container
  query on the stage's width, with the keys held to 220px beside the 260px panel, rather than a wrap decided by what
  each holds, since a wrapped row cannot shrink the panel to the stage's height
  (apps.guide-stoat.src.steps.27-clipboard_1 D28).
## Audit scour fix 1992 (2026-12-26): Chapters 26, 28, and 40

- 2026-12-26 (the ruling's direction, scour fix 1992): a multi-select `ItemList` keeps one range anchor, whichever
  input extends from it. A Shift-click or Shift+Space leaves the anchor where it is while one is among the rows, and
  so does the focus its press gives; with none, the pressed row becomes it. A plain or toggle click and a plain arrow
  move re-anchor as before. `onSelectRange` now reports the anchor as a second argument, and the guide's Boxes lists
  put it last in the ids they set, since `useSelection` ranges a Shift-click from the last id of a selection set
  elsewhere. Leaving the selection's anchor to the list's consumer by a new `SelectionApi` call was the alternative
  (apps.guide-stoat.src.steps.40-export_1 D29).

- 2026-12-26 (the ruling's direction, scour fix 1992): Chapter 40's exports write what the canvas draws. Page as SVG
  and Page as PNG refuse, saying "The page is hidden", while the page in view is hidden (by its own visibility, its
  layer's, or a hidden page run); Pages as PDF writes the pages that are shown and refuses when none is, rather than
  write a hidden page as blank paper (`apps.guide-stoat.src.steps.40-export_2` D31).
- 2026-12-26 (the ruling's direction, scour fix 1992): Open keeps no history whose ops would write back a label (or a
  link) in an earlier chapter's form, even when the scene saved beside it holds none and so matches its fingerprint:
  the history is reported mismatched and left out, as for an upgraded scene, rather than rewriting its ops
  (`restoreSavedHistory` in `26-text/saved.ts`, `restoreUpgradedHistory` in `25-followers/savedLinks.ts`; Chapters 25
  to 47) (`apps.guide-stoat.src.steps.26-text` D27).
- 2026-12-26 (the ruling's direction, scour fix 1992): a stencil's drop outline asks Stoat's `insert` dep each frame,
  with the bounds, extras, and ends its release would commit (`stencilInsert` in `stencils.ts`), and draws nothing
  where `peek` answers `null`, so a locked layer shows no outline from the start of the carry, or from the moment it
  locks during one, and the outline comes back on an unlock. Stoat's `peek` for a box answers the box alone, through
  the same site and lock checks its commit runs (`boxMade` in each `BoxInsert.tsx` from Chapter 27 on), though the
  insert makes a label too, where `InsertPeek` says a dep making more than one node answers `null`; declining the
  carry outright was the alternative (`apps.guide-stoat.src.steps.28-menus` D29).
## Audit scour fix 1997 (2026-12-26): the kind editor and the properties preview

- 2026-12-26 (the ruling's direction, scour fix 1997): `PrefSchemaEditor`'s preview of a properties schema takes no
  drags, onto it or out of it: a press selects, an edit sets a default, and rows are arranged in Structure. Its docs
  say so. Wiring the drag as the form and toolbar previews have it was the alternative
  (`prefs-editor.PrefSchemaEditor.panes` D19).
- 2026-12-26 (the ruling's direction, scour fix 1997): a sample value `KindEditor`'s edited attributes no longer allow is
  shown repaired and kept as it was, so widening the attribute brings it back. Writing the repaired value into the
  attribute's undo step was the alternative (`prefs-editor.KindEditor` D16).

## Audit scour fix 2026 (2026-12-26): react hooks

- 2026-12-26 (the ruling's direction, scour fix 2026): `watchElementMove` compares every watched box about once a second
  while its document is visible, not only the boxes its frames were thought blind to, since different boxes can fill the
  frames equally. A pass over 1,000 boxes measured 0.43 ms in headless Chromium on a busy machine. A box with no area
  is compared too, so its moves are now reported (`react.hooks` D82, D90, D104).
- 2026-12-26 (the ruling's direction, scour fix 2026): `useClaim` keeps its claim, and its place among the owners, while a
  Suspense boundary or an Activity hides its component, so a hidden owner that was the newest goes on holding the slot
  (`react.hooks` D95).
## Audit scour fix 2054 (2026-12-26): the gestures package's input rules

- 2026-12-26 (the ruling's direction, scour fix 2054): `PasteSpec.mods` admits no required modifier, `ANY_MODS` has an
  exact type, and `routeToSpec` throws on a `paste` route requiring one. Inferring the modifiers from the last keydown
  was the alternative (`gestures.ui_2` D43).
- 2026-12-26 (the ruling's direction, scour fix 2054): the unmodified arrows, Home, and End typed inside any tab list,
  menu bar, list box, radio group, tree, grid, or toolbar are its own, and a menu bar's Escape, so a canvas shortcut on
  them does not run while a toolbar button has focus, whether or not that widget moves by them. An arrow held with
  Shift stays the page's, though some lists extend their selection with it. `focusedControlOwnsKey` and
  `activatesFocusedControl` take `within`, the element whose handler asks, and look only inside it; the dispatcher
  passes its canvas, so a canvas in a grid keeps its arrows (`gestures.ui_2` D34, D47, D48).
- 2026-12-26 (the ruling's direction, scour fix 2054): on a Mac an Option chord typing anything but a Latin letter or
  digit reads as its key's letter or digit, shifted or not, beside the character it typed. Elsewhere a shifted digit-row
  key reads as what it typed alone, a dead key included (`gestures.ui_2` D28, D46).

## Audit scour fix 2104 (2026-12-26): renderer text and caches

- 2026-12-26 (the ruling's direction, scour fix 2104): `textCommandFromRunsInto` builds the new text apart and moves
  it into the command in one step, so a subscriber drawing the command during a refill sees the whole old text. The
  command and its `runs` array stay the same objects; the run objects in it alternate between two sets. Marking the
  refill last while still writing in place was the alternative (`renderer.text` D37).
- 2026-12-26 (the ruling's direction, scour fix 2104): text in a paint of a registered kind keeps its authored paints
  and places them again whenever the paint kind registry changes, so a held command follows a kind that lands late, is
  overridden, or is dropped. They answer to the run list, so a list put in place of the command's own keeps its
  paints. Asking callers to rebuild was the alternative (`renderer.text` D35, D40).
- 2026-12-26 (the ruling's direction, scour fix 2104): a text command copies the style it is given, and what it
  remembers of its runs or pose copies their `{ px }` lengths and stroke dashes. Paints, and the strokes on the runs
  it draws, are still the caller's objects, since the stroke caches key on them (`renderer.text` D36, D39).
- 2026-12-26 (the ruling's direction, scour fix 2104): an image element's load counts from the first read made while
  its `load` event is being dispatched, and each load of a registered element that has been drawn also fires
  `subscribeImageReady`, so a canvas repaints after it. Registering the count's listener earlier was the alternative
  (`renderer.text` D34).
- 2026-12-26 (the ruling's direction, scour fix 2104): text ignores a stroke's markers as it does its trim:
  `resolveRuns` drops them, `ResolvedRun.stroke` is typed without them, and a stroke with no paint resolves to none.
  Drawing heads on glyph outlines was the alternative (`renderer.text` D45).
- 2026-12-26 (the ruling's direction, scour fix 2104): a registered image element with no picture to show draws
  nothing in a renderer holding no earlier copy, and a shader sampling it reads transparent black; one holding a copy
  keeps drawing it. A placeholder was the alternative (`renderer.cache` D42).
## Audit scour fix 2105 (2026-12-26): renderer patterns

- 2026-12-26 (the ruling's direction, scour fix 2105): a tile refused for now, whose handle was handed out, stays on
  record until it rasterizes or can no longer. `PATTERN_TILE_CACHE_LIMIT` bounds only the tiles that can never
  rasterize, so nothing bounds how many refused ones are remembered, each an id and a few fields. A strict cap, which
  could leave a retained surface blank for good, was the alternative (`renderer.patterns` D39, D47).
- 2026-12-26 (the ruling's direction, scour fix 2105): the pattern tile cache goes past its limit while a texture
  registry subscriber asks for every tile again as it is evicted: each pass spares the tiles built or revived during
  it. Holding the limit, and answering such a lookup with nothing, was the alternative (`renderer.patterns` D40, D51).
- 2026-12-26 (the ruling's direction, scour fix 2105): a refused pattern tile is retried on a timer of its own, one for
  the whole cache at the earliest backoff (2 s at most), not only while something draws. A landing emits
  `subscribeTileReady`, new API of the renderer and core, which every canvas and render worker redraws on; a failed
  try wakes nothing. Documenting that an idle canvas stays without the tile was the alternative
  (`renderer.patterns` D55).
- 2026-12-26 (the ruling's direction, scour fix 2105): `createTilePattern` throws a `TypeError` for a `draw` that
  returns a promise, whose later drawing the tile would lack. Awaiting it, which would make `createTilePattern`
  asynchronous, was the alternative (`renderer.patterns` D48).
- 2026-12-26 (the ruling's direction, scour fix 2105): `placedPaintThrough` returns a paint in `'bounds'` or `'screen'`
  units, or in none, as it is, where it mapped a box's fractions or the viewport's pixels as coordinates. Its caller for
  a `'bounds'` mesh gradient in the svg package relabels the paint for the call. Leaving callers to check the units was
  the alternative (`renderer.patterns` D42).

## Audit scour fix 2142 (2026-12-27): inert pages

- 2026-12-27 (the ruling's direction, scour fix 2142): `inertOutside` marks nothing outside its `root`. With a kept
  element elsewhere in the page, all of `root`'s children go inert but an overlay that follows that element in document
  order; with one that contains `root`, none do. Leaving `root` live for a kept element outside it was the alternative
  (`react.testing` D48).
- 2026-12-27 (the fixer's call, scour fix 2142): while a kept element is out of the page, `inertOutside` holds nothing
  on its account, and holds again when it is put back. Keeping the page inert with nothing live in it was the
  alternative (`react.testing` D37).
- 2026-12-27 (the ruling's direction, scour fix 2142): `adoptCss` puts css holding `@import` in a `<style>` even where the
  root takes constructed sheets, which drop imports, and a `write` that adds or drops one moves the css between the two.
  In a document that moves it in the cascade, since adopted sheets come after every `<style>` (`react.testing` D60).
- 2026-12-27 (the ruling's direction, scour fix 2142): `KitSettingsOverrides` types a key holding a dot as unsettable, and
  a store skips one, since it has no path to be read by (`react.testing` D38).
## Audit scour fix 2116 (2026-12-27): geom's cuts and snaps

- 2026-12-27 (the fixer's call): `snipPathsAtCrossings` cuts two paths that share a stretch at one point, where the first
  of them in the list leaves it, so both end at the same place. Each path used to be cut where it left the stretch itself,
  which is the other end for a path drawn the other way (`geom.booleans.crossings` D36).

## Audit scour fix 2138 (2026-12-27): sequence diagrams

- 2026-12-27 (the ruling's direction, scour fix 2138): `moveStep`, `reconnectMessage`, and `insertStep`, with
  `insertMessage` and `insertNote` over it, return the data given where the edit would leave a `create` below a step
  naming its participant. Data whose `create` already stands so stays editable. Carrying the mark along with the step
  was the alternative (`diagram.sequence.layout~b1` D25, D26).
- 2026-12-27 (the ruling's direction, scour fix 2138): an edit to a sequence that would remove a part a locked node
  depends on leaves the sequence as it stands, with no undo entry, as one with a locked part does. A locked node
  depending on a part that stays holds nothing (`diagram.sequence.layout~b1` D30).
- 2026-12-27 (the fixer's call, scour fix 2138): a node depending on an activation bar follows the bar when an edit
  renumbers it (`act:1` becoming `act:0`), a locked node included. Leaving it on the old id, where it would follow
  another bar or be removed, was the alternative (`diagram.sequence.layout~b1` D28).
- 2026-12-27 (the ruling's direction, scour fix 2138): diagram text nothing measures counts an em for each wide or
  fullwidth code point (`isFullEm`), and 0.6 em for every other, a halfwidth kana included. A
  sequence and every other diagram text estimate read it, so unmeasured layouts holding such text grow
  (`diagram.sequence.layout~b2` D23).
## Audit scour fix 2172 (2026-12-27): the quantity and paint pref kinds

- 2026-12-27 (the ruling's direction, scour fix 2172): `prefQuantityWith` given a number or a unit its leaf cannot hold
  changes nothing: it returns the held value as it reads, or the default, or 0 of the base unit held to the bounds where
  the default is in a unit the leaf does not have. Throwing, inside a field's change handler, was the alternative
  (`prefs-schema.kinds~b1` D41, D45).
- 2026-12-27 (the ruling's direction, scour fix 2172): a paint field over a `paint` pref offers opacity only where the
  leaf has `alpha: true`, as the color field and the paint menu row do; it used to offer it always. `PaintInput` and
  `PaintField` used directly take `alpha`, on by default. A gradient's stops keep the opacity each has a slider for.
  Removing the option from the leaf was the alternative (`prefs-schema.kinds~b1` D36).
## Audit scour fix 2168 (2026-12-27): labkit's clocks

- Ruled 2026-12-27: a clock paused partway along a ramp comes back at the rate the ramp was heading to, and one fading
  to 0 at the speed held before the fade (`labkit.clock.hooks` D50). Play pressed during a ramp goes to the same rate.
- 2026-12-27 (the fixer's call): a transport that steps or turns a clock partway along a ramp acts on the rate the ramp
  has reached.
- 2026-12-27 (the ruling's direction, scour fix 2295): a transport over a clock ramping from rest goes the way the ramp
  heads, at the held speed until a frame gives it one, to step or turn it; and (the fixer's call)
  `TransportControl.backward` reads the way the clock goes (`labkit.clock.transport` D44).
- 2026-12-27 (the fixer's call): a trial's clock replaced for a config change, whose new run ends before where it stood,
  goes on from the nearest time the run has, as `declare` leaves a clock it keeps. Only a clock already waiting for a
  stored position goes on waiting. Having the replacement pause and wait for a longer run was the alternative
  (`labkit.clock.hooks` D37, D38, D45).
- 2026-12-27 (the fixer's call): a paused clock's replacement keeps the speed its transport held, a rate written to it
  included, where the declared speed stays the same. Going back to the declared speed was the alternative
  (`labkit.clock.hooks` D46).
- 2026-12-27 (the ruling's direction, scour fix 2168): a clock that is not seekable, reopened past its run, stands
  paused until the run reaches the time, and `Clock.owed` reports it. A rate, a ramp, a `runTo`, or a reset drops the
  time (`labkit.clock.hooks` D42).
- 2026-12-27 (the ruling's direction, scour fix 2168): `<ClockFrames>` over a clock that is not seekable walks from the
  time it opens, and shows only that frame where the clock has no `step`. Captioning the cells it cannot reach was the
  alternative (`labkit.clock.transport` D36).
- 2026-12-27 (the ruling's direction, scour fix 2168): a trial's Reset drops its stored clock position, so a trial that
  is not mounted opens afresh too (`labkit.clock.hooks` D48).
## Audit scour fix 2209 (2026-12-27): forge's component props and graph

- 2026-12-27 (the ruling's direction, scour fix 2209): forge reads a generic component's props as the story's meta
  specializes it (`component: Picker<'small' | 'large'>`, or a local `const` of that), in the prop controls and the
  API panel alike. The component as declared, its type parameter open, was the alternative
  (`forge.vite.entries` D84).
- 2026-12-27 (the fixer's call, scour fix 2209): a namespace a component uses whole (`draw(Parts)`, `Parts[name]`)
  counts every listed component it exports, `export *` included, as one the component uses, wherever the namespace is
  imported from. Its other helpers are still entered only through a relative import in the component's own directory.
  Counting only a namespace inside that directory was the alternative (`forge.vite.entries` D67, D83).

## Audit scour fix 2209 (2026-12-27): forge's story index

- 2026-12-27 (the ruling's direction, scour fix 2209): a story a function returns, whose `isolate` is computed or
  differs between the stories the function may return, is refused with "isolate must be a string literal", in the file
  exporting it, as is one re-exported from a helper no story glob matches. Listing it as an inline story, which mounts
  it in the wrong document, was the alternative (`forge.vite.entries` D71, D92).
- 2026-12-27 (the fixer's call): a name, a viewport, or tags that differ between the stories a function may return read
  as not set, so the story takes its name from its export. Taking the first one's was the alternative
  (`forge.vite.entries` D71).
## Audit scour fix 2210 (2026-12-27): drag handles

- 2026-12-27 (the fixer's call): Escape pressed while one `useDragHandle` drag is on screen and another handle is held
  short of its threshold cancels both. Leaving the second press able to start a drag was the alternative
  (`core.interactions.gestures.drags~b1` D33).
- 2026-12-27 (the fixer's call): a `useDragHandle` press stops every native drag begun inside it, an element with
  `draggable="true"` included. Leaving those to the browser was the alternative
  (`core.interactions.gestures.drags~b1` D32).

## Audit scour fix 2191 (2026-12-27): avoid routing and labels on line jumps

- 2026-12-27 (the ruling's direction, scour fix 2191): an edge label stands on its edge's route as routed, without the
  line jumps the edge is drawn with, so turning jumps on moves no label, and a label at a jump sits on the straight run
  under it. A label dragged there is read back the same way. Routing around the jumps was the alternative, and cannot
  work: they are worked out from the routes routing has just made (`diagram.avoid.obstacles~b1` D20).
- 2026-12-27 (the ruling's direction, scour fix 2191): a drag frame moves a connector's labels with the line it previews
  and reroutes what they land on, each connector once a frame, and tries every unlocked connector holding no route
  again. All of it stays within `frameBudgetMs`, the routeless ones last (`diagram.avoid.obstacles~b1` D17, D27).

## Audit scour fix 2200 (2026-12-27): font tables cut short, and kerning turned off

- 2026-12-27 (the ruling's direction, scour fix 2200): a font whose default LangSys tables name a `kern` feature that
  lists no lookups, as a feature variation can make it, kerns nothing. Reading its legacy `kern` table, as for a font
  with no `kern` feature, was the alternative (`font.outline.tables~b1` D22, D29).
- 2026-12-27 (the ruling's direction, scour fix 2200): a GPOS pair subtable whose header sizes a PairSet list or class
  matrix past the end of the table is passed over whole, the pairs that could be read included, and a font with no other
  is kerned by its legacy `kern` table (`font.outline.tables~b1` D24).
- 2026-12-27 (the ruling's direction, scour fix 2200): the outline parser refuses a font whose CFF charset, Encoding, or
  FDSelect runs past its table, or whose `cmap` subtable names segments, groups, or glyph ids past its own declared
  length. A font that understates that length, which other readers may open, is refused too; none of the 884 `cmap` tables
  in one Mac's system fonts and this repo is (`font.outline.tables~b1` D21, D23, D26, D30).
- 2026-12-27 (the fixer's call, scour fix 2200): a format 0 `cmap` subtable is held to its declared length the same way.

## Audit scour fix 2216 (2026-12-27): effect params with one key, and previews that are the value

- 2026-12-27 (the ruling's direction, scour fix 2216): two params of an effect stage with one key, its `id` or else its
  `label`, are a `duplicate-param` problem in `checkPipeline`, whose `EffectProblem` gains a `param` field, and a run
  reads the first, where it read the last. `setParam` still reaches every param with the key
  (`diagram.effect.runner~b2` D32).
- 2026-12-27 (the ruling's direction, scour fix 2216): a bitmap that is both a value an effect run made and its preview
  is freed once, by its kind's `dispose` in place of `close`, when an effect runner's last hold on it goes. The caller of
  `runPipeline` or `createPass` closes it, and `dispose` is not called (`diagram.effect.runner~b2` D22).
- 2026-12-27 (the fixer's call, scour fix 2216): a value handed to an effect runner as a source while it still holds it
  as an earlier run's output or preview becomes the caller's to free. Closing it with the last run that shows it was
  the alternative (`diagram.effect.runner~b2` D22).

## Audit scour fix 2259 (2026-12-27): measurements and their readout

- 2026-12-27 (the ruling's direction, scour fix 2259): the Measure action is disabled, as not applicable rather than
  locked, while its layer is hidden, missing, or left out by the view drawn in, and a drawing whose layer becomes so
  mid-drag is discarded on release (`measure~b1` D25, D28, D35).
- 2026-12-27 (the ruling's direction, scour fix 2259): a measurement drag writes nothing once its measurement is
  replaced, hidden, locked, or moved off its layer (`measure~b1` D26, D36). From then on it previews nothing either,
  and a view that stops painting the layer mid-drag ends it the same way, which the ruling did not name.
- 2026-12-27 (the ruling's direction, scour fix 2259): a drawn measurement's `data` gains `created`, one past the
  highest on its layer, and with none picked the highest shown is current. One without the number is older than any
  with it, and render order settles the rest (`measure~b1` D38).
- 2026-12-27 (the ruling's direction, scour fix 2259): Move by and Rotate by carry a measurement on a parallax layer
  into the plane of the first node they write, so the selection moves by what the line spans on screen
  (`measure~b1` D27).
- 2026-12-27 (the ruling's direction, scour fix 2259): a `MeasureReadout` disables its commands while the actions
  registry in scope runs actions on another scene. Two canvases on one scene with a `Measurements` each are not told
  apart, since only the scene is compared (`measure~b1` D39).
## Audit scour fix 2250 (2026-12-27): what a paste reads from markup

- 2026-12-27 (the ruling's direction, scour fix 2250): a pasted block or row that is itself `visibility: hidden` ends no
  line, as `innerText` has it, while a hidden table cell still gives its tab (`text-dom.runs~b1` D34, D41).
- 2026-12-27 (the ruling's direction, scour fix 2250): a break that ends a pasted table cell draws nothing in any cell, a
  row's first included, where only later cells followed that. By the fixer's call, a row whose cells hold breaks alone
  pastes as one blank line; dropping it was the alternative (`text-dom.runs~b1` D33, D54).
- 2026-12-27 (the ruling's direction, scour fix 2250): headings and table headers paste bold, and `<b>` and `<strong>`
  are `bolder`, so one inside text at 300 pastes regular. By the fixer's call `<ins>` pastes underlined, as browsers
  draw it, and an open edit's overlay reads a `<b>` nested in bold text as weight 900
  (`text-dom.runs~b1` D35, D42, D43, D45, D46, D50).
- 2026-12-27 (the ruling's direction, scour fix 2250): a paste reads inline SVG text, each `<text>` on lines of its own,
  and MathML tokens in their line. A page that carries a formula both as MathML and as styled HTML, as KaTeX's does,
  then pastes it twice; skipping MathML was the alternative (`text-dom.runs~b1` D49).

## Audit scour fix 2250 (2026-12-27): what an open text edit styles and where its caret goes

- 2026-12-27 (the ruling's direction, scour fix 2250): `OverlayRunBase` has a required `fontSize`, which is breaking.
  `runsToDom` called with no base raises an absolute-size run by a share of the default 16 rather than of the size it is
  written into, which CSS cannot name there (`text-dom.runs~b2` D40).
- 2026-12-27 (the fixer's call, scour fix 2250): a caret that `startEdit` is given inside a surrogate pair opens ahead of
  it, as a splice there lands. `runStyleAt` takes an optional `end` for the style of the first character replaced, in
  place of callers asking at `start + 1` (`text-dom.runs~b2` D39, D57).
- 2026-12-27 (the fixer's call, scour fix 2250): bold armed at a caret and toggled off again goes back to the weight it
  was armed over, where a selection toggled twice loses that weight (`text-dom.runs~b2` D36).

## Audit scour fix 2272 (2026-12-27): forge's watch recovery and TypeDoc docs

- 2026-12-27 (the ruling's direction, scour fix 2272): watch recovery resolves every GET through vite's client module
  graph before it is served, and one that names no client module checks every file a server environment read. An
  unknown URL then costs a resolve, and a page or asset request on a server-rendering server one stat per server file;
  serving the stale module was the alternative (`forge.vite.watch~b1` D62, D80, D83).
- 2026-12-27 (the ruling's direction, scour fix 2272): `watchRecovery()` has `enforce: 'pre'`, so its middleware and
  hooks run ahead of plugins with none. A plugin whose load hook still runs first leaves an edit made between its read
  and the transform unseen (`forge.vite.watch~b1` D61).
- 2026-12-27 (the ruling's direction, scour fix 2272): a component whose TypeDoc match reaches no higher than its own
  package has no docs where the JSON does not name that package as the one documented, a project with no `packageName`
  included (`forge.vite.watch~b1` D77).
## Audit scour fix 2254 (2026-12-27): what an index page embeds, and what its examples hold

- 2026-12-27 (the ruling's direction, scour fix 2254): a custom index page's `Story` and `Variants` link to a story
  tagged `lab` in place of embedding it, as the generated page does (`forge.frame.indexPage~b1` D21).
- 2026-12-27 (the ruling's direction, scour fix 2254): an index cell not yet measured reserves the trial's height, so
  the page shortens as its cells first mount. The fixer's call: centered cells do too, not only padded ones, since a page
  of centered variants went past the margin as well (`forge.frame.indexPage~b1` D40).
- 2026-12-27 (the fixer's call, scour fix 2254): an index cell contains fixed-position content where its box has a size
  of its own, a fullscreen story's or one with a `viewport`. A padded or centered cell is as tall as its content in flow,
  so containing it there would clip a dialog to nothing (`forge.frame.indexPage~b1` D28).
- 2026-12-27 (the fixer's call, scour fix 2254): a story with a `viewport` gets a box of exactly that size on an index
  page, scrolled where the column is narrower. Scaling it to fit was the alternative (`forge.frame.indexPage~b1` D32).
- 2026-12-27 (the fixer's call, scour fix 2254): in a component's API, a name that is a project type in one place and a
  class or a type parameter in another shows no definition anywhere, as one naming two project types already did
  (`forge.frame.indexPage~b1` D34).
- 2026-12-27 (the ruling's direction, scour fix 2254): a CSS variable override ending in `!important` is not in force,
  since a priority is no part of a value. The fixer's call: a `!` inside brackets passes, as CSS's grammar has it, and an
  unquoted `url()` is read as one token (`forge.frame.indexPage~b2` D43, D35).
- 2026-12-27 (the fixer's call, scour fix 2254): the `Api` a custom index page places itself takes its narrow layout by
  the page's width, below 560px, as the generated page does, and stays a sticky pane capped at the trial's height above
  that. Dropping the pane wherever it stands outside the generated page was the alternative
  (`forge.frame.indexPage~b2` D36).
## Audit scour fix 2244 (2026-12-27): forge's shell config and story captures

- 2026-12-27 (the fixer's call, scour fix 2244): `defineShellConfig` throws on a global whose options are all disabled
  and that does not follow the app. A disabled default beside an enabled option is still accepted, and falls back to
  the nearest enabled one. Publishing the disabled default to stories was the alternative (`forge.shell.frames~b1` D49).
- 2026-12-27 (the ruling's direction, scour fix 2244): a story capture paints a video's current frame, or its poster
  until it first plays or seeks, as a canvas's pixels are, and leaves out the controls the video shows live: a copy
  with no source draws them disabled, over a black panel that hides the frame (`forge.shell.frames~b1` D41).
- 2026-12-27 (the ruling's direction, scour fix 2244): a story capture pictures a text field or a textarea scrolled off
  its start as a stand-in, an `fg-control` element with the control's computed style and attributes, its text moved by
  the scroll offset. An unscrolled one stays itself. The stand-in draws no scrollbar. A scrolled password field stays blank, as an
  unscrolled one is. Showing every control from its first line was the alternative (`forge.shell.frames~b1` D38).
- 2026-12-27 (the ruling's direction, scour fix 2244): a trial whose story's `initialState` throws holds plain data
  saying so in place of the story's state, saved and copied with the trial, and the story and a lens's capture are given
  `null`. The initializer runs again when the trial mounts, when it is reset, and, as in an isolated story's frame, when
  one of the story's own knobs changes, so it runs twice for a trial that opens on a throw
  (`forge.shell.frames~b2` D29).
- 2026-12-27 (the ruling's direction, scour fix 2244): a story capture pictures a scrolled panel's sticky, fixed, and
  outside-held absolute boxes where the screen shows them. In the picture a stuck box is a relative one, and a fixed or
  absolute box carried inside a row of the panel is an absolute one of its laid-out size. A sticky `::before` or
  `::after` moves with the content (`forge.shell.frames~b2` D22, D30, D40, D45).
- 2026-12-27 (the ruling's direction, scour fix 2244): a story capture paints a modal dialog or an open popover over the
  story, and a modal's `::backdrop` over the part of the content the host shows, so content scrolled out of the host is
  left clear. They stack in the order they opened, which the workshop hears for those outside a shadow root; one inside
  a shadow root is taken as opened before every one heard, unless it is the modal a press reaches. Covering all of the content was the
  alternative (`forge.shell.frames~b2` D52).

## Audit scour fix 2244 (2026-12-27): an isolated story's frame link

- 2026-12-27 (scour fix 2244): an action that throws in an isolated story leaves the story auditable, since it is still
  on screen, though the fault shows over it. A render fault fails every audit until new input clears it. Failing audits
  on both was the alternative (`forge.shell.frames~b3` D32).
- 2026-12-27 (scour fix 2244): a frame that never says hello drops the action presses held for it, as one that faults on
  import does. Holding them for the next frame was the alternative (`forge.shell.frames~b3` D33).
- 2026-12-27 (the ruling's direction, scour fix 2244): forge's frame protocol is version 2: config, state, and globals
  go to a frame in one `inputs` message, so a frame built against version 1 faults as a mismatch. When a story's state
  write crosses a newer input, the trial keeps the write and sends it back. A comparison copy's opening state never
  reaches the trial; every other state write of its story still does (`forge.shell.frames~b3` D44, D27, D55).
- 2026-12-27 (scour fix 2244): a reload of an isolated story's frame whose hello comes after its `load` shows "The frame
  left its story" until the reloaded story is ready, and drops the presses held for it: nothing tells it from a page
  that is no story until it says hello (`forge.shell.frames~b3` D51).

## Audit scour fix 2268 (2026-12-27): forge story links, callbacks in list args, and story tests

- 2026-12-27 (the ruling's direction, scour fix 2268): a list row in a CSF arg that keeps something in the frame carries
  a `$unsent` key naming its original, visible in JSON controls and links, and a row without one is new and gets no
  callback, one from an older link or saved trial included (`forge.csf` D27, D28, D30, D39). By the fixer's call, a row
  whose original is gone reads as what was sent, or `null` where nothing was, and Get Info prints values without marks.
- 2026-12-27 (the ruling's direction, scour fix 2268): a story link marks an enum value its options do not list with `~`
  and JSON, still refuses a bare one, and refuses a list outside its count (`forge` D59, D78). By the fixer's call, a
  global's pin in a link takes only a listed option.
- 2026-12-27 (the ruling's direction, scour fix 2268): `runStory` refuses an isolated story, and aborts a play's
  `abortSignal` when its run ends without waiting for the play (`forge` D66, D84).
- 2026-12-27 (the fixer's call, scour fix 2268): `f.schema(nodes).defaults()` leaves out a leaf with an `encoding`, as
  `f.prefs` does. Holding the option its row shows was the alternative (`forge` D79).
## Audit scour fix 2283 (2026-12-27): curve editor, layer list, and foundations

- 2026-12-27 (the ruling's direction, scour fix 2283): a keyframe layer samples each segment in every pixel column of the
  plot, whatever its easing, so drawing and hit testing follow what plays to one plot pixel along x, and a peak narrower
  than that can be missed. Two keys at one time are joined by a straight riser. Reading an easing's own breakpoints was
  the alternative, which blits does not export (`ui.components.CurveEditor.keyframes` D28, D34, D36, D39, D40).
- 2026-12-27 (the ruling's direction, scour fix 2283): the layered curve editor's undo step holds the edited layer and
  the layers that changed in the same render commits as it did. A layer that changes in a commit of its own while a drag
  runs is in no step; an independent change landing in the very commit that answers the edit cannot be told from the
  consumer's own and stays in its step (`ui.components.CurveEditor.keyframes` D31, D32, D37).
- 2026-12-27 (the ruling's direction, scour fix 2283): the first list of the proposed length a `CurveEditor`'s owner
  holds after an insertion is sent to it is its answer, and the point at the proposed place is the inserted one, whatever
  the owner did to it or to the others. A list that grew otherwise ends the edit and is left alone, rather than given a
  second point. A point the owner names keeps that id through the drag
  (`ui.components.CurveEditor.keyframes` D35, D41).
- 2026-12-27 (the ruling's direction, scour fix 2283): showing one layer of a `LayerList` alone keeps the containers of
  the rows it depends on, where a test held that they switch off. A row that only a layer inside the soloed one needs,
  hidden with no toggle, does not stop the solo (`ui.components.LayerList` D14, D15, D17).
## Audit scour fix 2309 (2026-12-27): CSS animations and transform boxes in `parseSvg`

- 2026-12-27 (the ruling's direction, scour fix 2309): a `transform-box: stroke-box` counts a non-scaling stroke at its
  width in the outermost `<svg>`'s space, as SVG 2 outlines one. Chromium 159 differs: it scales a child's with the child,
  and leaves the element's own out of its box (`svg.cssAnimation~b1` D86).

## Audit scour fix 2296 (2026-12-27): diagram containers

- 2026-12-27 (the ruling's direction, scour fix 2296): an insert goes in the container painted on top at the point, by
  layer before nesting, where it is drawn, and `diagramDropParentAt` takes a whole `Scene`; `DropParentScene` is gone.
  Tolerating an adapter that only composes was the alternative (`diagram.containers~b1` D25, D27, D32, D40).
- 2026-12-27 (the ruling's direction, scour fix 2296): `ContainerStencil` is a union on `role`, and `axis` and `lanes`
  are a pool's alone. Documenting them as ignored on a container was the alternative (`diagram.containers~b1` D39).
- 2026-12-27 (the ruling's direction, scour fix 2296): a pool whose frame is singular takes no new lane, at the end or
  before another, and shows no add-lane button (`diagram.containers~b1` D23, D42). By the fixer's call, it offers no
  lane boundary either, since a drag on one cannot be measured (`diagram.containers~b1` D29).
- 2026-12-27 (the fixer's call, scour fix 2296): lane boundaries, the add-lane button, and a region's header hit test
  read poses as drawn, scrolled and mid-gesture, so a boundary follows its own drag. Leaving them at the document's
  poses was the alternative (`diagram.containers~b1`).
- 2026-12-27 (the ruling's direction, scour fix 2296): a pool with a header on its stack's own axis lays its lanes out
  past it and counts it in its length, so a saved one is laid out anew on its next edit. Refusing or ignoring such a
  header was the alternative (`diagram.containers~b2` D31).
- 2026-12-27 (the ruling's direction, scour fix 2296): a lane boundary shows by its lane's layer alone, and the add-lane
  button by the pool's. By the fixer's call this covers a layer hidden in the scene as well as one a view leaves out, so
  a drag on a drawn lane resizes a pool whose own layer is hidden (`diagram.containers~b2` D28).
- 2026-12-27 (the fixer's call, scour fix 2296): a first lane added to an empty data pool through `onEditContainer` is
  reported at the size that fills a pool given a box, and at `DEFAULT_LANE_SIZE` in one given none, whose size layout
  chose (`diagram.containers~b2` D24).
## Audit scour fix 2306 (2026-12-27): tile pyramids and streams

- 2026-12-27 (the ruling's direction, scour fix 2306): `TileCache.put` owns its payload even when it throws, so one
  `bytesOf` throws for is released. A caller that released it after the throw now frees it twice (`tiles` D85).
- 2026-12-27 (the ruling's direction, scour fix 2306): a pyramid drawing live trims to its byte bound of now, and to the
  count bound of its last tiled frame, so passing `maxLevel` alone discards nothing (`tiles` D83).
- 2026-12-27 (the fixer's call, scour fix 2306): a frame that evicts a prefetch it just baked counts no other prefetch
  as pending, so a ring that does not fit is not tried again until something else asks for a frame. Asking for as many
  as the mean tile size allows was the alternative, which never settles where empty tiles bring the mean to 0 (`tiles` D89).
- 2026-12-27 (the ruling's direction, scour fix 2306): `TileScheme.wanted` takes an optional third argument, false where
  the caller has no use for the ring (`tiles` D92).
- 2026-12-27 (the fixer's call, scour fix 2306): a stream whose scheme can name neither the level the view's scale asks
  for nor a coarser one takes a finer one, up to the stream's own level, before throwing (`tiles` D90).
## Audit scour fix 2315 (2026-12-27): devtools' session roots and the Dispatch tab

- 2026-12-27 (the fixer's call, scour fix 2315): a canvas that throws as a greeted devtools panel starts to follow it is
  reported to `console.error`, left out of the panel's list, and not tried again until it is unregistered. Trying it
  again on each later root event was the alternative (`devtools.page.transport` D46).
- 2026-12-27 (the ruling's direction, scour fix 2315): the Dispatch tab's Clear leaves its rows until the canvas answers
  with the boundary, and leaves them for good, with the reason shown, when it refuses. Emptying the tables at the press
  was what it did (`devtools.views.dispatch` D17).
- 2026-12-27 (the fixer's call, scour fix 2315): an input that is a modifier key's own press reads as that key alone
  (`key Shift`) in the trace and the decision path, not as a chord with itself (`devtools.views.dispatch` D29).

## Audit scour fix 2344 (2026-12-27): white space in an imported SVG's text

- 2026-12-27 (the ruling's direction, scour fix 2344): `parseSvg` collapses a text's white space over the whole `<text>`,
  so a space that opens a later line, with none before it in the file, stays in the node's text, as browsers draw it.
  It was dropped (`svg.textRead~b1` D46).
- 2026-12-27 (the fixer's call, scour fix 2344): the collapsed space a line ends in, before a `<tspan>` that opens the
  next, is still left out of the node's text, though a positioning list counts it. It draws nothing, and keeping it
  would end each line of an indented file in a space (`svg.textRead~b1` D46).

## Audit scour fix 2344 (2026-12-27): lines an SVG text's own lists open

- 2026-12-27 (the ruling's direction, scour fix 2344): in `parseSvg`, a glyph the `<text>`'s own `x` and `y` or `dy` lists
  place opens a line where it steps down to a new baseline and is drawn, its `dx` counted, where its line started. One
  placed anywhere else, or moved up, stays on its line as a displaced glyph, in a `<tspan>` or not, since a later line
  starts at the box edge and would lose its `x`. A `<tspan>`'s own `x` still opens a line wherever it is
  (`svg.textRead~b2` D62).
## Audit scour fix 2337 (2026-12-27): SVG export

- 2026-12-27 (the ruling's direction, scour fix 2337): `exportDocumentSvg` leaves out a caller's `wzs` that names another
  URI, and a caller's other prefix for the scene's URI, and reports each through `onDiagnostic`, so a `strict` export
  rejects on one (`svg.export~b1` D55).
- 2026-12-27 (the ruling's direction, scour fix 2337): a turned shape whose outline is not centered in its pose, such as a
  triangle, is written with the turn in its path, so it reopens turned but with no rotation of its own (`svg.export~b1` D40).
- 2026-12-27 (the fixer's call, scour fix 2337): a mark a painter draws in parts reopens as a group holding those parts and
  the mark's children, and as a plain group around both where the drawing is clipped, since that clip would cut the children
  too (`svg.export~b1` D30).
- 2026-12-27 (the fixer's call, scour fix 2337): a path effect's own children stay when it opens live, marked on their
  drafts by `besideEffect` (`svg.export~b1` D30).
- 2026-12-27 (the fixer's call, scour fix 2337): `roots` naming a node and a container above it writes the node inside the
  container alone, at the container's place in the order (`svg.export~b1` D31).
- 2026-12-27 (the fixer's call, scour fix 2337): a mark that draws nothing but holds children has its id, name, and lock
  written on the group of its children, as a boolean group with an empty result does (`svg.export~b1` D53).
## Audit scour fix 2356 (2026-12-27): what an SVG refers to

- 2026-12-27 (the ruling's direction, scour fix 2356): `parseSvg` reads a `userSpaceOnUse` marker as a sized reference,
  so its entry in `ParseResult.markers` is in the marker's user units and needs a `size` to draw as the document did. By
  the renderer's rule for every head, one on a line of zero width still draws nothing (`svg.references~b2` D65).
- 2026-12-27 (the fixer's call, scour fix 2356): a marker at a fixed angle that names a registered key, in a document
  weasel wrote and something else then turned, keeps the registry's angle. Reading it as a drawing of its own, cut loose
  from the registry, was the alternative (`svg.references~b2` D57).
- 2026-12-27 (the ruling's direction, scour fix 2356): `parseSvg` takes a pattern's picture to fill its tile only at the
  pattern's own `x` and `y`, so an image pattern `serializeSvg` wrote earlier at an origin is dropped with a warning.
  Reading those files as before was the alternative (`svg.references~b1` D55).
- 2026-12-27 (the ruling's direction, scour fix 2356): `ParseResult.markers` lists the first drawing of an unregistered
  marker's key under the key, and each further one under the key and a hash of what it draws (`svg.references~b1` D49).
- 2026-12-27 (the fixer's call, scour fix 2356): a nested `<svg>`, a `<symbol>`, or a `<marker>` whose `viewBox` has no
  area draws nothing, though an import does not otherwise scale by the first two's `viewBox` (`svg.references~b1` D48, D68).

## Audit scour fix 2272 (2026-12-27): forge's file watching, watch probe, and TypeDoc links

- 2026-12-27 (the ruling's direction, scour fix 2272): forge waits for a write to settle on FSEvents too, where nothing
  needs it, since whether chokidar will use FSEvents is not known before it starts. An edit on macOS is reported up to
  about 60 ms later; modeling chokidar's choice was the alternative (`forge.vite.watch~b2` D82).
- 2026-12-27 (the fixer's call, scour fix 2272): `watchProbe`'s own `probe` is given one object, `{ in, signal }`, rather
  than the signal alone, so the default probe passed by name tests the sources' filesystem as it does by default
  (`forge.vite.watch~b2` D60, D66).
- 2026-12-27 (the ruling's direction, scour fix 2272): `TypedocTarget` is a union on `kind`, which breaks an `href`
  callback that reads `name` unasked; an optional `kind` that callbacks could ignore was the alternative. The forge app
  shows a link to a namespace as plain code, since the site lists one only as its members
  (`forge.vite.watch~b2` D72, D73).
## Audit scour fix 2128 (2026-12-27): the HUD's loupe

- 2026-12-27 (the ruling's direction, scour fix 2128): on WebGPU a loupe's `color` is `null` from the moment its aim,
  or what is under it, changes until a read of that state lands, and after a failed read until the next change or
  `refresh()`. The magnified picture keeps its opacity while a read is on its way. Answering from the last region read
  back, which may be old, was the alternative (`hud.loupe~b1` D29, D35).
- 2026-12-27 (the ruling's direction, scour fix 2128): a vector pick samples the picture the glass last drew, and is
  `null` where that cannot be drawn again, never the framebuffer. `LoupeSurface.samplesUnder` (new) lets a surface
  answer for a point its lens covers (`hud.loupe~b1` D24, D28, D36, D46, D49).
- 2026-12-27 (the fixer's call, scour fix 2128): a vector lens with no `source` reads its aim color off the framebuffer
  except where it covers its aim, as under Glass, where its own picture answers. Leaving that color `null`, and the
  picture see-through for good, was the alternative (`hud.loupe~b1` D36).
- 2026-12-27 (the ruling's direction, scour fix 2128): `<CanvasView>` takes `shape: 'round'`, which cuts a view, and
  every view nested in it, to the ellipse in its rect for painting and input alike; an interactive round loupe is one,
  so a press in a corner of its box goes to the canvas. Having the HUD claim the corners was the alternative
  (`hud.loupe~b2` D23).
- 2026-12-27 (the ruling's direction, scour fix 2128): a loupe given both `views` and `source` paints and picks the
  layers of the canvas or panel under its aim that `source` names, matched by id and in that view's order; a source
  layer not painted there does not show. Painting the whole `source` wherever the lens aims was the alternative
  (`hud.loupe~b2` D47).
- 2026-12-27 (the ruling's direction, scour fix 2128): a touch near a loupe's hidden ring shows it and still goes to the
  canvas, and lifting or dragging that finger keeps the ring up until a press lands away from it. Hiding it as the
  finger lifts, as a mouse leaving does, was the alternative (`hud.loupe~b2` D45).
- 2026-12-27 (the ruling's direction, scour fix 2128): a loupe's controls stand below it where they and their labels
  fit on the canvas, else above it, else inside the canvas's edge over the lens, and keep their side through a press.
  Reserving room for them round the window, so it stops short of the canvas's edge, was the alternative
  (`hud.loupe~b2` D41).
- 2026-12-27 (the fixer's call, scour fix 2128): at the canvas's left and right edges a round loupe's ring moves in off
  center by what it takes to fit, and shrinks only on a canvas too small for it. Shrinking it about the lens's center,
  which covers more of the glass, was the alternative (`hud.loupe~b2` D41).
- 2026-12-27 (the fixer's call, scour fix 2128): a loupe too narrow for all its zoom labels shows every second, third,
  or later stop's, counted from the current one. Smaller type was the alternative (`hud.loupe~b2` D32).

## Leaving shortcuts in the resting mode

The resting mode has no session to leave. Neither mode shortcut factory binds an exit, discard, commit, or cancel
shortcut declared on it. This includes using its exit or cancel shortcut to return to its default tool.

## Empty passes in dispatch records

A dispatch record lists the ranking passes the walk reached, including a pass with no surviving candidates.
Each dropped candidate names its pass. A record skipped before the walk has an empty pass list.
