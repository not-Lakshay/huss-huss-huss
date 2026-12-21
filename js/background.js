// Night town background: blocky skyline, party windows, floating dust.
// Windows stay steady; near the cursor they party (reads window.cursorEnergy from cursor.js).
// window.partyFlash() makes the whole town flash on a combo.
{
const bg = document.getElementById("bg"), g = bg.getContext("2d", { willReadFrequently: true });
const fine = matchMedia("(pointer:fine)").matches;
const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
let W, H, D, city = [], dust = [];
const COLS = ["#ff7a00", "#22f3ff", "#ffe14a", "#2f7bff"];

function build(){
  D = Math.min(devicePixelRatio, 2); W = bg.width = innerWidth * D; H = bg.height = innerHeight * D;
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
  const n = fine ? 220 : 70;
  dust = Array.from({ length: n }, () => spawn(true));
}
function spawn(any){
  return { x: Math.random() * W, y: any ? Math.random() * H * .75 : (Math.random() < .5 ? -10 : Math.random() * H * .7),
           vx: (Math.random() - .5) * .3 * D, vy: (Math.random() * .2 + .05) * D, s: (Math.random() * 1.8 + .4) * D, c: COLS[Math.random() * 4 | 0] };
}
addEventListener("resize", build); build();

// party pulse: other code calls window.partyFlash() on a combo
let flash = 0; window.partyFlash = () => { flash = 1; };


let t = 0;
function frame(){
  t++;
  // sky
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#05070c"); sky.addColorStop(.6, "#0a1424"); sky.addColorStop(1, "#13233a");
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // moon glow
  const mg = g.createRadialGradient(W * .82, H * .16, 0, W * .82, H * .16, 160 * D);
  mg.addColorStop(0, "rgba(255,122,0,.35)"); mg.addColorStop(1, "transparent"); g.fillStyle = mg; g.fillRect(0, 0, W, H);

  // floating dust
  for(const p of dust){
    p.vx *= .97; p.vy *= .97; p.vy += .004 * D;
    p.x += p.vx + .1 * D; p.y += p.vy;
    if(p.y > H * .8 || p.x < -20 || p.x > W + 20) Object.assign(p, spawn(false));
    g.globalAlpha = .75; g.fillStyle = p.c; g.fillRect(p.x, p.y, p.s, p.s);
  }
  g.globalAlpha = 1;

  // city
  flash *= .93;
  const base = H;
  for(const b of city){
    g.fillStyle = "#070b14"; g.fillRect(b.x, base - b.h, b.w, b.h);
    g.fillStyle = "rgba(255,122,0,.5)"; g.fillRect(b.x, base - b.h, b.w, 2 * D);
    for(const w of b.wins){
      const ce = window.cursorEnergy;
      let near = 0;
      if(ce && ce.e > .02){
        const dx = (b.x + w.x) / D - ce.x, dy = (base - b.h + w.y) / D - ce.y, d = Math.hypot(dx, dy);
        if(d < 190) near = Math.min(1, (1 - d / 190) * 1.6) * ce.e;
      }
      // windows are steady on their own; only near the cursor do they party (flicker + colour change)
      if(near > .05 && !reduce){
        if(w.t > 6) w.t = Math.random() * 3;                      // react right away when the cursor arrives
        if(--w.t < 0){ w.p = Math.random() < .8; w.pc = COLS[Math.random() * 4 | 0]; w.t = 2 + Math.random() * 5; }
      } else if(w.t < 6) w.t = 50;
      const party = near > .05 && w.p;
      const lit = w.on || flash > .3;
      g.globalAlpha = party ? Math.min(1, .8 + near) : (near > .05 && !w.p) ? .15 : lit ? .5 : .1;
      g.fillStyle = flash > .3 ? COLS[(t / 3 + w.x + w.y) % 4 | 0] : party ? w.pc : w.c;
      g.fillRect(b.x + w.x, base - b.h + w.y, 8 * D, 10 * D);
    }
  }
  g.globalAlpha = 1;
  // street glow
  const sg = g.createLinearGradient(0, H - 40 * D, 0, H);
  sg.addColorStop(0, "transparent"); sg.addColorStop(1, `rgba(34,243,255,${.15 + flash * .4})`);
  g.fillStyle = sg; g.fillRect(0, H - 40 * D, W, 40 * D);

  requestAnimationFrame(frame);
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
