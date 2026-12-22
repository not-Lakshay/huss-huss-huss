// Tests for the 30-second challenge (js/game.js), with a stand-in page and a fake clock.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SRC = fs.readFileSync(path.join(__dirname, "..", "js", "game.js"), "utf8");

function makePage(){
  let clock = 0, timers = [];
  const els = {};
  const element = () => {
    const set = new Set();
    return { classList: { add: c => set.add(c), remove: c => set.delete(c), has: c => set.has(c),
             toggle: (c, on) => on ? set.add(c) : set.delete(c) }, setAttribute(){}, contains: () => false };
  };
  const add = (f, d, every) => { const o = { f, t: clock + d, every }; timers.push(o); return o; };
  const clear = o => { timers = timers.filter(x => x !== o); };
  const $ = id => els[id] ??= element();
  const ctx = {
    Math, $, performance: { now: () => clock }, localStorage: { getItem: () => null, setItem(){} },
    document: { addEventListener(){}, body: element() }, audio: () => ({ resume(){} }),
    playOne(){}, swingFx(){}, comboFx(){},
    setTimeout: (f, d) => add(f, d), setInterval: (f, d) => add(f, d, d), clearTimeout: clear, clearInterval: clear,
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  const wait = ms => { for(const end = clock + ms; clock < end;){ clock += 10;
    for(const o of [...timers]) if(timers.includes(o) && o.t <= clock){ o.every ? o.t += o.every : clear(o); o.f(); } } };
  const swings = n => { for(let i = 0; i < n; i++){ wait(1000); ctx.onSwing(clock, {}); } };
  return { $, wait, swings, end: () => ctx.endGame(), score: () => $("score").textContent, results: () => $("overlay").classList.has("on") };
}

test("swings after time runs out don't change the score", () => {
  const p = makePage();
  p.$("game").onclick(); p.wait(2500); p.swings(10); p.wait(25000);
  assert.ok(p.results()); assert.equal(p.score(), 10);
  p.swings(5);
  assert.equal(p.score(), 10);
});

test("closing the results goes back to free play", () => {
  const p = makePage();
  p.$("game").onclick(); p.wait(35000);
  p.$("close").onclick();
  assert.ok(!p.results());
  p.swings(2);
  assert.equal(p.score(), 2);
});

test("stopping during the countdown cancels the challenge", () => {
  const p = makePage();
  p.$("game").onclick(); p.wait(1000); p.end(); p.wait(5000);
  assert.ok(!p.results());
  p.swings(1);
  assert.equal(p.score(), 1);
});
