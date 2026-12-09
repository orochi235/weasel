# diagram.effect.part1_4 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of image stages and previews, sample pipelines, and lane column and port layout.

## The shipped Mask stage has no compatible producer

`packages/diagram/src/effect/image/stageTypes.ts:28` declares the Mask stage's mask input as type `mask`, but the shipped stage catalog provides no output of that type. The authoring rules only connect equal types, so a user working with the shipped palette cannot supply the required input. Offer a mask producer or a deliberate conversion from an image to an alpha mask.

## Bitmap previews stretch images that do not match the preview slot

`packages/diagram/src/effect/image/valueKinds.ts:10` draws the source bitmap directly into the full preview rectangle. When its aspect ratio differs from the slot's, the preview distorts the image, making it hard to judge the effect's actual output. Fit the bitmap within the slot at its original aspect ratio.
