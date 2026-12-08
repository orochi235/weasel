# plot.part1_4 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked Journey schema and data operations, mark geometry and clipping, text measurement, and packet diagram layout and editing.

## Findings

- **Packet bit numbers can overlap and become unreadable at supported column counts** (low). `packages/plot/src/packet/compile.ts:93` emits bit numbers at fixed positions without comparing their measured widths to the available span. With narrow cells, the two labels above a short field can overlap each other, and single-bit labels can overlap those of neighboring fields. This is especially visible in later rows, where the bit numbers have more digits.
