const MUSIC_VOLUME_STORAGE_KEY = 'la-albuera-company-manager:music-volume';
const DEFAULT_VOLUME_PCT = 10;

export interface MusicPlayer {
  getVolumePct: () => number;
  setVolumePct: (pct: number) => void;
  isMuted: () => boolean;
  toggleMute: () => number;
  destroy: () => void;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_VOLUME_PCT;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function loadSavedVolumePct(): number {
  try {
    const raw = window.localStorage.getItem(MUSIC_VOLUME_STORAGE_KEY);
    if (raw === null) return DEFAULT_VOLUME_PCT;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clampPct(parsed) : DEFAULT_VOLUME_PCT;
  } catch {
    return DEFAULT_VOLUME_PCT;
  }
}

function saveVolumePct(pct: number): void {
  try {
    window.localStorage.setItem(MUSIC_VOLUME_STORAGE_KEY, String(pct));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

/**
 * Finds exact non-silent start/end timestamps in an AudioBuffer so MP3 encoder padding
 * and trailing silence are skipped for a seamless gapless loop.
 */
function findGaplessLoopBounds(buffer: AudioBuffer): { loopStart: number; loopEnd: number } {
  const sampleRate = buffer.sampleRate;
  const totalSamples = buffer.length;
  const channels = buffer.numberOfChannels;
  const threshold = 0.004; // ~ -48 dB

  let firstSample = 0;
  outerStart: for (let i = 0; i < totalSamples; i++) {
    for (let ch = 0; ch < channels; ch++) {
      if (Math.abs(buffer.getChannelData(ch)[i]) > threshold) {
        firstSample = i;
        break outerStart;
      }
    }
  }

  let lastSample = totalSamples - 1;
  outerEnd: for (let i = totalSamples - 1; i > firstSample; i--) {
    for (let ch = 0; ch < channels; ch++) {
      if (Math.abs(buffer.getChannelData(ch)[i]) > threshold) {
        lastSample = i;
        break outerEnd;
      }
    }
  }

  const loopStart = firstSample / sampleRate;
  const loopEnd = Math.max(loopStart + 0.5, lastSample / sampleRate);
  return { loopStart, loopEnd };
}

export function createMusicPlayer(src = '/audio/bg-music.mp3'): MusicPlayer {
  let volumePct = loadSavedVolumePct();
  let lastNonZeroPct = volumePct > 0 ? volumePct : DEFAULT_VOLUME_PCT;
  let destroyed = false;

  let audioCtx: AudioContext | null = null;
  let gainNode: GainNode | null = null;
  let decodedBuffer: AudioBuffer | null = null;
  let loopStart = 0;
  let loopEnd = 0;
  let sourceNode: AudioBufferSourceNode | null = null;
  let isLoading = false;
  let waitingForGesture = false;

  const removeUnlockListeners = (): void => {
    if (!waitingForGesture) return;
    waitingForGesture = false;
    window.removeEventListener('pointerdown', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
  };

  const ensureUnlockListeners = (): void => {
    if (waitingForGesture || destroyed) return;
    waitingForGesture = true;
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });
  };

  const ensureContext = (): AudioContext | null => {
    if (destroyed) return null;
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
      gainNode = audioCtx.createGain();
      gainNode.gain.value = volumePct / 100;
      gainNode.connect(audioCtx.destination);
    }
    return audioCtx;
  };

  const startSourceIfReady = (): void => {
    if (destroyed || volumePct <= 0 || !audioCtx || !gainNode || !decodedBuffer) return;
    if (sourceNode) return;
    if (audioCtx.state === 'suspended') {
      ensureUnlockListeners();
      return;
    }

    const srcNode = audioCtx.createBufferSource();
    srcNode.buffer = decodedBuffer;
    srcNode.loop = true;
    srcNode.loopStart = loopStart;
    srcNode.loopEnd = loopEnd;
    srcNode.connect(gainNode);
    srcNode.start(0, loopStart);
    sourceNode = srcNode;
    removeUnlockListeners();
  };

  const stopSource = (): void => {
    if (!sourceNode) return;
    try {
      sourceNode.stop();
      sourceNode.disconnect();
    } catch {
      // Ignore already stopped
    }
    sourceNode = null;
  };

  const loadAndStart = (): void => {
    if (destroyed || volumePct <= 0) return;
    const ctx = ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => startSourceIfReady())
        .catch(() => ensureUnlockListeners());
    }

    if (decodedBuffer) {
      startSourceIfReady();
      return;
    }
    if (isLoading) return;
    isLoading = true;

    fetch(src)
      .then((res) => res.arrayBuffer())
      .then((arr) => ctx.decodeAudioData(arr))
      .then((buf) => {
        if (destroyed) return;
        decodedBuffer = buf;
        const bounds = findGaplessLoopBounds(buf);
        loopStart = bounds.loopStart;
        loopEnd = bounds.loopEnd;
        startSourceIfReady();
      })
      .catch(() => {
        // Ignore fetch/decode errors
      })
      .finally(() => {
        isLoading = false;
      });
  };

  const onFirstGesture = (): void => {
    if (destroyed || volumePct <= 0) {
      removeUnlockListeners();
      return;
    }
    const ctx = ensureContext();
    if (!ctx) return;
    ctx
      .resume()
      .then(() => {
        if (decodedBuffer) {
          startSourceIfReady();
        } else {
          loadAndStart();
        }
      })
      .catch(() => {
        // Keep listener if still blocked
      });
  };

  const setVolumePct = (pct: number): void => {
    volumePct = clampPct(pct);
    if (volumePct > 0) {
      lastNonZeroPct = volumePct;
    }
    saveVolumePct(volumePct);

    if (gainNode && audioCtx) {
      gainNode.gain.setTargetAtTime(volumePct / 100, audioCtx.currentTime, 0.02);
    }

    if (volumePct <= 0) {
      stopSource();
      removeUnlockListeners();
    } else {
      loadAndStart();
    }
  };

  const toggleMute = (): number => {
    if (volumePct === 0) {
      setVolumePct(lastNonZeroPct > 0 ? lastNonZeroPct : DEFAULT_VOLUME_PCT);
    } else {
      setVolumePct(0);
    }
    return volumePct;
  };

  // Start loading and playing immediately (or unlock seamlessly on first user gesture)
  if (volumePct > 0) {
    loadAndStart();
  }

  return {
    getVolumePct: () => volumePct,
    setVolumePct,
    isMuted: () => volumePct === 0,
    toggleMute,
    destroy: () => {
      destroyed = true;
      removeUnlockListeners();
      stopSource();
      if (audioCtx) {
        void audioCtx.close();
        audioCtx = null;
      }
      gainNode = null;
      decodedBuffer = null;
    },
  };
}
