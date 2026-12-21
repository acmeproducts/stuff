# Markets Chart (web) — plan and record

Page: `markets/index.html` → https://acmeproducts.github.io/stuff/markets/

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
