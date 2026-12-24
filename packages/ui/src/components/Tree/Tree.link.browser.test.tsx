import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Tree, type TreeNode } from '@weasel-js/ui/components/Tree';

afterEach(cleanup);

const NODES: TreeNode[] = [
  { id: 'a', label: 'Linked', href: '#a', controls: <button type="button">Go</button> },
  { id: 'b', label: 'Plain', controls: <button type="button">Go</button> },
];

test.each([['plain', {}], ['guided', { guides: true }]])(
  'a linked row with controls is a link from its start edge to its controls, its label where another row\'s is, in a %s tree', (_, props) => {
    render(<Tree aria-label="T" nodes={NODES} {...props} />);
    const row = screen.getByRole('row', { name: 'Linked' }).getBoundingClientRect();
    const link = screen.getByRole('link').getBoundingClientRect();
    const controls = screen.getAllByRole('button')[0]!.getBoundingClientRect();
    expect(link.left).toBeCloseTo(row.left);
    expect(link.height).toBeCloseTo(row.height);
    expect(controls.left - link.right).toBeLessThan(12);
    expect(screen.getByText('Linked').getBoundingClientRect().left).toBeCloseTo(screen.getByText('Plain').getBoundingClientRect().left);
  });
