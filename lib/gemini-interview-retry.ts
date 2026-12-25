import { setTimeout as delay } from "node:timers/promises";

export type RetryDelay = (milliseconds: number, signal: AbortSignal) => Promise<void>;
const wait: RetryDelay = async (milliseconds, signal) => { await delay(milliseconds, undefined, { signal }); };

// Three attempts at most. The caller's signal bounds both requests and delays.
export async function retryGeminiInterview503<T>(
  operation: () => Promise<T>, signal: AbortSignal, sleep: RetryDelay = wait,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    try { return await operation(); }
    catch (error) {
      const status = (error as { status?: number } | null)?.status;
      if (status !== 503 || attempt >= 2 || signal.aborted) throw error;
      await sleep(500 * 2 ** attempt, signal);
    }
  }
}
