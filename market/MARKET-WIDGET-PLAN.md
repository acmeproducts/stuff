# Markets Chart (web) — plan and record

Page: `market/market-widget.html` → https://acmeproducts.github.io/stuff/market/market-widget.html
(until r4: `markets/index.html`; that address now only forwards here)

## r1 — 2026-12-21

- **Owner reported:** on the Android Home screen widget "Markets Chart", a tap on the chart does not give the date/value popup ("I don't see any change"). Owner's fix, in their words: "tap on the label that you are viewing for example inflation or CPI in the top left hand corner that should invoke the launch of the cloned app in the default browser".
- **Cause:** no web clone existed to launch. Why the widget's own popup does not show on the phone is unproven (theory: the phone has not taken the newer widget version).
- **Change:** new single-file page, a clone of the widget: oil, gold, 10-year Treasury, CPI inflation, unemployment; ranges 1D 5D 1M 3M YTD 1Y 3Y 5Y; touch or drag on the chart shows that point's date and value; Start/High/Low; source link; refresh. Opens at `?s=<oil|gold|t10|cpi|job>&r=<range>`, which the widget's label link fills in.
- **Data:** Yahoo Finance (oil, gold, 10Y), FRED (CPI, unemployment, and second source for oil and 10Y), BLS (second source for CPI and unemployment). The sources send no cross-origin permission, so each request goes through `proxy.myacctfortracking.workers.dev/?url=` first, then direct. Copies kept in localStorage: 5 min intraday, 30 min daily, 12 h monthly.
- **Diagnostics:** the line at the bottom shows source, route (proxy/direct/cache), age and build stamp; a failed load shows each source's error in the chart area.

## r2 — 2026-12-21

- **Found on the live page (r1):** oil loaded (Yahoo via the proxy). CPI failed: FRED answers the proxy with error 520 and allows no direct browser request; BLS through the proxy answered `REQUEST_NOT_PROCESSED`.
- **Change:** CPI and unemployment now read this repo's own copies first (`mkt/live-data/market-evidence/series/cpi.json`, `unemployment.json`; official FRED API, kept by the market-evidence job, read only). BLS (direct first) and FRED stay as later tries. A site copy whose last month is over 100 days old is skipped.

## r3 — 2026-12-21

- **Live check of r2 (cloud browser, real data):** all five series loaded: oil, gold, 10Y via Yahoo through the proxy; CPI and unemployment from the site copy.
- **Change:** the chart area is named for screen readers (also lets the tap be tested).

## r4 — 2026-12-21

- **Owner reported:** "CPI and Jobs do not show correct data until ytd. Tapping label doesn't launch HTML I would prefer another name besides index.html ... the full qualified url is https://acmeproducts.github.io/stuff/market/market-widget.html".
- **Cause, ranges (fact, from the code):** for the two monthly series, 1D, 5D, 1M and 3M all drew the same last 6 months, whatever the range said.
- **Change, ranges:** a monthly series has no day or week. 1D, 5D and 1M now show the latest month against the month before (2 points); 3M shows the last 3 months of change (4 points). The note reads "monthly data · over N mo". Open assumption, the owner can override: the other choice is to switch these four keys off for CPI and Jobs.
- **Change, address:** the page moved from `markets/index.html` to `market/market-widget.html`; the plan moved with it. The widget's label link points at the new address.
- **Graveyard:** `markets/index.html` as the page. It stays only as a forward to the new address (keeps `?s=&r=`), so an older widget version's link still lands. The last-6-months window for short ranges is removed.
- **Label tap (fact):** the owner's screenshots show the label with no arrow beside it; the current widget version draws one. The phone is still running a version from before the link was added. The cause of that is not proven (theory: the update waits for Allow or Update on the widget's card in Claude).
- **Cache:** saved copies use a new key (`mk4:`), so old 6-month copies are not shown.

## r5 — 2026-12-21

- **Live check of r4 (cloud browser, real data):** the new address loads; the old address forwards with its `?s=&r=`. CPI 1D drew Sep 2026 to Nov 2026 (the source has no October value) but the note said "over 1 mo". Jobs 3M drew Aug to Nov 2026, "over 3 mo", correct.
- **Change:** the note counts the months between the first and last date shown, not the number of points.
