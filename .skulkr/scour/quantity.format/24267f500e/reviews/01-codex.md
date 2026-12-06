# quantity_3 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked instant and relative time displays, localized parsing and formatting, display dispatch, and change timing and precision helpers.

## Findings

- **Parsing a displayed instant can shift it by several hours** (medium). `packages/quantity/src/kinds/time.ts:77` calls `Date.parse` without applying the configured display time zone. The ISO-style formatter displays that zone's clock time without an offset. With the formatter set to UTC and the runtime set to New York, a round trip through the displayed text can shift the instant by five hours.
- **A finite but out-of-range instant can throw during formatting** (low). `packages/quantity/src/kinds/time.ts:71` checks only finiteness before calling `Intl.DateTimeFormat`. The formatter rejects finite timestamps outside its supported range, so such an input throws a `RangeError` instead of producing the fallback display.
