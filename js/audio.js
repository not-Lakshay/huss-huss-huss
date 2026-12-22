// ================= SOUND =================
// The clip has three "huss" breaths. Each swing plays the next one, so sound follows your arms.

const SLICES = [[0.03, 0.23], [0.255, 0.2], [0.455, 0.27]]; // [start, length] in seconds
let ac, buf = null, custom = false, next = 0;
const audio = () => ac || (ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" }));
async function loadSound(ab, isCustom){ buf = await audio().decodeAudioData(ab); custom = isCustom; next = 0; }
fetch("assets/huss.mp3").then(r => r.arrayBuffer()).then(ab => loadSound(ab, false))
  .catch(() => console.warn("Couldn't load assets/huss.mp3 (open the site through a server, not as a file)"));

function playOne(){                       // one huss
  if(!buf) return;
  const s = audio().createBufferSource(); s.buffer = buf; s.connect(audio().destination);
  if(custom) s.start();                   // custom file: play the whole thing
  else { const [o, l] = SLICES[next]; s.start(0, o, l); next = (next + 1) % 3; }
}
function playAll(){                        // all three, for the test button
  if(!buf) return;
  const s = audio().createBufferSource(); s.buffer = buf; s.connect(audio().destination); s.start(); next = 0;
}
$("file").onchange = async e => { const f = e.target.files[0]; if(!f) return;
  try { await loadSound(await f.arrayBuffer(), true); playOne(); }
  catch { $("tune").textContent = "Couldn't read that file: try an mp3 or wav"; } };
$("test").onclick = () => { audio().resume(); playAll(); };
