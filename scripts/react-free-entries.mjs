/**
 * The subpaths that promise no React, and why each exists. Two checks hold
 * them to it: `check:react-free` walks each one's built module closure, and
 * `check:needs` typechecks its source with no React types and no `lib.dom`, unless it is runtime-only —
 * the program a package built on it gets measured by for the README table.
 * An entry promises no DOM either unless it says `dom: true`, and one that says
 * `alone: true` promises that its whole package depends on nothing.
 */
export const REACT_FREE_ENTRIES = [
  {
    spec: '@weasel-js/react/kit-settings',
    runtimeOnly: true,
    why: 'the kit settings store for programs that do not mount the React provider',
  },
  {
    spec: '@weasel-js/icons',
    why: 'names and the registry, read by prefs and routing, which must not pull React in',
  },
  {
    spec: '@weasel-js/icons-plugin',
    why: 'the build plugin, loaded by a bundler config in Node',
  },
  {
    spec: '@weasel-js/core/math',
    why: 'the geometry and simulation half, for a server with no DOM',
  },
  {
    spec: '@weasel-js/core/json',
    why: "stableStringify, which forge's dev-server capture endpoint keys its cache with in Node",
  },
  {
    spec: '@weasel-js/font/metrics',
    why: 'atlas and face metrics and CSS family names, which diagram/layout measures with',
  },
  {
    spec: '@weasel-js/font/sfnt',
    why: 'unpacks a font collection before any parser runs, for a server or a build step',
  },
  {
    spec: '@weasel-js/text/line-break',
    why: 'the Unicode wrap over a width function, which ui-logic breaks its labels with',
  },
  {
    spec: '@weasel-js/diagram/layout',
    why: 'measurement, ranking, force and ports, for a server-side layout',
  },
  {
    spec: '@weasel-js/scale',
    why: "scales and their ticks, which ui's sliders, plots and timeline place values with",
  },
  {
    spec: '@weasel-js/simulation',
    why: 'the integrator; the frame-loop hook lives behind @weasel-js/simulation/react',
  },
  {
    spec: '@weasel-js/clock',
    why: 'the clock and its registry; the frame-loop hook lives behind @weasel-js/clock/react',
  },
  {
    spec: '@weasel-js/animator',
    why: 'targets, timelines and axes, which core/math reaches; the hook lives behind @weasel-js/animator/react',
  },
  {
    spec: '@weasel-js/renderer',
    why: "draw commands to pixels; a paint kind's editor is registered in core",
    dom: true,
  },
  {
    spec: '@weasel-js/dither',
    why: 'pixels to 1-bit ink, and the renderer effect that shows it live',
    dom: true,
  },
  {
    spec: '@weasel-js/pdf',
    why: 'writing PDFs from draw commands; reading a scene is behind @weasel-js/pdf/export',
    dom: true,
  },
  {
    spec: '@weasel-js/prefs-kernel',
    why: 'a schema for something that is not weasel, which depends on nothing at all',
    alone: true,
  },
  {
    spec: '@weasel-js/prefs-schema',
    why: 'the declaration half of prefs, read by core and routing for action params, tool options and node properties',
  },
  {
    spec: '@weasel-js/prefs',
    why: 'the schema and the store; the hooks live behind @weasel-js/prefs/react',
    dom: true,
  },
];
