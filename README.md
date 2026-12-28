# HUSS HUSS HUSS 🏀

**Swing your arms in front of your webcam and it plays the "huss huss huss" meme sound.**

Raise both hands to chest height, then every swing = one *huss*. Three fast swings = a combo. Runs entirely in the browser, on laptop or phone.

### ▶ [huzzer.vercel.app](https://huzzer.vercel.app)

![Huss Huss Huss: a quiet night-city page with a stick figure swinging its arms and a Start camera button](assets/screenshot.jpg)

<!-- DEMO GIF: record ~5 s of yourself hussing (Win+G on Windows), save as assets/demo.gif and uncomment:
![Demo](assets/demo.gif)
-->

---

## What it is

A fun take on the late-2026 *"In this town everybody goes out partying… except me"* meme, where a Roblox character dribbles a basketball and pants **"huss, huss, huss"**. Here *you* are the one hussing: swing both arms left ↔ right and the site breathes with you.

- **Every swing plays one huss**, timed to the moment your arms turn around, so the sound lands on the beat
- **Combos**: three quick swings in a row and the whole town lights up
- **30-second challenge** with a best score saved in your browser
- **Calm by default**: a quiet night town and one button; the score and controls appear once the camera is on
- **Private by design**: the camera never leaves your device; nothing is recorded or uploaded

## How the swing detection works

Pose tracking is done by [MediaPipe Pose](https://developers.google.com/mediapipe) (lite model, running in the browser via WebAssembly). It gives 33 body landmarks per frame; the detector only needs four of them: both **shoulders** and both **wrists**.

```mermaid
flowchart LR
  A[Webcam frame] --> B[MediaPipe Pose<br/>33 landmarks]
  B --> H{Both hands raised<br/>to chest height?}
  H -- no --> B
  H -- yes --> C[Wrists relative to<br/>chest centre]
  C --> D[Divide by body size]
  D --> E{Arms turned around<br/>after a big enough swing?}
  E -- "yes, both arms same way" --> F[🔊 huss]
  E -- no --> C
```

The interesting part is what it measures against, because the obvious approaches all broke on real movement:

| Problem | What went wrong | Fix |
|---|---|---|
| **Torso twist** | Measuring wrists against the camera frame: when you swing, your torso twists and your shoulders look narrower, which faked or cancelled swings | Wrists are measured **relative to the chest centre**, divided by your **body size** (the widest your shoulders have looked in the last 2 seconds), so twisting doesn't shrink it |
| **Clapping / arms in & out** | Using the midpoint of both hands: when one hand got hidden, the midpoint jumped and counted as a swing | Both wrists must **travel the same direction**, each far enough |
| **Motion blur** | Fast arms make the model lose confidence for a frame, which reset the tracker mid-swing | The last good wrist position is held for up to 350 ms |
| **Arms hanging down** | Swinging relaxed arms by your sides still moved the wrists left and right, so it counted | Both hands must be **raised to about chest height**: halfway down the torso, measured from the hips when visible or estimated from shoulder width. A dashed guide line shows where if your hands are too low, and the hand dots turn green when high enough |
| **Jitter** | Tiny wobbles at the end of a swing counted as extra swings | A turn only counts after the arms come back a minimum distance (hysteresis) |

A swing is counted at the **turning point** (when your arms reverse direction), not at the end of a gesture. That's why the sound feels instant instead of lagging behind.

## Running smoothly on phones

Phones and low-end machines get a **lite mode** automatically:

- The night town is drawn at a lower resolution, and only redrawn when something in it changes.
- Pose tracking is paced so it uses at most about half of each phone's time, leaving the rest for the page.
- The screen stays on while the camera is on, because nobody touches it while swinging.
- The camera picture is smaller, and there are fewer particles and no text shadows. The page itself uses no blur or glow, which are expensive on mobile GPUs.

When lite mode was first added, on a simulated slow phone (6× CPU slowdown) the page went from **16 to 59 fps** when idle and from **2 to 31 fps** with the camera on. The detector has tests confirming it still counts swings when phones track only 10–15 times a second.

The ⚙ settings panel (once the camera is on) shows the size of your last swing vs. what's needed, so the **Sensitivity** slider can be tuned in seconds.

## Tests

The detector is covered by simulated-movement tests: realistic swings with twisting, drifting, blur and stepping back must count (including at slower phone tracking rates), and swaying, arms hanging down, clapping, opposite-direction arms, jitter and a hand leaving the frame must not.

```bash
npm test
```

```
✔ counts a plain left-right swing (about 3 per second)
✔ still counts when the torso twists and the shoulders look narrower
✔ still counts when the whole body drifts sideways
✔ still counts when fast arms blur and wrists drop out for a frame
✔ counts soon after stepping back from the camera
✔ ignores the whole body swaying with arms resting
✔ ignores bringing the arms together (clapping)
✔ ignores arms moving in opposite directions
✔ ignores standing still with tracking jitter
✔ ignores a hand that keeps leaving the frame
✔ small swings count on high sensitivity but not on low
✔ still counts at a phone's slower tracking rate (15 and 10 per second)
✔ ignores swinging with the arms hanging down (hands at hip level)
✔ ignores it with arms down even when the hips are visible
✔ counts with hands raised to chest height when the hips are visible
✔ stops counting the moment the hands drop, and resumes when raised
✔ walking out of the picture and back in doesn't count as a swing
✔ swings after time runs out don't change the score
✔ closing the results goes back to free play
✔ stopping during the countdown cancels the challenge
```

## Run it locally

The camera only works on `localhost` or `https`, so serve the folder instead of opening the file:

```bash
npx serve .
# open http://localhost:3000
```

No build step and no backend: plain HTML, CSS and JavaScript.

## Project structure

```
index.html            page structure
css/style.css         calm theme, layout, what shows in each state (fits one screen, no scrolling)
js/background.js      night town, redrawn only when something changes; lite mode
js/dom.js             shared elements and helpers
js/audio.js           loads the clip, plays one "huss" slice per swing
js/effects.js         pops, sparks, combo glitch, skeleton overlay
js/game.js            score, streaks, 30-second challenge, settings
js/detector.js        swing detection (the core logic)
js/camera.js          camera start/stop, model download with progress, tracking loop
assets/huss.mp3       the three "huss" breaths
tests/                detector and challenge tests (Node's built-in test runner)
```

## Credits

- Meme: the *"Huss Huss Huss / In this town everybody goes out partying"* Roblox clip by TikTok creator @larpniverse (Nov 2026). This is a fan-made toy, not affiliated with them.
- Pose tracking: [MediaPipe Pose](https://github.com/google/mediapipe) by Google
- Fonts: Bungee and Chakra Petch (Google Fonts)

Made for fun by [@not-Lakshay](https://github.com/not-Lakshay).
