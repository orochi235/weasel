# prefs-schema_4 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked status evaluation and traversal, conditional switch handling, union selection, and numeric unit conversion.

## Findings

- **A custom display suffix can parse back to a different magnitude** (low, existing ledger finding, still present). `packages/prefs-schema/src/unit.ts:141` initially maps the custom suffix to the display scale. Adding the system's recognized units can overwrite that entry when a suffix is shared. The field then interprets its own formatted suffix using the other unit's factor.
- **An unsupported precision can make a numeric preference fail to display** (low, existing ledger finding, still present). `packages/prefs-schema/src/unit.ts:110` forwards `places` directly to `toFixed`. Values above the supported limit throw when the control converts its value for display.

No new distinct finding confirmed in this pass.
