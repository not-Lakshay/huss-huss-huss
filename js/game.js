// ================= GAME STATE =================
let score = 0, streak = 0, lastSwingT = 0, game = null;
let best = 0; try { best = +localStorage.getItem("huss-best") || 0; } catch {}
$("best").textContent = best;
const COMBO_GAP = 650;   // ms: swings closer than this keep the streak going

function onSwing(now, at){
  streak = now - lastSwingT < COMBO_GAP ? streak + 1 : 1;
  lastSwingT = now;
  playOne();
  swingFx(at, (streak - 1) % 3);
  const counting = !game || game.running;
  if(counting){ score += 1; if(streak % 3 === 0) score += 3; }   // combo bonus
  $("score").textContent = score;
  $("comboN").textContent = "x" + streak; $("combo").classList.toggle("on", streak >= 2);
  const ball = $("ball"); ball.classList.remove("bounce"); void ball.offsetWidth; ball.classList.add("bounce");
  if(streak % 3 === 0) comboFx(streak);
}
setInterval(() => { if(performance.now() - lastSwingT > COMBO_GAP){ streak = 0; $("combo").classList.remove("on"); } }, 100);

// ================= 30s CHALLENGE =================
function overlay(html){ const o = $("overlay"); o.innerHTML = html; o.classList.toggle("on", !!html); }
$("game").onclick = () => {
  if(game) return;
  audio().resume();
  game = { running: false }; $("game").disabled = true;
  let n = 3;
  const tick = () => {
    if(n > 0){ overlay(`<div class="n">${n}</div><div class="t">GET READY</div>`); n--; setTimeout(tick, 800); return; }
    overlay(""); score = 0; $("score").textContent = 0; game.running = true; game.end = performance.now() + 30000;
    const t = setInterval(() => {
      const left = Math.max(0, game.end - performance.now());
      $("timer").textContent = (left / 1000).toFixed(1);
      if(left <= 0){ clearInterval(t); finish(); }
    }, 100);
  };
  tick();
};
function finish(){
  game.running = false;
  const nb = score > best;
  if(nb){ best = score; $("best").textContent = best; try { localStorage.setItem("huss-best", best); } catch {} }
  overlay(`<div class="t">${nb ? "NEW BEST!" : "TIME!"}</div><div class="n">${score}</div><div class="s">huss points · best ${best}</div><button id="again">Play again</button>`);
  $("timer").textContent = "--";
  $("again").onclick = () => { overlay(""); game = null; $("game").disabled = false; $("game").click(); };
  setTimeout(() => { if(game && !game.running){ game = null; $("game").disabled = false; } }, 100);
}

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
