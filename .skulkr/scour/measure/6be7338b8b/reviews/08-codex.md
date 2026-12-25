# measure single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked measurement creation and edits, hit testing, snap and unit handling, commands, overlay drawing, and readout behavior against the ledger.

## Findings

- **Unequal axis zoom can make measurement handles claim distant clicks** (low). `packages/measure/src/measureLayer.ts:60` converts the intended six-pixel hit radius to the larger of the two world-unit reaches, then uses it as a circular world-space threshold. On the more magnified axis this circle extends beyond six screen pixels. The measurement layer can therefore claim clicks or drags visibly outside the handle and take them away from the content tool. The measure tool's direct pick uses the same radius conversion.
