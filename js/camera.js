// ================= MODEL DOWNLOAD WITH PROGRESS =================
// Downloads the three big model files ourselves so we can show a real progress bar (~12 MB).
// The model file is handed to MediaPipe directly; the other two land in the browser cache it reads from.
async function prefetchModel(){
  const simd = WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]));
  const files = [
    [simd ? "pose_solution_simd_wasm_bin.wasm" : "pose_solution_wasm_bin.wasm", simd ? 6104372 : 5994571],
    ["pose_solution_packed_assets.data", 2962288],
    ["pose_landmark_lite.tflite", 2819824],
  ];
  const total = files.reduce((a, f) => a + f[1], 0), got = {}, blobs = {};
  const show = () => {
    const n = Object.values(got).reduce((a, b) => a + b, 0), pct = Math.min(100, n / total * 100);
    $("loadBar").style.width = pct + "%";
    $("loadTxt").textContent = `Loading… ${Math.round(pct)}%`;
  };
  show();
  try{
    await Promise.all(files.map(async ([f]) => {
      const r = await fetch(MP + f); if(!r.ok || !r.body) throw 0;
      const rd = r.body.getReader(), parts = []; got[f] = 0;
      for(;;){ const { done, value } = await rd.read(); if(done) break; parts.push(value); got[f] += value.length; show(); }
      if(f.endsWith(".tflite")) blobs[f] = URL.createObjectURL(new Blob(parts));
    }));
  }catch{ /* progress is a nicety: if it fails MediaPipe just downloads normally */ }
  $("loadTxt").textContent = "Almost ready…"; $("loadBar").style.width = "100%";
  return blobs;
}

// The tracker is built once and reused, so stopping and starting again is quick.
let poseReady = null;
function getPose(){
  return poseReady ||= (async () => {
    const blobs = await prefetchModel();
    const pose = new Pose({ locateFile: f => blobs[f] || MP + f });
    pose.setOptions({ modelComplexity: 0, smoothLandmarks: false, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    pose.onResults(r => {
      if(document.body.dataset.state !== "live") return;      // a late result after Stop
      drawSkel(r.poseLandmarks); detect(r.poseLandmarks, performance.now());
    });
    await pose.initialize();
    return pose;
  })().catch(err => { poseReady = null; throw err; });        // let the next Start try again
}

// ================= START / STOP =================
let run = 0;            // goes up on every start and stop, so anything left over from an old run knows to quit
let stream = null, busy = false, awake = null;
const MAX_ERRORS = 30;  // failed frames in a row before giving up (about a second)

// Nobody touches the screen while swinging, so ask the phone not to dim or lock it while the camera is on.
async function keepAwake(){
  try{ awake = await navigator.wakeLock?.request("screen"); if(!stream) letSleep(); }
  catch{ /* low battery, or the browser says no: it just dims as usual */ }
}
function letSleep(){ awake?.release(); awake = null; }
document.addEventListener("visibilitychange", () => { if(stream && document.visibilityState === "visible") keepAwake(); });   // the browser drops it when you leave

async function start(){
  const me = ++run;
  audio().resume();
  if(!navigator.mediaDevices?.getUserMedia){ status("No camera access here: use Chrome or Safari, over https"); return; }
  $("start").disabled = true; status("");
  let s;
  try{
    s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: LITE ? 480 : 640 }, height: { ideal: LITE ? 360 : 480 }, frameRate: { ideal: 30 } }, audio: false });
  }catch(err){
    stop({ NotAllowedError: "Camera blocked: allow it in your browser settings",
           NotFoundError: "No camera found",
           NotReadableError: "Camera is busy: close other apps using it" }[err.name] || "Camera error: " + err.message);
    return;
  }
  stream = s; keepAwake();
  s.getVideoTracks()[0].onended = () => { if(me === run) stop("Camera disconnected"); };
  setState("loading"); $("load").classList.add("on");
  try{
    video.srcObject = s; await video.play();
    const pose = await getPose();
    if(me !== run) return;                                     // stopped while loading
    $("load").classList.remove("on");
    newSession(); resetScore(); setState("live");
    status("Step back so your upper body is visible");
    trackLoop(pose, me);
  }catch(err){
    if(me !== run) return;
    console.error(err); stop("Couldn't load the tracker: check your connection and try again");
  }
}

function stop(message = ""){
  run++;
  stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; letSleep();
  endGame(); drawSkel(null);
  $("load").classList.remove("on"); $("settings").hidden = true; $("gear").setAttribute("aria-expanded", false);
  $("start").disabled = false; setState("idle"); status(message);
}

// One bad frame must not end tracking, so errors are caught and the next frame is always scheduled.
function trackLoop(pose, me){
  // Each tracking step blocks the page while it runs. On phones we pace it so tracking gets at most
  // about half the time: wait at least as long as the last step took (and >= 62 ms, ~15/s).
  // A fast phone still tracks ~15x a second; a slow one tracks less often but the page stays smooth.
  let errors = 0, lastEnd = 0, stepMs = 30;
  const next = () => video.requestVideoFrameCallback ? video.requestVideoFrameCallback(step) : requestAnimationFrame(step);
  const step = async () => {
    if(me !== run) return;
    if(!busy && video.readyState >= 2 && (!LITE || performance.now() - lastEnd > Math.max(62 - stepMs, stepMs))){
      busy = true; const t0 = performance.now();
      try{ await pose.send({ image: video }); errors = 0; }
      catch(err){
        if(++errors === 1) console.error(err);
        if(errors >= MAX_ERRORS && me === run){ poseReady = null; stop("Tracking stopped working: press start to try again"); }
      }
      finally{ busy = false; lastEnd = performance.now(); stepMs = stepMs * .7 + (lastEnd - t0) * .3; }
    }
    if(me === run) next();
  };
  next();
}

$("start").onclick = start;
$("stop").onclick = () => stop();
