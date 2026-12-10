import { useEffect, useRef, useState, useCallback } from 'react';

/**
 * Tunable thresholds for walking-pattern step detection.
 * Adjust these constants if step counting is too sensitive or too slow.
 */
export const STEP_DETECTOR_CONFIG = {
  GRAVITY_ALPHA: 0.9, // Low-pass filter factor for gravity removal (0.8 - 0.95)
  SMOOTH_ALPHA: 0.35, // Smoothing factor for linear acceleration magnitude
  MIN_PEAK_ACCEL: 1.2, // Minimum m/s² above gravity for a valid step (increase if too sensitive)
  MAX_PEAK_ACCEL: 8.0, // Maximum m/s² above gravity (peaks above this = shake, resets streak)
  MIN_STEP_INTERVAL_MS: 300, // Minimum ms between consecutive steps
  MAX_STEP_INTERVAL_MS: 900, // Maximum ms between consecutive steps for steady walking
  MAX_ROTATION_DEG_S: 250, // Max rotation rate (deg/s); higher = shake or flick
  STREAK_REQUIRED: 5, // Consecutive valid steps required before counting starts
};

/**
 * Pure walking-pattern step detector state machine.
 * Exported separately so it can be unit-tested deterministically.
 */
export function createStepDetector(config = STEP_DETECTOR_CONFIG) {
  let gravity = null;
  let prevSmoothed = 0;
  let s0 = 0;
  let s1 = 0;
  let sampleCount = 0;

  let lastPeakTime = 0;
  let streak = 0;
  let streakConfirmed = false;
  let sessionSteps = 0;
  let lastReason = 'Waiting for walking rhythm';

  const resetStreak = (reason) => {
    streak = 0;
    streakConfirmed = false;
    lastPeakTime = 0;
    if (reason) lastReason = reason;
  };

  const resetAll = () => {
    gravity = null;
    prevSmoothed = 0;
    s0 = 0;
    s1 = 0;
    sampleCount = 0;
    resetStreak('Detector reset');
  };

  const processSample = ({
    ax = 0,
    ay = 0,
    az = 0,
    hasGravity = true,
    rotAlpha = 0,
    rotBeta = 0,
    rotGamma = 0,
    timestamp = Date.now(),
  }) => {
    const x = Number(ax) || 0;
    const y = Number(ay) || 0;
    const z = Number(az) || 0;

    let lx = x;
    let ly = y;
    let lz = z;

    if (hasGravity) {
      if (!gravity) {
        gravity = { x, y, z };
      } else {
        gravity.x = config.GRAVITY_ALPHA * gravity.x + (1 - config.GRAVITY_ALPHA) * x;
        gravity.y = config.GRAVITY_ALPHA * gravity.y + (1 - config.GRAVITY_ALPHA) * y;
        gravity.z = config.GRAVITY_ALPHA * gravity.z + (1 - config.GRAVITY_ALPHA) * z;
      }
      lx = x - gravity.x;
      ly = y - gravity.y;
      lz = z - gravity.z;
    }

    const rawMag = Math.sqrt(lx * lx + ly * ly + lz * lz);
    const smoothed = config.SMOOTH_ALPHA * rawMag + (1 - config.SMOOTH_ALPHA) * prevSmoothed;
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
      return { stepsAdded: 0, accel: smoothed, rotation, streak, sessionSteps, reason: lastReason };
    }

    // Check if an ongoing streak went idle beyond MAX_STEP_INTERVAL_MS
    if (lastPeakTime > 0 && timestamp - lastPeakTime > config.MAX_STEP_INTERVAL_MS) {
      resetStreak('Walking rhythm paused');
    }

    let stepsAdded = 0;
    sampleCount += 1;

    if (sampleCount >= 3) {
      const s2 = smoothed;
      const isLocalPeak = s1 > s0 && s1 >= s2;

      if (isLocalPeak) {
        if (s1 > config.MAX_PEAK_ACCEL) {
          resetStreak(`Too strong / shake (${s1.toFixed(1)} m/s²)`);
        } else if (s1 >= config.MIN_PEAK_ACCEL) {
          const dt = lastPeakTime > 0 ? timestamp - lastPeakTime : null;

          if (dt !== null && dt < config.MIN_STEP_INTERVAL_MS) {
            lastReason = `Ignored bounce (${dt} ms)`;
          } else if (dt !== null && dt > config.MAX_STEP_INTERVAL_MS) {
            streak = 1;
            streakConfirmed = false;
            lastPeakTime = timestamp;
            lastReason = `Building streak (1/${config.STREAK_REQUIRED})`;
          } else {
            streak += 1;
            lastPeakTime = timestamp;
            if (!streakConfirmed && streak >= config.STREAK_REQUIRED) {
              streakConfirmed = true;
              stepsAdded = streak;
              sessionSteps += stepsAdded;
              lastReason = `Streak confirmed (+${stepsAdded} steps)`;
            } else if (streakConfirmed) {
              stepsAdded = 1;
              sessionSteps += 1;
              lastReason = 'Counting walking steps live';
            } else {
              lastReason = `Building streak (${streak}/${config.STREAK_REQUIRED})`;
            }
          }
        }
      }
    }

    s0 = s1;
    s1 = smoothed;

    return {
      stepsAdded,
      accel: smoothed,
      rotation,
      streak,
      sessionSteps,
      reason: lastReason,
    };
  };

  return { processSample, resetAll };
}

function getInitialSensorStatus() {
  if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
    return 'unsupported';
  }
  if (typeof window.DeviceMotionEvent.requestPermission === 'function') {
    return 'prompt';
  }
  return 'active';
}

export function useStepCounter({ enabled = true, onStep, debugEnabled = false }) {
  const [status, setStatus] = useState(getInitialSensorStatus);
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

  useEffect(() => {
    onStepRef.current = onStep;
  }, [onStep]);

  useEffect(() => {
    debugEnabledRef.current = debugEnabled;
  }, [debugEnabled]);

  const requestPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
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
  }, []);

  const isListening = Boolean(enabled && !manuallyPaused && status === 'active');

  useEffect(() => {
    if (!isListening) return undefined;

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

      const rot = event.rotationRate || {};
      const res = detectorRef.current.processSample({
        ax: acc.x,
        ay: acc.y,
        az: acc.z,
        hasGravity,
        rotAlpha: rot.alpha,
        rotBeta: rot.beta,
        rotGamma: rot.gamma,
        timestamp: Date.now(),
      });

      if (res.stepsAdded > 0) {
        onStepRef.current?.(res.stepsAdded);
      }

      if (debugEnabledRef.current) {
        const now = Date.now();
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
  }, [isListening]);

  return {
    status,
    isListening,
    requestPermission,
    start: () => setManuallyPaused(false),
    stop: () => setManuallyPaused(true),
    debugData,
  };
}
