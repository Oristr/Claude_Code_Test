# Swish · AI Investor Factory

A portfolio analysis console. Every investment goes down a four-stage factory line
where **fourteen specialist agents — one per sub-task** — work it end to end and hand
back a scored IC memo with an explicit capital decision.

Open `index.html` in a browser. No build step, no server, no API key, no install.

```
open index.html          # macOS
xdg-open index.html      # Linux
```

---

## What it does

**Portfolio view** — hero mark, stat tiles, and four charts (invested vs current mark,
combined ARR by quarter, runway by company, capital by sector). Hit
**Run factory across portfolio** and every company gets analysed, producing a ranked
conviction chart, a suggested-reserves chart, and a **decision sheet**: one row per
company with the call, the reserve, the MOIC, the runway and the loudest red flag.

**Company view** — position and trajectory up top, then the factory itself. Watch the
four stages light up, agents move from queued to running to scored, and each card land
on a headline. Click any finished agent to expand its findings and metrics. The console
streams every verdict, and the memo assembles at the bottom with a copy button.

---

## The fourteen agents

| Stage | Agent | Sub-task |
|---|---|---|
| **1 · Ingest** | Data Ingest | Normalises the record, computes derived metrics, flags stale or missing data |
| **2 · Diligence** | Market & Timing | TAM, CAGR, whether the "why now" still holds |
| | Competitive Landscape | Competitor classes, commoditisation risk, sales-cycle and pipeline signal |
| | Traction & Growth | YoY / QoQ, net-new-ARR acceleration, ARR per employee |
| | Unit Economics | Burn multiple, gross margin, CAC payback, Rule of 40 |
| | Customer & Retention | NRR, logo churn, revenue concentration, ACV |
| | Team & Org | Founder-market fit, solo-founder risk, attrition, blocking hires |
| | Product & Moat | Whether the advantage compounds or is copyable in a quarter |
| | Capital & Runway | Runway, projected ARR at raise, next-round reachability |
| **3 · Judgment** | Risk & Red Flags | Aggregates every disqualifying signal, ranks it, detects correlated failure |
| | Valuation & Mark | Revenue multiple vs stage benchmark, mark step, MOIC and IRR |
| | Follow-on & Reserves | The capital call: double down / take pro-rata / hold / triage, plus reserve size and revisit triggers |
| **4 · Action** | GTM & Intros | Buyer profile, the primary ask, hiring asks, and a draft intro blurb |
| | IC Memo | Synthesises all thirteen into a weighted conviction score and the written memo |

Stage 2 runs in parallel. Stages 3 and 4 read the upstream verdicts — the follow-on
agent weights traction, risk, customer, valuation and capital; the memo agent weights
all ten diligence and judgment agents.

---

## Editing your portfolio

Everything lives in **`data/portfolio.js`** — the only file you need to touch. It is
plain JSON behind a one-line `window.SWISH_PORTFOLIO =` wrapper, which exists purely so
the app runs by double-clicking `index.html` (browsers block `fetch()` of local `.json`
files over `file://`).

The eight companies shipped in it are **placeholders** — invented names, invented
numbers. Replace them with your real positions. Field-by-field documentation is in the
comment block at the top of that file. Anything you leave out degrades gracefully: the
Data Ingest agent flags the gap and downstream agents fall back to neutral scores rather
than inventing a number.

---

## How the agents work

They are **mocked** — no network calls, no API key. But they are not filler: each agent
is a pure rule-based function over your data, applying stage-aware benchmarks
(burn multiple under 1x is elite, NRR under 100% is a contracting base, runway under six
months is a financing emergency, and so on). Change a number in `portfolio.js` and the
verdicts, scores and memo prose change with it.

Each agent lives in `assets/js/agents.js` and returns the same shape:

```js
{ score: 0-100, headline: '…', findings: [{ level, title, detail }], metrics: [{ label, value }] }
```

To make one live, swap its `run()` body for a model call and return that shape. The
pipeline, the UI, the memo synthesis and the decision sheet are all written against the
contract, not against the mock — nothing else changes.

---

## Files

```
index.html               shell + script order
data/portfolio.js        ← your data, the only file you edit
assets/js/format.js      number formatting (money, percent, multiples)
assets/js/derive.js      derived metrics: MOIC, IRR, runway, burn multiple, NRR-adjacent maths
assets/js/agents.js      the fourteen agents + the staged pipeline runner
assets/js/charts.js      bars, status bars, line chart, sparklines, table twins
assets/js/app.js         views, filters, the factory board, the memo
assets/css/app.css       design tokens and layout
```

## Design notes

Dark-first, with a light theme that is its own selected set of steps rather than an
inverted flip; the toggle persists to `localStorage` and first load follows your OS.

Chart colors are validated, not eyeballed. The categorical slots pass the lightness
band, chroma floor, colorblind separation and normal-vision floor checks against both
surfaces (`#14171b` dark, `#fbfbfa` light). Status colors — good / warning / serious /
critical — are reserved for state (runway, severity, score bands) and never used as a
series, and they always ship with an icon and a word so nothing is carried by color
alone. Every chart has a table twin behind the Chart / Table toggle, so no value is
reachable only through a tooltip.

## Sharing it as one file

```
node tools/build-single.js
```

Inlines every stylesheet and script into `dist/swish-ai-investor-factory.html` — a
single self-contained page you can email, host, or open anywhere. `dist/` is
gitignored; rebuild it whenever the source changes.
