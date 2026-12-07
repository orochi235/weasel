import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { TextArea } from '@weasel-js/ui/components/TextArea';
import f from '../Field/Field.module.css';

afterEach(cleanup);

test('the textarea frame keeps its line height when the shared field sheet loads last', () => {
  render(<TextArea label="Notes" />);
  const shared = [...document.styleSheets].find((sheet) =>
    [...sheet.cssRules].some((rule) => rule instanceof CSSStyleRule && rule.selectorText === `.${f.frame}`));
  expect(shared?.ownerNode).toBeTruthy();
  document.head.append(shared!.ownerNode!);
  const frame = getComputedStyle(screen.getByLabelText('Notes').parentElement!);
  expect(Number.parseFloat(frame.lineHeight)).toBeCloseTo(Number.parseFloat(frame.fontSize) * 1.4, 1);
});
