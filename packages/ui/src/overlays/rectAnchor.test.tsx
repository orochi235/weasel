import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { Tooltip } from '../components/Tooltip/Tooltip';

describe('RectAnchor', () => {
  it('lets a tooltip anchored to a rect render on the server', () => {
    expect(() => renderToString(<Tooltip open={false} anchorRect={{ x: 10, y: 10, width: 0, height: 0 }}>Tip</Tooltip>)).not.toThrow();
  });
});
