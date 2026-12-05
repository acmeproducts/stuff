# Watch Radio — Master Plan
Target code: `projects/wradio.html` (separate from `cassette.html`, which is not touched)
Authority: this file only.

## Ledger
| Date | Item | Status | Notes |
|---|---|---|---|
| 2026-12-04 | Owner: new file for the Galaxy Watch (Samsung browser, round 438/480 px screen, crown = scroll) | Done v1 (lab only) | Radio only. Big tap targets, one scrolling column: Now Playing, Stations, Recent, About. Back/next step through stations. Media Session for watch/phone controls. |
| 2026-12-04 | Owner: nothing for Spotify in this release | Done | All Spotify code removed from the file. |
| 2026-12-04 | Owner: volume from the UI (the crown zooms instead of changing volume) and ready to try Spotify | Done v2 (lab only) | Volume − / + with a level bar; the crown is taken over for volume if the browser sends it as ctrl+wheel (About shows the last crown event to confirm). Spotify back in: playlists, play/pause/skip, volume, pause on close. Uses its own Spotify app (client ID a3b9393e…, redirect set to this page's address by the owner); sign in once on the watch. |
| 2026-12-04 | Owner: build typing-free Spotify pairing | Done (lab only) | New relay `wradio-pair/` (own worker + Durable Object + deploy workflow). Phone: Pair > Show a code (approve Spotify once, token is locked with an 8-digit code and never stored on the phone). Watch: Pair > Enter a code on a big number pad; playlists then load. 12 relay/page checks + 7 relay unit tests pass; relay also checked under the local Cloudflare runtime. Not verified on real Cloudflare or the real watch. |
| 2026-12-05 | Owner on the real watch: volume row hard to use (bar did nothing, + / − at the curved edge, large steps, no mute); Spotify typing sign-in failed with "code_verifier was invalid" | Done (lab only) | Volume: draggable and tappable bar showing the percent, bigger buttons moved inward, 2% steps with hold-to-repeat, mute button (also mutes the Spotify device). Reel and subtitle dropped so everything fits one screen. Sign-in: the one-time note is kept in three places, double taps ignored, a clear message when it is lost; Pairing is now offered first and typing sign-in second. 80 page checks + 12 pairing checks pass. Cause of the watch error is unconfirmed: most likely the watch browser dropped its saved note between the page and Spotify. |
| 2026-12-05 | Owner on the real watch: pairing unreliable and unclear, bezel zooms/scrolls, one big scrolling page is jumpy; wants the #song/#playlist/#album/#recent search back as its own screen with a typing box | Done v3 (lab only) | Rebuilt as a fixed field of view: the page never scrolls; full-screen pages swapped in (Player, Menu, Stations, Playlists, Search, Results, Recent, Pair, About) with a big Back pill. Search screen has the tag buttons, a term box, results lists, plus Station search. Crown turns change volume on the player screen; zoom-style crown events are taken over everywhere; two-finger zoom blocked. About shows an on-watch log (token, pairing and Spotify errors with Spotify's own wording) so failures can be read off the watch. Playlists screen shows the exact error and the dashboard hint if Spotify says the user is not registered. 115 page checks pass. Cause of the earlier watch pairing failures not yet confirmed: the new log will show it. |

## Notes
- Stations: reads `cassette_chips_v2` from the same browser if present, else built-in defaults.
- About section shows screen size, pixel ratio and browser, to size things correctly.
- Not verified on a real watch: crown scrolling, touch, audio focus.
