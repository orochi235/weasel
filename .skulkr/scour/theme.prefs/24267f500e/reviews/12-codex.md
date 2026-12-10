# theme.part2_1 single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on theme preference schema, token value conversion and pins, and panel hook declarations.

## Findings

- **The earlier bare-zero unit finding no longer matches main.** `packages/theme/src/prefs/leaf.ts:39` takes a unit from the nonzero values or the token type's default, rather than letting a leading bare zero force a unitless editor.
- **The color conversion finding is narrowed.** `packages/theme/src/prefs/leaf.ts:19` keeps mapped color forms and non-byte RGB values out of the hex editor. Colors admitted to the hex editor can still have alpha rounded to a byte, as documented.

No new distinct finding confirmed in this pass.
