// Shared page elements and helpers used by the other scripts.
// (Plain scripts share top-level const/let/function names, so load order matters: see index.html.)
const MP = "https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/";   // MediaPipe Pose files
const $ = id => document.getElementById(id);
const video = $("video"), skel = $("skel"), sctx = skel.getContext("2d");
const fx = $("fx"), fctx = fx.getContext("2d"), stage = $("stage");
const status = t => { if($("status").textContent !== t) $("status").textContent = t; };   // "" hides it
const setState = s => document.body.dataset.state = s;                        // idle | loading | live
