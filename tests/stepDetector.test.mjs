import assert from 'node:assert/strict';
import { createStepDetector, STEP_DETECTOR_CONFIG } from '../src/hooks/useStepCounter.js';

let passed = 0;
function test(name, fn) {
  fn();
  console.log(`PASS - ${name}`);
  passed += 1;
}

function primeGravity(detector, startMs = 100, count = 30, stepMs = 20) {
  for (let i = 0; i < count; i += 1) {
    detector.processSample({
      ax: 0,
      ay: 0,
      az: 9.81,
      intervalMs: stepMs,
      timestamp: startMs + i * stepMs,
    });
  }
}

/**
 * Feeds one walking step with 2-3 ripples above LOW (0.8 m/s²) before settling below LOW:
 * - Main vertical push (~peakAccel) + secondary bounce ripples (~1.25 m/s² -> 1.1 m/s²)
 *   before dropping negative and settling below LOW = 0.8 m/s².
 * - With hysteresis (HIGH=1.5, LOW=0.8), all 2-3 ripples within the step must count as 1 step.
 */
function feedStepWithRipples(detector, { startMs, peakAccel, rotGamma = 25, stepDurationMs = 560 }) {
  let added = 0;
  let maxSingleCredit = 0;
  const dtMs = 20;
  const totalSamples = Math.floor(stepDurationMs / dtMs);

  for (let i = 0; i < totalSamples; i += 1) {
    const u = i / totalSamples;
    let verticalOffset = 0;
    if (u < 0.25) {
      // Main push-off peak
      verticalOffset = Math.sin((u / 0.25) * Math.PI) * peakAccel * 1.9;
    } else if (u < 0.55) {
      // Two ripples hovering between 0.9 and 1.35 m/s² (never falling below LOW=0.8)
      const rPhase = ((u - 0.25) / 0.3) * Math.PI * 2;
      verticalOffset = (1.1 + 0.3 * Math.sin(rPhase)) * 1.3;
    } else if (u < 0.82) {
      // Negative landing trough
      verticalOffset = -Math.sin(((u - 0.55) / 0.27) * Math.PI) * peakAccel * 1.2;
    } else {
      // Resting below LOW (0.8) to re-arm
      verticalOffset = 0;
    }

    const res = detector.processSample({
      ax: 0,
      ay: 0,
      az: 9.81 + verticalOffset,
      intervalMs: dtMs,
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
    const { added } = feedStepWithRipples(detector, {
      startMs: 1000 + i * 560,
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
    const { added } = feedStepWithRipples(detector, {
      startMs: 1000 + i * 560,
      peakAccel: 2.8,
      rotGamma: 320,
    });
    total += added;
  }
  assert.equal(total, 0);
});

test('synthetic waveform of 10 steps with 2-3 ripples each counts 10 (+/- 1) and credits 1 at a time', () => {
  const detector = createStepDetector(STEP_DETECTOR_CONFIG);
  primeGravity(detector);
  let total = 0;
  let maxSingleCredit = 0;

  for (let i = 0; i < 10; i += 1) {
    const res = feedStepWithRipples(detector, {
      startMs: 1000 + i * 560,
      peakAccel: 2.8,
      rotGamma: 30,
      stepDurationMs: 560,
    });
    total += res.added;
    if (res.maxSingleCredit > maxSingleCredit) maxSingleCredit = res.maxSingleCredit;
  }

  for (let j = 0; j < 10; j += 1) {
    const res = detector.processSample({
      ax: 0,
      ay: 0,
      az: 9.81,
      intervalMs: 20,
      timestamp: 6600 + j * 20,
    });
    total += res.stepsAdded;
    if (res.stepsAdded > maxSingleCredit) maxSingleCredit = res.stepsAdded;
  }

  assert.ok(total >= 9 && total <= 11, `Expected 10 +/- 1 steps, got ${total}`);
  assert.equal(maxSingleCredit, 1, 'Steps must be credited one at a time');
});

test('standing still or small movements (< HIGH=1.5 m/s²) logs 0 steps', () => {
  const detector = createStepDetector(STEP_DETECTOR_CONFIG);
  primeGravity(detector);
  let total = 0;
  for (let i = 0; i < 10; i += 1) {
    const { added } = feedStepWithRipples(detector, {
      startMs: 1000 + i * 560,
      peakAccel: 0.5,
      rotGamma: 5,
    });
    total += added;
  }
  assert.equal(total, 0);
});

console.log(`\n${passed} step detector tests passed.`);
