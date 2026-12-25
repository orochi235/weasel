import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

const schema = resolveConfigSchema(f.schema({ size: f.number(8).label('Size') }), []);

describe('<ControlPanel> title', () => {
  it('draws a null, false or empty title as no title: the bare list', () => {
    for (const title of [null, false, '']) {
      const { container, unmount } = render(
        <ControlPanel schema={schema} config={{ size: 8 }} setConfig={vi.fn()} title={title} />,
      );
      expect(container.querySelector('.lk-control-panel-frame')).toBeNull();
      expect(container.querySelector('.lk-control-panel')).not.toBeNull();
      unmount();
    }
  });

  it('frames a titled panel', () => {
    const { container } = render(
      <ControlPanel schema={schema} config={{ size: 8 }} setConfig={vi.fn()} title="Look" />,
    );
    expect(container.querySelector('.lk-control-panel-frame')).not.toBeNull();
  });
});
