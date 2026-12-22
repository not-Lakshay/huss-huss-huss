// ================= GAME STATE =================
let score = 0, streak = 0, lastSwingT = 0, game = null;
let best = 0; try { best = +localStorage.getItem("huss-best") || 0; } catch {}
const COMBO_GAP = 650;   // ms: swings closer than this keep the streak going

function onSwing(now, at){
  if(game?.phase === "results") return;                // results are showing: nothing counts or plays
  streak = now - lastSwingT < COMBO_GAP ? streak + 1 : 1;
  lastSwingT = now;
  playOne();
  swingFx(at, (streak - 1) % 3);
  if(game?.phase !== "countdown"){ score += 1; if(streak % 3 === 0) score += 3; }   // combo bonus
  $("score").textContent = score;
  $("comboN").textContent = "x" + streak; $("combo").classList.toggle("on", streak >= 2);
  const ball = $("ball"); ball.classList.remove("bounce"); void ball.offsetWidth; ball.classList.add("bounce");
  if(streak % 3 === 0) comboFx(streak);
}
setInterval(() => { if(performance.now() - lastSwingT > COMBO_GAP){ streak = 0; $("combo").classList.remove("on"); } }, 100);

// ================= 30s CHALLENGE =================
// game is null in free play; otherwise phase is "countdown" → "running" → "results"
function overlay(html){ const o = $("overlay"); o.innerHTML = html; o.classList.toggle("on", !!html); }
function resetScore(){ score = streak = lastSwingT = 0; $("score").textContent = 0; $("combo").classList.remove("on"); }

function startGame(){
  if(game) return;
  audio().resume();
  const g = game = { phase: "countdown", timer: 0 };
  document.body.classList.add("playing");
  let n = 3;
  const tick = () => {
    if(n > 0){ overlay(`<div class="n">${n}</div>`); n--; g.timer = setTimeout(tick, 800); return; }
    overlay(""); resetScore(); g.phase = "running";
    const end = performance.now() + 30000;
    $("timer").textContent = 30;
    g.timer = setInterval(() => {
      const left = end - performance.now();
      $("timer").textContent = Math.max(0, Math.ceil(left / 1000));
      if(left <= 0) finish(g);
    }, 100);
  };
  tick();
}
function finish(g){
  clearInterval(g.timer); g.phase = "results";       // swings stop counting here
  const nb = score > best;
  if(nb){ best = score; try { localStorage.setItem("huss-best", best); } catch {} }
  $("timer").textContent = "";
  overlay(`<div class="t">${nb ? "New best!" : "Time!"}</div><div class="n">${score}</div>${nb ? "" : `<div class="s">Your best is ${best}</div>`}<div class="btns"><button id="again" class="main">Play again</button><button id="close">Close</button></div>`);
  $("again").onclick = () => { endGame(); startGame(); };
  $("close").onclick = endGame;
}
function endGame(){                                    // back to free play, from any phase
  if(!game) return;
  clearTimeout(game.timer); clearInterval(game.timer); game = null;
  document.body.classList.remove("playing");
  overlay(""); $("timer").textContent = ""; resetScore();
}
$("game").onclick = startGame;
document.addEventListener("keydown", e => { if(e.key === "Escape" && game?.phase === "results") endGame(); });

// ================= SETTINGS =================
$("gear").onclick = e => {
  e.stopPropagation();
  const p = $("settings"), open = p.hidden; p.hidden = !open; $("gear").setAttribute("aria-expanded", open);
};
document.addEventListener("click", e => { const p = $("settings"); if(!p.hidden && !p.contains(e.target) && e.target !== $("gear")){ p.hidden = true; $("gear").setAttribute("aria-expanded", false); } });
// tuning readout: shows how big each swing was vs. what's needed, so you can set Sensitivity quickly
function tuneInfo(size, need, counted, sameWay){
  const el = $("tune");
  const why = counted ? '<span class="ok">counted ✓</span>' : !sameWay && size >= need ? '<span class="no">arms went different ways</span>' : '<span class="no">too small</span>';
  el.innerHTML = `Last swing: <b>${size.toFixed(2)}</b> · needs <b>${need.toFixed(2)}</b> · ${why}`;
}
