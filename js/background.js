// Night town background: blocky skyline, party windows, floating dust.
// Windows stay steady; near the cursor they party (reads window.cursorEnergy from cursor.js).
// window.partyFlash() makes the whole town flash on a combo.
// Lite mode for phones and low-end machines: fewer pixels, fewer particles, fewer redraws, no costly CSS effects.
const LITE = matchMedia("(pointer:coarse)").matches || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
document.documentElement.classList.toggle("lite", LITE);
{
const bg = document.getElementById("bg"), g = bg.getContext("2d", { willReadFrequently: true });
const fine = matchMedia("(pointer:fine)").matches;
const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
let W, H, D, city = [], dust = [];
const COLS = ["#ff7a00", "#22f3ff", "#ffe14a", "#2f7bff"];
// The sky and the town barely change, so they are painted once into offscreen canvases
// and each frame just copies them. Only dust, party windows and flashes are drawn live.
const skyLayer = document.createElement("canvas"), cityLayer = document.createElement("canvas");

function build(){
  D = LITE ? 1 : Math.min(devicePixelRatio, 2); W = bg.width = innerWidth * D; H = bg.height = innerHeight * D;
  // blocky town skyline along the bottom
  city = []; let x = -20 * D;
  while(x < W){
    const w = (50 + Math.random() * 90) * D, h = (90 + Math.random() * 230) * D * (innerWidth < 600 ? .7 : 1);
    const wins = [];
    for(let wy = 14 * D; wy < h - 18 * D; wy += 20 * D)
      for(let wx = 10 * D; wx < w - 14 * D; wx += 16 * D)
        if(Math.random() < .55) wins.push({ x: wx, y: wy, c: COLS[Math.random() * 4 | 0], on: Math.random() < .5, t: Math.random() * 300 });
    city.push({ x, w, h, wins }); x += w + (2 + Math.random() * 10) * D;
  }
  dust = Array.from({ length: LITE ? 25 : fine ? 220 : 70 }, () => spawn(true));
  paintLayers();
}
function paintLayers(){
  for(const c of [skyLayer, cityLayer]){ c.width = W; c.height = H; }
  const s = skyLayer.getContext("2d");
  const sky = s.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#05070c"); sky.addColorStop(.6, "#0a1424"); sky.addColorStop(1, "#13233a");
  s.fillStyle = sky; s.fillRect(0, 0, W, H);
  const mg = s.createRadialGradient(W * .82, H * .16, 0, W * .82, H * .16, 160 * D);
  mg.addColorStop(0, "rgba(255,122,0,.35)"); mg.addColorStop(1, "transparent"); s.fillStyle = mg; s.fillRect(0, 0, W, H);
  const c = cityLayer.getContext("2d");
  for(const b of city){
    c.fillStyle = "#070b14"; c.fillRect(b.x, H - b.h, b.w, b.h);
    c.fillStyle = "rgba(255,122,0,.5)"; c.fillRect(b.x, H - b.h, b.w, 2 * D);
    for(const w of b.wins){ c.globalAlpha = w.on ? .5 : .1; c.fillStyle = w.c; c.fillRect(b.x + w.x, H - b.h + w.y, 8 * D, 10 * D); }
  }
  c.globalAlpha = 1;
  const sg = c.createLinearGradient(0, H - 40 * D, 0, H);
  sg.addColorStop(0, "transparent"); sg.addColorStop(1, "rgba(34,243,255,.15)");
  c.fillStyle = sg; c.fillRect(0, H - 40 * D, W, 40 * D);
}
function spawn(any){
  return { x: Math.random() * W, y: any ? Math.random() * H * .75 : (Math.random() < .5 ? -10 : Math.random() * H * .7),
           vx: (Math.random() - .5) * .3 * D, vy: (Math.random() * .2 + .05) * D, s: (Math.random() * 1.8 + .4) * D, c: COLS[Math.random() * 4 | 0] };
}
let resizeT; addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(build, 150); }); build();

// party pulse: other code calls window.partyFlash() on a combo
let flash = 0; window.partyFlash = () => { flash = 1; };

let t = 0, lastDraw = 0;
function frame(now){
  requestAnimationFrame(frame);
  if(document.hidden) return;
  const ce = window.cursorEnergy, active = flash > .05 || (ce && ce.e > .02);
  // phones: when nothing special is happening, ~12 redraws a second is plenty for slow dust
  if(LITE && !active && now - lastDraw < 80) return;
  lastDraw = now; t++;

  g.drawImage(skyLayer, 0, 0);
  // floating dust (behind the town)
  g.globalAlpha = .75;
  for(const p of dust){
    p.vx *= .97; p.vy *= .97; p.vy += .004 * D;
    p.x += p.vx + .1 * D; p.y += p.vy;
    if(p.y > H * .8 || p.x < -20 || p.x > W + 20) Object.assign(p, spawn(false));
    g.fillStyle = p.c; g.fillRect(p.x, p.y, p.s, p.s);
  }
  g.globalAlpha = 1;
  g.drawImage(cityLayer, 0, 0);

  // live windows: only the ones partying near the cursor, or all of them during a combo flash
  flash *= .93;
  if(active){
    for(const b of city){
      for(const w of b.wins){
        let near = 0;
        if(ce && ce.e > .02){
          const dx = (b.x + w.x) / D - ce.x, dy = (H - b.h + w.y) / D - ce.y, d = Math.hypot(dx, dy);
          if(d < 190) near = Math.min(1, (1 - d / 190) * 1.6) * ce.e;
        }
        if(near > .05 && !reduce){
          if(w.t > 6) w.t = Math.random() * 3;                      // react right away when the cursor arrives
          if(--w.t < 0){ w.p = Math.random() < .8; w.pc = COLS[Math.random() * 4 | 0]; w.t = 2 + Math.random() * 5; }
        } else if(w.t < 6) w.t = 50;
        if(flash <= .3 && near <= .05) continue;                   // steady window: already in the cached layer
        const x = b.x + w.x, y = H - b.h + w.y;
        g.globalAlpha = 1; g.fillStyle = "#070b14"; g.fillRect(x, y, 8 * D, 10 * D);
        const party = near > .05 && w.p;
        g.globalAlpha = flash > .3 ? .85 : party ? Math.min(1, .8 + near) : .15;
        g.fillStyle = flash > .3 ? COLS[(t / 3 + w.x + w.y) % 4 | 0] : party ? w.pc : w.c;
        g.fillRect(x, y, 8 * D, 10 * D);
      }
    }
    g.globalAlpha = 1;
    if(flash > .05){
      const sg = g.createLinearGradient(0, H - 40 * D, 0, H);
      sg.addColorStop(0, "transparent"); sg.addColorStop(1, `rgba(34,243,255,${flash * .4})`);
      g.fillStyle = sg; g.fillRect(0, H - 40 * D, W, 40 * D);
    }
  }
}
requestAnimationFrame(frame);

// typewriter tagline from the original clip
const full = "in this town everybody goes out partying… except me. ";
const el = document.getElementById("type");
let ci = 0;
function type(){
  if(ci <= full.length){ el.textContent = full.slice(0, ci++); setTimeout(type, ci === 43 ? 500 : 42); }
  else { el.innerHTML = full + "<b>huss. huss. huss.</b>"; }
}
type();
}
