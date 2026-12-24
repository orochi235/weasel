# quantity_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked measure, numeral, decimal, proportion, and scientific display kinds, including formatting and parsing paths.

## Findings

- **Formatting a very large finite duration can produce `Infinity` and `NaN` components** (low, existing ledger finding, still present). `packages/quantity/src/kinds/measure.ts:130` multiplies the finite duration by a decimal precision scale before rounding it. If that product overflows, the subsequent hours, minutes, and seconds decomposition receives infinity and cannot produce a readable duration.

No new distinct finding confirmed in this pass.
