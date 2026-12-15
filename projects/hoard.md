TURN/STAGE LEDGER
| Turn | Stage | Status | Notes |
|------|-------|--------|-------|
| 1 | Planning | ✅ | Created initial plan file |
| 2 | Build Release 1 | ✅ | Added HTML skeleton, responsive layout, diagnostics panel, and start button |
| 3 | TBD | ⏳ | Next build will append a row here |

RELEASES
1. **Release 1** – Basic mobile‑first layout, placeholder UI, and in‑app diagnostics.  
2. **Release 2** – Integrate Three.js WebGPU demo (or a simplified version) as the core visual.  
3. **Release 3** – Polish UI, add user controls, and improve performance metrics.

OPEN QUESTIONS
1. **What is the app’s primary purpose?**  
   Recommendation: Treat it as a showcase demo that lets users explore the “webgpu_compute_army” example on mobile browsers.  
2. **Which features from the Three.js PR should be included?** (full demo, simplified LOD, UI controls, etc.)  
   Recommendation: Start with a minimal UI that lets the user select soldier count and toggle shadows; defer advanced LOD optimizations to later releases.  
3. **What is the target audience/device range?** (high‑end phones, all browsers with WebGPU, fallback to WebGL?)  
   Recommendation: Aim for browsers that support WebGPU (Chrome 120+, Edge 120+); provide a WebGL fallback toggle for broader compatibility.

PER‑RELEASE DETAILS

**Release 1 – Scope**  
- **In‑Scope:** Mobile‑first HTML skeleton, responsive layout, in‑app diagnostics panel (FPS, GPU usage), simple “Start Demo” button.  
- **Out‑of‑Scope:** Full Three.js demo, advanced LOD, server‑side assets.  
- **Build Gates:** Verify on an Android Chrome device and an iOS Safari device that the page loads, the diagnostics panel updates, and the “Start Demo” button is tappable.  
- **Backlog:** Asset loading strategy, WebGPU feature detection, fallback to WebGL.

**Release 2 – Scope**  
- **In‑Scope:** Embed a trimmed version of the `webgpu_compute_army` example; UI controls for soldier count (e.g., 10 k, 100 k, 1 M) and shadow toggle.  
- **Out‑of‑Scope:** Full LOD pipeline, custom shaders beyond the example.  
- **Build Gates:** On the same devices as Release 1, confirm that the demo runs at ≥30 FPS for the lowest soldier count and that UI controls affect the scene in real time.  
- **Backlog:** Performance profiling, additional LOD levels, sprite‑based distant rendering.

**Release 3 – Scope**  
- **In‑Scope:** Polish UI (theme, icons), persistent settings, detailed diagnostics (CPU/GPU time, memory), optional WebGL fallback mode.  
- **Out‑of‑Scope:** Multiplayer or networking features.  
- **Build Gates:** User testing on at least three different mobile devices; verify that settings persist across page reloads and that the fallback mode works when WebGPU is unavailable.  
- **Backlog:** Export screenshots, shareable links, analytics.

FUTURE IDEAS
- Add a “battle” mode where soldiers follow a path.  
- Provide a “download assets” option for offline use.  
- Create a gallery of other Three.js WebGPU demos.  
- Implement a “share your configuration” URL shortener.

IMMUTABLE WORKING RULES
- Mobile‑first design; all UI must be usable with touch.  
- All diagnostics (FPS, errors, performance stats) appear inside the app UI, never only in DevTools console.  
- **Never** modify code before the plan is updated.  
- After every push, run a read‑back verification: open the page on a device and confirm the UI matches the plan description.  
- No stub data or fake assets; use real Three.js assets from the repository.

DECISION LOG
- 2026‑12‑15 08:30 UTC – Owner supplied only a GitHub PR link as the project description; plan created with placeholders and recommendations.  
- 2026‑12‑15 09:45 UTC – Added initial HTML skeleton for Release 1.

## RUN LOG (written by DevStream)
| Date | Tab | Result | What | Commit |
|---|---|---|---|---|
| 2026-12-15 18:49 | Main | built projects/hoard.html | Built Release 1 – mobile‑first layout, diagnostics panel, and Start Demo button. | 38cee03 |
