import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LensCapture } from '@weasel-js/labkit/loupe';
import { type Bitmap, closed, endpoint, hosts, payload, request, resizableHost, resizes, revisions, settle, shown, stubBitmaps } from './pixels.fixture';
import { LENS_REST_MS } from '@weasel-js/labkit/loupe';
import { TAKE_DEADLINE_MS } from './captureClient';
import { LOOSE_SHOTS, STORY_CHANGED } from './captureShots';
import { createPixelsSource } from './pixelsSource';
import type { TrialHit } from './trialAt';

const payloadFor = (hit: TrialHit) => payload(`story-of-${hit.trialId}`);

beforeEach(stubBitmaps);

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('createPixelsSource', () => {
  it("labels a lens with the DPR its capture is taken at, a DPR comparison's own included", () => {
    const source = createPixelsSource({ base: '/', payloadFor, fetch: endpoint().fetch, ...revisions() });
    expect(source.label({ ...request(50), dpr: 2 })).toBe('Pixels 2×');
    expect(source.label({ ...request(50), dpr: 1, conditions: { kind: 'custom', dpr: 3 } })).toBe('Pixels 3×');
    expect(source.label({ ...request(50), dpr: 2, conditions: { kind: 'opposite-mode' } })).toBe('Pixels 2×');
  });

  it('debounces recapture to 250 ms while the reticle moves', async () => {
    vi.useFakeTimers();
    hosts();
    const { fetch, posts } = endpoint();
    const source = createPixelsSource({ base: '/', payloadFor, fetch, ...revisions() });
    const slot = document.createElement('div');
    const handle = source.attach(slot, request(50));
    await vi.advanceTimersByTimeAsync(0);
    // The first capture goes at once.
    expect(posts.map((p) => p.body.story)).toEqual(['story-of-trial-a']);
    expect(fetch).toHaveBeenCalledWith('/__forge/capture', expect.objectContaining({ method: 'POST', headers: { 'Content-Type': 'application/json' } }));
    posts[0]!.answer();
    await settle();
    expect(shown(slot)).toBe(true);

    // Moving within the trial changes only where the image is cropped: nothing to capture again.
    handle.update(request(60));
    await vi.advanceTimersByTimeAsync(LENS_REST_MS * 2);
    expect(posts).toHaveLength(1);

    // Crossing to the other trial and wandering there waits for the reticle to settle.
    handle.update(request(150));
    await vi.advanceTimersByTimeAsync(100);
    handle.update(request(160));
    await vi.advanceTimersByTimeAsync(100);
    handle.update(request(170));
    await vi.advanceTimersByTimeAsync(LENS_REST_MS - 1);
    expect(posts).toHaveLength(1);
    // The last image stays up meanwhile.
    expect(shown(slot)).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(posts.map((p) => p.body.story)).toEqual(['story-of-trial-a', 'story-of-trial-b']);
    handle.detach();
  });

  it('finds the trial of a capture-only request in the document the request names', async () => {
    hosts();
    const { fetch, posts } = endpoint();
    const source = createPixelsSource({ base: '/', payloadFor, fetch, ...revisions() });
    const doc = document.implementation.createHTMLDocument();
    const host = doc.body.appendChild(doc.createElement('div'));
    host.dataset.fgHost = 'trial-framed';
    doc.elementsFromPoint = () => [host];
    void source.capture!({ ...request(50), doc });
    await settle();
    expect(posts.map((p) => p.body.story)).toEqual(['story-of-trial-framed']);
  });

  it('captures again for a config that differs only in the order of its keys, which a story can render in', async () => {
    hosts();
    const { fetch, posts } = endpoint();
    const configs: Record<string, unknown> = { 'trial-a': { list: { x: 1, y: 2 } }, 'trial-b': { list: { y: 2, x: 1 } } };
    const source = createPixelsSource({ base: '/', payloadFor: (hit) => ({ ...payload('s'), config: configs[hit.trialId] }), fetch, ...revisions() });
    void source.capture!(request(50));
    await settle();
    posts[0]!.answer();
    await settle();
    void source.capture!(request(150));
    await settle();
    expect(posts.map((p) => JSON.stringify(p.body.config))).toEqual(['{"list":{"x":1,"y":2}}', '{"list":{"y":2,"x":1}}']);
  });

  it('answers a capture of a fractional host with the box its bitmap covers, so each pixel spans 1 / dpr', async () => {
    hosts();
    vi.stubGlobal('createImageBitmap', async () => ({ width: 642, height: 202, close() {} }));
    const { fetch, posts } = endpoint();
    const source = createPixelsSource({
      base: '/',
      payloadFor: () => ({ ...payload('s'), box: { width: 320.25, height: 100.5 }, dpr: 2 }),
      fetch,
      ...revisions(),
    });
    const got = source.capture!(request(50));
    await settle();
    posts[0]!.answer();
    expect(await got).toMatchObject({ dpr: 2, box: { width: 321, height: 101 } });
  });

  it('captures a changed target once it has rested, however often it is measured meanwhile', async () => {
    vi.useFakeTimers();
    hosts();
    const { fetch, posts } = endpoint();
    let state = 1;
    const source = createPixelsSource({ base: '/', payloadFor: () => ({ ...payload('s'), state }), fetch, ...revisions() });
    const handle = source.attach(document.createElement('div'), request(50));
    await vi.advanceTimersByTimeAsync(0);
    posts[0]!.answer();
    await settle();
    state = 2;
    source.remeasure();
    for (let waited = 0; waited < LENS_REST_MS; waited += 50) {
      expect(posts).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(50);
      source.remeasure();
      handle.update(request(50));
    }
    expect(posts.map((p) => p.body.state)).toEqual([1, 2]);
    handle.detach();
  });

  it('drops its last image on a revision bump', async () => {
    vi.useFakeTimers();
    hosts();
    const { fetch, posts } = endpoint();
    const rev = revisions();
    const source = createPixelsSource({ base: '/', payloadFor, fetch, ...rev });
    const slot = document.createElement('div');
    const handle = source.attach(slot, request(50));
    await vi.advanceTimersByTimeAsync(0);
    posts[0]!.answer();
    await settle();
    expect(shown(slot)).toBe(true);
    const before = await source.capture!(request(50));
    expect(((before as LensCapture).bitmap as unknown as Bitmap).from).toBe('png story-of-trial-a #1');
    expect(posts).toHaveLength(1);

    rev.bump();
    expect(shown(slot)).toBe(false);
    // The same payload is captured again rather than served from the lens's own copy.
    await vi.advanceTimersByTimeAsync(LENS_REST_MS);
    expect(posts).toHaveLength(2);
    expect(posts[1]!.body).toEqual(posts[0]!.body);
    posts[1]!.answer();
    await settle();
    expect(shown(slot)).toBe(true);
    const after = await source.capture!(request(50));
    expect(((after as LensCapture).bitmap as unknown as Bitmap).from).toBe('png story-of-trial-a #2');
    handle.detach();
  });

  it('captures again when the host under it is resized, with no window resize to say so', async () => {
    vi.useFakeTimers();
    const { watching, resize } = resizes();
    const { host, size } = resizableHost(100);
    const { fetch, posts } = endpoint();
    const sized = (hit: TrialHit) => ({ ...payload('s'), box: { width: hit.width, height: 100 } });
    const source = createPixelsSource({ base: '/', payloadFor: sized, fetch, ...revisions() });
    const handle = source.attach(document.createElement('div'), request(50));
    await vi.advanceTimersByTimeAsync(0);
    posts[0]!.answer();
    await settle();
    size.width = 300;
    resize(host);
    await vi.advanceTimersByTimeAsync(LENS_REST_MS);
    expect(posts.map((p) => p.body.box.width)).toEqual([100, 300]);
    handle.detach();
    expect(watching(host)).toEqual([]);
  });

  it('tells a reader that captures without attaching when the host is resized, and only when that changes the capture', async () => {
    const { watching, resize } = resizes();
    const { host, size } = resizableHost(100);
    const { fetch, posts } = endpoint();
    const sized = (hit: TrialHit) => ({ ...payload('s'), box: { width: hit.width, height: 100 } });
    const source = createPixelsSource({ base: '/', payloadFor: sized, fetch, ...revisions() });
    const listener = vi.fn();
    const off = source.subscribe(listener);
    await settle();
    listener.mockClear();
    void source.capture!(request(50));
    void source.capture!({ ...request(50), conditions: { kind: 'opposite-mode' } });
    await settle();
    resize(host);
    expect(listener).not.toHaveBeenCalled();
    expect(posts).toHaveLength(1);
    size.width = 300;
    resize(host);
    expect(listener).toHaveBeenCalled();
    listener.mockClear();
    resize(host);
    expect(listener).not.toHaveBeenCalled();
    off();
    expect(watching(host)).toEqual([]);
    void source.capture!(request(50));
    expect(watching(host)).toEqual([]);
  });

  it('captures a host that was too large once it is resized to fit', async () => {
    vi.useFakeTimers();
    const { resize } = resizes();
    const { host, size } = resizableHost(9000);
    const { fetch, posts } = endpoint();
    const limited = (hit: TrialHit) =>
      hit.width > 5000 ? { unavailable: 'too large' } : { ...payload('s'), box: { width: hit.width, height: 100 } };
    const source = createPixelsSource({ base: '/', payloadFor: limited, fetch, ...revisions() });
    const slot = document.createElement('div');
    const handle = source.attach(slot, request(50));
    expect(slot.textContent).toBe('Pixels unavailable: too large');
    size.width = 400;
    resize(host);
    await settle();
    expect(posts.map((p) => p.body.box.width)).toEqual([400]);
    expect(slot.textContent).toBe('');
    handle.detach();
  });

  it('keeps a bounded number of shots for lenses that capture without attaching, as Difference does', async () => {
    hosts();
    const { fetch, posts } = endpoint();
    const source = createPixelsSource({ base: '/', payloadFor, fetch, ...revisions() });
    const take = async (lensId: string) => {
      const got = source.capture!({ ...request(50), lensId });
      await settle();
      posts.at(-1)!.answer();
      return got;
    };
    await take('lens-0');
    // Asked again, the first lens's shot is served from the map.
    await source.capture!({ ...request(50), lensId: 'lens-0' });
    expect(posts).toHaveLength(1);
    for (let n = 1; n <= LOOSE_SHOTS; n += 1) await take(`lens-${n}`);
    expect(posts).toHaveLength(LOOSE_SHOTS + 1);
    // Past the bound, the longest unwritten side is gone, and asking for it captures again.
    const again = source.capture!({ ...request(50), lensId: 'lens-0' });
    await settle();
    expect(posts).toHaveLength(LOOSE_SHOTS + 2);
    posts.at(-1)!.answer();
    await again;
  });

  it('never shows a capture that was taken before the story was edited', async () => {
    vi.useFakeTimers();
    hosts();
    const { fetch, posts } = endpoint();
    const rev = revisions();
    const source = createPixelsSource({ base: '/', payloadFor, fetch, ...rev });
    const slot = document.createElement('div');
    const handle = source.attach(slot, request(50));
    await vi.advanceTimersByTimeAsync(0);
    expect(posts).toHaveLength(1);

    // The edit lands while the first capture is still being taken.
    rev.bump();
    posts[0]!.answer();
    await settle();
    expect(shown(slot)).toBe(false);
    expect(closed).toEqual(['png story-of-trial-a #1']);
    await vi.advanceTimersByTimeAsync(LENS_REST_MS);
    expect(posts).toHaveLength(2);
    posts[1]!.answer();
    await settle();
    expect(shown(slot)).toBe(true);
    const shot = await source.capture!(request(50));
    expect(((shot as LensCapture).bitmap as unknown as Bitmap).from).toBe('png story-of-trial-a #2');
    handle.detach();
  });

  it('says a stalled capture failed, and asks again at the next measure', async () => {
    vi.useFakeTimers();
    hosts();
    const { fetch, posts } = endpoint();
    const source = createPixelsSource({ base: '/', payloadFor, fetch, ...revisions() });
    const slot = document.createElement('div');
    const handle = source.attach(slot, request(50));
    await vi.advanceTimersByTimeAsync(TAKE_DEADLINE_MS);
    expect(slot.textContent).toBe(`Capture failed: no answer within ${TAKE_DEADLINE_MS / 1000} s`);
    handle.update(request(60));
    await vi.advanceTimersByTimeAsync(LENS_REST_MS);
    expect(posts).toHaveLength(2);
    posts[1]!.answer();
    await settle();
    expect(shown(slot)).toBe(true);
    expect(slot.textContent).toBe('');
    handle.detach();
  });

  it("says why a lens cannot show its trial, as the payload names it", async () => {
    hosts();
    const { fetch, posts } = endpoint();
    const source = createPixelsSource({
      base: '/',
      payloadFor: () => ({ unavailable: "this story's state cannot be sent to a capture" }),
      fetch,
      ...revisions(),
    });
    const slot = document.createElement('div');
    const handle = source.attach(slot, request(50));
    expect(slot.textContent).toBe("Pixels unavailable: this story's state cannot be sent to a capture");
    expect(posts).toHaveLength(0);
    expect(shown(slot)).toBe(false);
    handle.detach();
  });

  it("reports the endpoint's answer as its status, asking again on subscribe", async () => {
    const answers = [{ available: false, reason: 'install playwright' }, { available: true }];
    const fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => answers.shift() }) as unknown as Response);
    const source = createPixelsSource({ base: '/base/', payloadFor, fetch, ...revisions() });
    const changed = vi.fn();
    const off = source.subscribe(changed);
    await vi.waitFor(() => expect(source.status()).toBe('install playwright'));
    off();
    source.subscribe(changed);
    await vi.waitFor(() => expect(source.status()).toBe(true));
    expect(fetch).toHaveBeenCalledWith('/base/__forge/capture', expect.anything());
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it('says the server takes no captures where nothing answers at the endpoint, as in a built workshop', async () => {
    const fetch = vi.fn(async () => ({ ok: false, status: 404, json: async () => Promise.reject(new SyntaxError('not JSON')) }) as unknown as Response);
    const source = createPixelsSource({ base: '/', payloadFor, fetch, ...revisions() });
    source.subscribe(() => {});
    await vi.waitFor(() => expect(source.status()).toBe('this server takes no captures'));
  });

  describe('keeps a finished capture only while it is its side’s newest request and the side is held', () => {
    const from = (got: LensCapture | { reason: string }) => ((got as LensCapture).bitmap as unknown as Bitmap).from;

    it('hands an older capture that finishes last to its caller without replacing the newer one', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      hosts();
      const { fetch, posts } = endpoint();
      const source = createPixelsSource({ base: '/', payloadFor, fetch, ...revisions() });
      const older = source.capture!(request(50));
      await settle();
      const newer = source.capture!(request(150));
      await settle();
      posts[1]!.answer();
      expect(from(await newer)).toBe('png story-of-trial-b #2');
      posts[0]!.answer();
      expect(from(await older)).toBe('png story-of-trial-a #1');
      await vi.advanceTimersByTimeAsync(0);
      expect(closed).toEqual(['png story-of-trial-a #1']);
      // The newer side's shot still serves its payload, with no capture taken again.
      expect(from(await source.capture!(request(150)))).toBe('png story-of-trial-b #2');
      expect(posts).toHaveLength(2);
    });

    it('lets go of a capture that finishes after the last lens on its side detached', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      hosts();
      const { fetch, posts } = endpoint();
      const source = createPixelsSource({ base: '/', payloadFor, fetch, ...revisions() });
      const handle = source.attach(document.createElement('div'), request(50));
      await vi.advanceTimersByTimeAsync(0);
      posts[0]!.answer();
      await settle();
      handle.update(request(150));
      // A readout on the lens asks for its side while the lens is still up, and the lens closes before the answer.
      const reading = source.capture!(request(150));
      await settle();
      handle.detach();
      posts.at(-1)!.answer();
      await reading;
      await vi.advanceTimersByTimeAsync(0);
      expect(closed).toContain('png story-of-trial-b #2');
      source.capture!(request(150));
      await settle();
      expect(posts).toHaveLength(3);
    });
  });

  describe('keeps nothing for a side no lens is attached for, beyond its shot', () => {
    const start = () => {
      hosts();
      const { fetch, posts } = endpoint();
      const rev = revisions();
      return { posts, rev, source: createPixelsSource({ base: '/', payloadFor, fetch, ...rev }) };
    };

    it('once its capture is refused, or fails', async () => {
      const { posts, rev, source } = start();
      const refused = source.capture!(request(50));
      await settle();
      expect(rev.heard()).toBe(true);
      posts[0]!.refuse();
      expect(await refused).toEqual({ reason: expect.stringContaining('busy') });
      expect(rev.heard()).toBe(false);

      vi.stubGlobal('createImageBitmap', async () => Promise.reject(new Error('not an image')));
      const failed = source.capture!(request(50));
      await settle();
      posts[1]!.answer();
      await expect(failed).rejects.toThrow('not an image');
      expect(rev.heard()).toBe(false);
    });

    it('once the story is edited, which closes the shot, and drops a capture still being taken', async () => {
      vi.useFakeTimers();

      const { posts, rev, source } = start();
      const got = source.capture!(request(50));
      await settle();
      posts[0]!.answer();
      await got;
      expect(rev.heard()).toBe(true);
      rev.bump();
      await vi.advanceTimersByTimeAsync(0);
      expect(closed).toEqual(['png story-of-trial-a #1']);
      expect(rev.heard()).toBe(false);

      const late = source.capture!(request(50));
      await settle();
      rev.bump();
      posts[1]!.answer();
      expect(await late).toEqual({ reason: STORY_CHANGED });
      expect(closed).toEqual(['png story-of-trial-a #1', 'png story-of-trial-a #2']);
      expect(rev.heard()).toBe(false);
    });
  });

  it('paints a lens as soon as a capture-only request for its side lands, and shares one capture between them', async () => {
    vi.useFakeTimers();
    hosts();
    const { fetch, posts } = endpoint();
    const rev = revisions();
    const source = createPixelsSource({ base: '/', payloadFor, fetch, ...rev });
    const slot = document.createElement('div');
    const handle = source.attach(slot, request(50));
    // Asked while the lens's own capture is on its way: the same one answers both.
    const reading = source.capture!(request(50));
    await settle();
    expect(posts).toHaveLength(1);
    posts[0]!.answer();
    expect(await reading).toHaveProperty('bitmap');
    expect(shown(slot)).toBe(true);
    expect(closed).toEqual([]);

    // Asked while the lens still waits for the reticle to rest.
    rev.bump();
    expect(shown(slot)).toBe(false);
    void source.capture!(request(50));
    await settle();
    posts[1]!.answer();
    await settle();
    expect(shown(slot)).toBe(true);
    await vi.advanceTimersByTimeAsync(LENS_REST_MS * 2);
    expect(posts).toHaveLength(2);
    handle.detach();
  });

  it('does not ask again for a lens whose capture was refused', async () => {
    vi.useFakeTimers();
    hosts();
    const { fetch, posts } = endpoint();
    const source = createPixelsSource({ base: '/', payloadFor, fetch, ...revisions() });
    const handle = source.attach(document.createElement('div'), request(50));
    await settle();
    posts[0]!.refuse();
    await vi.advanceTimersByTimeAsync(LENS_REST_MS * 4);
    expect(posts).toHaveLength(1);
    handle.detach();
  });

  describe('closes each bitmap it lets go of, once, and none it still holds', () => {
    const from = (got: LensCapture | { reason: string }) => ((got as LensCapture).bitmap as unknown as Bitmap).from;
    const once = () => expect(new Set(closed).size).toBe(closed.length);

    it('on a capture that replaces its side, past the loose bound, and when a loose shot goes stale', async () => {
      vi.useFakeTimers();
      hosts();
      const { fetch, posts } = endpoint();
      const rev = revisions();
      const source = createPixelsSource({ base: '/', payloadFor, fetch, ...rev });
      const take = async (r: ReturnType<typeof request>) => {
        const got = source.capture!(r);
        await settle();
        posts.at(-1)!.answer();
        return got;
      };
      const first = await take(request(50));
      const second = await take(request(150));
      expect(from(first)).toBe('png story-of-trial-a #1');
      await vi.advanceTimersByTimeAsync(0);
      expect(closed).toEqual(['png story-of-trial-a #1']);
      // Served from the map, the held shot is handed out again and left open.
      expect(from(await source.capture!(request(150)))).toBe(from(second));
      expect(closed).toEqual(['png story-of-trial-a #1']);

      // An edit drops a shot no lens is attached for.
      rev.bump();
      await vi.advanceTimersByTimeAsync(0);
      expect(closed).toEqual(['png story-of-trial-a #1', 'png story-of-trial-b #2']);
      await take({ ...request(50), lensId: 'lens-1' });
      expect(closed).toEqual(['png story-of-trial-a #1', 'png story-of-trial-b #2']);

      for (let n = 2; n <= LOOSE_SHOTS + 1; n += 1) await take({ ...request(50), lensId: `lens-${n}` });
      await vi.advanceTimersByTimeAsync(0);
      // Past the bound, the longest unwritten side (lens-1's, #3) is the one closed.
      expect(closed).toEqual(['png story-of-trial-a #1', 'png story-of-trial-b #2', 'png story-of-trial-a #3']);
      once();
    });

    it("on a lens's newer capture, a story edit, and a detach, but not while another lens shows the side", async () => {
      vi.useFakeTimers();
      hosts();
      const { fetch, posts } = endpoint();
      const rev = revisions();
      const source = createPixelsSource({ base: '/', payloadFor, fetch, ...rev });
      const handle = source.attach(document.createElement('div'), request(50));
      await vi.advanceTimersByTimeAsync(0);
      posts[0]!.answer();
      await settle();
      handle.update(request(150));
      await vi.advanceTimersByTimeAsync(LENS_REST_MS);
      posts[1]!.answer();
      await settle();
      await vi.advanceTimersByTimeAsync(0);
      expect(closed).toEqual(['png story-of-trial-a #1']);

      // An edit closes the lens's shot and a loose one alike.
      const loose = source.capture!({ ...request(50), lensId: 'lens-9' });
      await settle();
      posts[2]!.answer();
      await loose;
      rev.bump();
      await vi.advanceTimersByTimeAsync(0);
      expect(closed).toEqual(['png story-of-trial-a #1', 'png story-of-trial-b #2', 'png story-of-trial-a #3']);

      await vi.advanceTimersByTimeAsync(LENS_REST_MS);
      posts[3]!.answer();
      await settle();
      // A second lens on the same side keeps the shot through the first one's detach; the last detach closes it.
      const twin = source.attach(document.createElement('div'), request(150));
      handle.detach();
      expect(closed).toHaveLength(3);
      twin.detach();
      await vi.advanceTimersByTimeAsync(0);
      expect(closed.at(-1)).toBe('png story-of-trial-b #4');
      once();
    });
  });
});
