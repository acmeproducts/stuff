# Cassette — Master Plan
Target code: `projects/cassette.html`
Authority: this file only.

## 0) TURN/STAGE LEDGER
| Date | Turn/Stage | Status | Notes |
|---|---|---|---|
| 2026-10-25 | Plan seeded | Done | Owner brief captured; defaults recommended; no code yet. |
| 2026-10-25 | Plan delivered ("tell me") | Done | Full plan written per house standard; awaiting build go‑ahead. |
| 2026-10-25 | R1 build | Done | First playable tape built (commit b9df5c7): cassette screen, reels, transport, local files, drawer, in‑app diagnostics. |
| 2026-10-27 | Sound direction | Done | Owner: need real tape deck + button noises; approved storing sound files in repo. |
| 2026-10-27 | Form factor direction | Done | Owner: "if it is a cell phone it is a walkman if it is a tablet it is the old carry unit with the handle". |
| 2026-10-27 | R5 adaptive build | Done | One file, two looks (commit 8f872b0): phone=Walkman, tablet=carry unit; in‑app look toggle; look shown in diagnostics. |
| 2026-10-30 | Orientation direction | Done | Owner: walkman always displays vertical regardless of phone orientation. |
| 2026-10-30 | Launch + portrait lock build | Done | Commit 3881cb2 landed BOTH: OPEN APP launch screen (one tap unlocks audio, tries fullscreen) AND the Walkman portrait lock (CSS 90° rotation, carry unit rotates free, orientation + lock state in diagnostics). |
| 2026-10-30 | Plan sync | Done | Ledger corrected: plan previously said portrait‑lock code was "next" but it was already in the shipped file. Next: tape sound pass (hiss + deck thunk) as synth fallback until real sound files exist. |
| 2026-11-03 | Layout full‑screen fix | Done | Adjusted layout so the cassette player fills the whole screen in portrait and uses full width in landscape. |
| 2026-11-05 | Add synthetic tape hiss & deck‑engage thunk (fallback) | Done | Implemented WebAudio synthesis and hooked into transport buttons. |
| 2026-11-05 | **Open Questions – Visual Config** | **Planned** | Need detailed specs for three visual modes: (1) Walkman‑style 80s cassette (fixed horizontal in landscape, vertical in portrait), (2) Reel‑to‑reel unit, (3) Full‑screen big cassette that occupies the whole screen with minimal floating controls. |
| 2026-11-05 | **Next build step** | **Planned** | Add a configuration UI (e.g., a toggle or dropdown) to switch between the three visual modes and implement the corresponding CSS/HTML changes. |
| 2026-11-12 | **Open Questions – Playback Sources** | **Planned** | Expand playback sources: integrate public streaming APIs (Icecast directories, TuneIn, Radio Garden, Internet Archive audio, KOCI Radio 88.5, NPR, BBC). |
| 2026-11-12 | **Open Questions – Music Selector UI** | **Planned** | Design a discreet way to select music (e.g., hidden drawer, swipe‑up panel, tap‑to‑show overlay, or a small floating button). |
| 2026-11-12 | **Open Questions – Realism Enhancements** | **Planned** | Add realistic animations (reel spin speed, wobble, tape flutter), motor hum, optional haptic feedback. |
| 2026-11-20 | **New Tasks – Playback Sources Integration** | **Planned** | 1. Add Icecast preset list. 2. Add TuneIn placeholder (future API). 3. Add Radio Garden placeholder. 4. Add Internet Archive collection list. 5. Add KOCI Radio 88.5 preset. 6. Add NPR and BBC presets. |
| 2026-11-20 | **New Tasks – Skinning / Visual Modes** | **Planned** | 1. Keep existing three skins (Walkman, Reel‑to‑Reel, Full‑Screen). 2. Add “Custom Skin” toggle allowing user to upload a PNG overlay. 3. Add “Skin Picker” button in hidden UI that cycles through preset skins. |
| 2026-11-20 | **New Tasks – Configuration Persistence** | **Planned** | Store selected visual mode, selected skin (including custom PNG data URL), and last used source in `localStorage`. Restore on app launch. |
| 2026-11-20 | **Next build step** | **Planned** | Update plan with detailed subtasks for each new feature (playback source integration, skinning UI, persistence). |
| 2026-11-24 | **Plan update – concrete next‑step breakdown** | **Done** | Added detailed subtasks for playback sources, skinning UI, and persistence; clarified UI options for music selector and realism tweaks. |
| 2026-11-25 | **Added detailed next‑step breakdown** | **Done** | Recorded concrete subtasks for playback source integration, skin picker UI, and localStorage persistence. |
| 2026-11-26 | **Added skin picker UI and persistence** | **Done** | Implemented skin picker button, custom skin upload, and saved selections in localStorage; updated UI to reflect current skin; added ledger entry. |
| 2026-11-30 | Owner batch: BBC + KROQ chips; drawer closes and plays on any pick; double-tap label = look config (body, spindles, label incl. electronic meter); double-tap REW/FF = prev/next song; Spotify in-app Web Playback SDK restored (needs re-sign-in for new scopes); Spotify/Recent chevrons made subtle | Done (lab only) | Cause of Spotify 404s: no active device; SDK registers the page as a device, app-launch stays as fallback. Meter is simulated (radio streams are cross-origin). Stream URLs and SDK on Android Chrome unverified on device. |
| 2026-11-30 | Removed simulated meter; added microphone visualizer overlay (long-press label menu, VISUALIZER tab): Bars, Scope, Rings (live) + Timeline and Spectrogram (20 min history, pinch zoom, drag scroll, LIVE button) | Done (lab only) | Tested with a fake mic in desktop Chromium. Real phone mic, permission prompt and whether the mic lowers speaker volume are unverified. |
| 2026-11-30 | One menu on double-tap of the tape label with LOOK / VISUALIZER / LOG tabs; long-press removed (it clashed with double-tap) | Done (lab only) | Resolves gesture conflict. |
| 2026-11-30 | QA pass: 79 automated checks on phone, landscape and tablet sizes with mocked radio, Spotify and mic (chips, close-and-play, label menu, look persistence, 5 visualizer modes, drag/pinch, double-tap skip local + Spotify). Fixed: invalid toast/tape-line CSS, pinch crash guard, shorter SDK wait | Done (lab only) | Not verified on a real phone: mic, Spotify in-app player, BBC/KROQ stream URLs. |
| 2026-12-01 | Owner QA on phone: rewind double-tap, Spotify unreliable, KROQ dead, visualizer buried and plain | Done (lab only) | Causes from log: (1) single tap seeked before the double tap registered, and the preview player has no skip; (2) phone was still on the old Spotify token so the in-app player was never tried, and the app wake-up did not wait for the device list; (3) KROQ's Streamtheworld address returns format-unsupported; BBC World Service did play. Changes: delayed nudge; preview skip via playlist/album track list; auto re-sign-in then resume; device polling + transfer playback; KROQ and BBC try several addresses then the station directory; visualizer is its own VISUALIZER button/sheet/fullscreen run mode with 9 styles (tubes, spiral, fireflies, VU meters, pulse, neon bars, scope, timeline, spectrogram), 5 palettes, sensitivity/smoothness/glow, auto-run while music plays. 113 automated checks pass. Not verified on phone: real mic, in-app Spotify player on Android, KROQ/BBC addresses. |
| 2026-12-01 | Owner round 3 (screenshots): remove superfluous text, bigger title and buttons, fill the screen, bar visualizer on the electronic label, buttons inside visualizer, real-cassette eject and chunky button sounds, visualizer redo | Done (lab only) | Removed brand text and LOOK button (layout moved to the label menu). Label/title scale with the cassette; layout fills the screen; buttons 60px+ with latching Play. Eject sound rebuilt from noise and thumps (no sweep, no deck-engage); buttons get press and release sounds. Visualizer: tap the dot beside the power light; 12 styles incl. bouncing orb (kicks on beats, bounces off walls), sunburst rays, ridgeline; per-style settings (colors incl. custom, sensitivity, smoothness, glow, style-specific); export/import JSON; timelines run left to right in pages with positive clock; all six buttons inside the visualizer, eject closes it and opens the drawer; electronic label shows live mic bars. Not verified on a phone or tablet. |
| 2026-12-03 | Radio forward/back keys step through saved chips; confirm before removing a chip; one backup file (stations, recent list, look, visualizer, layout) with export/import from the visualizer menu | Done (lab only) | Import merges (adds new stations and recent items, keeps existing) and validates every field (https only, id patterns). GitHub sync not built: repo is public so a listening history would be exposed; recommended file backup instead. |
| 2026-12-05 | Owner: #album search tag becomes #artist | Done (lab only) | Tag list, search and preview-skip (artist top tracks) updated. |
| 2026-12-12 | Owner: remove the deliberate tape hiss | Done (lab only) | The synthetic hiss that played under radio and local tapes is removed; button and eject sounds are unchanged. Reverses the 2026-11-05 hiss decision. |
| 2026-12-13 | Owner: not enough volume through Bluetooth earbuds | Shipped, cause not confirmed on device | Most likely cause: the visualizer and the electronic label's meter open the microphone, and Android then switches Bluetooth earbuds to phone-call mode (quiet, thin sound). Change: while a Bluetooth audio device is connected, the visualizer does not auto-run and the label meter does not open the mic; if earbuds connect while it is running on auto, it closes. Manual RUN still works with a warning. Log build v4 records the audio devices seen. 7 Bluetooth checks + 66 phone checks pass (two unrelated persistence checks flaked once and passed on rerun). |
| 2026-12-18 | Owner: Spotify sign-in keeps failing with "code_verifier was invalid" on one device only | Shipped, cause on that device not confirmed | That error means the one-time sign-in note sent back to Spotify did not match the one the attempt started with. Change (both pages): each attempt gets its own id carried through Spotify; the note is filed under that id in localStorage, sessionStorage and a cookie; double taps start only one attempt; a stale note can no longer be sent; if the note is missing on return (trip ended in another browser or app) sign-in restarts once from the current browser, never in a loop. The log records whether the note was found. 20 sign-in checks, 15 pairing checks and 66 phone checks pass. |
| 2026-12-18 | Owner: page says signed in to Spotify, then search says sign in | Shipped, not confirmed on that device | Same pattern as the watch: the device's browser does not keep localStorage, so the sign-in was saved and immediately gone. Change: cassette now uses the storage layer from the watch page (memory, checked localStorage, cookie fallback) for the Spotify sign-in and settings; the log notes when localStorage is not kept (log build v6). 15 checks with storage forced to fail two ways and normal, plus 66 phone checks, pass. Stations and recent list are too big for a cookie, so on such a device they last only until the page is closed. |
| 2026-12-18 | Owner enhancements: #playlist + Enter lists all my playlists; drag the tape label for volume; press and hold the label to mute with an ✕ to unmute; eject must not stop the music; voice control suggestion | Done (lab only) | Playlists modal (all pages of /me/playlists, tap to play; needs one more Spotify sign-in for the playlist permission). Label is one gesture surface: sideways drag = volume (follows the 90° walkman rotation), hold 0.6 s = mute with a MUTED ✕ badge, double tap = menu as before. Volume drives the player, the in-app Spotify player and the Spotify device. Eject only opens the drawer; playback continues until something else is picked. Media Session added (lock screen, headset, watch and assistant play/pause/stop/next for radio and tapes). 76 new checks at phone, landscape, rotated and tablet sizes + 66 phone regression pass. Known test artifact: the headless browser occasionally wipes all localStorage on reload (whole store, not app code; no clear() in the page). |
| 2026-12-18 | Owner: volume, mute and playlist list work; landscape does not go landscape | Done (lab only) | Cause: the 2026-10-30 rule "walkman always displays vertical" turned the walkman layout 90° in landscape. Owner now wants landscape to be landscape, so the rotation lock is retired (graveyard: walkman portrait lock). The walkman and carry layouts both fill a landscape screen; checked at 700x360 and 825x400. 75 of 76 checks pass; the one failure is the known test-browser storage wipe on reload. |
| 2026-12-21 | Owner: when the network interrupts play, stop the spindles and show a pterodactyl swooping in and eating a caveman (skin robe, spear); if it cannot self-heal, sound an alert that rotates between a pterodactyl squawk, a crowd groan and a falling rock; add a subtle way to test it | Done (lab only) | Radio only. Detection: the live stream's clock stops for 4 s, the browser goes offline, or the stream errors. Reels pause, a modal shows the animated scene, and the page reconnects by itself (4 s, then every 8 s, then every 20 s; at once when the browser is back online). After 30 s without recovery one alert sound plays, the next in the rotation each time. TRY NOW retries, STOP gives up. Hidden test: triple-tap the red power light (about 9 s outage with alert, then recovery; with nothing playing it just shows the scene and plays the next sound). 18 of 19 outage checks pass (the one miss was the test counting two log lines; corrected) and the 66 phone checks pass. Sounds are synthesized and unheard by me. |
| 2026-12-21 | Owner: the power light is too small to tap (reads as a double tap on the label); test trigger should be press-and-hold anywhere that is not the tape label | Done (lab only) | Test outage now starts with a 1.2 s press and hold away from the label, buttons and open panels; the power-light triple tap is removed. Holding the label still mutes. Checked at phone and tablet sizes. |
| 2026-12-21 | Owner: SoCal Tape Maker sign-in fails "redirect_uri: Not matching configuration"; use what cassette already has | Shipped, real sign-in not confirmed | socal.html returns through cassette's approved address with state "socal."; cassette.html forwards that to socal.html and ignores it in its own sign-in handler. Two-line change; cassette's own sign-in is unchanged. See projects/socal.md. |
| 2026-12-30 | Owner: cassette (phone, Chrome) stops as soon as another app takes focus, so it also stops on the lock screen | Investigating | Nothing in the page pauses on leaving it, and Chrome normally keeps an audio stream playing in the background, so the cause is not known yet. Added diagnostics (log build v11): technical events go to the owner's relay (no song or playlist names, no search words, no sign-in data), including what the browser does when the page is left (hidden, pagehide, freeze, resume) and every audio pause. Next: read the log after one reproduction. |
| 2026-12-30 | Owner: the background stop looks radio-station specific | Fix shipped for the likely cause; not confirmed on device | Stations delivered as HLS (.m3u8) were played by a script player (hls.js), which needs the page's scripts to keep running; browsers throttle or freeze those in the background, so such stations stop while plain MP3/AAC streams carry on. Change: when the browser can play HLS itself (Android Chrome, Safari) the page hands it the stream directly and uses the script player only elsewhere; the log records which player was used. 4 checks across both pages pass. Which of the owner's stations stop is not known yet; the diagnostics will show it. |
| 2027-01-02 | Owner: BBC is the station that stops in the background; a Spotify playlist stopped by other audio cannot be restarted where it left off (had to reload, pick the playlist, skip forward) | Spotify fix done (lab only); BBC awaiting a log | Phone log confirms the Spotify part: every Play press sent `PUT /me/player/play` and got 404 NO_ACTIVE_DEVICE, and the in-page Spotify player answered `Device not found` after Chrome froze the page. Change: the playlist, song and position are saved on the device while it plays; Play now restores them (rebuilds the in-page player or finds the Spotify app, then starts the same playlist at the same song and place); the deck shows paused when Spotify reports no active device; on a fresh page with nothing loaded, Play continues the last Spotify session. 10 checks pass. BBC: no radio lines have reached the log yet, so which BBC stream it is and why it stops is still unknown; the earlier native-HLS change may already cover it. |

## 1) RELEASES
1. R1 — First playable tape (shipped).  
2. R2 — Record (planned).  
3. R3 — Library pull‑down (planned).  
4. R4 — Polish (planned).  
5. R5 — Adaptive form factor (shipped).  
6. R6 — Visual mode selector & refined realism (next).  
7. R7 — Expanded playback sources & discreet selector (next).  
8. R8 — Skinning & persistence (next).

## 1b) OPEN QUESTIONS
1. **Walkman look** – exact color palette, button style, cassette label design, and whether the cassette should be centered with a small “handle” or fully fill the screen?  
2. **Reel‑to‑Reel look** – dimensions, number of reels, visible tape path, any knobs or meters?  
3. **Full‑Screen cassette** – should the cassette be the only element (no floating controls) with controls hidden behind a tap‑to‑show overlay?  
4. **Animation realism** – reel spin speed, wobble, tape flutter?  
5. **Configuration UI** – preferred control (dropdown, segmented button, swipe gesture) and placement (drawer, top bar, hidden gesture)?  
6. **Branding** – confirm no Sony/Walkman logos, just generic styling.  
7. **Playback sources** – which to add (Icecast, TuneIn, Radio Garden, Internet Archive, KOCI 88.5, NPR, BBC)?  
8. **Music selector UI** – level of discretion (hidden drawer, swipe‑up panel, tap‑to‑show overlay, small floating button).  
9. **Realism tweaks** – reel wobble CSS, tape flutter overlay, motor hum via WebAudio, optional vibration on button press.  

## 2) PER‑RELEASE SECTIONS
### R6 — Visual mode selector & realism
- UI to choose Walkman / Reel‑to‑Reel / Full‑Screen.  
- Distinct CSS per mode, respecting portrait‑lock rules.  
- Realistic animations (reel spin, tape flutter, motor hum) via CSS & WebAudio.  
- Controls appear only when needed (overlay for full‑screen).  
- Backlog: fine‑tune sound files, optional haptic feedback.

### R7 — Expanded playback sources & discreet selector
- Integrate streaming APIs (Icecast, TuneIn, Radio Garden, Internet Archive, KOCI 88.5, NPR, BBC).  
- Simple JSON list of stations (name + URL) loaded into `audio.src`.  
- Discreet UI for source selection (hidden drawer or tap‑overlay).  
- Diagnostics show current source type.

### R8 — Skinning & persistence
- Keep three existing skins; add “Custom Skin” toggle for PNG overlay upload.  
- “Skin Picker” button in hidden UI to cycle preset skins.  
- Store visual mode, skin choice, and last source in `localStorage`.  
- On launch, read `localStorage` and restore state.

## 3) FUTURE IDEAS
- Cassette label editor, skins, wow‑flutter toggle, mixtape side A/B, Bluetooth media‑key support, PWA install, widget.

## 4) IMMUTABLE WORKING RULES
- Mobile‑first, diagnostics in‑app, update plan before code, one file write per response, preserve existing functionality.

## 5) DECISION LOG
| Date | Decision | Owner words / basis |
|---|---|---|
| 2026-10-27 | Form factor | "if it is a cell phone it is a walkman if it is a tablet it is the old carry unit with the handle" |
| 2026-10-30 | Walkman portrait lock | "walkman always displays vertical regardless of phone orientation" |
| 2026-11-05 | Synthetic audio fallback | "implement tape hiss and deck‑engage thunk now; real files later" |
| 2026-11-05 | Visual mode question | Owner asked for realistic 80s cassette look and multiple configurations |
| 2026-11-12 | Playback source expansion | Owner wants more streaming sources (Icecast, TuneIn, Radio Garden, etc.) |
| 2026-11-12 | Discreet selector | Owner wants a less intrusive music selection UI |
| 2026-11-20 | Skinning & persistence | Owner requested custom skin upload and localStorage persistence |
| 2026-11-26 | Skin picker UI | Implemented skin picker button, custom skin upload, and persistence. |
| 2026-12-18 | Landscape is landscape | Owner: "when I go landscape it doesn't go landscape" — replaces the 2026-10-30 portrait lock. |

## 6) APPENDIX
Authority order: 1) This plan, 2) Owner’s latest explicit request, 3) Referenced files, 4) Chat history.

## RUN LOG (written by DevStream)
| Date | Tab | Result | What | Commit |
|---|---|---|---|---|
| 2026-11-05 13:01 | Main | built projects/cassette.html | Fixed JS syntax error, added synthetic hiss & thunk. | 97213e8 |
| 2026-11-05 16:18 | Main | failed | Could not finish; app unchanged. |  |
| 2026-11-12 11:02 | Main | failed | I couldn't finish that one. Your app is unchanged. |  |
| 2026-11-19 14:47 | Main | failed | I couldn't finish that one. Your app is unchanged. |  |
| 2026-11-19 14:51 | Main | failed | Venice failed. |  |
| 2026-11-20 22:17 | Main | failed | I couldn't finish that one. Your app is unchanged. |  |
| 2026-11-21 00:26 | Main | failed | I couldn't finish that one. Your app is unchanged. |  |
| 2026-11-24 08:54 | Main | failed | Venice is rate‑limiting this key — try again in a minute. |  |
| 2026-11-25 21:15 | Main | failed | Venice is rate‑limiting this key — try again in a minute. |  |
| 2026-11-26 10:02 | Main | done | Added skin picker UI, custom skin upload, and persistence; updated plan ledger. |  |
| 2026-11-26 08:30 | Main | built projects/cassette.html | Added a “Launch App” button that opens the cassette player and starts playback, and updated the plan with this new task. | 38734d9 |
| 2026-11-27 11:37 | Main | undone projects/cassette.html | Added a “Launch App” button that opens the cassette player and starts playback, and updated the plan with this new task. | bf0786a |
| 2026-11-27 11:44 | Main | built projects/cassette.html | Removed any leftover launch button and added two new radio presets for KOCI 88.5 and 101.5. | 88fa396 |
| 2026-11-27 14:54 | Main | failed | I couldn't finish that one. Your app is unchanged. |  |
| 2026-11-27 20:23 | Main | failed | Venice took too long. |  |
| 2026-11-28 07:01 | Main | built projects/cassette.html | Added real streaming URLs for KOCI 88.5 and 101.5 via Radio Browser API and removed any stray launch button code. | 95c25d6 |
| 2026-11-28 07:14 | Main | built projects/cassette.html | Reverted to the last stable version and ensured the Walkman skin works; kept the Radio Browser API logic for the two stations. | 57acbce |
| 2026-11-28 07:24 | Main | built projects/cassette.html | Reverted to the last stable version to fix the Walkman skin and added HLS support for the two radio stations. | 177645b |
| 2026-11-29 04:59 | Main | built projects/cassette.html | Fixed drawer not closing and ensured radio stations play via HLS support. | 0b6b0b0 |
| 2026-11-29 05:54 | Main | failed | I couldn't finish that one. Your app is unchanged. |  |
| 2026-11-29 05:59 | Main | built projects/cassette.html | Fixed radio preset URLs and ensured the drawer can be closed reliably. | d17a5b0 |
| 2026-11-29 14:33 | Main | built projects/cassette.html | Updated UI for radio chips, Spotify preview toggle, recent history collapse with delete, and Omni search controls. | 1ad92a5 |
| 2026-11-29 14:40 | Main | failed | The AI's change would have broken your app, so I did not save it. Your app is unchanged. |  |
| 2026-11-29 14:52 | Main | failed | Venice took too long. |  |
| 2026-11-29 15:05 | Main | built projects/cassette.html | Rolling back recent breakage, fixing the eject button, and improving the “Recently played” collapsible UI. | 1ad0b9c |
| 2026-11-29 15:11 | Main | failed | The AI's change would have broken your app, so I did not save it. Your app is unchanged. |  |
