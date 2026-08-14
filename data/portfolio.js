/**
 * Swish AI Investor Factory — portfolio data
 *
 * This is the ONE file you edit. Everything below the first line is plain JSON.
 * The `window.SWISH_PORTFOLIO =` wrapper exists so the app runs by double-clicking
 * index.html (browsers block fetch() of local .json files over file://).
 *
 * All money is in USD. All companies below are PLACEHOLDERS — replace them.
 *
 * Field guide
 * -----------
 * arrHistory   : quarterly ARR, oldest -> newest. Drives growth + trend charts.
 * headcount    : current FTEs. Drives ARR/employee.
 * burnMonthly  : net monthly cash burn (positive number).
 * cash         : cash in bank today. cash / burnMonthly = runway.
 * nrr          : net revenue retention, e.g. 1.18 = 118%.
 * logoChurnAnnual : annual logo churn, e.g. 0.09 = 9%.
 * ownership    : your current fully-diluted ownership, e.g. 0.062 = 6.2%.
 * entryValuation / currentValuation : post-money at entry / current mark.
 * checks       : every cheque you have written into this company.
 */
window.SWISH_PORTFOLIO = [
  {
    "id": "ironvale",
    "name": "Ironvale",
    "oneLiner": "Detection engineering copilot that writes, tests and tunes SOC rules.",
    "sector": "Cybersecurity",
    "stage": "Seed",
    "geo": "Tel Aviv / NYC",
    "website": "ironvale.example",
    "boardSeat": true,
    "proRataRights": true,
    "lastFounderUpdate": "2026-07-28",
    "entryValuation": 14000000,
    "currentValuation": 46000000,
    "ownership": 0.071,
    "checks": [
      { "date": "2024-09-10", "round": "Seed", "amount": 900000 },
      { "date": "2025-11-02", "round": "Seed-2 (inside)", "amount": 400000 }
    ],
    "arrHistory": [
      { "q": "2024 Q3", "arr": 180000 },
      { "q": "2024 Q4", "arr": 320000 },
      { "q": "2025 Q1", "arr": 540000 },
      { "q": "2025 Q2", "arr": 810000 },
      { "q": "2025 Q3", "arr": 1250000 },
      { "q": "2025 Q4", "arr": 1780000 },
      { "q": "2026 Q1", "arr": 2400000 },
      { "q": "2026 Q2", "arr": 3150000 }
    ],
    "headcount": 24,
    "burnMonthly": 260000,
    "cash": 5400000,
    "grossMargin": 0.78,
    "nrr": 1.31,
    "logoChurnAnnual": 0.04,
    "customers": 31,
    "topCustomerRevenueShare": 0.14,
    "salesCycleDays": 74,
    "cacPaybackMonths": 13,
    "pipelineCoverage": 3.4,
    "market": {
      "tam": 9200000000,
      "cagr": 0.21,
      "timing": "SOC teams are being handed AI budget in 2026 while headcount stays flat — the buyer has money and no people.",
      "competitors": ["Incumbent SIEM vendors bolting on AI", "Two well-funded AI-SOC startups", "In-house detection teams"]
    },
    "team": {
      "founders": [
        { "name": "Founder A", "role": "CEO", "background": "Ex-detection lead at a top-5 bank SOC, 9 yrs" },
        { "name": "Founder B", "role": "CTO", "background": "Unit 8200, then staff eng at a security scale-up" }
      ],
      "keyHiresNeeded": ["VP Sales (enterprise)", "Head of Detection Content"],
      "attritionLast12m": 1
    },
    "product": {
      "moat": "Proprietary corpus of 40k tuned detections with outcome labels from design partners.",
      "differentiators": ["Writes rules AND proves them against replayed telemetry", "Vendor-neutral across 6 SIEMs"],
      "gaps": ["No cloud-native (CNAPP) coverage yet", "Self-serve onboarding still manual"]
    },
    "nextRound": { "target": "Series A", "targetRaise": 15000000, "expectedWindow": "2026 Q4" },
    "notes": [
      "Two Fortune-500 POCs converted at full price in Q2 — no discount pressure.",
      "CEO is the strongest technical seller in the portfolio."
    ]
  },
  {
    "id": "harborlight",
    "name": "Harborlight",
    "oneLiner": "Continuous data-residency and cross-border compliance for AI workloads.",
    "sector": "Compliance / GRC",
    "stage": "Seed",
    "geo": "London",
    "website": "harborlight.example",
    "boardSeat": false,
    "proRataRights": true,
    "lastFounderUpdate": "2026-06-11",
    "entryValuation": 11000000,
    "currentValuation": 18000000,
    "ownership": 0.054,
    "checks": [{ "date": "2025-02-18", "round": "Seed", "amount": 600000 }],
    "arrHistory": [
      { "q": "2024 Q3", "arr": 0 },
      { "q": "2024 Q4", "arr": 40000 },
      { "q": "2025 Q1", "arr": 120000 },
      { "q": "2025 Q2", "arr": 260000 },
      { "q": "2025 Q3", "arr": 390000 },
      { "q": "2025 Q4", "arr": 520000 },
      { "q": "2026 Q1", "arr": 610000 },
      { "q": "2026 Q2", "arr": 680000 }
    ],
    "headcount": 17,
    "burnMonthly": 210000,
    "cash": 1500000,
    "grossMargin": 0.71,
    "nrr": 1.04,
    "logoChurnAnnual": 0.15,
    "customers": 22,
    "topCustomerRevenueShare": 0.29,
    "salesCycleDays": 132,
    "cacPaybackMonths": 27,
    "pipelineCoverage": 1.8,
    "market": {
      "tam": 4100000000,
      "cagr": 0.17,
      "timing": "Regulation is real but enforcement dates keep slipping, so budget keeps slipping with them.",
      "competitors": ["Big-4 advisory practices", "Established GRC platforms", "DIY legal + spreadsheets"]
    },
    "team": {
      "founders": [
        { "name": "Founder C", "role": "CEO", "background": "Ex-privacy counsel, first-time operator" },
        { "name": "Founder D", "role": "CTO", "background": "Ex-infra eng, 2 prior startups" }
      ],
      "keyHiresNeeded": ["Founding AE", "Head of Product"],
      "attritionLast12m": 3
    },
    "product": {
      "moat": "Policy graph mapped to 14 jurisdictions, updated by a legal-ops pipeline.",
      "differentiators": ["Evidence collection is automated end-to-end"],
      "gaps": ["Growth has flattened two quarters running", "Product overlaps with what auditors already sell"]
    },
    "nextRound": { "target": "Series A / bridge", "targetRaise": 6000000, "expectedWindow": "2026 Q4" },
    "notes": [
      "Founder update cadence has slipped from monthly to quarterly.",
      "One customer is 29% of revenue and is up for renewal in Q4."
    ]
  },
  {
    "id": "slatework",
    "name": "Slatework",
    "oneLiner": "Agentic back-office automation for insurance and claims operations.",
    "sector": "AI Applications",
    "stage": "Pre-seed",
    "geo": "Tel Aviv",
    "website": "slatework.example",
    "boardSeat": false,
    "proRataRights": true,
    "lastFounderUpdate": "2026-08-04",
    "entryValuation": 6500000,
    "currentValuation": 22000000,
    "ownership": 0.083,
    "checks": [{ "date": "2025-06-24", "round": "Pre-seed", "amount": 500000 }],
    "arrHistory": [
      { "q": "2024 Q3", "arr": 0 },
      { "q": "2024 Q4", "arr": 0 },
      { "q": "2025 Q1", "arr": 0 },
      { "q": "2025 Q2", "arr": 60000 },
      { "q": "2025 Q3", "arr": 190000 },
      { "q": "2025 Q4", "arr": 420000 },
      { "q": "2026 Q1", "arr": 760000 },
      { "q": "2026 Q2", "arr": 1240000 }
    ],
    "headcount": 12,
    "burnMonthly": 130000,
    "cash": 2900000,
    "grossMargin": 0.63,
    "nrr": 1.42,
    "logoChurnAnnual": 0.03,
    "customers": 9,
    "topCustomerRevenueShare": 0.31,
    "salesCycleDays": 58,
    "cacPaybackMonths": 8,
    "pipelineCoverage": 4.6,
    "market": {
      "tam": 6800000000,
      "cagr": 0.29,
      "timing": "Claims ops is the rare enterprise function where headcount cost is measurable to the dollar, so ROI proof is fast.",
      "competitors": ["Legacy BPO providers", "Horizontal agent platforms", "Incumbent claims software vendors"]
    },
    "team": {
      "founders": [
        { "name": "Founder E", "role": "CEO", "background": "Ex-COO of a claims BPO, 11 yrs in the vertical" },
        { "name": "Founder F", "role": "CTO", "background": "Ex-ML lead, shipped agents in production at scale" }
      ],
      "keyHiresNeeded": ["Solutions architect", "Second AE"],
      "attritionLast12m": 0
    },
    "product": {
      "moat": "Workflow-level evals per customer — accuracy is contractually measured, which competitors avoid.",
      "differentiators": ["Sold on cost-per-claim, not per seat", "Deploys inside the customer VPC"],
      "gaps": ["Gross margin at 63% — inference cost is not yet optimised", "Deep customer concentration"]
    },
    "nextRound": { "target": "Seed", "targetRaise": 8000000, "expectedWindow": "2026 Q3" },
    "notes": [
      "Fastest ARR ramp in the portfolio; raising into inbound demand.",
      "Pro-rata here is the single most valuable option we hold."
    ]
  },
  {
    "id": "quillsend",
    "name": "Quillsend",
    "oneLiner": "AI-native customer communications for regulated financial institutions.",
    "sector": "AI Applications",
    "stage": "Seed",
    "geo": "New York",
    "website": "quillsend.example",
    "boardSeat": true,
    "proRataRights": true,
    "lastFounderUpdate": "2026-07-15",
    "entryValuation": 18000000,
    "currentValuation": 31000000,
    "ownership": 0.048,
    "checks": [{ "date": "2024-11-06", "round": "Seed", "amount": 850000 }],
    "arrHistory": [
      { "q": "2024 Q3", "arr": 210000 },
      { "q": "2024 Q4", "arr": 340000 },
      { "q": "2025 Q1", "arr": 520000 },
      { "q": "2025 Q2", "arr": 700000 },
      { "q": "2025 Q3", "arr": 940000 },
      { "q": "2025 Q4", "arr": 1180000 },
      { "q": "2026 Q1", "arr": 1420000 },
      { "q": "2026 Q2", "arr": 1690000 }
    ],
    "headcount": 29,
    "burnMonthly": 320000,
    "cash": 3100000,
    "grossMargin": 0.74,
    "nrr": 1.12,
    "logoChurnAnnual": 0.08,
    "customers": 18,
    "topCustomerRevenueShare": 0.19,
    "salesCycleDays": 118,
    "cacPaybackMonths": 21,
    "pipelineCoverage": 2.6,
    "market": {
      "tam": 5300000000,
      "cagr": 0.19,
      "timing": "Banks are past the pilot phase but procurement still gates every deal to a 4-month cycle.",
      "competitors": ["Incumbent CCM vendors", "Generalist AI writing tools", "Systems integrators"]
    },
    "team": {
      "founders": [
        { "name": "Founder G", "role": "CEO", "background": "Ex-product at a large fintech, second-time founder" },
        { "name": "Founder H", "role": "CPO", "background": "Ex-design lead, first startup" }
      ],
      "keyHiresNeeded": ["VP Engineering", "Compliance lead"],
      "attritionLast12m": 4
    },
    "product": {
      "moat": "Model-output audit trail that survives a regulator review — 2 years of hardening.",
      "differentiators": ["Every generated message is traceable to source policy"],
      "gaps": ["Headcount grew faster than ARR for three quarters", "Burn is the highest in the portfolio"]
    },
    "nextRound": { "target": "Series A", "targetRaise": 12000000, "expectedWindow": "2026 Q4" },
    "notes": ["Board asked for a hiring freeze until burn multiple improves."]
  },
  {
    "id": "meridian-grid",
    "name": "Meridian Grid",
    "oneLiner": "Forecasting and settlement infrastructure for grid-scale energy operators.",
    "sector": "Climate / Infra",
    "stage": "Series A",
    "geo": "Berlin",
    "website": "meridiangrid.example",
    "boardSeat": false,
    "proRataRights": false,
    "lastFounderUpdate": "2026-07-30",
    "entryValuation": 24000000,
    "currentValuation": 95000000,
    "ownership": 0.029,
    "checks": [{ "date": "2024-04-15", "round": "Seed", "amount": 750000 }],
    "arrHistory": [
      { "q": "2024 Q3", "arr": 1100000 },
      { "q": "2024 Q4", "arr": 1450000 },
      { "q": "2025 Q1", "arr": 1900000 },
      { "q": "2025 Q2", "arr": 2500000 },
      { "q": "2025 Q3", "arr": 3200000 },
      { "q": "2025 Q4", "arr": 4100000 },
      { "q": "2026 Q1", "arr": 5000000 },
      { "q": "2026 Q2", "arr": 6100000 }
    ],
    "headcount": 48,
    "burnMonthly": 410000,
    "cash": 14000000,
    "grossMargin": 0.69,
    "nrr": 1.24,
    "logoChurnAnnual": 0.02,
    "customers": 26,
    "topCustomerRevenueShare": 0.11,
    "salesCycleDays": 165,
    "cacPaybackMonths": 18,
    "pipelineCoverage": 3.1,
    "market": {
      "tam": 7600000000,
      "cagr": 0.24,
      "timing": "Grid volatility is structural, and settlement errors are a board-level cost for operators.",
      "competitors": ["Legacy energy trading software", "Utility in-house teams", "One European incumbent"]
    },
    "team": {
      "founders": [
        { "name": "Founder I", "role": "CEO", "background": "Ex-head of trading systems at a European utility" },
        { "name": "Founder J", "role": "CTO", "background": "PhD in power systems, ex-national lab" }
      ],
      "keyHiresNeeded": ["CFO", "US country lead"],
      "attritionLast12m": 2
    },
    "product": {
      "moat": "Certified against three national grid protocols — an 18-month regulatory lead.",
      "differentiators": ["Only vendor cleared for settlement-grade forecasting in two markets"],
      "gaps": ["Long sales cycles cap growth rate", "No US presence"]
    },
    "nextRound": { "target": "Series B", "targetRaise": 40000000, "expectedWindow": "2027 Q2" },
    "notes": ["Best mark in the portfolio, but we lost pro-rata in the A — no path to more ownership."]
  },
  {
    "id": "tessellate",
    "name": "Tessellate",
    "oneLiner": "Semantic layer that makes enterprise data queryable by agents, not just analysts.",
    "sector": "Data Infrastructure",
    "stage": "Seed",
    "geo": "San Francisco",
    "website": "tessellate.example",
    "boardSeat": false,
    "proRataRights": true,
    "lastFounderUpdate": "2026-05-02",
    "entryValuation": 20000000,
    "currentValuation": 20000000,
    "ownership": 0.038,
    "checks": [{ "date": "2025-01-21", "round": "Seed", "amount": 700000 }],
    "arrHistory": [
      { "q": "2024 Q3", "arr": 0 },
      { "q": "2024 Q4", "arr": 30000 },
      { "q": "2025 Q1", "arr": 90000 },
      { "q": "2025 Q2", "arr": 150000 },
      { "q": "2025 Q3", "arr": 210000 },
      { "q": "2025 Q4", "arr": 240000 },
      { "q": "2026 Q1", "arr": 250000 },
      { "q": "2026 Q2", "arr": 230000 }
    ],
    "headcount": 14,
    "burnMonthly": 190000,
    "cash": 760000,
    "grossMargin": 0.81,
    "nrr": 0.88,
    "logoChurnAnnual": 0.24,
    "customers": 11,
    "topCustomerRevenueShare": 0.35,
    "salesCycleDays": 96,
    "cacPaybackMonths": 41,
    "pipelineCoverage": 1.2,
    "market": {
      "tam": 5900000000,
      "cagr": 0.26,
      "timing": "Every warehouse vendor is shipping a semantic layer for free as a feature.",
      "competitors": ["Warehouse vendors bundling it in", "Two funded semantic-layer startups", "dbt-based DIY"]
    },
    "team": {
      "founders": [
        { "name": "Founder K", "role": "CEO", "background": "Ex-staff data eng, first-time founder" }
      ],
      "keyHiresNeeded": ["Co-founder / CTO", "First AE"],
      "attritionLast12m": 5
    },
    "product": {
      "moat": "Thin — the core abstraction is being commoditised by platform vendors.",
      "differentiators": ["Strong developer experience"],
      "gaps": ["ARR declined last quarter", "Solo founder after co-founder departure", "NRR below 1.0"]
    },
    "nextRound": { "target": "Bridge", "targetRaise": 2500000, "expectedWindow": "2026 Q3" },
    "notes": [
      "Co-founder left in Q1 2026; equity was not fully clawed back.",
      "No founder update in three months."
    ]
  },
  {
    "id": "ridgeform",
    "name": "Ridgeform",
    "oneLiner": "Hardware-in-the-loop test infrastructure for robotics and autonomy teams.",
    "sector": "Robotics / Devtools",
    "stage": "Pre-seed",
    "geo": "Boston",
    "website": "ridgeform.example",
    "boardSeat": false,
    "proRataRights": true,
    "lastFounderUpdate": "2026-08-01",
    "entryValuation": 8000000,
    "currentValuation": 12000000,
    "ownership": 0.062,
    "checks": [{ "date": "2025-09-30", "round": "Pre-seed", "amount": 500000 }],
    "arrHistory": [
      { "q": "2024 Q3", "arr": 0 },
      { "q": "2024 Q4", "arr": 0 },
      { "q": "2025 Q1", "arr": 0 },
      { "q": "2025 Q2", "arr": 0 },
      { "q": "2025 Q3", "arr": 45000 },
      { "q": "2025 Q4", "arr": 110000 },
      { "q": "2026 Q1", "arr": 190000 },
      { "q": "2026 Q2", "arr": 310000 }
    ],
    "headcount": 8,
    "burnMonthly": 95000,
    "cash": 1250000,
    "grossMargin": 0.58,
    "nrr": 1.15,
    "logoChurnAnnual": 0.06,
    "customers": 7,
    "topCustomerRevenueShare": 0.27,
    "salesCycleDays": 62,
    "cacPaybackMonths": 15,
    "pipelineCoverage": 2.9,
    "market": {
      "tam": 2400000000,
      "cagr": 0.31,
      "timing": "Autonomy teams are moving from research to fleet deployment, and testing is the bottleneck they hit first.",
      "competitors": ["In-house test rigs", "Simulation-only vendors", "Legacy industrial test houses"]
    },
    "team": {
      "founders": [
        { "name": "Founder L", "role": "CEO", "background": "Ex-autonomy test lead at an AV company" },
        { "name": "Founder M", "role": "CTO", "background": "Robotics PhD, built the test stack at a drone startup" }
      ],
      "keyHiresNeeded": ["Field engineer", "Founding GTM hire"],
      "attritionLast12m": 0
    },
    "product": {
      "moat": "Hardware + software combination that is genuinely hard to copy from software alone.",
      "differentiators": ["Real hardware in the loop, not simulation approximation"],
      "gaps": ["58% gross margin — hardware drags it down", "Small absolute market"]
    },
    "nextRound": { "target": "Seed", "targetRaise": 5000000, "expectedWindow": "2026 Q4" },
    "notes": ["Capital-efficient and early; the question is market size, not execution."]
  },
  {
    "id": "nightjar",
    "name": "Nightjar",
    "oneLiner": "Identity threat detection and response for machine and agent identities.",
    "sector": "Cybersecurity",
    "stage": "Series A",
    "geo": "Tel Aviv / Boston",
    "website": "nightjar.example",
    "boardSeat": true,
    "proRataRights": true,
    "lastFounderUpdate": "2026-08-06",
    "entryValuation": 16000000,
    "currentValuation": 78000000,
    "ownership": 0.045,
    "checks": [
      { "date": "2024-02-12", "round": "Seed", "amount": 800000 },
      { "date": "2025-08-19", "round": "Series A (pro-rata)", "amount": 1100000 }
    ],
    "arrHistory": [
      { "q": "2024 Q3", "arr": 640000 },
      { "q": "2024 Q4", "arr": 980000 },
      { "q": "2025 Q1", "arr": 1420000 },
      { "q": "2025 Q2", "arr": 2050000 },
      { "q": "2025 Q3", "arr": 2900000 },
      { "q": "2025 Q4", "arr": 3900000 },
      { "q": "2026 Q1", "arr": 4950000 },
      { "q": "2026 Q2", "arr": 6200000 }
    ],
    "headcount": 41,
    "burnMonthly": 380000,
    "cash": 16500000,
    "grossMargin": 0.83,
    "nrr": 1.38,
    "logoChurnAnnual": 0.03,
    "customers": 54,
    "topCustomerRevenueShare": 0.08,
    "salesCycleDays": 68,
    "cacPaybackMonths": 11,
    "pipelineCoverage": 4.1,
    "market": {
      "tam": 11400000000,
      "cagr": 0.27,
      "timing": "Machine identities now outnumber human ones 40:1 and nobody owns the problem inside the enterprise.",
      "competitors": ["Identity platform incumbents", "CIEM vendors moving up-stack", "One direct competitor at Series B"]
    },
    "team": {
      "founders": [
        { "name": "Founder N", "role": "CEO", "background": "Second-time founder, prior security exit" },
        { "name": "Founder O", "role": "CTO", "background": "Ex-principal researcher, identity protocols" }
      ],
      "keyHiresNeeded": ["VP Marketing"],
      "attritionLast12m": 1
    },
    "product": {
      "moat": "Behavioural baseline across 54 production environments — a data advantage that compounds.",
      "differentiators": ["Covers agent identities, which no incumbent does yet", "Deploys in under a day"],
      "gaps": ["Marketing is under-built relative to the category noise"]
    },
    "nextRound": { "target": "Series B", "targetRaise": 35000000, "expectedWindow": "2027 Q1" },
    "notes": [
      "Clear category leader in the portfolio. Protect ownership at all costs.",
      "Inbound from two crossover funds already."
    ]
  }
];
