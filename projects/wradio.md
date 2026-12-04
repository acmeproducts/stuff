# Watch Radio — Master Plan
Target code: `projects/wradio.html` (separate from `cassette.html`, which is not touched)
Authority: this file only.

## Ledger
| Date | Item | Status | Notes |
|---|---|---|---|
| 2026-12-04 | Owner: new file for the Galaxy Watch (Samsung browser, round 438/480 px screen, crown = scroll) | Done v1 (lab only) | Radio only. Big tap targets, one scrolling column: Now Playing, Stations, Recent, About. Back/next step through stations. Media Session for watch/phone controls. |
| 2026-12-04 | Owner: nothing for Spotify in this release | Done | All Spotify code removed from the file. |
| 2026-12-04 | Owner: volume from the UI (the crown zooms instead of changing volume) and ready to try Spotify | Done v2 (lab only) | Volume − / + with a level bar; the crown is taken over for volume if the browser sends it as ctrl+wheel (About shows the last crown event to confirm). Spotify back in: playlists, play/pause/skip, volume, pause on close. Owner action: register `https://acmeproducts.github.io/stuff/projects/wradio.html` as a redirect URI in the Spotify dashboard; sign in once on the watch. |
| later | Typing-free Spotify pairing from the phone | Parked | Needs a small relay; not touching the devstream worker. |

## Notes
- Stations: reads `cassette_chips_v2` from the same browser if present, else built-in defaults.
- About section shows screen size, pixel ratio and browser, to size things correctly.
- Not verified on a real watch: crown scrolling, touch, audio focus.
