import { useEffect, useRef, useState, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { CapacitorPedometer } from '@capgo/capacitor-pedometer';

/**
 * Tunable constants for hysteresis walking-pattern step detection.
 * Adjust these if counting is too sensitive or misses steps.
 */
export const STEP_DETECTOR_CONFIG = {
  GRAVITY_TAU_MS: 1500,      // Time constant (ms) for gravity low-pass filter
  SMOOTH_TAU_MS: 80,         // Time constant (ms) for vertical acceleration smoothing
  HIGH_THRESHOLD: 1.5,       // Smoothed signal (m/s²) must rise above HIGH while armed
  LOW_THRESHOLD: 0.8,        // Smoothed signal (m/s²) must fall below LOW to re-arm
  MAX_PEAK_ACCEL: 8.0,       // Peaks above this (m/s²) = shake, resets streak
  MIN_STEP_INTERVAL_MS: 350, // Minimum ms between consecutive steps
  MAX_STEP_INTERVAL_MS: 950, // Maximum ms between steps before walking rhythm resets
  MAX_ROTATION_DEG_S: 250,   // Max rotation rate (deg/s); higher = shake or flick
  STREAK_REQUIRED: 3,        // Consecutive valid steps required before counting starts
};

const DEBUG_LOG_WINDOW_MS = 30_000;

/**
 * Pure hysteresis walking-pattern step detector.
 * Projects linear acceleration onto gravity (signed vertical component) and uses
 * HIGH/LOW hysteresis thresholds so multiple ripples per step count as 1 step.
 */
export function createStepDetector(config = STEP_DETECTOR_CONFIG) {
  let gravity = null;
  let prevSmoothed = 0;
  let lastSampleTime = 0;

  let armed = true;
  let lastStepTime = 0;
  let streak = 0;
  let streakConfirmed = false;
  let heldSteps = 0;
  let sessionSteps = 0;
  let lastReason = 'Waiting for walking rhythm';

  const resetStreak = (reason) => {
    streak = 0;
    streakConfirmed = false;
    heldSteps = 0;
    lastStepTime = 0;
    if (reason) lastReason = reason;
  };

  const resetAll = () => {
    gravity = null;
    prevSmoothed = 0;
    lastSampleTime = 0;
    armed = true;
    sessionSteps = 0;
    resetStreak('Detector reset');
  };

  const processSample = ({
    ax = 0,
    ay = 0,
    az = 0,
    hasGravity = true,
    intervalMs = null,
    rotAlpha = 0,
    rotBeta = 0,
    rotGamma = 0,
    timestamp = Date.now(),
  }) => {
    // Guard against duplicate timestamps
    if (lastSampleTime > 0 && timestamp <= lastSampleTime) {
      return {
        stepsAdded: 0,
        accel: prevSmoothed,
        rotation: 0,
        armed,
        streak,
        sessionSteps,
        stepEvent: null,
        reason: lastReason,
      };
    }

    const rawDtMs =
      typeof intervalMs === 'number' && Number.isFinite(intervalMs) && intervalMs > 0
        ? intervalMs
        : lastSampleTime > 0
          ? timestamp - lastSampleTime
          : 20;
    const dtMs = Math.min(250, Math.max(5, rawDtMs));
    lastSampleTime = timestamp;

    const x = Number(ax) || 0;
    const y = Number(ay) || 0;
    const z = Number(az) || 0;

    let verticalAccel = 0;

    if (hasGravity) {
      if (!gravity) {
        gravity = { x, y, z };
      } else {
        const gAlpha = config.GRAVITY_TAU_MS / (config.GRAVITY_TAU_MS + dtMs);
        gravity.x = gAlpha * gravity.x + (1 - gAlpha) * x;
        gravity.y = gAlpha * gravity.y + (1 - gAlpha) * y;
        gravity.z = gAlpha * gravity.z + (1 - gAlpha) * z;
      }

      const lx = x - gravity.x;
      const ly = y - gravity.y;
      const lz = z - gravity.z;
      const gMag = Math.sqrt(gravity.x * gravity.x + gravity.y * gravity.y + gravity.z * gravity.z);

      if (gMag > 0.1) {
        // Signed vertical component projected onto the gravity vector
        verticalAccel = (lx * gravity.x + ly * gravity.y + lz * gravity.z) / gMag;
      } else {
        verticalAccel = lz;
      }
    } else {
      verticalAccel = Math.sqrt(x * x + y * y + z * z);
    }

    const sAlpha = dtMs / (config.SMOOTH_TAU_MS + dtMs);
    const smoothed = sAlpha * verticalAccel + (1 - sAlpha) * prevSmoothed;
    prevSmoothed = smoothed;

    const ra = Number(rotAlpha) || 0;
    const rb = Number(rotBeta) || 0;
    const rg = Number(rotGamma) || 0;
    const rotation = Math.sqrt(ra * ra + rb * rb + rg * rg);

    // Reject high rotation (shaking or flicking the phone)
    if (rotation > config.MAX_ROTATION_DEG_S) {
      armed = false;
      resetStreak(`Rejected: high rotation (${Math.round(rotation)} deg/s)`);
      return {
        stepsAdded: 0,
        accel: smoothed,
        rotation,
        armed,
        streak,
        sessionSteps,
        stepEvent: 'rejected',
        reason: lastReason,
      };
    }

    // Reject shake spikes (> MAX_PEAK_ACCEL)
    if (smoothed > config.MAX_PEAK_ACCEL) {
      armed = false;
      resetStreak(`Rejected: shake (${smoothed.toFixed(2)} m/s²)`);
      return {
        stepsAdded: 0,
        accel: smoothed,
        rotation,
        armed,
        streak,
        sessionSteps,
        stepEvent: 'rejected',
        reason: lastReason,
      };
    }

    if (lastStepTime > 0 && timestamp - lastStepTime > config.MAX_STEP_INTERVAL_MS) {
      resetStreak('Walking rhythm paused');
    }

    let stepsAdded = 0;
    let stepEvent = null;

    // Re-arm only after signal falls below LOW_THRESHOLD
    if (!armed && smoothed < config.LOW_THRESHOLD) {
      armed = true;
    }

    // Trigger step only when armed and signal rises above HIGH_THRESHOLD
    if (armed && smoothed > config.HIGH_THRESHOLD) {
      armed = false;
      const dt = lastStepTime > 0 ? timestamp - lastStepTime : null;

      if (dt !== null && dt < config.MIN_STEP_INTERVAL_MS) {
        stepEvent = 'rejected';
        lastReason = `Rejected: min interval (${dt} ms < ${config.MIN_STEP_INTERVAL_MS} ms)`;
      } else {
        streak += 1;
        lastStepTime = timestamp;
        stepEvent = 'accepted';

        if (!streakConfirmed) {
          heldSteps += 1;
          if (streak >= config.STREAK_REQUIRED) {
            streakConfirmed = true;
            stepsAdded = 1;
            heldSteps -= 1;
            sessionSteps += 1;
            lastReason = `Accepted: streak confirmed (${streak}/${config.STREAK_REQUIRED})`;
          } else {
            lastReason = `Holding streak (${streak}/${config.STREAK_REQUIRED})`;
          }
        } else {
          stepsAdded = 1;
          sessionSteps += 1;
          lastReason = `Accepted: step (${smoothed.toFixed(2)} m/s²)`;
        }
      }
    }

    // Drip held steps one at a time after streak confirmation
    if (stepsAdded === 0 && streakConfirmed && heldSteps > 0) {
      stepsAdded = 1;
      heldSteps -= 1;
      sessionSteps += 1;
    }

    return {
      stepsAdded,
      accel: smoothed,
      rotation,
      armed,
      streak,
      sessionSteps,
      stepEvent,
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

export function useStepCounter({
  enabled = true,
  initialDeviceSteps = 0,
  onStep,
  onSetTotalSteps,
  debugEnabled = false,
}) {
  const [status, setStatus] = useState(getInitialSensorStatus);
  const [sourceMode, setSourceMode] = useState(() =>
    typeof window !== 'undefined' && Capacitor.isNativePlatform() ? 'native' : 'web'
  );
  const [nativePermissionDenied, setNativePermissionDenied] = useState(false);
  const [manuallyPaused, setManuallyPaused] = useState(false);
  const [debugData, setDebugData] = useState({
    accel: 0,
    rotation: 0,
    armed: true,
    streak: 0,
    sessionSteps: 0,
    reason: 'Idle',
  });

  const onStepRef = useRef(onStep);
  const onSetTotalStepsRef = useRef(onSetTotalSteps);
  const debugEnabledRef = useRef(debugEnabled);
  const detectorRef = useRef(null);
  const lastDebugUpdateRef = useRef(0);
  const logBufferRef = useRef([]);
  const nativeBaselineRef = useRef(Number(initialDeviceSteps || 0));

  useEffect(() => {
    onStepRef.current = onStep;
  }, [onStep]);

  useEffect(() => {
    onSetTotalStepsRef.current = onSetTotalSteps;
  }, [onSetTotalSteps]);

  useEffect(() => {
    debugEnabledRef.current = debugEnabled;
  }, [debugEnabled]);

  useEffect(() => {
    if (typeof window === 'undefined' || !Capacitor.isNativePlatform() || !enabled) return undefined;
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
          setNativePermissionDenied(false);
          setStatus('active');
        } else if (perm?.activityRecognition === 'denied') {
          setNativePermissionDenied(true);
          // Fallback to web motion sensor when native permission is denied
          setSourceMode('web');
          setStatus('DeviceMotionEvent' in window ? 'active' : 'denied');
        } else {
          // Show clear explanation UI before requesting Android 10+ / iOS permission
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
  }, [enabled]);

  const requestPermission = useCallback(async () => {
    if (typeof window === 'undefined') {
      setStatus('unsupported');
      return false;
    }
    if (Capacitor.isNativePlatform() && sourceMode === 'native') {
      try {
        const res = await CapacitorPedometer.requestPermissions();
        if (res?.activityRecognition === 'granted') {
          setNativePermissionDenied(false);
          setStatus('active');
          return true;
        }
        setNativePermissionDenied(true);
        setSourceMode('web');
        setStatus('DeviceMotionEvent' in window ? 'active' : 'denied');
        return false;
      } catch {
        setNativePermissionDenied(true);
        setSourceMode('web');
        setStatus('DeviceMotionEvent' in window ? 'active' : 'denied');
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
      let pollTimer = null;
      const isIOS = Capacitor.getPlatform() === 'ios';

      const applyNativeMeasurement = (numberOfSteps) => {
        const measured = Math.max(0, Math.round(Number(numberOfSteps || 0)));
        if (!Number.isFinite(measured)) return;
        const totalForToday = isIOS ? measured : nativeBaselineRef.current + measured;
        onSetTotalStepsRef.current?.(totalForToday);
        if (debugEnabledRef.current) {
          const now = Date.now();
          const cutoff = now - DEBUG_LOG_WINDOW_MS;
          const nextLog = logBufferRef.current.filter((e) => e.ts >= cutoff);
          nextLog.push({
            ts: now,
            iso: new Date(now).toISOString(),
            accel: 0,
            rotation: 0,
            armed: true,
            streak: totalForToday,
            stepEvent: 'accepted',
            reason: `Native pedometer total=${totalForToday}`,
          });
          logBufferRef.current = nextLog;
          setDebugData({
            accel: 0,
            rotation: 0,
            armed: true,
            streak: totalForToday,
            sessionSteps: totalForToday,
            reason: `Phone step counter (${totalForToday} today)`,
          });
        }
      };

      const refreshFromNative = async () => {
        if (cancelled || document.visibilityState === 'hidden') return;
        try {
          if (isIOS) {
            const startOfDay = new Date();
            startOfDay.setHours(0, 0, 0, 0);
            const res = await CapacitorPedometer.getMeasurement({
              start: startOfDay.getTime(),
              end: Date.now(),
            });
            if (!cancelled && res?.numberOfSteps !== undefined) {
              applyNativeMeasurement(res.numberOfSteps);
            }
          } else {
            const res = await CapacitorPedometer.getMeasurement();
            if (!cancelled && res?.numberOfSteps !== undefined) {
              applyNativeMeasurement(res.numberOfSteps);
            }
          }
        } catch {
          // ignore transient read errors
        }
      };

      const handleVisibility = () => {
        if (document.visibilityState === 'visible') {
          refreshFromNative();
        }
      };

      (async () => {
        try {
          const listenerHandle = await CapacitorPedometer.addListener('measurement', (evt) => {
            if (cancelled || evt?.numberOfSteps === undefined) return;
            applyNativeMeasurement(evt.numberOfSteps);
          });
          if (cancelled) {
            listenerHandle?.remove?.().catch(() => {});
            return;
          }
          handle = listenerHandle;
          await CapacitorPedometer.startMeasurementUpdates();
          await refreshFromNative();
          pollTimer = window.setInterval(refreshFromNative, 5000);
          document.addEventListener('visibilitychange', handleVisibility);
        } catch {
          if (!cancelled) {
            setSourceMode('web');
          }
        }
      })();

      return () => {
        cancelled = true;
        if (pollTimer) window.clearInterval(pollTimer);
        document.removeEventListener('visibilitychange', handleVisibility);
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
      const intervalMs =
        typeof event.interval === 'number' && event.interval > 0
          ? event.interval <= 1
            ? event.interval * 1000
            : event.interval
          : null;

      const res = detectorRef.current.processSample({
        ax: acc.x,
        ay: acc.y,
        az: acc.z,
        hasGravity,
        intervalMs,
        rotAlpha: rot.alpha,
        rotBeta: rot.beta,
        rotGamma: rot.gamma,
        timestamp: now,
      });

      if (res.stepsAdded > 0) {
        onStepRef.current?.(res.stepsAdded);
      }

      if (debugEnabledRef.current) {
        const shouldRecord = res.stepEvent !== null || now - lastDebugUpdateRef.current >= 150;
        if (shouldRecord) {
          const cutoff = now - DEBUG_LOG_WINDOW_MS;
          const nextLog = logBufferRef.current.filter((entry) => entry.ts >= cutoff);
          nextLog.push({
            ts: now,
            iso: new Date(now).toISOString(),
            accel: res.accel,
            rotation: res.rotation,
            armed: res.armed,
            streak: res.streak,
            stepEvent: res.stepEvent,
            reason: res.reason,
          });
          logBufferRef.current = nextLog;
        }

        if (res.stepsAdded > 0 || now - lastDebugUpdateRef.current >= 150) {
          lastDebugUpdateRef.current = now;
          setDebugData({
            accel: res.accel,
            rotation: res.rotation,
            armed: res.armed,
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
        const tag = e.stepEvent ? e.stepEvent.toUpperCase() : 'SAMPLE';
        return `[${e.iso}] ${tag} | smoothed=${e.accel.toFixed(2)} m/s² | rot=${Math.round(e.rotation)} deg/s | armed=${e.armed} | streak=${e.streak} | ${e.reason}`;
      })
      .join('\n');
  }, []);

  const resetNativeBaseline = useCallback(() => {
    nativeBaselineRef.current = 0;
  }, []);

  return {
    status,
    sourceMode,
    nativePermissionDenied,
    isListening,
    requestPermission,
    start: () => setManuallyPaused(false),
    stop: () => setManuallyPaused(true),
    resetNativeBaseline,
    debugData,
    getDebugLogText,
  };
}
