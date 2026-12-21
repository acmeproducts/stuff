# SoCal Tape Maker — plan and record
Files of this project: `projects/socal.html`, `projects/socal.md`, `projects/socal/`,
`.github/scripts/socal-collect.ps1`, `.github/workflows/socal-playlist.yml`.
Cassette plays the finished Spotify playlist (`#playlist`). Its only change is handing SoCal sign-ins back.

## Owner direction (2026-12-21)
- Standalone curating page; real Spotify playlists; cassette uses them as normal.
- Hosting order: GitHub first, Cloudflare second, otherwise drop the project.
- PC relay and bookmark button: ruled out.

## How it works
1. A GitHub job runs every 3 hours and saves the station's public playlist, one JSON file per day.
2. `socal.html` reads those files, collects ticked songs across days, matches them on Spotify,
   and creates a private playlist or adds to one of the owner's.

## Spotify sign-in
Owner reported `redirect_uri: Not matching configuration` (2026-12-21): the new page's address was not on the
Spotify app's list. The page now returns through `cassette.html`, which is, with `state=socal.…`; cassette
forwards it here and ignores it. No dashboard change needed.

## Checked 2026-12-21 (lab only)
- Collector on a Windows PC, 8 days: 2026-12-20 gave 317 tracks.
- Page at phone size with a stand-in for Spotify: picking across two days, a rate-limit retry,
  a song with no match, nothing created before the second tap, no sideways scroll.

## Checked live 2026-12-21
- The first GitHub run succeeded: the station answers GitHub's servers, so Cloudflare is not needed.
- The page on GitHub Pages loads the collected days (2026-12-19 to 2026-12-21).

## Not checked
- The 3-hourly schedule (only a manual run so far).
- Real Spotify sign-in, search and playlist creation.
- A real phone.
