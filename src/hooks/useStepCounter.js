import { useEffect, useRef, useState, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { CapacitorPedometer } from '@capgo/capacitor-pedometer';

/**
 * Tunable constants for walking-pattern step detection.
 * Adjust these if counting is too sensitive or misses steps.
 */
export const STEP_DETECTOR_CONFIG = {
  GRAVITY_TAU_S: 0.8,        // Time constant (s) for gravity low-pass filter
  SMOOTH_TAU_S: 0.05,        // Time constant (s) for vertical acceleration smoothing
  MIN_PEAK_ACCEL: 1.2,       // Minimum m/s² along gravity axis to count as a step
  MAX_PEAK_ACCEL: 8.0,       // Maximum m/s² (peaks above this = shake, resets streak)
  REFRACTORY_MS: 400,        // Minimum ms between accepted steps (refractory period)
  MAX_STEP_INTERVAL_MS: 950, // Maximum ms between steps before walking rhythm resets
  MAX_ROTATION_DEG_S: 250,   // Max rotation rate (deg/s); higher = shake or flick
  ADAPTIVE_RATIO: 0.6,       // Peak must be >= 60% of recent avg accepted peak (post-streak)
  ADAPTIVE_WINDOW: 6,        // Number of recent accepted peaks averaged for adaptive threshold
  STREAK_REQUIRED: 5,        // Consecutive valid steps required before counting starts
};

const DEBUG_LOG_WINDOW_MS = 30_000;

/**
 * Pure walking-pattern step detector state machine.
 * Uses signed vertical acceleration (projected onto gravity) so each step produces one peak.
 */
export function createStepDetector(config = STEP_DETECTOR_CONFIG) {
  let gravity = null;
  let prevSmoothed = 0;
  let s0 = 0;
  let s1 = 0;
  let sampleCount = 0;
  let lastSampleTime = 0;

  let lastPeakTime = 0;
  let streak = 0;
  let streakConfirmed = false;
  let heldSteps = 0;
  let recentPeaks = [];
  let sessionSteps = 0;
  let lastReason = 'Waiting for walking rhythm';

  const resetStreak = (reason) => {
    streak = 0;
    streakConfirmed = false;
    heldSteps = 0;
    lastPeakTime = 0;
    recentPeaks = [];
    if (reason) lastReason = reason;
  };

  const resetAll = () => {
    gravity = null;
    prevSmoothed = 0;
    s0 = 0;
    s1 = 0;
    sampleCount = 0;
    lastSampleTime = 0;
    sessionSteps = 0;
    resetStreak('Detector reset');
  };

  const processSample = ({
    ax = 0,
    ay = 0,
    az = 0,
    hasGravity = true,
    intervalSec = null,
    rotAlpha = 0,
    rotBeta = 0,
    rotGamma = 0,
    timestamp = Date.now(),
  }) => {
    // Guard against duplicate timestamps (e.g. duplicate event dispatch)
    if (lastSampleTime > 0 && timestamp <= lastSampleTime) {
      return {
        stepsAdded: 0,
        accel: prevSmoothed,
        rotation: 0,
        streak,
        sessionSteps,
        peakEvent: null,
        reason: lastReason,
      };
    }

    const rawDtSec =
      typeof intervalSec === 'number' && Number.isFinite(intervalSec) && intervalSec > 0
        ? intervalSec
        : lastSampleTime > 0
          ? (timestamp - lastSampleTime) / 1000
          : 0.02;
    const dtSec = Math.min(0.25, Math.max(0.005, rawDtSec));
    lastSampleTime = timestamp;

    const x = Number(ax) || 0;
    const y = Number(ay) || 0;
    const z = Number(az) || 0;

    let verticalAccel = 0;

    if (hasGravity) {
      if (!gravity) {
        gravity = { x, y, z };
      } else {
        const gAlpha = config.GRAVITY_TAU_S / (config.GRAVITY_TAU_S + dtSec);
        gravity.x = gAlpha * gravity.x + (1 - gAlpha) * x;
        gravity.y = gAlpha * gravity.y + (1 - gAlpha) * y;
        gravity.z = gAlpha * gravity.z + (1 - gAlpha) * z;
      }

      const lx = x - gravity.x;
      const ly = y - gravity.y;
      const lz = z - gravity.z;
      const gMag = Math.sqrt(gravity.x * gravity.x + gravity.y * gravity.y + gravity.z * gravity.z);

      if (gMag > 0.1) {
        // Signed projection onto gravity direction -> 1 positive peak per step (not 2)
        verticalAccel = (lx * gravity.x + ly * gravity.y + lz * gravity.z) / gMag;
      } else {
        verticalAccel = lz;
      }
    } else {
      // Fallback when browser only provides linear acceleration without gravity
      verticalAccel = z;
    }

    const sAlpha = dtSec / (config.SMOOTH_TAU_S + dtSec);
    const smoothed = sAlpha * verticalAccel + (1 - sAlpha) * prevSmoothed;
    prevSmoothed = smoothed;

    const ra = Number(rotAlpha) || 0;
    const rb = Number(rotBeta) || 0;
    const rg = Number(rotGamma) || 0;
    const rotation = Math.sqrt(ra * ra + rb * rb + rg * rg);

    // Reject high rotation (shaking or flicking the phone)
    if (rotation > config.MAX_ROTATION_DEG_S) {
      resetStreak(`High rotation (${Math.round(rotation)} deg/s)`);
      s0 = s1;
      s1 = smoothed;
      sampleCount += 1;
      return {
        stepsAdded: 0,
        accel: smoothed,
        rotation,
        streak,
        sessionSteps,
        peakEvent: 'rejected',
        reason: lastReason,
      };
    }

    if (lastPeakTime > 0 && timestamp - lastPeakTime > config.MAX_STEP_INTERVAL_MS) {
      resetStreak('Walking rhythm paused');
    }

    let stepsAdded = 0;
    let peakEvent = null;
    sampleCount += 1;

    if (sampleCount >= 3) {
      const s2 = smoothed;
      const isLocalPeak = s1 > s0 && s1 >= s2;

      if (isLocalPeak) {
        if (s1 > config.MAX_PEAK_ACCEL) {
          peakEvent = 'rejected';
          resetStreak(`Too strong / shake (${s1.toFixed(2)} m/s²)`);
        } else if (s1 >= config.MIN_PEAK_ACCEL) {
          const dt = lastPeakTime > 0 ? timestamp - lastPeakTime : null;

          if (dt !== null && dt < config.REFRACTORY_MS) {
            peakEvent = 'rejected';
            lastReason = `Refractory (${dt} ms < ${config.REFRACTORY_MS} ms)`;
          } else {
            const avgPeak =
              recentPeaks.length > 0
                ? recentPeaks.reduce((a, b) => a + b, 0) / recentPeaks.length
                : 0;
            const adaptiveMin =
              streakConfirmed && avgPeak > 0
                ? Math.max(config.MIN_PEAK_ACCEL, avgPeak * config.ADAPTIVE_RATIO)
                : config.MIN_PEAK_ACCEL;

            if (s1 < adaptiveMin) {
              peakEvent = 'rejected';
              lastReason = `Below adaptive threshold (${s1.toFixed(2)} < ${adaptiveMin.toFixed(2)})`;
            } else {
              // Valid step peak
              streak += 1;
              lastPeakTime = timestamp;
              recentPeaks.push(s1);
              if (recentPeaks.length > config.ADAPTIVE_WINDOW) {
                recentPeaks.shift();
              }

              peakEvent = 'accepted';
              if (!streakConfirmed) {
                heldSteps += 1;
                if (streak >= config.STREAK_REQUIRED) {
                  streakConfirmed = true;
                  // Credit 1 step now; remaining heldSteps drip 1 at a time on subsequent samples
                  stepsAdded = 1;
                  heldSteps -= 1;
                  sessionSteps += 1;
                  lastReason = `Streak confirmed (${streak}/${config.STREAK_REQUIRED})`;
                } else {
                  lastReason = `Holding streak (${streak}/${config.STREAK_REQUIRED})`;
                }
              } else {
                stepsAdded = 1;
                sessionSteps += 1;
                lastReason = `Accepted peak (${s1.toFixed(2)} m/s²)`;
              }
            }
          }
        }
      }
    }

    // Drip held steps one at a time after streak is confirmed (never credit 5 at once)
    if (stepsAdded === 0 && streakConfirmed && heldSteps > 0) {
      stepsAdded = 1;
      heldSteps -= 1;
      sessionSteps += 1;
    }

    s0 = s1;
    s1 = smoothed;

    return {
      stepsAdded,
      accel: smoothed,
      rotation,
      streak,
      sessionSteps,
      peakEvent,
      reason: lastReason,
    };
  };

  return { processSample, resetAll };
}

function getInitialSensorStatus() {
  if (typeof window === 'undefined') return 'unsupported';
  if (Capacitor.isNativePlatform()) return 'prompt';
  if (!('DeviceMotionEvent' in window)) {
    return 'unsupported';
  }
  if (typeof window.DeviceMotionEvent.requestPermission === 'function') {
    return 'prompt';
  }
  return 'active';
}

export function useStepCounter({ enabled = true, onStep, debugEnabled = false }) {
  const [status, setStatus] = useState(getInitialSensorStatus);
  const [sourceMode, setSourceMode] = useState(() =>
    typeof window !== 'undefined' && Capacitor.isNativePlatform() ? 'native' : 'web'
  );
  const [manuallyPaused, setManuallyPaused] = useState(false);
  const [debugData, setDebugData] = useState({
    accel: 0,
    rotation: 0,
    streak: 0,
    sessionSteps: 0,
    reason: 'Idle',
  });

  const onStepRef = useRef(onStep);
  const debugEnabledRef = useRef(debugEnabled);
  const detectorRef = useRef(null);
  const lastDebugUpdateRef = useRef(0);
  const logBufferRef = useRef([]);
  const prevNativeStepsRef = useRef(0);

  useEffect(() => {
    onStepRef.current = onStep;
  }, [onStep]);

  useEffect(() => {
    debugEnabledRef.current = debugEnabled;
  }, [debugEnabled]);

  useEffect(() => {
    if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return undefined;
    let active = true;
    (async () => {
      try {
        const avail = await CapacitorPedometer.isAvailable();
        if (!active) return;
        if (!avail?.stepCounting) {
          setSourceMode('web');
          setStatus('DeviceMotionEvent' in window ? 'active' : 'unsupported');
          return;
        }
        setSourceMode('native');
        const perm = await CapacitorPedometer.checkPermissions();
        if (!active) return;
        if (perm?.activityRecognition === 'granted') {
          setStatus('active');
        } else if (perm?.activityRecognition === 'denied') {
          setStatus('denied');
        } else {
          setStatus('prompt');
        }
      } catch {
        if (!active) return;
        setSourceMode('web');
        setStatus('DeviceMotionEvent' in window ? 'active' : 'unsupported');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const requestPermission = useCallback(async () => {
    if (typeof window === 'undefined') {
      setStatus('unsupported');
      return false;
    }
    if (Capacitor.isNativePlatform() && sourceMode === 'native') {
      try {
        const res = await CapacitorPedometer.requestPermissions();
        if (res?.activityRecognition === 'granted') {
          setStatus('active');
          return true;
        }
        setStatus('denied');
        return false;
      } catch {
        setStatus('denied');
        return false;
      }
    }
    if (!('DeviceMotionEvent' in window)) {
      setStatus('unsupported');
      return false;
    }
    if (typeof window.DeviceMotionEvent.requestPermission !== 'function') {
      setStatus('active');
      return true;
    }
    try {
      const result = await window.DeviceMotionEvent.requestPermission();
      if (result === 'granted') {
        setStatus('active');
        return true;
      }
      setStatus('denied');
      return false;
    } catch {
      setStatus('denied');
      return false;
    }
  }, [sourceMode]);

  const isListening = Boolean(enabled && !manuallyPaused && status === 'active');

  useEffect(() => {
    if (!isListening) return undefined;

    if (Capacitor.isNativePlatform() && sourceMode === 'native') {
      let handle = null;
      let cancelled = false;
      prevNativeStepsRef.current = 0;

      (async () => {
        try {
          handle = await CapacitorPedometer.addListener('measurement', (evt) => {
            if (cancelled) return;
            const total = Number(evt?.numberOfSteps || 0);
            if (!Number.isFinite(total) || total <= prevNativeStepsRef.current) return;
            const delta = total - prevNativeStepsRef.current;
            prevNativeStepsRef.current = total;
            onStepRef.current?.(delta);
            if (debugEnabledRef.current) {
              const now = Date.now();
              const cutoff = now - DEBUG_LOG_WINDOW_MS;
              const nextLog = logBufferRef.current.filter((e) => e.ts >= cutoff);
              nextLog.push({
                ts: now,
                iso: new Date(now).toISOString(),
                accel: 0,
                rotation: 0,
                streak: total,
                peakEvent: 'accepted',
                reason: `Native pedometer (+${delta}, total=${total})`,
              });
              logBufferRef.current = nextLog;
              setDebugData({
                accel: 0,
                rotation: 0,
                streak: total,
                sessionSteps: total,
                reason: `Native pedometer (+${delta})`,
              });
            }
          });
          if (!cancelled) {
            await CapacitorPedometer.startMeasurementUpdates();
          }
        } catch {
          if (!cancelled) {
            setSourceMode('web');
          }
        }
      })();

      return () => {
        cancelled = true;
        handle?.remove?.().catch(() => {});
        CapacitorPedometer.stopMeasurementUpdates().catch(() => {});
      };
    }

    if (!detectorRef.current) {
      detectorRef.current = createStepDetector(STEP_DETECTOR_CONFIG);
    } else {
      detectorRef.current.resetAll();
    }

    let listenerAttached = false;

    const handleMotion = (event) => {
      const hasGravity = Boolean(event.accelerationIncludingGravity);
      const acc = event.accelerationIncludingGravity || event.acceleration;
      if (!acc) return;

      const now = Date.now();
      const rot = event.rotationRate || {};
      const intervalSec =
        typeof event.interval === 'number' && event.interval > 0
          ? event.interval > 1
            ? event.interval / 1000
            : event.interval
          : null;

      const res = detectorRef.current.processSample({
        ax: acc.x,
        ay: acc.y,
        az: acc.z,
        hasGravity,
        intervalSec,
        rotAlpha: rot.alpha,
        rotBeta: rot.beta,
        rotGamma: rot.gamma,
        timestamp: now,
      });

      if (res.stepsAdded > 0) {
        onStepRef.current?.(res.stepsAdded);
      }

      if (debugEnabledRef.current) {
        const shouldRecord = res.peakEvent !== null || now - lastDebugUpdateRef.current >= 150;
        if (shouldRecord) {
          const cutoff = now - DEBUG_LOG_WINDOW_MS;
          const nextLog = logBufferRef.current.filter((entry) => entry.ts >= cutoff);
          nextLog.push({
            ts: now,
            iso: new Date(now).toISOString(),
            accel: res.accel,
            rotation: res.rotation,
            streak: res.streak,
            peakEvent: res.peakEvent,
            reason: res.reason,
          });
          logBufferRef.current = nextLog;
        }

        if (res.stepsAdded > 0 || now - lastDebugUpdateRef.current >= 150) {
          lastDebugUpdateRef.current = now;
          setDebugData({
            accel: res.accel,
            rotation: res.rotation,
            streak: res.streak,
            sessionSteps: res.sessionSteps,
            reason: res.reason,
          });
        }
      }
    };

    const attach = () => {
      if (!listenerAttached && document.visibilityState !== 'hidden') {
        window.addEventListener('devicemotion', handleMotion);
        listenerAttached = true;
      }
    };

    const detach = () => {
      if (listenerAttached) {
        window.removeEventListener('devicemotion', handleMotion);
        listenerAttached = false;
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        detach();
        detectorRef.current?.resetAll();
      } else {
        attach();
      }
    };

    attach();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      detach();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isListening, sourceMode]);

  const getDebugLogText = useCallback(() => {
    const cutoff = Date.now() - DEBUG_LOG_WINDOW_MS;
    const recent = logBufferRef.current.filter((entry) => entry.ts >= cutoff);
    if (recent.length === 0) return 'No step detector events in the last 30 seconds.';
    return recent
      .map((e) => {
        const tag = e.peakEvent ? e.peakEvent.toUpperCase() : 'SAMPLE';
        return `[${e.iso}] ${tag} | accel=${e.accel.toFixed(2)} m/s² | rot=${Math.round(e.rotation)} deg/s | streak=${e.streak} | ${e.reason}`;
      })
      .join('\n');
  }, []);

  return {
    status,
    isListening,
    requestPermission,
    start: () => setManuallyPaused(false),
    stop: () => setManuallyPaused(true),
    debugData,
    getDebugLogText,
  };
}
