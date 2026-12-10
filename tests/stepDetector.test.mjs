import assert from 'node:assert/strict';
import { createStepDetector, STEP_DETECTOR_CONFIG } from '../src/hooks/useStepCounter.js';

let passed = 0;
function test(name, fn) {
  fn();
  console.log(`PASS - ${name}`);
  passed += 1;
}

function primeGravity(detector, startMs = 100, count = 20, stepMs = 20) {
  for (let i = 0; i < count; i += 1) {
    detector.processSample({
      ax: 0,
      ay: 0,
      az: 9.81,
      intervalSec: stepMs / 1000,
      timestamp: startMs + i * stepMs,
    });
  }
}

// Simulates one realistic step: positive vertical push (+peakAccel) followed by negative landing (-peakAccel * 0.85)
function feedWalkingStep(detector, { startMs, peakAccel, rotGamma = 25, stepDurationMs = 520 }) {
  let added = 0;
  let maxSingleCredit = 0;
  const dtMs = 20;
  const totalSamples = Math.floor(stepDurationMs / dtMs);
  for (let i = 0; i < totalSamples; i += 1) {
    const phase = (i / totalSamples) * Math.PI * 2;
    // Scale raw pulse so after time-based smoothing & gravity LPF the vertical peak reaches ~peakAccel
    const verticalOffset = Math.sin(phase) * peakAccel * 1.45;
    const res = detector.processSample({
      ax: 0,
      ay: 0,
      az: 9.81 + verticalOffset,
      intervalSec: dtMs / 1000,
      rotGamma,
      timestamp: startMs + i * dtMs,
    });
    added += res.stepsAdded;
    if (res.stepsAdded > maxSingleCredit) maxSingleCredit = res.stepsAdded;
  }
  return { added, maxSingleCredit };
}

test('shaking the phone hard (> 8 m/s²) logs 0 steps', () => {
  const detector = createStepDetector(STEP_DETECTOR_CONFIG);
  primeGravity(detector);
  let total = 0;
  for (let i = 0; i < 10; i += 1) {
    const { added } = feedWalkingStep(detector, {
      startMs: 1000 + i * 520,
      peakAccel: 11.5,
      rotGamma: 40,
    });
    total += added;
  }
  assert.equal(total, 0);
});

test('flicking or rotating the phone (> 250 deg/s) logs 0 steps', () => {
  const detector = createStepDetector(STEP_DETECTOR_CONFIG);
  primeGravity(detector);
  let total = 0;
  for (let i = 0; i < 8; i += 1) {
    const { added } = feedWalkingStep(detector, {
      startMs: 1000 + i * 520,
      peakAccel: 3.0,
      rotGamma: 320,
    });
    total += added;
  }
  assert.equal(total, 0);
});

test('standing still or small movements (< 1.2 m/s²) logs 0 steps', () => {
  const detector = createStepDetector(STEP_DETECTOR_CONFIG);
  primeGravity(detector);
  let total = 0;
  for (let i = 0; i < 10; i += 1) {
    const { added } = feedWalkingStep(detector, {
      startMs: 1000 + i * 520,
      peakAccel: 0.45,
      rotGamma: 5,
    });
    total += added;
  }
  assert.equal(total, 0);
});

test('synthetic waveform of 10 walking steps counts 10 (+/- 1) and credits 1 at a time', () => {
  const detector = createStepDetector(STEP_DETECTOR_CONFIG);
  primeGravity(detector);
  let total = 0;
  let maxSingleCredit = 0;
  for (let i = 0; i < 10; i += 1) {
    const res = feedWalkingStep(detector, {
      startMs: 1000 + i * 520,
      peakAccel: 3.0,
      rotGamma: 30,
      stepDurationMs: 520,
    });
    total += res.added;
    if (res.maxSingleCredit > maxSingleCredit) maxSingleCredit = res.maxSingleCredit;
  }
  // Feed a few trailing resting samples so any final held step flushes one-by-one
  for (let j = 0; j < 10; j += 1) {
    const res = detector.processSample({
      ax: 0,
      ay: 0,
      az: 9.81,
      intervalSec: 0.02,
      timestamp: 6200 + j * 20,
    });
    total += res.stepsAdded;
    if (res.stepsAdded > maxSingleCredit) maxSingleCredit = res.stepsAdded;
  }
  assert.ok(total >= 9 && total <= 11, `Expected 10 +/- 1 steps, got ${total}`);
  assert.equal(maxSingleCredit, 1, 'Steps must be credited one at a time, never 5 at once');
});

test('signed vertical projection counts bipolar step wave (push + landing) as 1 step per cycle', () => {
  const detector = createStepDetector(STEP_DETECTOR_CONFIG);
  primeGravity(detector);
  let total = 0;
  for (let i = 0; i < 8; i += 1) {
    // Each step has a strong +3.2 m/s² push AND -2.8 m/s² landing (which rectified magnitude would double-count)
    const { added } = feedWalkingStep(detector, {
      startMs: 1000 + i * 550,
      peakAccel: 3.2,
      rotGamma: 20,
      stepDurationMs: 550,
    });
    total += added;
  }
  for (let j = 0; j < 10; j += 1) {
    total += detector.processSample({
      ax: 0,
      ay: 0,
      az: 9.81,
      intervalSec: 0.02,
      timestamp: 5400 + j * 20,
    }).stepsAdded;
  }
  assert.equal(total, 8);
});

test('adaptive threshold rejects weak ripples (< 60% of recent average accepted peak)', () => {
  const detector = createStepDetector(STEP_DETECTOR_CONFIG);
  primeGravity(detector);
  let total = 0;
  for (let i = 0; i < 5; i += 1) {
    total += feedWalkingStep(detector, {
      startMs: 1000 + i * 520,
      peakAccel: 4.5,
      rotGamma: 20,
      stepDurationMs: 520,
    }).added;
  }
  for (let j = 0; j < 10; j += 1) {
    total += detector.processSample({
      ax: 0,
      ay: 0,
      az: 9.81,
      intervalSec: 0.02,
      timestamp: 3600 + j * 20,
    }).stepsAdded;
  }
  assert.equal(total, 5);

  // Feed a weak ripple (~1.4 m/s²), well below 60% of 4.5 (~2.7 m/s²)
  const weak = feedWalkingStep(detector, {
    startMs: 3900,
    peakAccel: 1.4,
    rotGamma: 10,
    stepDurationMs: 520,
  });
  assert.equal(weak.added, 0);
});

console.log(`\n${passed} step detector tests passed.`);
