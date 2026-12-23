## Typed scale edits are discarded when the result rounds to the previous display
- where: packages/ui/src/components/TokenPanel/Scale.tsx:190 (ScaleStep)
- scenario: In the fine-grained scale exercised by TokenPanel.test.tsx, change a step from 0.03125 to 0.03129. Both display as 0.0313, so the callback drops the explicit edit even though the step advertises exact typed values. The same guard at lines 55 and 78 drops changes to a base or rule parameter within a display bucket. Untouched blur needs suppression, but an actual edit should commit its parsed value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/NumberField.tsx, packages/ui/src/components/TokenPanel/TokenControl.tsx
- size: design
- cause: display equality used to detect an untouched field
- confidence: sure

## Scale rounding can move a thumb past its advertised bounds
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:41 (ScaleSlider)
- scenario: Give the panel a one-step generated 5px scale with a step rule. The slider sets min to log2(5 / 1.5) and chooses zero decimal places. Home takes the thumb to the lower bound, then the scale inverse and rounding commit 3px, below the 3⅓px bound. Align the bounds and amount rounding so the endpoint writes an amount inside the advertised range.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenPanel/useScaleEdits.ts
- size: function
- cause: amount rounding runs after logarithmic bounds enforcement
- confidence: sure

## Font-weight edits can make a valid weight disappear from the editor
- where: packages/ui/src/components/TokenPanel/TokenControl.tsx:53 (TokenControl)
- scenario: The bundled theme uses weight 350 for `--wzl-font-weight-medium`. A consumer can supply 350 as the current value of a font-weight token whose default is 400. Select 500 and feed the new value back into the panel. The option for 350 disappears, and Reset would go to 400. The user should still be able to enter the valid weight 350.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: custom weights are only available while selected
- confidence: sure

## Files read

packages/ui/src/components/TokenPanel/Scale.module.css
packages/ui/src/components/TokenPanel/Scale.tsx
packages/ui/src/components/TokenPanel/ScaleSlider.tsx
packages/ui/src/components/TokenPanel/TokenControl.tsx
packages/ui/src/components/TokenPanel/TokenPanel.module.css

<!-- done: 3 findings, files read: 5 -->
