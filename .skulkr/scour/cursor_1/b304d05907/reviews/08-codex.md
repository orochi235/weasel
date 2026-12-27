## Baked cursor rejects a hotspot supplied through a CSS custom property
- where: packages/cursor/src/cssMath.ts:165 (readCssValue)
- scenario: With `--cursor-hotspot-x: 4` set on the surface, pass `url(cursor.png) var(--cursor-hotspot-x) 4, crosshair` as the baked cursor fallback. The browser can substitute the property and obtain two number hotspots and a terminal keyword. The reader treats the function as an absent hotspot, so the comma check fails and the baker throws.
- evidence: read
- severity: medium
- fix: packages/cursor/src/fallback.ts
- size: design
- cause: numeric validation before CSS substitution
- confidence: sure

## Adapter can expose an inline cursor priority that the sink cannot restore
- where: packages/cursor/src/cursorSink.ts:159 (restore)
- scenario: A style adapter forwards its cursor getter and setter and getPropertyPriority to a real CSSStyleDeclaration, but does not expose setProperty, which the target type makes optional. With `cursor: wait !important` initially present, set an override and clear it. Probing and teardown restore `wait` through the cursor setter and lose its priority, so a stylesheet's important cursor rule can now win.
- evidence: read
- severity: low
- fix:
- size: design
- cause: priority reader and priority writer are independently optional
- confidence: sure

## Files read

packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cssMath.ts
packages/cursor/src/cssTokens.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/fallback.ts
packages/cursor/src/fit.ts

<!-- done: 2 findings, files read: 7 -->
