# Watch Radio — Master Plan
Target code: `projects/wradio.html` (separate from `cassette.html`, which is not touched)
Authority: this file only.

## Ledger
| Date | Item | Status | Notes |
|---|---|---|---|
| 2026-12-04 | Owner: new file for the Galaxy Watch (Samsung browser, round 438/480 px screen, crown = scroll) | Done v1 (lab only) | Big tap targets, one scrolling column: Now Playing, Stations, Spotify playlists, Recent, About. Prev/next step stations or Spotify songs. Spotify through the same API as cassette (Connect device, watch app is the device). Pauses Spotify when the page closes. Media Session for watch/phone controls. |
| next | Spotify sign-in without typing | Planned | Pair from the phone with a short code through the Cloudflare worker; client secret only as a worker secret, never in the page. |
| next | Register `https://acmeproducts.github.io/stuff/projects/wradio.html` as a redirect URI in the Spotify dashboard | Owner action | Needed for direct sign-in from this page. |

## Notes
- Stations: reads `cassette_chips_v2` from the same browser if present, else built-in defaults.
- About section shows screen size, pixel ratio and browser, to size things correctly.
- Not verified on a real watch: crown scrolling, touch, audio focus, Spotify wake-up.
