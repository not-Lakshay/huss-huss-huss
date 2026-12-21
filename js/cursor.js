// Cursor effects (PC only): glitch lens + neon trail.
// Everything reacts only while the mouse moves and fades ~0.5 s after it stops.
{
if(matchMedia("(pointer:fine)").matches && !matchMedia("(prefers-reduced-motion:reduce)").matches){
  const cv = document.getElementById("dustfx"), c = cv.getContext("2d"), lens = document.getElementById("lens");
  const bars = [...lens.querySelectorAll("i")];
  let D = 1, pts = [], energy = 0, lx = 0, ly = 0, lastMove = 0, speed = 0;
  const size = () => { D = Math.min(devicePixelRatio, 2); cv.width = innerWidth * D; cv.height = innerHeight * D; };
  addEventListener("resize", size); size();
  addEventListener("mousemove", e => {
    const now = performance.now(), dx = e.clientX - lx, dy = e.clientY - ly;
    speed = speed * .7 + Math.hypot(dx, dy) * .3;
    lx = e.clientX; ly = e.clientY; lastMove = now;
    pts.push({ x: lx, y: ly, t: now });
  });
  document.addEventListener("mouseleave", () => lastMove = 0);

  function tick(){
    const now = performance.now();
    const moving = now - lastMove < 80;
    energy += ((moving ? Math.min(1, .35 + speed / 25) : 0) - energy) * (moving ? .25 : .12);   // fades ~0.5 s after stopping
    if(!moving) speed *= .85;

    // --- glitch lens ---
    if(energy > .02){
      const j = energy * 3;
      lens.style.opacity = energy.toFixed(2);
      lens.style.transform = `translate(${lx + (Math.random() - .5) * j}px,${ly + (Math.random() - .5) * j}px) scale(${.75 + energy * .35})`;
      lens.style.setProperty("--h", ((Math.random() < .15 ? 60 : 0) + Math.sin(now / 120) * 25 * energy).toFixed(0) + "deg");
      for(const b of bars){
        if(Math.random() < .25){
          b.style.top = (Math.random() * 100) + "%";
          b.style.transform = `translateX(${(Math.random() - .5) * 18 * energy}px)`;
          b.style.background = Math.random() < .5 ? "#22f3ff" : "#ff7a00";
          b.style.height = (1 + Math.random() * 4) + "px";
        }
      }
    } else if(lens.style.opacity !== "0"){ lens.style.opacity = "0"; }

    // --- neon trail (last ~260 ms of movement) ---
    pts = pts.filter(p => now - p.t < 260);
    c.clearRect(0, 0, cv.width, cv.height);
    if(pts.length > 1){
      c.lineCap = "round"; c.lineJoin = "round";
      for(let pass = 0; pass < 2; pass++){
        for(let i = 1; i < pts.length; i++){
          const a = pts[i - 1], b = pts[i], f = 1 - (now - b.t) / 260;          // newer = thicker, brighter
          c.strokeStyle = pass ? `rgba(255,255,255,${.85 * f})` : (i / pts.length > .5 ? `rgba(34,243,255,${.7 * f})` : `rgba(255,122,0,${.7 * f})`);
          c.lineWidth = (pass ? 1.6 : 6) * f * D;
          c.shadowColor = pass ? "transparent" : (i / pts.length > .5 ? "#22f3ff" : "#ff7a00");
          c.shadowBlur = pass ? 0 : 16 * D;
          c.beginPath(); c.moveTo(a.x * D, a.y * D); c.lineTo(b.x * D, b.y * D); c.stroke();
        }
      }
      c.shadowBlur = 0;
    }
    window.cursorEnergy = { x: lx, y: ly, e: energy };    // the background town reads this for party windows
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
}
