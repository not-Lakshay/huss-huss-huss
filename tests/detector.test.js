// Tests for the swing detector (js/detector.js).
// Run with:  npm test   (or: node --test tests/detector.test.js)
//
// The detector runs in the browser, so here we load it into a sandbox with tiny stand-ins
// for the page (sensitivity slider, status text, meter) and feed it fake pose landmarks:
// 30 frames per second, shoulders at landmarks 11/12, wrists at 15/16, x in 0..1 like MediaPipe.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SRC = fs.readFileSync(path.join(__dirname, "..", "js", "detector.js"), "utf8");

function makeDetector(sensitivity = 6){
  const ctx = {
    hits: 0,
    $: () => ({ value: sensitivity }),
    status: () => {},
    document: { getElementById: () => null },
    toScreen: p => p,
    tuneInfo: () => {},
    Math,
  };
  ctx.onSwing = () => { ctx.hits++; };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  return ctx;
}

const P = (x, visibility = 1, y = 0.5) => ({ x, y, visibility });

// Runs `seconds` of movement. frame(t, i) returns wrist/shoulder x positions (+ optional visibility).
function run(frame, { seconds = 3, sensitivity = 6, fps = 30 } = {}){
  const d = makeDetector(sensitivity);
  const n = Math.round(seconds * fps);
  for(let i = 0; i < n; i++){
    const o = frame(i / fps, i);
    if(!o){ d.detect(undefined, i * (1000 / fps)); continue; }   // nobody in the picture
    const lm = {
      11: P(o.ls ?? 0.4), 12: P(o.rs ?? 0.6),
      15: P(o.l, o.lv ?? 1, o.wy ?? 0.5), 16: P(o.r, o.rv ?? 1, o.wy ?? 0.5),
      ...(o.hips ? { 23: P(0.42, 1, o.hips), 24: P(0.58, 1, o.hips) } : {}),
    };
    d.detect(lm, i * (1000 / fps));
  }
  return d.hits;
}

// Arms swinging side to side together, 1.5 full swings per second each way.
const swing = t => 0.12 * Math.sin(t * 2 * Math.PI * 1.5);

test("counts a plain left-right swing (about 3 per second)", () => {
  const hits = run(t => ({ l: 0.35 + swing(t), r: 0.65 + swing(t) }));
  assert.ok(hits >= 7 && hits <= 9, `got ${hits}`);
});

test("still counts when the torso twists and the shoulders look narrower", () => {
  const hits = run(t => {
    const k = swing(t);
    return { l: 0.35 + k, r: 0.65 + k, ls: 0.4 + k * 0.4 + Math.abs(k) * 0.3, rs: 0.6 + k * 0.4 - Math.abs(k) * 0.3 };
  });
  assert.ok(hits >= 7 && hits <= 9, `got ${hits}`);
});

test("still counts when the whole body drifts sideways", () => {
  const hits = run(t => {
    const drift = 0.1 * t / 3;
    return { l: 0.35 + swing(t) + drift, r: 0.65 + swing(t) + drift, ls: 0.4 + drift, rs: 0.6 + drift };
  });
  assert.ok(hits >= 7 && hits <= 9, `got ${hits}`);
});

test("still counts when fast arms blur and wrists drop out for a frame", () => {
  const hits = run((t, i) => ({ l: 0.35 + swing(t), r: 0.65 + swing(t), lv: i % 3 ? 1 : 0.1, rv: (i + 1) % 3 ? 1 : 0.1 }));
  assert.ok(hits >= 7 && hits <= 9, `got ${hits}`);
});

test("counts soon after stepping back from the camera", () => {
  // 3 s right up close (wide shoulders, hands out of view), then further away and swinging
  const hits = run(t => t < 3
    ? { ls: 0.25, rs: 0.75, l: 0.1, r: 0.9, lv: 0, rv: 0 }
    : { ls: 0.425, rs: 0.575, l: 0.39 + 0.75 * swing(t), r: 0.61 + 0.75 * swing(t) }, { seconds: 7 });
  assert.ok(hits >= 4, `got ${hits}`);           // 4 s of swinging is ~12 swings; the first ~2 s may be missed
});

test("ignores the whole body swaying with arms resting", () => {
  const hits = run(t => {
    const k = 0.06 * Math.sin(t * 9.4);
    return { l: 0.35 + k, r: 0.65 + k, ls: 0.4 + k, rs: 0.6 + k };
  });
  assert.equal(hits, 0);
});

test("ignores bringing the arms together (clapping)", () => {
  const hits = run(t => ({ l: 0.35 + Math.abs(swing(t)), r: 0.65 - Math.abs(swing(t)) }));
  assert.equal(hits, 0);
});

test("ignores arms moving in opposite directions", () => {
  const hits = run(t => ({ l: 0.35 + swing(t), r: 0.65 - swing(t) }));
  assert.equal(hits, 0);
});

test("ignores standing still with tracking jitter", () => {
  const hits = run(() => ({ l: 0.35 + Math.random() * 0.01, r: 0.65 + Math.random() * 0.01 }));
  assert.equal(hits, 0);
});

test("ignores a hand that keeps leaving the frame", () => {
  const hits = run(t => ({ l: 0.3, r: 0.7, rv: Math.floor(t * 6) % 2 ? 1 : 0.1 }));
  assert.equal(hits, 0);
});

test("small swings count on high sensitivity but not on low", () => {
  const small = t => ({ l: 0.35 + swing(t) * 0.45, r: 0.65 + swing(t) * 0.45 });
  assert.ok(run(small, { sensitivity: 10 }) >= 6, "should count at sensitivity 10");
  assert.equal(run(small, { sensitivity: 1 }), 0, "should not count at sensitivity 1");
});

test("still counts at a phone's slower tracking rate (15 and 10 per second)", () => {
  const f = t => ({ l: 0.35 + swing(t), r: 0.65 + swing(t) });
  const at15 = run(f, { fps: 15 }), at10 = run(f, { fps: 10 });
  assert.ok(at15 >= 7 && at15 <= 9, `15 fps: got ${at15}`);
  assert.ok(at10 >= 6 && at10 <= 9, `10 fps: got ${at10}`);
});

test("ignores swinging with the arms hanging down (hands at hip level)", () => {
  const hits = run(t => ({ l: 0.35 + swing(t), r: 0.65 + swing(t), wy: 0.85 }));
  assert.equal(hits, 0);
});

test("ignores it with arms down even when the hips are visible", () => {
  const hits = run(t => ({ l: 0.35 + swing(t), r: 0.65 + swing(t), wy: 0.88, hips: 0.9 }));
  assert.equal(hits, 0);
});

test("counts with hands raised to chest height when the hips are visible", () => {
  const hits = run(t => ({ l: 0.35 + swing(t), r: 0.65 + swing(t), wy: 0.6, hips: 0.9 }));
  assert.ok(hits >= 7 && hits <= 9, `got ${hits}`);
});

test("stops counting the moment the hands drop, and resumes when raised", () => {
  const hits = run(t => ({ l: 0.35 + swing(t), r: 0.65 + swing(t), wy: t < 1.5 ? 0.5 : 0.85 }));
  assert.ok(hits >= 3 && hits <= 5, `only the first 1.5 s should count, got ${hits}`);
});

test("walking out of the picture and back in doesn't count as a swing", () => {
  // arms go left to right once, the person leaves for 2 seconds, then stands still with arms in the middle
  const at = x => ({ l: 0.35 + x, r: 0.65 + x });
  const hits = run(t => t < 1 ? at(-0.12 + 0.24 * t) : t < 3 ? null : at(0), { seconds: 5 });
  assert.equal(hits, 0);
});
