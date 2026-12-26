import { messageOf } from '../../messageOf';
import type { LensSourceStatus } from '@weasel-js/labkit/loupe';
import { after, createEmitter } from '@weasel-js/registry';
import { CAPTURE_PATH, type CapturePayload, LONGEST_CAPTURE_MS } from '../../vite/capture/payload';

export const CHECKING = 'checking for a capture browser';
const UNAVAILABLE = 'captures are unavailable';
/** A built workshop, served without the dev server, has no endpoint to ask. */
export const NO_ENDPOINT = 'this server takes no captures';
/** How long a status ask waits for its whole answer before it gives up and frees the way for the next. */
export const POLL_DEADLINE_MS = 10_000;
/** How long a capture waits for its whole answer: as long as a working endpoint can take, and a status ask's allowance
 *  for the transport. */
export const TAKE_DEADLINE_MS = LONGEST_CAPTURE_MS + POLL_DEADLINE_MS;

/**
 * Runs a whole exchange, sending and reading the answer's body, failing once `limit` ms pass. Raced as well as
 * aborted, so a stalled body or a `send` that ignores the signal still ends.
 */
async function within<T>(limit: number, exchange: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const deadline = new AbortController();
  let cancel = () => {};
  const expired = new Promise<never>((_, reject) => {
    cancel = after(limit, () => {
      // Rejected before the abort, which can reject the exchange with an error of its own.
      reject(new Error(`no answer within ${limit / 1000} s`));
      deadline.abort();
    });
  });
  try {
    return await Promise.race([expired, exchange(deadline.signal)]);
  } finally {
    cancel();
  }
}

/** The dev server's capture endpoint as a Pixels source talks to it. */
export interface CaptureClient {
  /** `true`, or why no capture can be taken, as the endpoint last said. */
  status(): LensSourceStatus;
  /** Also asks the endpoint again. */
  subscribe(listener: () => void): () => void;
  /** Asks the endpoint whether it can take captures, unless an ask is already out. */
  poll(): void;
  /** A capture of `payload`, or why the endpoint refused this one; throws on any other failure, no answer in
   *  `TAKE_DEADLINE_MS` included. A refusal also sets `status`, unless a later request has answered already. */
  take(payload: CapturePayload): Promise<ImageBitmap | { refused: string }>;
}

/** What the endpoint's JSON body says, each field kept only where it has the type the endpoint sends. */
interface Answer {
  available: boolean;
  reason: string | undefined;
  error: string | undefined;
}

const text = (value: unknown) => (typeof value === 'string' ? value : undefined);

function answerOf(body: unknown): Answer {
  const fields = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  return { available: fields.available === true, reason: text(fields.reason), error: text(fields.error) };
}

/** An error answer's body, or nothing where a proxy or a restarting server answered with something other than JSON. */
const errorBody = (res: Response): Promise<Answer> => res.json().then(answerOf, () => answerOf(null));

export function createCaptureClient(base: string, send: typeof fetch): CaptureClient {
  const url = `${base}${CAPTURE_PATH}`;
  const listeners = createEmitter();
  let status: LensSourceStatus = CHECKING;
  let polling: Promise<void> | null = null;
  // Requests are numbered as they go out: an answer to one older than the last answered says nothing new.
  let asked = 0;
  let answered = 0;
  /** Sets the status from the answer to request `at`, unless a later request has answered already. */
  const answer = (at: number, next: LensSourceStatus) => {
    if (at < answered) return;
    answered = at;
    if (next === status) return;
    status = next;
    listeners.emit();
  };
  const ask = async (signal: AbortSignal): Promise<LensSourceStatus> => {
    const res = await send(url, { signal });
    if (!res.ok) return NO_ENDPOINT;
    const body = answerOf(await res.json());
    return body.available ? true : (body.reason ?? UNAVAILABLE);
  };
  /** The capture, or why the endpoint cannot take one. */
  const shoot = async (payload: CapturePayload, signal: AbortSignal): Promise<ImageBitmap | { refused: string }> => {
    const body = JSON.stringify(payload);
    const res = await send(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal });
    if (res.status === 503) return { refused: (await errorBody(res)).reason ?? UNAVAILABLE };
    if (!res.ok) throw new Error((await errorBody(res)).error ?? `capture failed: ${res.status}`);
    const bitmap = await createImageBitmap(await res.blob());
    // Decoded past the deadline, it has no one to go to.
    if (signal.aborted) bitmap.close();
    return bitmap;
  };
  const poll = () => {
    polling ??= (async () => {
      const at = ++asked;
      try {
        answer(at, await within(POLL_DEADLINE_MS, ask));
      } catch (err) {
        answer(at, `${NO_ENDPOINT}: ${messageOf(err)}`);
      } finally {
        polling = null;
      }
    })();
  };
  return {
    status: () => status,
    subscribe(listener) {
      const off = listeners.subscribe(listener);
      poll();
      return off;
    },
    poll,
    async take(payload) {
      const at = ++asked;
      const got = await within(TAKE_DEADLINE_MS, (signal) => shoot(payload, signal));
      if ('refused' in got) {
        answer(at, got.refused);
        return got;
      }
      answer(at, true);
      return got;
    },
  };
}
