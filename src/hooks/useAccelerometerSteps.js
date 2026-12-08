import { useEffect, useRef, useState, useCallback } from 'react';

const STEP_THRESHOLD = 1.35;
const MIN_STEP_INTERVAL_MS = 280;

function getInitialSensorStatus() {
  if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
    return 'unsupported';
  }
  if (typeof window.DeviceMotionEvent.requestPermission === 'function') {
    return 'prompt';
  }
  return 'active';
}

export function useAccelerometerSteps({ enabled = true, onStep }) {
  const [status, setStatus] = useState(getInitialSensorStatus);
  const onStepRef = useRef(onStep);
  const avgMagRef = useRef(null);
  const prevDeltaRef = useRef(0);
  const lastPeakTimeRef = useRef(0);

  useEffect(() => {
    onStepRef.current = onStep;
  }, [onStep]);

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

  useEffect(() => {
    if (!enabled || status !== 'active') return undefined;

    avgMagRef.current = null;
    prevDeltaRef.current = 0;
    lastPeakTimeRef.current = 0;

    const handleMotion = (event) => {
      const acc = event.accelerationIncludingGravity || event.acceleration;
      if (!acc) return;

      const x = Number(acc.x || 0);
      const y = Number(acc.y || 0);
      const z = Number(acc.z || 0);
      const mag = Math.sqrt(x * x + y * y + z * z);
      if (!Number.isFinite(mag)) return;

      if (avgMagRef.current === null) {
        avgMagRef.current = mag;
        return;
      }

      avgMagRef.current = avgMagRef.current * 0.9 + mag * 0.1;
      const delta = mag - avgMagRef.current;
      const now = Date.now();

      if (
        delta > STEP_THRESHOLD &&
        prevDeltaRef.current <= STEP_THRESHOLD &&
        now - lastPeakTimeRef.current > MIN_STEP_INTERVAL_MS
      ) {
        lastPeakTimeRef.current = now;
        onStepRef.current?.(1);
      }

      prevDeltaRef.current = delta;
    };

    window.addEventListener('devicemotion', handleMotion);
    return () => {
      window.removeEventListener('devicemotion', handleMotion);
    };
  }, [enabled, status]);

  return { status, requestPermission };
}
