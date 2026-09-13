import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nProgress = vi.hoisted(() => ({
  configure: vi.fn(),
  done: vi.fn(),
  isStarted: vi.fn(),
  start: vi.fn(),
}));

vi.mock("nprogress", () => ({ default: nProgress }));

describe("progress lifecycle", () => {
  let isStarted = false;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("window", {});
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      setTimeout(() => callback(performance.now()), 0)
    );
    vi.resetModules();
    isStarted = false;
    nProgress.configure.mockReset();
    nProgress.done.mockReset().mockImplementation(() => {
      isStarted = false;
    });
    nProgress.start.mockReset().mockImplementation(() => {
      isStarted = true;
    });
    nProgress.isStarted.mockReset().mockImplementation(() => isStarted);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("does not flash for a request that finishes before the start delay", async () => {
    const { progress } = await import("./progress");

    progress.startRequest();
    await vi.advanceTimersByTimeAsync(99);
    progress.finishRequest();
    await vi.runAllTimersAsync();

    expect(nProgress.start).not.toHaveBeenCalled();
    expect(nProgress.done).not.toHaveBeenCalled();
  });

  it("finishes after the minimum duration and subsequent content paint", async () => {
    const { progress } = await import("./progress");

    progress.startRequest();
    await vi.advanceTimersByTimeAsync(100);
    progress.finishRequest();
    await vi.advanceTimersByTimeAsync(319);

    expect(nProgress.start).toHaveBeenCalledOnce();
    expect(nProgress.done).not.toHaveBeenCalled();

    await vi.runAllTimersAsync();

    expect(nProgress.done).toHaveBeenCalledOnce();
  });

  it("keeps one progress run across closely chained requests", async () => {
    const { progress } = await import("./progress");

    progress.startRequest();
    await vi.advanceTimersByTimeAsync(100);
    progress.finishRequest();
    await vi.advanceTimersByTimeAsync(50);
    progress.startRequest();
    progress.finishRequest();
    await vi.runAllTimersAsync();

    expect(nProgress.start).toHaveBeenCalledOnce();
    expect(nProgress.done).toHaveBeenCalledOnce();
  });
});
