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

## r6 — 2026-12-21

- **Owner asked:** "On the website I want the ability to look at all five indicators in one chart which means that they'll need to be two different y axis one for percentage for things like unemployment and inflation and another for dollars. I want to also add on a percentage basis peg to the first of the year nasdaq dow and s&p".
- **Change:** a sixth key, **All** (`?s=all&r=<range>`), draws eight lines in one chart. Left axis, dollars: oil, gold (dashed lines). Right axis, percent: 10-year, CPI, unemployment, and Nasdaq Composite, Dow, S&P 500 as % change since the year's start (solid lines). Touch or drag: the date shows at the top and each chip under the chart shows that line's value there. Tap a chip to hide or show its line (remembered on the device). The five single charts are unchanged.
- **Index zero point:** the last close of the prior year (the usual year-to-date base), fetched once per index per year (Yahoo, `^IXIC`, `^DJI`, `^GSPC`; FRED as second source for the line itself). If that fetch fails, the first close of this year is used.
- **Open assumptions, the owner can override:**
  - The dollar axis is a log scale. Fact: gold is about 70 times the price of oil, so on a plain dollar axis oil is a flat line on the floor. On a log scale equal % moves are equal height for both.
  - The three indexes appear only in All, not as their own keys (nine keys do not fit one phone row).
  - On ranges longer than YTD the index lines are still measured from this year's start, so earlier dates read as below or above that level.
- **Time axis (fact, from the code):** the eight sources have different timestamps, so the chart uses one shared grid built from the daily/intraday lines. The two monthly lines (CPI, unemployment) are carried across it at their last published value.
- **Diagnostics:** the bottom line reads "N of 8 loaded" and names any line that failed, with its error. One failed source does not block the others.
- **Checks before push (lab: Chrome at 384×824 touch, dark and light, stand-in price data, real site copies for CPI and unemployment): 46 of 46 passed** — all 8 ranges load 8 of 8; S&P value equals price ÷ prior-year close − 1; oil and gold on the dollar axis, the rest on percent; touch changes the date and chip values; chip tap hides a line; one index down leaves 7 drawn and named; the five single charts still load; no script errors; no sideways scroll. Not yet covered by the lab: real Yahoo answers for the three index symbols through the proxy (checked live after push, see next entry).

## r7 — 2026-12-21

- **Live check of r6 (cloud browser, real data, All · YTD):** 8 of 8 loaded. Oil $81.53, gold $3,655, 10Y 5.01%, CPI 3.7%, unemployment 4.0%, Nasdaq +7.1%, Dow +3.1%, S&P +6.7% since the year's start. Not confirmed on the owner's phone.
- **Found:** while the lines were still arriving the bottom line read "1 of 8 loaded · missing Gold, 10Y…", which reads as a failure.
- **Change:** during loading it reads "N of 8 loaded · getting the rest"; "missing" appears only after loading ends.

## r8 — 2026-12-21

- **Owner reported:** "on the legend chips should also show the increase or decrease or side arrow and the chg $/% amount also this graph is noisy instead of all I would rather just toggle off and on by legend chip to display and those selections persist".
- **Cause (fact):** All drew eight lines at once by default; the chips showed a value only.
- **Change, chips:** each chip that is on shows its value and, under it, ↑ / ↓ / → with the change since the start of the range (dollars for oil and gold, points for 10Y, CPI and unemployment, % of price for the indexes). Touching the chart shows the change up to the touched date. Chips that are off show the name only and are not fetched.
- **Change, selection:** the chips are the only selector. One chip on: that series alone in the original single view (big value, Start/High/Low, source link). Two or more: drawn together on the two axes. The last chip cannot be turned off. The choice is saved on the device (`mk4:on`) by a chip tap and restored on reopen and across ranges. First visit: oil.
- **Links:** the address is now `?on=oil,gold&r=YTD`. The widget's label link (`?s=cpi&r=1M`) still works. Open assumption, the owner can override: a link shows its series alone for that visit and does not overwrite the saved choice.
- **New with this:** Nasdaq, Dow and S&P can each be viewed alone (index level in the big number; the chip keeps % since the year's start).
- **Graveyard:** the row of keys (Oil, Gold, 10Y, CPI, Jobs, All) and the hide list (`mk4:hide`). `?s=all` still opens all eight.
- **Checks before push (lab, as r6): 76 of 76 passed** — adds: every on chip has an arrow and change; oil's change equals last minus first; first visit is oil alone; no key row; chip taps add/remove lines; choice persists on reopen and across ranges; widget link shows its series alone and leaves the saved choice; last chip stays on; each of the eight loads alone.
- **Known (fact, lab screenshot at 384×824):** in the single view the page is now taller than the screen; the bottom status line needs a short scroll.

## r9 — 2026-12-21

- **Live check of r8 (cloud browser, real data, Oil + CPI + S&P · YTD):** 3 of 3 loaded; chips read Oil $81.53 ↑ $24.21, CPI 3.7% ↑ 1.34 pt, S&P +6.7% ↑ 6.46%. Owner then confirmed r8 on the phone by screenshot.
- **Owner reported (two phone screenshots, r8):** "the legend tips are incorrect and they should only take up one row, also I noticed only oil and gold are expressed in $ so really everything should be charted as percent change and then just the value is shown on the chip, and I think that when it's 1 year or less it's anchored to January 1st of that year when it's three years it's anchored to January 1st 3 years ago and when it's five years... etc".
- **Cause (fact, from the screenshots and code):** an index chip showed two different percentages with different starting points (Nasdaq "+7.1%" since Jan 1 over "↓ 8.24%" over the range), and never its level. Chips were two rows tall.
- **Change, chart:** with two or more chips on, every line is drawn as % change since its anchor, on one percent axis. A dotted line marks 0%. The dollar axis, the log scale and the dashed lines are gone.
- **Change, anchor:** the last value before Jan 1 of the anchor year (for the two monthly series, the December figure). 1D to 1Y: this year (2026). 3Y: Jan 1, 2024. 5Y: Jan 1, 2022. The line under the date names it ("% change since Jan 1, 2024"). Open assumption, the owner can override: for 3Y and 5Y the anchor is the Jan 1 at the start of the window, not Jan 1 2023 / 2021, which fall a year before the chart's first date.
- **Change, chips:** one row each: name, the value in its own units (dollars, index level, rate), then ↑ / ↓ / → and the % change since the anchor, the same number the chart draws. Touching the chart shows both at the touched date.
- **Change, single view:** the chart and big number stay in the series' own units. The note under the big number now reads "over 3M · ↑7.1% since Jan 1, 2026", so the range change and the chip's change are both labelled.
- **Fact to know:** for 10Y, CPI and unemployment the change is now a percent of the rate, not points (a rate going from 4.0% to 5.0% reads ↑25%).
- **Fix found in the lab:** on a short screen the note line was squeezed into the range bar; page rows no longer shrink.
- **Graveyard:** two axes (dollars left on a log scale, percent right), dashed dollar lines, index-only pegging, two-row chips, change in dollars and points on chips.
- **Checks before push (lab, as r6): 86 of 86 passed** — adds: every line equals value ÷ last value before Jan 1 − 1; chip change equals the charted percent; each chip is one row with nothing cut off at 384 px wide; 1D and 1Y anchor to 2026, 3Y to 2024, 5Y to 2022; single-view note and chip agree.

## r10 — 2026-12-21

- **Live check of r9 (cloud browser, real data, all eight · 3Y):** 8 of 8 loaded, "% change since Jan 1, 2024". Owner then confirmed r9 on the phone by screenshot.
- **Owner reported (phone screenshot, r9, all eight · 1M):** "CPI is wrong check all series and every single time horizon". The chip read "CPI 3.7% ↑40.7%".
- **Cause (fact, from the site's own CPI data):** the December 2025 figure is 2.65% and the latest (November 2026) is 3.73%. r9 drew the percent change of the rate itself: 3.73 ÷ 2.65 − 1 = +40.7%. The arithmetic was as designed; the design was wrong for a rate. Inflation rose 1.1 points; nothing rose 40.7%. The same rule gave unemployment "↓9.1%" (4.4% to 4.0%) and the 10-year "↑20.6%" (4.16% to 5.02%).
- **Change:** the three rates (10Y, CPI, unemployment) are measured in percentage points since the anchor; prices and index levels stay in %. Chips read "CPI 3.7% ↑1.1pt". The line under the date says "prices in %, rates in points". Open assumption, the owner can override: the alternative for CPI alone is the rise in the price level itself since Jan 1, which the site's data (year-over-year rate only) cannot give.
- **Check of the price series against the r9 screenshot (fact, by arithmetic):** oil $81.66 ↑42.2% means an anchor of $57.42; gold $3,646 ↓16.0% means $4,340; Nasdaq 24,957 ↑7.4% means 23,240; Dow 49,764 ↑3.5% means 48,080; S&P 7,334 ↑7.1% means 6,848. Each is that series' last close of 2025 as Yahoo reports it (see the audit below).
- **New, in the app:** `?audit=1` (or a tap on the bottom status line) lists all 8 series at all 8 ranges from the same loaders the chart uses: latest value and its date, anchor value and its date, change, first date, point count, source, and flags (anchor not in the December before the anchor year, anchor from a fallback, latest value old, range starts late, latest differs from the 1D value by over 2%, old copy, no data).
- **Known (fact, from the site data):** CPI has no October figure in 2025 or 2026. Theory, unproven: the 2025 figure was never published, and the 2026 year-over-year figure cannot be computed without it.
- **Graveyard:** percent change of a rate (r9).
- **Checks before push (lab, as r6): 90 of 90 passed** — adds: rates in points, prices in %; CPI and Jobs chips against the site data (↑1.1pt, ↓0.4pt); the audit page lists 64 rows with none flagged on stand-in data.

## r11 — 2026-12-22

- **Owner reported (two phone screenshots, r10, all eight · 1D and YTD):** "CPI jobs and 10yr should be in pct chg with the pt chg just like anything else. job and cpi 1 day 5 day time range is broken really the entire thing is broken it makes no sense."
- **Cause 1 (fact, from the code):** since r10 the three rates were drawn and labelled in points while the other five were in %, on the same axis ("prices in %, rates in points").
- **Change 1:** every line is % change since its anchor, the rates included. A rate's chip reads value, then the points, then the percent: "CPI 3.7% ↑1.1pt 40.7%". The note under the date reads "Change since Jan 1, 2026 · in %". This brings back r9's percent of a rate at the owner's request, now with the points beside it.
- **Cause 2 (fact, from the code):** with CPI or Jobs alone, 1D and 5D drew the last two monthly figures (e.g. Sep 2026 to Nov 2026) under a key that says one day.
- **Change 2:** at 1D and 5D a monthly series is its latest figure held flat across the real window (dates Dec 21 – Dec 22), change 0.00 pt, with the note "monthly figure · Nov 2026 is the latest". 1M and 3M are unchanged. Open assumption, the owner can override: the alternative is to switch 1D and 5D off for CPI and Jobs.
- **Not changed, recommended:** the anchor. Fact: at 1D the chips still read the change since Jan 1 (oil ↑41.8%), not the day's change, and the lines sit far apart and flat. Recommendation: measure each range from its own start (1D = today's move, 1M = the month's), which equals the owner's Jan 1 rule at YTD and is within days of it at 1Y, 3Y, 5Y. Not done without the owner's say, because the Jan 1 rule is the owner's own (r9).
- **Graveyard:** points-only change for rates (r10); two monthly points at 1D and 5D (r4).
- **Before/after (lab: Chrome 384×824 touch, dark and light, stand-in price data, real site copies for CPI and unemployment):** r10 scored 164 of 258 on the new checks; r11 306 of 306. Checks: all eight load at all 8 ranges; each rate chip shows points and percent and the two agree; CPI ↑1.1pt 40.7% and Jobs ↓0.4pt 9.1% equal the site data; price chips in %; chips one row, nothing cut at 384 px; CPI and Jobs alone at 1D and 5D show window dates, the latest figure, "monthly figure" and no change; 3M monthly, oil alone and 10Y alone unchanged; audit lists 64 rows, none flagged; no script errors; no sideways scroll.

## r12 — 2026-12-22

- **Live check of r11 (cloud browser, real data):** all eight · 1D loaded 8 of 8 with "10Y 5.01% ↑0.8pt 20.3%", "CPI 3.7% ↑1.1pt 40.7%", "Jobs 4.0% ↓0.4pt 9.1%"; Jobs alone · 5D showed the flat latest figure, Dec 16 – Dec 21, "monthly figure · Nov 2026 is the latest". Not confirmed on the owner's phone.
- **Owner approved** ("yes") the r11 recommendation: measure each range from its own start.
- **Cause (fact, from the code and the owner's 1D screenshot):** every range up to 1Y measured from Jan 1, so 1D showed the year's change (oil ↑41.8%) as flat lines far apart.
- **Change, anchor:** each line's zero is its first value in the range shown: 1D is the day's move, 5D the week's, 1M the month's, and so on through 5Y. YTD alone keeps the last value before Jan 1. The note under the date reads "Change over 1D · in %" (YTD: "Change since Jan 1, 2026 · in %").
- **Change, single view:** the chip now equals the change beside the big number. A rate reads points and percent ("−0.10 pt 2.1% ↓ over 1M"). "since Jan 1" appears only at YTD.
- **Facts to know:** at 1D each line starts from its own first quote of the day, not the prior close; the indexes open later than the futures, so their lines start part-way across. CPI and Jobs read →0.0pt 0.0% at 1D and 5D (no new monthly figure inside the range). At 1M a monthly line is the latest figure against the one before.
- **In-app check (`?audit=1`):** the Anchor columns now show each range's start value and date; the December rule applies to YTD only.
- **Graveyard:** Jan 1 anchor for 1D, 5D, 1M, 3M, 1Y; Jan 1 2024 / 2022 anchors for 3Y / 5Y (r9).
- **Before/after (lab, as r11, with added checks):** r11 scored 292 of 338; r12 338 of 338. Added: the note names the range; at 1D each price chip is under 3% on stand-in data and CPI/Jobs read →0.0pt 0.0%; at every range but YTD the oil chip equals the single view's change; a rate alone shows points and percent over the range; oil alone at YTD still says since Jan 1.

## r13 — 2026-12-22

- **Live check of r12 (cloud browser, real data):** 1D read oil ↑0.7%, gold ↓1.3%, Nasdaq ↓0.4%, CPI and Jobs →0.0pt 0.0%, "Change over 1D · in %"; 1M read oil ↑2.0%, Nasdaq ↑3.9%. The owner's phone screenshot shows r12 running.
- **Owner reported (phone screenshot, r12, all eight · 1D):** "for dow I don't want to just see the percentage change and the ending value I want to know the actual amount of points that it went up or down and I want to know that for every other series".
- **Cause (fact, from the code):** only the three rates showed an amount (points); the five prices and indexes showed the value and the percent only.
- **Change:** every chip reads value, the amount it moved in its own units, then the percent: "Dow 49,800 ↓52 0.1%", "Oil $81.37 ↓$0.03 0.0%", "10Y 5.01% ↑0.01pt 0.1%". Rate points now have two decimals, so a small move is not shown as 0.0.
- **Change, layout:** four values do not fit two chips side by side at 384 px, so the chips are one per row, full width, with the three numbers in aligned columns; rows are 40 px. The page is about 13 px taller than the screen with all eight on.
- **Change, single view:** the line under the big number also gives the amount first: "+$1.62 2.02% ↑ over 1M".
- **Graveyard:** two chips per row (r8–r12); percent-only change for prices and indexes.
- **Known, not changed:** at 1M and 3M the CPI and Jobs lines draw flat at their end value instead of stepping from zero (chip numbers are right).
- **Before/after (lab, as r12):** r12 cannot run the new checks (its chips have no amount field); r13 642 of 642. Checks added per chip at all 8 ranges, dark and light: the amount is shown in the right units; amount, percent and value agree; one chip per row, same width, nothing cut; the single view's amount equals the chip's.

## r14 — 2026-12-22

- **Live check of r13 (cloud browser, real data):** 1D read "Dow 49,800 ↓60 0.1%", "Nasdaq 25,017 ↓111 0.4%", "Gold $3,620 ↑$7 0.2%". The owner's phone screenshot shows r13 running.
- **Owner asked (phone screenshot, r13):** "there's a lot of white space on those legend chips so at a minimum you can do a tabbed interface that shows 3 across ... one tab can definitely be market another tab can be economy, the last one is oil/gold. this will allow maximum size for the chart space, the header should have chips for just the legend of abbreviation and The color of the line with an x to remove it ... the chips below don't need to take up as much space".
- **Change, top:** one small tag per plotted line: its colour, short name and an ×; a tap removes that line (the last one cannot be removed). Eight tags take two rows. The refresh button moved beside the date so the tags get the full width. One series alone shows its full name, no ×.
- **Change, under the chart:** three tabs, Market (Nasdaq, Dow, S&P), Economy (10Y, CPI, Jobs), Oil/Gold (Oil, Gold, one open spot). The open tab's chips sit three across; a tap on a chip adds or removes its series. Each chip keeps value, amount moved and percent, on two short lines. The open tab is remembered on the device.
- **Result (lab, 384×824, all eight on):** the chart is at least 380 px high (r13: 240) and the whole page fits the screen without scrolling.
- **Fact to know:** touching the chart updates the numbers of the open tab's three chips; the other five are a tab tap away.
- **Graveyard:** one chip per row (r13); the header as a line of names.
- **Known, not changed:** at 1M and 3M the CPI and Jobs lines draw flat at their end value instead of stepping from zero.
- **Before/after (lab, as r13):** r13 fails the new checks (no tags, no tabs, chart 240 px); r14 692 of 692. Added: 8 tags with × and 8 distinct colours, 32 px high; three tabs 36 px high; each tab shows its chips on one row three across, nothing cut, at all 8 ranges; × on the Dow tag removes Dow and survives a reload; the Dow chip adds it back; the open tab survives a reload; chart ≥ 380 px; no page scroll.

## r15 — 2026-12-26

- **Owner asked for an assessment of r14** (phone screenshot: Oil, 10Y, CPI, Jobs at 3M), got eight numbered recommendations, and answered: "All except 3, need a better strategy the tabs were a stop gap solution it may not fit all chips in header". Items 1, 2, 4, 5, 6, 7, 8 are built here. Item 3 (percent on the top tags) is not built; a replacement for tags and tabs is proposed to the owner and waits for a yes.
- **1. CPI line (fact, owner's screenshot):** CPI sat flat at +13% for the whole three months. Cause (fact, code): a monthly line was drawn at its later figures from the left edge instead of starting from its anchor. Change: a monthly line starts at its anchor, so at zero. The chip numbers are unchanged.
- **2. Steps:** a monthly line moves only in steps, in the multi view and alone. In the multi view each later figure steps in at about the day it was published. Theory, not a fact from the data: the site copies date a figure by the month it is for, not by its release; the page adds 42 days for CPI and 35 for jobs (CPI comes out mid next month, jobs early next month) and keeps the step inside the range.
- **4. Tabs:** each tab shows a dot in the colour of every plotted line inside it.
- **5. Gridlines:** at round numbers (step 1, 2, 2.5 or 5 times a power of ten, nearest a third of the span), zero always one of them, labelled "0%" and drawn stronger; labels carry %.
- **6. Date:** in the multi view the date is one small line with the note ("Dec 24 · Change over 3M · in %"); the refresh button is 36 px there.
- **7. Touch:** a touch on the chart opens a readout inside the chart listing every plotted line at that moment: colour, name, value, amount, percent. A tap outside the chart closes it. The open tab's chips still follow the touch.
- **8. Rates:** on a rate's chip and in the readout the points are the bold number; the percent stays soft.
- **Graveyard:** the three gridlines at high, middle, low; the big date; the sloped monthly line.
- **Before/after (lab, as r14, 384×824, dark and light, stand-in prices, real CPI and unemployment copies):** r14 scored 690 of 754 on the new checks; r15 754 of 754. Added at all 8 ranges: CPI and Jobs lines start at zero and have no sloped segment; gridlines are round and include zero; the date line carries the range note. Added once: tab dots 3,3,2 and 2,3,2 after removing Dow; date text ≤ 16 px; rate points bold, index points not; a touch lists all 8 lines, stays inside the chart, and closes on an outside tap. Two lab faults fixed, not page faults: weekly stand-in data now ends on the request's end date, and two tolerances allow for rounded display.

## r16 — 2026-12-26

- **Live check of r15 (cloud browser, real data, Oil · 10Y · CPI · Jobs at 3M):** loaded 4 of 4; CPI and Jobs start at zero and move in steps; the date is one small line; tab dots show. Fault found: only the 0% gridline was drawn.
- **Cause (fact, code):** the gridline step was rounded up (span 31 → step 20), leaving one line inside the span. The lab's stand-in data happened to give two, so the check passed.
- **Change:** the step is rounded down to the largest round number that fits three times into the span (span 31 → step 10: −10%, 0%, +10%), so there are 3 to 7 lines.
- **Before/after (lab):** the check now requires 3 to 8 gridlines; r15 scored 746 of 754 on it, r16 754 of 754.
