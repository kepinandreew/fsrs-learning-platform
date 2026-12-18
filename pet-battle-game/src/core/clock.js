// Single source of truth for FSRS responseTimeMs (Locked Plan §4 Rule 1 & §6)
// Starts ONLY after entry animation finishes; pauses during audio TTS, modals, pause menu, or hidden tab.

export function createResponseClock(nowFn = () => performance.now()) {
  let started = false;
  let stopped = false;
  let activeStartMs = 0;
  let accumulatedActiveMs = 0;

  const pauseReasons = new Set();
  let pauseStartMs = 0;
  let accumulatedPauseMs = 0;

  let audioStartMs = 0;
  let accumulatedAudioMs = 0;
  let audioUsed = false;

  function start() {
    if (started) return;
    started = true;
    stopped = false;
    const t = nowFn();
    if (pauseReasons.size === 0) {
      activeStartMs = t;
    } else {
      pauseStartMs = t;
      if (pauseReasons.has('audio')) audioStartMs = t;
    }
  }

  function pause(reason = 'pause') {
    if (stopped) return;
    const t = nowFn();
    const wasRunning = started && pauseReasons.size === 0;
    const hadAudio = pauseReasons.has('audio');
    pauseReasons.add(reason);

    if (wasRunning) {
      accumulatedActiveMs += Math.max(0, t - activeStartMs);
      pauseStartMs = t;
    }
    if (reason === 'audio') {
      audioUsed = true;
      if (!hadAudio && started) audioStartMs = t;
    }
  }

  function resume(reason = 'pause') {
    if (stopped || !pauseReasons.has(reason)) return;
    const t = nowFn();
    if (reason === 'audio' && started) {
      accumulatedAudioMs += Math.max(0, t - audioStartMs);
    }
    pauseReasons.delete(reason);
    if (started && pauseReasons.size === 0) {
      accumulatedPauseMs += Math.max(0, t - pauseStartMs);
      activeStartMs = t;
    }
  }

  function elapsedMs() {
    if (!started) return 0;
    if (stopped || pauseReasons.size > 0) {
      return Math.round(accumulatedActiveMs);
    }
    return Math.round(accumulatedActiveMs + Math.max(0, nowFn() - activeStartMs));
  }

  function stop() {
    if (!started) return 0;
    if (!stopped) {
      const t = nowFn();
      if (pauseReasons.size === 0) {
        accumulatedActiveMs += Math.max(0, t - activeStartMs);
      } else {
        accumulatedPauseMs += Math.max(0, t - pauseStartMs);
        if (pauseReasons.has('audio')) {
          accumulatedAudioMs += Math.max(0, t - audioStartMs);
        }
      }
      pauseReasons.clear();
      stopped = true;
    }
    return Math.min(600_000, Math.max(0, Math.round(accumulatedActiveMs)));
  }

  return {
    start,
    pause,
    resume,
    stop,
    elapsedMs,
    isPaused: () => pauseReasons.size > 0,
    isRunning: () => started && !stopped && pauseReasons.size === 0,
    snapshot: () => ({
      responseTimeMs: elapsedMs(),
      usedAudio: audioUsed,
      audioDurationMs: Math.round(accumulatedAudioMs),
      pauseDurationMs: Math.round(accumulatedPauseMs),
    }),
  };
}
