import { type ConfigActionContext, configValueAt, f } from '@weasel-js/labkit/config';
import { expect, it, vi } from 'vitest';
import { meta, story } from '../story/define';
import { loadStories } from '../story/load';
import { createStorySession } from './storySession';

it('gives a frame action the config path used by an inline action', () => {
  const key = 'tools\\draft';
  const run = vi.fn<(ctx: ConfigActionContext) => void>();
  const schema = f.schema({ [key]: f.group({ size: f.number(7), go: f.action(run) }) });
  const config = schema.defaults();
  const [loaded] = loadStories({ default: meta({ title: 'Test/Actions' }), Plain: story({ config: schema, render: () => null }) }, 'Test/Actions');
  const session = createStorySession({
    story: loaded!,
    root: { render: vi.fn(), unmount: vi.fn() },
    decorators: [],
    send: vi.fn(),
    applyGlobals: vi.fn(),
    onCommit: vi.fn(),
  });
  try {
    session.init({ type: 'init', config, state: null, globals: {} });
    session.runAction('tools\\\\draft.go');
    expect(run).toHaveBeenCalledOnce();
    const ctx = run.mock.calls[0]![0];
    expect(ctx.path).toBe(`${key}.go`);
    expect(configValueAt(ctx.config, ctx.path.slice(0, ctx.path.lastIndexOf('.')))).toMatchObject({ size: 7 });
  } finally {
    session.dispose();
  }
});
