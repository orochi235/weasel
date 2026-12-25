import { expect, it } from 'vitest';
import { stepperLabelsFor } from './stepperLabels';

it.each([
  ['fr-FR', 'Augmenter X'],
  ['FR-FR', 'Augmenter X'],
  ['fr-CA', 'Augmenter X'],
  ['pt-pt-u-nu-latn', 'Aumentar X'],
  ['zh-CN', '提高 X'],
  ['zh-TW', '放大 X'],
  ['zh-TW-u-nu-latn', '放大 X'],
  ['zh-Hant', '放大 X'],
  ['zh-HK', '放大 X'],
  ['zh-Hans-TW', '提高 X'],
  ['zh', '提高 X'],
  ['sr-Latn-RS', 'Povećaj X'],
  ['sr-Cyrl-RS', 'Повећај X'],
  ['sr', 'Повећај X'],
  ['sr-ME', 'Povećaj X'],
  ['eo', 'Increase X'],
  ['not a tag', 'Increase X'],
  ['__proto__', 'Increase X'],
])('finds the labels for %s by what the tag means', (locale, increase) => {
  expect(stepperLabelsFor(locale).increase({ fieldLabel: 'X' })).toBe(increase);
});
