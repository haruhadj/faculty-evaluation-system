import NProgress from "nprogress";

const REQUEST_START_DELAY = 100;
const MINIMUM_VISIBLE_DURATION = 320;
const COMPLETION_SETTLE_DELAY = 80;

let activeOperations = 0;
let navigationPending = false;
let isConfigured = false;
let visibleSince = 0;
let startTimer: ReturnType<typeof setTimeout> | null = null;
let completionTimer: ReturnType<typeof setTimeout> | null = null;

function configureProgress() {
  if (isConfigured || typeof window === "undefined") return;

  NProgress.configure({
    minimum: 0.08,
    easing: "ease",
    speed: 220,
    trickleSpeed: 180,
    showSpinner: false,
    barSelector: "[data-progress-bar]",
    template:
      '<div class="bar" data-progress-bar aria-hidden="true"><div class="peg"></div></div>',
  });
  isConfigured = true;
}

function clearStartTimer() {
  if (!startTimer) return;

  clearTimeout(startTimer);
  startTimer = null;
}

function clearCompletionTimer() {
  if (!completionTimer) return;

  clearTimeout(completionTimer);
  completionTimer = null;
}

function showProgress() {
  startTimer = null;
  if (activeOperations === 0 || NProgress.isStarted()) return;

  configureProgress();
  visibleSince = performance.now();
  NProgress.start();
}

function scheduleProgressStart(showImmediately: boolean) {
  clearCompletionTimer();
  if (NProgress.isStarted()) return;

  if (showImmediately) {
    clearStartTimer();
    showProgress();
    return;
  }

  if (!startTimer) {
    startTimer = setTimeout(showProgress, REQUEST_START_DELAY);
  }
}

function beginOperation(showImmediately = false) {
  if (typeof window === "undefined") return;

  activeOperations += 1;
  scheduleProgressStart(showImmediately);
}

function completeAfterContentPaint() {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (activeOperations === 0) NProgress.done();
    });
  });
}

function scheduleProgressCompletion() {
  clearStartTimer();
  if (!NProgress.isStarted()) return;

  const elapsed = performance.now() - visibleSince;
  const remainingVisibleTime = Math.max(0, MINIMUM_VISIBLE_DURATION - elapsed);
  const delay = Math.max(COMPLETION_SETTLE_DELAY, remainingVisibleTime);

  completionTimer = setTimeout(() => {
    completionTimer = null;
    completeAfterContentPaint();
  }, delay);
}

function finishOperation() {
  if (typeof window === "undefined" || activeOperations === 0) return;

  activeOperations -= 1;
  if (activeOperations === 0) scheduleProgressCompletion();
}

export const progress = {
  startNavigation() {
    if (navigationPending) return;

    navigationPending = true;
    beginOperation(true);
  },
  finishNavigation() {
    if (!navigationPending) return;

    navigationPending = false;
    finishOperation();
  },
  startRequest() {
    beginOperation();
  },
  finishRequest: finishOperation,
};
