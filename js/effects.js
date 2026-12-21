// ================= EFFECTS =================
let parts = [], pops = [];
function sizeFx(){ fx.width = fx.clientWidth * devicePixelRatio; fx.height = fx.clientHeight * devicePixelRatio; }
new ResizeObserver(sizeFx).observe(fx);

// wrist positions come in camera space; the video is mirrored, so flip x for the screen
function toScreen(p){
  const vw = video.videoWidth || 640, vh = video.videoHeight || 480, W = fx.width, H = fx.height;
  const sc = Math.max(W / vw, H / vh), ox = (W - vw * sc) / 2, oy = (H - vh * sc) / 2;
  return { x: W - ((p.x * vw) * sc + ox), y: p.y * vh * sc + oy };
}
const WORDS = ["HUSS", "HUSS", "HUSS"];
function swingFx(at, idx){
  const d = devicePixelRatio;
  pops.push({ x: at.x, y: at.y - 40 * d, t: 0, txt: WORDS[idx], rot: (Math.random() - .5) * .5 });
  for(let i = 0, n = LITE ? 6 : 14; i < n; i++){
    const a = Math.random() * 6.28, v = (2 + Math.random() * 5) * d;
    parts.push({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2 * d, life: 1, c: ["#22f3ff","#ff7a00","#ffe14a"][Math.random()*3|0], r: (3 + Math.random() * 4) * d });
  }
  stage.classList.remove("shake"); void stage.offsetWidth; stage.classList.add("shake");
  stage.classList.add("hit"); setTimeout(() => stage.classList.remove("hit"), 120);
}
function comboFx(n){
  const big = $("big");
  big.textContent = n >= 6 ? "HUSS " + "x" + n + "!!" : "HUSS HUSS HUSS";
  big.classList.remove("on"); void big.offsetWidth; big.classList.add("on");
  const t = $("tint"); t.classList.add("on"); setTimeout(() => t.classList.remove("on"), 60);
  window.partyFlash && window.partyFlash();
  stage.classList.remove("glitch"); void stage.offsetWidth; stage.classList.add("glitch");
  const d = devicePixelRatio;
  for(let i = 0, n = LITE ? 24 : 60; i < n; i++){
    const a = Math.random() * 6.28, v = (4 + Math.random() * 10) * d;
    parts.push({ x: fx.width / 2, y: fx.height / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.4, c: ["#ff7a00", "#22f3ff", "#ffe14a", "#fff"][i % 4], r: (3 + Math.random() * 6) * d });
  }
}
function drawFx(){
  fctx.clearRect(0, 0, fx.width, fx.height);
  const d = devicePixelRatio;
  for(const p of parts){ p.x += p.vx; p.y += p.vy; p.vy += .25 * d; p.life -= .03;
    fctx.globalAlpha = Math.max(0, Math.min(1, p.life)); fctx.fillStyle = p.c; fctx.beginPath(); fctx.arc(p.x, p.y, p.r, 0, 7); fctx.fill(); }
  parts = parts.filter(p => p.life > 0);
  fctx.textAlign = "center"; fctx.lineJoin = "round";
  for(const p of pops){ p.t += .045; p.y -= 2.2 * d;
    const s = p.t < .2 ? .6 + p.t * 3 : 1.2;
    fctx.save(); fctx.translate(p.x, p.y); fctx.rotate(p.rot); fctx.scale(s, s);
    fctx.globalAlpha = Math.max(0, 1 - p.t); fctx.font = `${44 * d}px Anton, Impact, sans-serif`;
    fctx.font = `${40 * d}px Bungee, Impact, sans-serif`;
    fctx.shadowColor = "#ff7a00"; fctx.shadowBlur = LITE ? 0 : 24 * d;
    fctx.fillStyle = "#22f3ff"; fctx.fillText(p.txt, -3 * d, 0);
    fctx.fillStyle = "#ff7a00"; fctx.fillText(p.txt, 3 * d, 0);
    fctx.shadowBlur = 0; fctx.fillStyle = "#fff"; fctx.fillText(p.txt, 0, 0); fctx.restore(); }
  pops = pops.filter(p => p.t < 1);
  fctx.globalAlpha = 1;
  requestAnimationFrame(drawFx);
}
requestAnimationFrame(drawFx);

// ================= SKELETON =================
const BONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24]];
function drawSkel(lm){
  // only resize when the camera size changes: resizing a canvas reallocates it, which is slow every frame
  if(skel.width !== video.videoWidth || skel.height !== video.videoHeight){ skel.width = video.videoWidth; skel.height = video.videoHeight; }
  sctx.clearRect(0, 0, skel.width, skel.height);
  if(!lm || !$("showSkel").checked) return;
  const W = skel.width, H = skel.height;
  sctx.lineWidth = 4; sctx.strokeStyle = "#22f3ff"; sctx.fillStyle = "#ff7a00"; sctx.shadowColor = "#22f3ff"; sctx.shadowBlur = LITE ? 0 : 12;
  for(const [a,b] of BONES){ sctx.beginPath(); sctx.moveTo(lm[a].x*W, lm[a].y*H); sctx.lineTo(lm[b].x*W, lm[b].y*H); sctx.stroke(); }
  for(const i of [11,12,13,14]){ sctx.beginPath(); sctx.arc(lm[i].x*W, lm[i].y*H, 6, 0, 7); sctx.fill(); }
  // hands: green when raised high enough, red when too low
  for(const [i, up] of [[15, upL], [16, upR]]){ sctx.fillStyle = up ? "#4dff9a" : "#ff3b3b"; sctx.beginPath(); sctx.arc(lm[i].x*W, lm[i].y*H, 11, 0, 7); sctx.fill(); }
  // dashed guide line: keep your hands above it
  if(handsLineY !== null){
    const y = handsLineY * H;
    sctx.shadowBlur = 0; sctx.setLineDash([14, 10]); sctx.lineWidth = 3;
    sctx.strokeStyle = handsUp ? "rgba(77,255,154,.85)" : "rgba(255,59,59,.9)";
    sctx.beginPath(); sctx.moveTo(0, y); sctx.lineTo(W, y); sctx.stroke(); sctx.setLineDash([]);
    // the canvas is mirrored with the video, so flip back to write readable text
    sctx.save(); sctx.scale(-1, 1); sctx.font = "700 18px 'Chakra Petch', sans-serif"; sctx.textAlign = "center";
    sctx.fillStyle = handsUp ? "#4dff9a" : "#ff3b3b";
    sctx.fillText(handsUp ? "HANDS UP ✓" : "RAISE HANDS ABOVE THIS LINE", -W / 2, y - 10); sctx.restore();
  }
}
