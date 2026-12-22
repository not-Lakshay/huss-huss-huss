// Night town background: a quiet skyline with a few lit windows.
// It only redraws when something changes, so the CPU is free for pose tracking.
//  - near a moving mouse, windows softly light up
//  - window.partyFlash() lights the whole town on a combo (skipped with reduced motion)
// Lite mode for phones and low-end machines: fewer pixels and particles here and in effects.js,
// a smaller camera picture and paced tracking in camera.js.
const LITE = matchMedia("(pointer:coarse)").matches || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
{
const bg = document.getElementById("bg"), g = bg.getContext("2d");
const reduce = matchMedia("(prefers-reduced-motion:reduce)");
const COLS = ["#ff9a4d", "#ffd9a0", "#8fb8d8"];
let W, H, D, city = [], dirty = true;
let flash = 0, glow = 0, mx = 0, my = 0, lastMove = -1e9;

function build(){
  D = LITE ? 1 : Math.min(devicePixelRatio, 2); W = bg.width = innerWidth * D; H = bg.height = innerHeight * D;
  city = []; let x = -20 * D;
  while(x < W){
    const w = (60 + Math.random() * 90) * D, h = (60 + Math.random() * .24 * innerHeight) * D, wins = [];
    for(let wy = 16 * D; wy < h - 18 * D; wy += 24 * D)
      for(let wx = 12 * D; wx < w - 14 * D; wx += 20 * D)
        if(Math.random() < .5) wins.push({ x: wx, y: wy, c: COLS[Math.random() * 3 | 0], on: Math.random() < .3 });
    city.push({ x, w, h, wins }); x += w + (2 + Math.random() * 10) * D;
  }
  dirty = true;
}
let resizeT; addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(build, 150); }); build();
if(matchMedia("(pointer:fine)").matches)
  addEventListener("mousemove", e => { mx = e.clientX * D; my = e.clientY * D; lastMove = performance.now(); });
window.partyFlash = () => { if(!reduce.matches) flash = 1; };

function draw(){
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#070a11"); sky.addColorStop(1, "#142033");
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for(const b of city){
    const top = H - b.h;
    g.globalAlpha = 1; g.fillStyle = "#0a0f19"; g.fillRect(b.x, top, b.w, b.h);
    for(const w of b.wins){
      const x = b.x + w.x, y = top + w.y;
      const near = glow > .02 ? Math.max(0, 1 - Math.hypot(x - mx, y - my) / (170 * D)) * glow : 0;
      g.globalAlpha = Math.min(.9, (w.on ? .32 : .05) + near * .6 + flash * .55);
      g.fillStyle = w.c; g.fillRect(x, y, 7 * D, 9 * D);
    }
  }
  g.globalAlpha = 1;
}
function frame(now){
  const moving = !reduce.matches && now - lastMove < 100;
  glow += ((moving ? 1 : 0) - glow) * .08;
  flash *= .94;
  const active = glow > .02 || flash > .02;
  if(active || dirty) draw();
  dirty = active;                    // one last draw after things settle
  if(!active) glow = flash = 0;
  if(moving && !active) glow = .03;  // wake up
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
}
