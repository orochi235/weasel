---
packages: [core, routing, react]
---

# 4.11 Devices

What the engine knows about the device it runs on is held in one small value, the **device profile**: whether
the primary pointer is coarse, whether it can hover, the pixel ratio, and a scale for everything a pointer has
to grab. Handles, hit radii, and eligibility rules read it, so the same canvas is usable with a mouse and with
a finger. A stylus adds pressure and tilt, read per pointer event.

The hooks, `DeviceProfileProvider`, the base sizes, and the stylus functions are exported from the root of
`@weasel-js/core`. The profile's types, its resolver, `DEFAULT_DEVICE_PROFILE`, and `COARSE_TARGET_SCALE` come from
`@weasel-js/routing`, and `watchDevicePixelRatio` from `@weasel-js/react`.
The resolver, the base sizes, and the stylus functions need no React; `useDeviceProfile`,
`DeviceProfileProvider`, and `usePointerStylus` do.

The handles and regions these sizes apply to are [§5.15](../05-input/15-affordances-and-chrome.md), and
picking is [§5.16](../05-input/16-picking.md). Kit settings as a store are
[§12.3](../12-settings/03-kit-settings.md). Lengths in screen pixels on a draw command are
[§2.2](../02-foundations/02-paint-and-stroke.md). The guide teaches devices in
[Chapter 18](../../18-picking-affordances-and-cursors.md).

## The device profile

```ts
interface DeviceProfile {
  readonly coarsePointer: boolean;
  readonly canHover: boolean;
  readonly dpr: number;
  readonly targetScale: number;
}
```

| Field | Source | Meaning |
|---|---|---|
| `coarsePointer` | `matchMedia('(pointer: coarse)')` | The primary pointer is imprecise. |
| `canHover` | `matchMedia('(hover: hover)')` | The primary pointer can hover. |
| `dpr` | `window.devicePixelRatio` | The live device pixel ratio. |
| `targetScale` | derived | Multiplier for handle sizes and hit radii: `COARSE_TARGET_SCALE` (1.75) when `coarsePointer`, otherwise 1. |

`DetectedDeviceFacts` is the profile's first three fields: what detection reports before `targetScale` is
derived. The profile is facts about a pointer and a display, not a form factor: it has no notion of a phone.

```ts
function resolveDeviceProfile(detected: DetectedDeviceFacts, overrides?: Partial<DeviceProfile>): DeviceProfile;
```

Folds `overrides` over `detected` and derives `targetScale` after the merge, so overriding `coarsePointer`
alone scales the chrome with it. An explicit `targetScale` in `overrides` wins over the derivation.

`DEFAULT_DEVICE_PROFILE` is what `resolveDeviceProfile` answers for a fine pointer that can hover at a pixel
ratio of 1. It is assumed where `matchMedia` does not exist (a server render, jsdom), and it is what an
eligibility rule reads when its context carries no device.

### Reading it { .react }

```ts
function useDeviceProfile(overrides?: Partial<DeviceProfile>): DeviceProfile;
function DeviceProfileProvider(props: { value?: Partial<DeviceProfile>; children: ReactNode }): JSX.Element;
```

- `useDeviceProfile` reads the nearest `DeviceProfileProvider` and watches nothing of its own. With no
  provider it detects for itself, through three subscriptions: pointer coarseness, hover, and pixel ratio. A
  panel rendered outside any canvas still gets correct facts.
- `overrides` win over both the provider and detection. This is how a test, or a demo that forces touch
  chrome, sets the profile without stubbing `matchMedia`.
- Overriding `coarsePointer` re-derives `targetScale`. Otherwise a provider's `targetScale` is kept, since it
  may be the provider's own override.
- `DeviceProfileProvider` resolves one profile, with `value` as its overrides, and publishes it to its
  subtree. `<SceneCanvas>` renders one, so its overlays, affordances, and the app's chrome inside it read the
  same object. `<SceneCanvas device>` is that provider's `value`.

## Target sizes

A target size is how large something grabbable is drawn and how far from it a press still counts. Sizes are
stated in CSS pixels on screen, before `targetScale`, and the kit multiplies the scale in for both painting
and hit-testing, so chrome is never drawn at one size and grabbed at another.

| Constant | Value | Meaning |
|---|---|---|
| `HANDLE_BASE_PX` | 8 | A selection corner handle's drawn size and hit radius. |
| `ANCHOR_HIT_BASE_PX` | 8 | A path anchor's or control point's hit radius. |
| `ROTATION_HANDLE_BASE_PX` | 24 | Distance from a selection's top edge to the rotation handle's center, which is also the rotate band's minimum thickness. |
| `COARSE_TARGET_SCALE` | 1.75 | The `targetScale` of a coarse pointer. |

The constants are the defaults of kit settings, which an app changes at run time. Core's are under `targets`
in `coreKitSettingsSchema`, a prefs group whose paths are the kit settings' paths:

| Kit setting | Default | Scaled by `targetScale` | Meaning |
|---|---|---|---|
| `targets.handlePx` | 8 | yes | Selection corner-handle size and hit radius. |
| `targets.anchorHitPx` | 8 | yes | Path anchor and control-point hit radius. |
| `targets.rotationDistancePx` | 24 | yes | Distance from a selection's top edge to the rotation handle. |
| `targets.segmentHitPx` | 8 | | Reach of a path segment being edited. |
| `targets.anchorClickPx` | 10 | | Radius around an anchor that a click selects it within. |
| `targets.pickTolerancePx` | 4 | | Grab slop around a shape's outline. |
| `targets.snapPx` | 8 | | How near a snap target pulls a point, for a snap source that sets no reach of its own. |

Every setting is a number of CSS pixels. The first three range from 1 to 48 (96 for the rotation distance);
`pickTolerancePx` from 0 to 24 and `snapPx` from 0 to 48. Other packages keep their own leaves under the same
`targets` group, read the same way: `@weasel-js/path-tools` (`targets.penCloseHitPx` and its neighbors),
`@weasel-js/rig` (`targets.boneJointRadiusPx`), and `@weasel-js/ui` (`targets.snapRadiusPx`, and the curve
editor's).

## Stylus

A pen reports through ordinary pointer events with `pointerType: 'pen'`. These helpers normalize the stylus
fields across browsers and fill in defaults for a mouse or a finger.

```ts
function getStylusData(e: PointerEvent): StylusData;
```

| `StylusData` | Meaning | Mouse or touch |
|---|---|---|
| `pressure` | 0 to 1. | 0 with no button held, 0.5 with one held. |
| `tiltX`, `tiltY` | Tilt from the surface normal in degrees, projected onto each axis; ±90. | 0 |
| `altitudeAngle` | Radians between the surface and the barrel; π/2 is perpendicular. | `undefined` where the browser lacks the field. |
| `azimuthAngle` | Radians around the Z axis. | `undefined` where the browser lacks the field. |
| `twist` | Barrel rotation in degrees. Safari reports 0. | 0 |
| `pointerType` | The event's: `'mouse'`, `'pen'`, `'touch'`, or `''`. | |
| `isStylus` | `pointerType === 'pen'`. | `false` |

```ts
function pressureToWidth(pressure: number, options?: PressureToWidthOptions): number;
```

`minWidth + (maxWidth - minWidth) × pressure^gamma`, with `pressure` clamped to 0 to 1.

| `PressureToWidthOptions` | Default | Meaning |
|---|---|---|
| `minWidth` | 0.5 | Width at pressure 0. |
| `maxWidth` | 6 | Width at pressure 1. |
| `gamma` | 1.6 | Exponent applied to pressure before interpolating; 1 is linear. |

A mouse reports 0 or 0.5, so gate on `isStylus` first and give other pointers a constant width.

```ts
function forEachCoalesced(event: PointerEvent, ctx: CoalescedCtx, cb: (sample: PointerSample) => void): void;
```

Calls `cb` once per coalesced sub-event of a `pointermove`, so a stroke gets every sample the device made
between frames. Where `getCoalescedEvents` is missing or answers nothing, `cb` gets the event itself, once. A sample taken while a transform flattens the canvas is skipped.

| `CoalescedCtx` | Meaning |
|---|---|
| `canvasRect` | The canvas's client position, `{ left, top, scale? }`; `scale` is what an ancestor transform shows it at. |
| `view` | The view to convert through, `{ x, y, scale }`. |

| `PointerSample` | Meaning |
|---|---|
| `clientX`, `clientY` | Client coordinates. |
| `screenX`, `screenY` | CSS pixels relative to the canvas. |
| `worldX`, `worldY` | World coordinates, through `ctx.view`. |
| `stylus` | The sample's `StylusData`. |
| `event` | The sub-event, or the parent event. |

### The hook { .react }

```ts
function usePointerStylus(
  target?: RefObject<Element | null> | Element | null,
  options?: UsePointerStylusOptions,
): PointerStylusState;
```

The most recent stylus snapshot from pointer events on `target`, as state. `PointerStylusState` is
`StylusData` plus `hovering`: true between `pointerenter` and `pointerleave`, which a pen near the glass
fires without contact where the browser reports pen hover.

| `UsePointerStylusOptions` | Default | Meaning |
|---|---|---|
| `maxFps` | 60 | State updates per second, at most. The latest sample is always kept. `Infinity` or 0 emits every move. |
| `stylusOnly` | `false` | Update only while `pointerType` is `'pen'`. |

- **Target.** Absent, the hook listens on `window`. A ref is read after every commit: the hook listens to
  nothing while the ref is empty or `target` is `null`, and moves to whatever element the ref names next,
  with `hovering` false until that one is entered.
- **It consumes nothing.** The hook does not take `pointerdown` or `pointerup`; gestures stay the
  dispatcher's ([§5.6](../05-input/06-the-dispatcher.md)).

## Pixel ratio

```ts
function watchDevicePixelRatio(onChange: (dpr: number) => void, view?: Window | null): () => void;
```

Calls `onChange` each time the window's `devicePixelRatio` changes: it moved to a display of another density,
or the page zoomed. `view` is the global window by default, and a popout passes its own. It answers the
unsubscribe, and does nothing where `matchMedia` does not exist. A `(resolution: …)` media query stops
matching once density changes, so the watcher arms a fresh query at each new density.

The profile's `dpr` is kept live by this watcher.

## Read from

`packages/core/src/core/device/` (`index.ts`, `targets.ts`, `useDeviceProfile.ts`,
`useTargetBasePx.ts`), `packages/core/src/core/stylus/stylus.ts` and `usePointerStylus.ts`,
`packages/core/src/kitSettingsSchema.ts`, `packages/core/src/canvas/SceneCanvas/props.ts` (the `device`
prop), `packages/core/src/barrel/viewport.ts` and `barrel/input.ts` (the exports),
`packages/routing/src/vocabulary.ts` and `packages/routing/src/eligibility/deviceProfile.ts`, and
`packages/react/src/watchDevicePixelRatio.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: how a canvas sizes its backing buffer from the
pixel ratio (§4.3), and the eligibility rules that read `coarsePointer` and `canHover` (§5.15).
