import { f } from '@weasel-js/labkit/config';
import { act } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { openChannel } from '../protocol/channel';
import type { A11yReport, FromFrame, ToFrame } from '../protocol/messages';
import { meta, story } from '../story/define';
import { loadNativeModule } from '../story/native';
import type { LoadedStory } from '../story/types';
import { PAGE_RULES, runAxe } from './a11y';
import { resolveTarget } from './a11yHighlight';
import { startFrame } from './FrameController';

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

/** axe takes tens of milliseconds, so its answer needs waiting for rather than a fixed number of flushes. */
async function until<T>(read: () => T | undefined): Promise<T> {
  for (let tries = 0; tries < 400; tries++) {
    const value = read();
    if (value !== undefined) return value;
    await flush();
  }
  throw new Error('waited for an answer that never came');
}

/** An image with no alternative text: axe's `image-alt` rule, which needs no layout to decide. */
const faulty = loadNativeModule(
  {
    default: meta({ title: 'Test/Faulty' }),
    Faulty: story({
      config: f.schema({ src: f.string('cat.png') }),
      render: ({ config }) => <img src={config.src} />,
    }),
  },
  'Test/Auto',
)[0]!;

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const fn of cleanups.splice(0)) act(() => fn());
});

function start(loaded: LoadedStory) {
  const { port1, port2 } = new MessageChannel();
  const shell = openChannel<FromFrame, ToFrame>(port1);
  const frame = openChannel<ToFrame, FromFrame>(port2);
  const received: FromFrame[] = [];
  shell.on((msg) => received.push(msg));
  const container = document.createElement('div');
  document.body.append(container);
  const stop = startFrame({ story: loaded, channel: frame, container });
  cleanups.push(() => {
    stop();
    container.remove();
    shell.close();
    frame.close();
  });
  return { shell, received };
}

describe('runAxe', () => {
  it('reports the rule an element fails, with the selector that reaches it', async () => {
    const host = document.createElement('div');
    host.innerHTML = '<img src="cat.png" id="no-alt">';
    document.body.append(host);
    try {
      const report = await runAxe(host);
      const imageAlt = report.violations.find((v) => v.id === 'image-alt');
      expect(imageAlt).toBeDefined();
      expect(imageAlt?.helpUrl).toContain('image-alt');
      expect(imageAlt?.nodes.map((n) => n.target.join(' '))).toContain('#no-alt');
    } finally {
      host.remove();
    }
  }, 20_000);

  it('gives an element inside a shadow root a target that reaches it, one entry per shadow step', async () => {
    const host = document.createElement('div');
    host.id = 'fg-t-shadow-host';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<img src="cat.png" id="fg-t-shadowed">';
    document.body.append(host);
    try {
      const report = await runAxe(host);
      const node = report.violations.find((v) => v.id === 'image-alt')?.nodes[0];
      expect(node).toBeDefined();
      expect(node!.target.length).toBeGreaterThan(1);
      expect(resolveTarget(document, node!.target)).toBe(shadow.getElementById('fg-t-shadowed'));
    } finally {
      host.remove();
    }
  }, 20_000);

  it('counts the rules that passed and the ones no element could be judged by', async () => {
    const host = document.createElement('div');
    host.innerHTML = '<img src="cat.png" alt="a cat">';
    document.body.append(host);
    try {
      const report = await runAxe(host);
      expect(report.violations).toEqual([]);
      expect(report.passes).toBeGreaterThan(0);
      expect(report.inapplicable).toBeGreaterThan(0);
    } finally {
      host.remove();
    }
  }, 20_000);

  it('runs one rule fewer per page rule turned off, but for `bypass`, which axe never runs below the document', async () => {
    const host = document.createElement('div');
    host.innerHTML = '<img src="cat.png" alt="a cat">';
    document.body.append(host);
    try {
      const ran = (r: A11yReport) => r.passes + r.inapplicable + r.violations.length + r.incomplete.length;
      const whole = ran(await runAxe(host));
      const part = ran(await runAxe(host, { page: false }));
      expect(PAGE_RULES).toContain('bypass');
      expect(whole - part).toBe(PAGE_RULES.length - 1);
    } finally {
      host.remove();
    }
  }, 20_000);

  it('leaves out the rules named `off`, on a page or a part of one', async () => {
    const host = document.createElement('div');
    host.innerHTML = '<img src="cat.png" id="no-alt">';
    document.body.append(host);
    try {
      for (const page of [true, false]) {
        const report = await runAxe(host, { page, off: ['image-alt'] });
        expect(report.violations.map((v) => v.id)).not.toContain('image-alt');
      }
    } finally {
      host.remove();
    }
  }, 20_000);

  it('answers two audits started at once, since every story in the workshop page shares one axe', async () => {
    const one = document.createElement('div');
    one.innerHTML = '<img src="cat.png">';
    const two = document.createElement('div');
    two.innerHTML = '<button type="button">Fine</button>';
    document.body.append(one, two);
    cleanups.push(() => {
      one.remove();
      two.remove();
    });
    const [first, second] = await Promise.all([runAxe(one, { page: false }), runAxe(two, { page: false })]);
    expect(first.violations.map((v) => v.id)).toContain('image-alt');
    expect(second.violations.map((v) => v.id)).not.toContain('image-alt');
  }, 20_000);
});

describe('startFrame a11y.run', () => {
  it('answers with the story’s own violations, under the id that was asked', async () => {
    const title = document.title;
    document.title = '';
    const { shell, received } = start(faulty);
    await flush();
    shell.send({ type: 'init', config: { src: 'cat.png' }, state: null, globals: {} });
    await flush();
    shell.send({ type: 'a11y.run', id: 'req-1' });
    const answer = await until(() => received.find((m) => m.type === 'a11y'));
    document.title = title;
    expect(answer).toMatchObject({ type: 'a11y', id: 'req-1', ok: true });
    if (answer?.type !== 'a11y' || !answer.ok) throw new Error('no report');
    expect(answer.report.violations.map((v) => v.id)).toEqual(expect.arrayContaining(['image-alt', 'document-title']));
  }, 20_000);
});
