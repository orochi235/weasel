# quantity_4 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked scale bars, scope transforms, spin controls, tone ramps, unit expressions and conversion, and quantity views.

## Findings

- **An empty numeric control can report that it can spin while arrow keys leave it empty** (low, existing ledger finding, still present). `packages/quantity/src/spin.ts:70` compares the proposed result with the current value using `!==`. For an empty value represented by `NaN`, arithmetic in `finiteSpin` also returns `NaN`. The comparison reports a change even though the proposed value is still empty.

No new distinct finding confirmed in this pass.
