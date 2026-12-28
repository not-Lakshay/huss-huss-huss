// ================= SWING DETECTION =================
// Average wrist x in shoulder-widths. A swing = arms reach a turning point after travelling far enough.
// Fires at the turn itself (with a tiny return threshold), so the sound lands on the beat.
// How it measures:
//  - each wrist is measured RELATIVE TO THE CHEST CENTRE (midpoint of the shoulders), not the camera frame,
//    so twisting your torso or shifting your body doesn't fake or cancel a swing
//  - distances are divided by your BODY SIZE (largest shoulder width in the last 2 seconds), not this frame's
//    shoulder width, which shrinks whenever you twist
//  - fast arms blur and lose confidence for a frame or two: we keep the last good value instead of resetting
//  - both hands must be raised to about chest height; swinging with arms hanging down is ignored
//  - a swing counts when the arms turn around after travelling far enough, with both arms going the same way
const SCALE_MS = 2000;   // short enough that stepping back from the camera is picked up quickly
let smooth = null, sL = null, sR = null, dir = 0, extreme = null, lastTurn = null;
let widths = [], bodyScale = 0, lastSeen = 0, lastL = null, lastR = null;
let handsLineY = null, upL = false, upR = false, handsUp = false;   // read by effects.js to draw the guide line
function resetTracker(){ smooth = sL = sR = extreme = lastTurn = null; dir = 0; }              // forget the current swing
function newSession(){ resetTracker(); lastL = lastR = handsLineY = null; widths = []; upL = upR = handsUp = false; }   // forget the person too
function detect(lm, now){                                     // lm is missing when nobody is in the picture
  if(!lm){ status("Step back so I can see you"); if(now - lastSeen > 500) resetTracker(); return; }
  const ls = lm[11], rs = lm[12];
  if(ls.visibility < .4 || rs.visibility < .4){ status("Step back so I can see your shoulders"); if(now - lastSeen > 500) resetTracker(); return; }
  const sw = Math.hypot(ls.x - rs.x, ls.y - rs.y);
  widths.push({ v: sw, t: now });
  while(now - widths[0].t > SCALE_MS) widths.shift();
  bodyScale = Math.max(0.08, ...widths.map(w => w.v));          // covers a whole swing, so a twist never shrinks it
  const cx = (ls.x + rs.x) / 2;

  // Hands must be UP (about chest height or higher). Swinging with arms hanging down doesn't count.
  // The line sits halfway down the torso: from the hips if they're visible, otherwise estimated
  // from shoulder width (a torso is ~1.5 shoulder-widths long). Landmark y grows downwards.
  const asp = (typeof video !== "undefined" && video.videoWidth) ? video.videoWidth / video.videoHeight : 4 / 3;
  const shY = (ls.y + rs.y) / 2, hl = lm[23], hr = lm[24];
  const torso = hl && hr && hl.visibility > .5 && hr.visibility > .5
    ? (hl.y + hr.y) / 2 - shY
    : 1.5 * Math.hypot((ls.x - rs.x) * asp, ls.y - rs.y);
  handsLineY = shY + torso * 0.5;

  // wrists: use them if reasonably confident, otherwise hold the last good value briefly
  const lw = lm[15], rw = lm[16];
  let l = lw.visibility > .3 ? (lw.x - cx) / bodyScale : null;
  let r = rw.visibility > .3 ? (rw.x - cx) / bodyScale : null;
  if(l !== null) lastL = { v: l, t: now }; else if(lastL && now - lastL.t < 350) l = lastL.v;
  if(r !== null) lastR = { v: r, t: now }; else if(lastR && now - lastR.t < 350) r = lastR.v;
  if(l === null || r === null){ status("Step back so I can see both arms"); if(now - lastSeen > 500) resetTracker(); return; }
  lastSeen = now;
  // up/down per hand, holding the last answer briefly through blurry frames like the x positions
  if(lw.visibility > .3) upL = lw.y < handsLineY;
  if(rw.visibility > .3) upR = rw.y < handsLineY;
  handsUp = upL && upR;
  if(!handsUp){ status("Raise both hands above the line"); resetTracker(); return; }
  status("");

  const a = 0.7;
  sL = sL === null ? l : sL * (1 - a) + l * a;
  sR = sR === null ? r : sR * (1 - a) + r * a;
  smooth = (sL + sR) / 2;
  meter(smooth);
  const minSwing = 1.0 - $("sens").value * 0.07;                // ~0.93 strict .. ~0.3 loose (in body widths)
  const back = minSwing * 0.18;                                    // how far back counts as "turned"

  if(extreme === null){ extreme = { m: smooth, l: sL, r: sR }; lastTurn = { ...extreme }; return; }
  if(dir === 0){ if(Math.abs(smooth - extreme.m) > back){ dir = Math.sign(smooth - extreme.m); extreme = { m: smooth, l: sL, r: sR }; } return; }
  if((dir > 0 && smooth > extreme.m) || (dir < 0 && smooth < extreme.m)){ extreme = { m: smooth, l: sL, r: sR }; return; }
  if(Math.abs(smooth - extreme.m) < back) return;

  // turned around: real swing = far enough overall, and both arms went the same way
  const dm = extreme.m - lastTurn.m, dl = extreme.l - lastTurn.l, dr = extreme.r - lastTurn.r;
  const sameWay = Math.sign(dl) === Math.sign(dm) && Math.sign(dr) === Math.sign(dm)
               && Math.abs(dl) >= minSwing * 0.35 && Math.abs(dr) >= minSwing * 0.35;
  const counted = Math.abs(dm) >= minSwing && sameWay;
  if(counted) onSwing(now, toScreen({ x: (lw.x + rw.x) / 2, y: (lw.y + rw.y) / 2 }));
  if(Math.abs(dm) > minSwing * 0.3) tuneInfo(Math.abs(dm), minSwing, counted, sameWay);
  lastTurn = extreme; dir = -dir; extreme = { m: smooth, l: sL, r: sR };
}

// live arm meter: shows where the tracker thinks your arms are (mirrored to match the video)
function meter(m){
  const el = document.getElementById("meterDot"); if(!el) return;
  const pct = Math.max(0, Math.min(100, 50 - m * 30));
  el.style.left = pct + "%";
}
