import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { CodeBlock, CodeText } from './CodeBlock';

afterEach(() => {
  document.getSelection()?.removeAllRanges();
  cleanup();
});

const SOURCE = '// note\nrun()';

it.each(['block', 'wrapped'])('preserves selected source lines and their height in a %s container', (form) => {
  const source = (code: string) => form === 'block'
    ? <CodeBlock code={code} />
    : <div style={{ whiteSpace: 'pre-wrap' }}><CodeText code={code} /></div>;
  const { container } = render(<div style={{ lineHeight: '20px' }}>{source(SOURCE)}{source('run()')}</div>);
  const [code, single] = container.querySelectorAll('code');
  const range = document.createRange();
  range.selectNodeContents(code!);
  const selection = document.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  expect(range.toString()).toBe(SOURCE);
  expect(selection.toString()).toBe(SOURCE);
  expect(code!.getBoundingClientRect().height).toBe(2 * single!.getBoundingClientRect().height);
});
