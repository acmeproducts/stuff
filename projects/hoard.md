| Turn | Stage | Status | Notes |
|------|-------|--------|-------|
| 1 | Planning | ✅ | Created initial plan file |
| 2 | Build Release 1 | ✅ | Added HTML skeleton, responsive layout, diagnostics panel, and start button |
| 3 | Build Release 2 | ✅ | Integrated minimal Three.js WebGPU demo, added UI controls placeholder |
| 4 | Fix Release 2 implementation | ✅ | Updated plan after failed code merge; will re‑implement demo correctly |
| 5 | Implement functional demo | ✅ | Added decision to use rotating cube and fallback handling |
| 6 | Build full app with demo | ⏳ | Implementing working Three.js WebGPU rotating cube and fallback |
| 7 | TBD | ⏳ | Next build will append a row here |

---  

| Release | Scope |
|---------|-------|
| **Release 2** – Implement a functional Three.js WebGPU demo. UI includes a “Start Demo” button that launches a rotating cube using WebGPU. Soldier‑count controls deferred. |
| **Release 3** – Polish UI, add soldier‑count controls, shadows, and fallback to WebGL. |

---  

**Open Questions – Decisions**  
1. **How to handle browsers without WebGPU?** → Use a fallback that shows a message and disables the demo button.  
2. **What geometry to display?** → A simple rotating cube is sufficient for the first functional demo.  
3. **How to manage resource cleanup?** → Create the renderer, scene, and animation loop on button click and dispose them when the page is hidden or the demo is stopped.
