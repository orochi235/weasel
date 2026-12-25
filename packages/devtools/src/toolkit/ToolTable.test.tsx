import { render, screen } from '@testing-library/react';
import type { Tool } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import { ToolTable } from './ToolTable';

const tool = (id: string): Tool => ({ id, bindings: [] }) as unknown as Tool;

describe('ToolTable', () => {
  it('shows every key that switches to a tool, not only the first', () => {
    const { container } = render(
      <ToolTable tools={[tool('hand')]} slots={{ registry: ['hand'], ambient: [] }} shortcuts={{ hand: [{ key: 'h' }, { key: 'y' }] }} />,
    );
    const row = container.querySelectorAll('tr')[1]!;
    expect(row.textContent).toContain('or');
    expect(row.textContent).toMatch(/H.*or.*Y/i);
    expect(screen.getByText('hand')).toBeTruthy();
  });
});
