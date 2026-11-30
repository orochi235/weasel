import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CallbackList, SourceRefLink } from './sourceLinks';

const source = { file: '/Users/a/c#sharp/src/my file.ts', line: 3, col: 4 };

describe('source links', () => {
  it('escapes URL delimiters in the path', () => {
    render(<SourceRefLink source={source} />);
    expect(screen.getByRole('link').getAttribute('href')).toBe('vscode://file//Users/a/c%23sharp/src/my%20file.ts:3:5');
  });

  it('escapes the path in a callback link too', () => {
    render(<CallbackList callbacks={[{ label: 'onDown', source }]} />);
    expect(screen.getByRole('link').getAttribute('href')).toBe('vscode://file//Users/a/c%23sharp/src/my%20file.ts:3:5');
  });
});
