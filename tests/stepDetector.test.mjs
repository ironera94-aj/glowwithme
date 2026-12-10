import assert from 'node:assert/strict';
import { createStepDetector, STEP_DETECTOR_CONFIG } from '../src/hooks/useStepCounter.js';

let passed = 0;
function test(name, fn) {
  fn();
  console.log(`PASS - ${name}`);
  passed += 1;
}

// Helper to feed a symmetric triangular peak around baseline gravity (az = 9.81)
function feedPeak(detector, { t, peakAccel, rotAlpha = 0, rotBeta = 0, rotGamma = 0 }) {
  // With GRAVITY_ALPHA = 0.9 and SMOOTH_ALPHA = 0.35, a sharp pulse decays;
  // feed rising edge, peak, falling edge across 30ms steps so smoothed local peak reaches ~peakAccel.
  const amp = peakAccel * 2.1;
  let totalAdded = 0;
  const samples = [
    { az: 9.81, dt: -40 },
    { az: 9.81 + amp * 0.5, dt: -20 },
    { az: 9.81 + amp, dt: 0 },
    { az: 9.81 + amp * 0.4, dt: 20 },
    { az: 9.81, dt: 40 },
  ];
  for (const s of samples) {
    const res = detector.processSample({
      ax: 0,
      ay: 0,
      az: s.az,
      hasGravity: true,
      rotAlpha,
      rotBeta,
      rotGamma,
      timestamp: t + s.dt,
    });
    totalAdded += res.stepsAdded;
  }
  return totalAdded;
}

test('shaking the phone hard (> 8 m/s²) logs 0 steps', () => {
  const detector = createStepDetector(STEP_DETECTOR_CONFIG);
  // Prime gravity baseline
  for (let i = 0; i < 10; i += 1) {
    detector.processSample({ ax: 0, ay: 0, az: 9.81, timestamp: 100 + i * 20 });
  }
  let steps = 0;
  for (let i = 1; i <= 10; i += 1) {
    steps += feedPeak(detector, { t: 1000 + i * 500, peakAccel: 11.5 });
  }
  assert.equal(steps, 0);
});

test('flicking or rotating the phone (> 250 deg/s) logs 0 steps', () => {
  const detector = createStepDetector(STEP_DETECTOR_CONFIG);
  for (let i = 0; i < 10; i += 1) {
    detector.processSample({ ax: 0, ay: 0, az: 9.81, timestamp: 100 + i * 20 });
  }
  let steps = 0;
  for (let i = 1; i <= 8; i += 1) {
    steps += feedPeak(detector, { t: 1000 + i * 500, peakAccel: 3.0, rotGamma: 320 });
  }
  assert.equal(steps, 0);
});

test('walking normally with phone in hand counts steps after 5-step streak', () => {
  const detector = createStepDetector(STEP_DETECTOR_CONFIG);
  for (let i = 0; i < 10; i += 1) {
    detector.processSample({ ax: 0, ay: 0, az: 9.81, timestamp: 100 + i * 20 });
  }
  const additions = [];
  for (let i = 1; i <= 7; i += 1) {
    additions.push(feedPeak(detector, { t: 1000 + i * 500, peakAccel: 3.2, rotGamma: 35 }));
  }
  assert.deepEqual(additions, [0, 0, 0, 0, 5, 1, 1]);
});

test('walking with phone in pocket (gentler amplitude) counts steps after streak', () => {
  const detector = createStepDetector(STEP_DETECTOR_CONFIG);
  for (let i = 0; i < 10; i += 1) {
    detector.processSample({ ax: 0, ay: 0, az: 9.81, timestamp: 100 + i * 20 });
  }
  const additions = [];
  for (let i = 1; i <= 6; i += 1) {
    additions.push(feedPeak(detector, { t: 1000 + i * 550, peakAccel: 2.0, rotBeta: 45 }));
  }
  assert.deepEqual(additions, [0, 0, 0, 0, 5, 1]);
});

test('standing still or small movements (< 1.2 m/s²) logs 0 steps', () => {
  const detector = createStepDetector(STEP_DETECTOR_CONFIG);
  for (let i = 0; i < 10; i += 1) {
    detector.processSample({ ax: 0, ay: 0, az: 9.81, timestamp: 100 + i * 20 });
  }
  let steps = 0;
  for (let i = 1; i <= 10; i += 1) {
    steps += feedPeak(detector, { t: 1000 + i * 500, peakAccel: 0.4 });
  }
  assert.equal(steps, 0);
});

console.log(`\n${passed} step detector tests passed.`);
