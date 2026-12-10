# diagram.theme — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered applying and editing theme values, theme-file validation, token conversion, role resolution, and scene writes.

## A family-only theme change leaves body text laid out for the previous font

Medium severity. Confirmed by source inspection in `packages/diagram/src/theme/applyTheme.ts:50`. Theme writes update a row's font family even when the nominal size is unchanged. The application only schedules body relayout when a row's font size changes. Switching to a wider family at the same size can leave the rendered text in the old row geometry and cause overflow. Body relayout should account for font family changes.

## Existing and newly built connectors can disagree on theme markers and trim

Low severity. Confirmed by source inspection in `packages/diagram/src/theme/themeWrites.ts:175`. Theme files support connector markers and trimming, and connector construction uses them through `edgeStrokeOf`. Applying the theme to an existing scene carries only stroke color, width, and dash into the rewrite. An existing connector can consequently keep an arrow after switching to a theme that explicitly disables it, while a newly built connector uses the new setting.
