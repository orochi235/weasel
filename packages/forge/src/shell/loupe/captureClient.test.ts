import { expect, it, vi } from 'vitest';
import { createCaptureClient, NO_ENDPOINT, POLL_DEADLINE_MS, TAKE_DEADLINE_MS } from './captureClient';
import { payload } from './pixels.fixture';

const answering = (status: number, body: string) =>
  (async () => new Response(body, { status, headers: { 'Content-Type': 'text/html' } })) as typeof fetch;

it('answers a refusal, and says captures are unavailable, for a 503 whose body is not JSON', async () => {
  const client = createCaptureClient('/', answering(503, '<h1>Service Unavailable</h1>'));
  await expect(client.take(payload('s'))).resolves.toEqual({ refused: 'captures are unavailable' });
  expect(client.status()).toBe('captures are unavailable');
});

it("takes a 503's reason as its status", async () => {
  const client = createCaptureClient('/', answering(503, JSON.stringify({ reason: 'install playwright' })));
  await expect(client.take(payload('s'))).resolves.toEqual({ refused: 'install playwright' });
  expect(client.status()).toBe('install playwright');
});

it('says captures are unavailable where a 503 or a status answer gives a reason that is not text', async () => {
  const refused = createCaptureClient('/', answering(503, JSON.stringify({ reason: { code: 'unavailable' } })));
  await expect(refused.take(payload('s'))).resolves.toEqual({ refused: 'captures are unavailable' });
  expect(refused.status()).toBe('captures are unavailable');
  const polled = createCaptureClient('/', answering(200, JSON.stringify({ available: false, reason: 42 })));
  polled.poll();
  await vi.waitFor(() => expect(polled.status()).toBe('captures are unavailable'));
});

it('gives up on a status ask with no answer by its deadline, so a later poll can ask again', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  let asks = 0;
  const send = (() => {
    asks += 1;
    return asks === 1 ? new Promise<Response>(() => {}) : Promise.resolve(new Response(JSON.stringify({ available: true })));
  }) as typeof fetch;
  const client = createCaptureClient('/', send);
  client.poll();
  client.poll();
  expect(asks).toBe(1);
  await vi.advanceTimersByTimeAsync(POLL_DEADLINE_MS);
  expect(client.status()).toBe(`${NO_ENDPOINT}: no answer within ${POLL_DEADLINE_MS / 1000} s`);
  client.poll();
  expect(asks).toBe(2);
  await vi.waitFor(() => expect(client.status()).toBe(true));
  vi.useRealTimers();
});

it('fails a capture with no whole answer by its deadline, saying nothing of its status, and closes one decoded later', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const close = vi.fn();
  vi.stubGlobal('createImageBitmap', async () => ({ close }) as unknown as ImageBitmap);
  let finish: (body: Blob) => void = () => {};
  const never = new Promise<never>(() => {});
  const sends: Record<string, () => Promise<unknown>> = {
    'no answer, the signal ignored': () => never,
    'a refusal whose body stalls': async () => ({ ok: false, status: 503, json: () => never }),
    'an image whose body stalls': async () => ({ ok: true, status: 200, blob: () => new Promise<Blob>((resolve) => (finish = resolve)) }),
  };
  for (const [name, send] of Object.entries(sends)) {
    const client = createCaptureClient('/', send as typeof fetch);
    const status = client.status();
    const failed = expect(client.take(payload('s')), name).rejects.toThrow(`no answer within ${TAKE_DEADLINE_MS / 1000} s`);
    await vi.advanceTimersByTimeAsync(TAKE_DEADLINE_MS);
    await failed;
    expect(client.status(), name).toBe(status);
  }
  expect(close).not.toHaveBeenCalled();
  finish(new Blob(['png']));
  await vi.advanceTimersByTimeAsync(0);
  expect(close).toHaveBeenCalledTimes(1);
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('reports itself available again once a capture after a 503 succeeds', async () => {
  vi.stubGlobal('createImageBitmap', async () => ({}) as ImageBitmap);
  let down = true;
  const send = (async () =>
    down ? new Response(JSON.stringify({ reason: 'restarting' }), { status: 503 }) : new Response(new Blob(['png']))) as typeof fetch;
  const client = createCaptureClient('/', send);
  await client.take(payload('s'));
  expect(client.status()).toBe('restarting');
  down = false;
  await expect(client.take(payload('s'))).resolves.not.toBeNull();
  expect(client.status()).toBe(true);
  vi.unstubAllGlobals();
});

it('rejects a capture refused as busy and still reports itself available', async () => {
  const client = createCaptureClient('/', answering(429, JSON.stringify({ error: 'capture queue is full' })));
  await expect(client.take(payload('s'))).rejects.toThrow('capture queue is full');
  expect(client.status()).not.toBe('capture queue is full');
});

it('keeps a capture that succeeded over the answer to a poll asked before it', async () => {
  vi.stubGlobal('createImageBitmap', async () => ({}) as ImageBitmap);
  let polls = 0;
  let answerPoll: (res: Response) => void = () => {};
  const send = ((_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') return Promise.resolve(new Response(new Blob(['png'])));
    polls += 1;
    return new Promise<Response>((resolve) => {
      answerPoll = resolve;
    });
  }) as typeof fetch;
  const client = createCaptureClient('/', send);
  client.poll();
  await expect(client.take(payload('s'))).resolves.not.toBeNull();
  expect(client.status()).toBe(true);
  answerPoll(new Response(JSON.stringify({ available: false, reason: 'still starting' })));
  // A second poll goes out only once the first has answered.
  await vi.waitFor(() => {
    client.poll();
    expect(polls).toBe(2);
  });
  expect(client.status()).toBe(true);
  vi.unstubAllGlobals();
});

it('answers each refusal with its own reason, even one older than the last answer', async () => {
  vi.stubGlobal('createImageBitmap', async () => ({}) as ImageBitmap);
  let refuseFirst: (res: Response) => void = () => {};
  let n = 0;
  const send = ((_url: string, init?: RequestInit) => {
    if (init?.method !== 'POST') return new Promise<Response>(() => {});
    n += 1;
    if (n === 1) return new Promise<Response>((resolve) => (refuseFirst = resolve));
    return Promise.resolve(new Response(new Blob(['png'])));
  }) as typeof fetch;
  const client = createCaptureClient('/', send);
  const first = client.take(payload('a'));
  await expect(client.take(payload('b'))).resolves.not.toHaveProperty('refused');
  refuseFirst(new Response(JSON.stringify({ reason: 'busy' }), { status: 503 }));
  await expect(first).resolves.toEqual({ refused: 'busy' });
  // The status stays the later answer's.
  expect(client.status()).toBe(true);
  vi.unstubAllGlobals();
});
