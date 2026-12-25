# text.layout single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. This static review focused on user-visible wrapping, bidirectional ordering, glyph placement, and layout reuse.

## Findings

- The earlier soft-hyphen finding was rechecked. Current wrapping accounts for the visible hyphen when checking whether the line fits.
- The earlier trailing-space decoration finding was rechecked. Current decoration metrics exclude edge spaces from the covered area.

No new distinct user-visible defect confirmed in this pass. The review was based on source inspection.
