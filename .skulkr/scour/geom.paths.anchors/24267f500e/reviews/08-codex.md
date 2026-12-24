## An unchanged selected handle can be overwritten by a symmetric image

- where: packages/geom/src/paths/anchorFields.ts:100 (writeAnchorField)
- scenario: Select the outgoing handles of two anchors that are mirror mates under x reflection, with handle x coordinates −4 and 4. Set outX to 4 for both. The second handle already has x=4 and is omitted from the targets, so the first handle's reflected move can send the second to x=−4. Both selected outgoing handles should finish at x=4 when the symmetry maps outgoing to outgoing.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorSymmetry.ts
- size: function
- cause: unchanged handles lose direct-target priority
- confidence: likely

## A nearer excluded endpoint masks an eligible segment hit

- where: packages/geom/src/paths/anchorEdits.ts:219 (segmentAt)
- scenario: Use subpaths M0,0 L0,20 and M-10,3 L10,3. Query (1,0) with a four-pixel segment tolerance and a two-pixel endpoint tolerance at unit scale. The vertical segment wins at distance 1 and is then rejected for its nearby endpoint. The horizontal segment is 3 pixels away and both its endpoints are outside the endpoint tolerance, so it should be returned.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts
- size: function
- cause: endpoint eligibility applied after selecting the nearest segment
- confidence: sure

## Cutting a curved seam assigns the opening anchor's values to the old closing endpoint

- where: packages/geom/src/paths/anchorOrigins.ts:235 (editAnchorSetTracked)
- scenario: Give M0,0 L20,0 C20,10 0,10 0,0 Z different per-anchor values for M and the final C. Cut at anchor zero using openSubpathAt. The new start and end both resolve by position to M; the final C no longer qualifies as a second write of the same decoded anchor. The open path's last point should retain the original C endpoint's values.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts
- size: design
- cause: the scissors copies lose seam endpoint identity
- confidence: sure

## Cutting at a coincident anchor can copy the other anchor's values

- where: packages/geom/src/paths/anchorOrigins.ts:169 (copied)
- scenario: Cut the closed path M0,0 L20,0 L0,0 L0,20 Z at flat anchor 2 through openSubpathAt, with distinct values at the two visits to (0,0). Both new ends are fresh objects. The old subpath's position lookup kept only the first visit, so both new ends inherit anchor 0's values even though the scissors cut anchor 2.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts
- size: design
- cause: position used as identity for scissors copies
- confidence: sure

## An explicit straight closing cubic loses its per-anchor endpoint values on an unrelated edit

- where: packages/geom/src/paths/anchors.ts:142 (foldClosingCurve)
- scenario: Import M0,0 L20,0 L20,20 C20,20 0,0 0,0 Z and give the C endpoint its own width or color. Move the intermediate anchor (20,0). Decoding strips the endpoint controls, treating the imported cubic as a synthetic closing edge. Writing then emits only Z for that edge, so the old C endpoint's value has no destination even though the edit did not touch it.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorWrite.ts, packages/geom/src/paths/anchorOrigins.ts
- size: design
- cause: synthetic closing edges are inferred from geometry shared by authored cubics
- confidence: sure

## A symmetry-constrained handle edit reports movement when the handle cannot move

- where: packages/geom/src/paths/anchorSymmetry.ts:191 (moveHandlesSymmetric)
- scenario: On an open cubic entirely on x=0, pair the path under reflection across x=0. Type outX=5 for the first anchor. The target is projected back to x=0 and its y stays the same. The helper returns true through writeAnchorField even though nothing moved, allowing an unchanged edit to be committed.
- evidence: read
- severity: low
- size: function
- cause: return value records valid targets without checking actual displacement
- confidence: sure

## Files read

packages/geom/src/paths/anchorBrush.ts
packages/geom/src/paths/anchorEdits.ts
packages/geom/src/paths/anchorFields.ts
packages/geom/src/paths/anchorOrigins.ts
packages/geom/src/paths/anchorSelection.ts
packages/geom/src/paths/anchorSymmetry.ts
packages/geom/src/paths/anchorValues.ts
packages/geom/src/paths/anchorWrite.ts
packages/geom/src/paths/anchors.ts
<!-- done: 6 findings, files read: 9 -->
