## Perforations force two holes even when the requested pitch only fits one
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:32 (Perforations.Component)
- scenario: On a 30×20 CSS px rectangular badge, set holeSpacing to 80 and leave the radius at 3. The perimeter is 100 px, but the two-hole minimum puts the centers 50 px apart. A single hole fits the requested spacing.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: minimum count overrides pitch
- confidence: sure

## Perforations can merge around a square corner despite the diameter spacing guard
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:36 (Perforations.Component)
- scenario: Use a 30×30 CSS px square with holeRadius 3, holeSpacing 6 and phase 0. Centers land 3 px to either side of each corner. They are 6 px apart along the perimeter but about 4.24 px apart on screen, so the two 6 px diameter cutouts merge into one notch.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: pitch guard compares arc length rather than hole-center distance
- confidence: sure

## Scallops draw sine lobes where the profile specifies semicircles
- where: packages/ui/src/components/Badge/effects/Scallops.tsx:32 (Scallops.offsetAt)
- scenario: Use the default 4 px radius on a straight edge with sufficient pitch for the full radius. At 2 px from the lobe center, the outline moves out about 2.83 px. The specified semicircle moves out about 3.46 px there, producing rounder shoulders.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: sine profile substituted for a circle
- confidence: sure

## Aqua and Metal lose their top stop when the equator band reaches the top
- where: packages/ui/src/components/Badge/effects/Aqua.tsx:86 (Aqua.Component), packages/ui/src/components/Badge/effects/Metal.tsx:90 (Metal.Component)
- scenario: Set equator to 15 and equatorSpread to 20 on a square badge, both values available in the UI lab. The upper shoulder clamps to 0%, colliding with the top stop. SVG uses the later stop at that offset and interpolates downward from it. Changing Aqua's topAlpha or Metal's topDarkness then has no effect on the body.
- evidence: read
- severity: medium
- fix: same files
- size: function
- cause: clamped shoulder stops overwrite the gradient endpoints
- confidence: sure

## Metal retains specular edge highlights at zero specularity
- where: packages/ui/src/components/Badge/effects/Metal.tsx:82 (Metal.Component)
- scenario: Move the UI lab specularity slider to 0 with default edge settings. The gloss disappears, but the white bezel still renders at 0.34 opacity and the dark rim at 0.21. The documented multiplier for both passes should give zero at this setting.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: bezel and rim multipliers have nonzero floors
- confidence: sure

## Metal's specularity leaves the highlight band at a fixed width
- where: packages/ui/src/components/Badge/effects/Metal.tsx:67 (Metal.Component)
- scenario: Move specularity from 0.2 to 1 with equator 50 and spread 8. The two shoulder stops stay at 42% and 58%, although the implementation describes them moving toward 50% as specularity rises. Only the stop colors change.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: shoulder positions omit the specularity factor
- confidence: sure

## Files read

packages/ui/src/components/Badge/effects/Aqua.tsx
packages/ui/src/components/Badge/effects/Bevel.tsx
packages/ui/src/components/Badge/effects/Bevel2.tsx
packages/ui/src/components/Badge/effects/Bites.tsx
packages/ui/src/components/Badge/effects/Metal.tsx
packages/ui/src/components/Badge/effects/Outline.tsx
packages/ui/src/components/Badge/effects/Perforations.tsx
packages/ui/src/components/Badge/effects/Puffs.tsx
packages/ui/src/components/Badge/effects/Rivets.tsx
packages/ui/src/components/Badge/effects/Scallops.tsx

<!-- done: 6 findings, files read: 10 -->
