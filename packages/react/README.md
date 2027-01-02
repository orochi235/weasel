# @weasel-js/react

React pieces the weasel packages share, and the kit settings store each package adds its own area to.

| Export | What it does |
|---|---|
| `useLatest` | A ref holding the value of the last committed render |
| `useStableByContent` | One identity for a value rebuilt equal every render |
| `assignRef` | Writes a value into a ref prop of either shape |
| `attachRef`, `relayRef` | Forward a component's own callback ref to a ref prop, detaching it through the cleanup a callback ref returned |
| `useVisibleRaf` | A frame loop that runs only while the document, and optionally an element, is visible |
| `useElapsedRaf`, `useElapsed` | `useVisibleRaf` handed the milliseconds it has run, leaving out time spent suspended; `useElapsed` holds them as state |
| `outsideViewport` | Whether an element lies wholly outside its window's viewport or is not rendered, for a target its observer has not reported on yet |
| `useClaim` | A place in a slot several owners claim (registry's `createClaims`), held while mounted |
| `useOnRemoval` | Calls back when a component is removed, and not when a Suspense boundary or an Activity hides it |
| `useNearViewport` | Whether an element is within a margin of the viewport |
| `useCanvasFocus` | DOM focus on a canvas, as state and as a getter for per-frame code |
| `KitSettingsProvider`, `useKitSetting`, `createKitSettingsStore` | Kit-wide settings a package augments `KitSettings` with |
| `usePrefersReducedMotion`, `useSystemColorScheme` | The system's motion and color-scheme preferences |
| `claimAttribute` | An attribute several owners set on one element, given back once the last lets go |
| `adoptCss`, `adoptCssOnce` | A stylesheet in an element's document or shadow root |

Import `createKitSettingsStore` from `@weasel-js/react/kit-settings` to use the store without React.

Part of [weasel](https://github.com/orochi235/weasel), a domain-agnostic
scene-graph engine for React. See the
[API reference](https://orochi235.github.io/weasel/#pkg/react).

## Install

```sh
npm install @weasel-js/react
```

## Usage

```ts
import { useLatest } from '@weasel-js/react';
```

## License

MIT
