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
    $("loadTxt").textContent = `Loading pose model… ${(n / 1048576).toFixed(1)} / ${(total / 1048576).toFixed(1)} MB`;
  };
  $("load").classList.add("on"); show();
  try{
    await Promise.all(files.map(async ([f]) => {
      const r = await fetch(MP + f); if(!r.ok || !r.body) throw 0;
      const rd = r.body.getReader(), parts = []; got[f] = 0;
      for(;;){ const { done, value } = await rd.read(); if(done) break; parts.push(value); got[f] += value.length; show(); }
      if(f.endsWith(".tflite")) blobs[f] = URL.createObjectURL(new Blob(parts));
    }));
  }catch{ /* progress is a nicety: if it fails MediaPipe just downloads normally */ }
  $("loadTxt").textContent = "Starting tracker…"; $("loadBar").style.width = "100%";
  return blobs;
}

// ================= START =================
async function start(){
  $("start").disabled = true; audio().resume();
  if(!navigator.mediaDevices?.getUserMedia){ $("start").disabled = false; status("No camera access here: use Chrome or Safari, over https"); return; }
  try{
    status("Asking for camera…");
    video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: LITE ? 480 : 640 }, height: { ideal: LITE ? 360 : 480 }, frameRate: { ideal: 30 } }, audio: false });
    await video.play();
    $("demo").classList.add("off");
  }catch(err){
    $("start").disabled = false;
    status({ NotAllowedError: "Camera permission denied: allow it in the address bar / browser settings",
             NotFoundError: "No camera found",
             NotReadableError: "Camera is busy: close other apps using it" }[err.name] || "Camera error: " + err.message);
    return;
  }
  try{
    status("Camera on ✓ Loading pose model…");
    const blobs = await prefetchModel();
    const pose = new Pose({ locateFile: f => blobs[f] || MP + f });
    pose.setOptions({ modelComplexity: 0, smoothLandmarks: false, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    pose.onResults(r => { const lm = r.poseLandmarks; drawSkel(lm); if(lm) detect(lm, performance.now()); else status("No one in frame"); });
    await pose.initialize();
    $("load").classList.remove("on");
    $("start").textContent = "● Live"; $("game").disabled = false;
    status("Step back so your upper body is visible");
    let busy = false, lastEnd = 0, stepMs = 30;
    const loop = async () => {
      // Each tracking step blocks the page while it runs. On phones we pace it so tracking gets at most
      // about half the time: wait at least as long as the last step took (and >= 62 ms, ~15/s).
      // A fast phone still tracks ~15x a second; a slow one tracks less often but the page stays smooth.
      const now = performance.now();
      if(!busy && video.readyState >= 2 && (!LITE || now - lastEnd > Math.max(62 - stepMs, stepMs))){
        busy = true; const t0 = performance.now();
        try { await pose.send({ image: video }); }
        finally { busy = false; lastEnd = performance.now(); stepMs = stepMs * .7 + (lastEnd - t0) * .3; }
      }
      video.requestVideoFrameCallback ? video.requestVideoFrameCallback(loop) : requestAnimationFrame(loop);
    };
    loop();
  }catch(err){
    console.error(err); $("start").disabled = false; $("load").classList.remove("on");
    status("Pose model failed to load: " + (err?.message || err));
  }
}

$("start").onclick = start;
