# FinPath

### ▶️ Live: **[finpath.sjapathway.com](https://finpath.sjapathway.com)**

**Open-source SaaS finance tooling: a revenue dashboard, a unit economics calculator, revenue projections and a sales commission calculator.**

FinPath is an open-source project by [SJA Pathway](https://sjapathway.com) for the **Finance & SaaS analytics** track. It is built in the open by the community: pick a task, ship real work and build a portfolio you can point to.

![FinPath hero, light mode](assets/hero-light.jpg)

## The problem it solves

Every SaaS company runs on the same handful of numbers: MRR, churn, net revenue retention, LTV, CAC payback, burn multiple and what sales gets paid. Yet most people learn them from blog posts with slightly different formulas, then rebuild them in fragile spreadsheets. FinPath writes every formula down once, as small tested JavaScript modules, and puts a working tool on top of each one so you can see exactly how the number is made.

## The tools

| Tool | What it does | Code |
|---|---|---|
| **Revenue dashboard** | MRR movements (new, expansion, reactivation, contraction, churn), NRR and GRR, and revenue cohorts for 150 fictional customers, filterable by plan | [`lib/mrr.js`](lib/mrr.js) |
| **Unit economics calculator** | ARR, ARPA, customer lifetime, annual churn, LTV, LTV : CAC, CAC payback and burn multiple, each with its formula and a benchmark verdict | [`lib/metrics.js`](lib/metrics.js) |
| **Revenue projection** | Month-by-month MRR with documented bear, base and bull assumptions, an interactive chart and CSV export | [`lib/projection.js`](lib/projection.js) |
| **Commission calculator** | Quota attainment, an accelerator above quota, renewal rates and a payout threshold, from pasted deals | [`lib/commission.js`](lib/commission.js) |

All sample data is fictional. The company "Ledgerline" and its customers are invented by [`scripts/generate-sample.mjs`](scripts/generate-sample.mjs).

![Revenue dashboard, dark mode](assets/dashboard-dark.jpg)

## Run it locally

You need Node 20 or newer. The library has no dependencies, so the tests run straight after cloning.

```bash
git clone https://github.com/SJA-Pathway/FinPath.git
cd FinPath
npm test                  # finance maths tests
npm run verify            # tests + tasks.json check + site build

cd site
npm install
npm run dev               # live site at http://localhost:8787
```

Use the library in your own code:

```js
import { saasMetrics } from "./lib/metrics.js";
import { scenarios } from "./lib/projection.js";
import { calcCommission, parseDeals } from "./lib/commission.js";

saasMetrics({ mrr: 50000, customers: 250, monthlyChurnPct: 2, grossMarginPct: 80, cac: 1200, netBurn: 60000, netNewMrr: 4000 });
// { arr: 600000, arpa: 200, ltv: 8000, ltvToCac: 6.7, paybackMonths: 7.5, burnMultiple: 15, verdicts: {...} }
```

### Environment variables

None are needed to run or test. See [`.env.example`](.env.example): `CLOUDFLARE_ACCOUNT_ID` is only used if you deploy the site yourself, and future AI features will read `AI_API_KEY` from a Cloudflare Worker secret, never from the repo.

## Project layout

| Path | What it is |
|---|---|
| `lib/` | The finance maths: `metrics.js`, `projection.js`, `commission.js`, `mrr.js`. Plain ES modules with JSDoc |
| `test/` | `node --test` suites for every module |
| `data/accounts.json` | Twelve months of MRR for 150 fictional accounts |
| `scripts/` | Sample data generator and the `tasks.json` checker |
| `tasks.json` | The 100-task board, the source of truth for the site |
| `issues.json` | The same tasks formatted as GitHub issues |
| `site/` | The static site: `public/` (HTML, CSS, JS), `scripts/build.mjs`, `wrangler.jsonc` |

## How the site and task board work

`site/scripts/build.mjs` copies `site/public/` into `site/dist/`, then copies `lib/`, `data/accounts.json` and `tasks.json` next to it. The demo imports the very same `lib/` modules the tests cover, so the live numbers can't drift from the tested ones. The site is a static assets Worker on Cloudflare (`npm run deploy` from `site/`).

The task board on the site renders `tasks.json`: filter by track (AI, web, content, design), tool, level and status. **Claim on GitHub** opens a pre-filled issue titled with the task id. When your PR ships the work, set that task's `status` to `"done"` in the same PR and the board updates on the next deploy.

## Design notes

FinPath shares the SJA Pathway open-source look with [AIPath](https://aipath.sjapathway.com) and [Cairn](https://webpath.sjapathway.com): warm paper neutrals, the SJA Pathway gold as the single accent, Fraunces for display type, Instrument Sans for text and JetBrains Mono for code. Light and dark mode are both hand-picked palettes, following the system setting with a toggle that remembers your choice. The hero is a revenue staircase: monthly MRR bars rise one by one, churn dips below the line, and a gold growth line traces the result.

Charts are dependency-free SVG with hover tooltips, legends, direct labels and table views. The four chart series colours were checked for colour-blind separation and contrast in both themes. Motion respects `prefers-reduced-motion`, every tap target is at least 44px and the layout is built phone-first.

## Who can contribute

Contributing is completely free and open to everyone. This track is aimed at people with **2–3 years of finance, SaaS analytics or full-stack experience**. If you have strong projects, 1 year works too.

1. Pick an open task on the [task board](https://finpath.sjapathway.com/#tasks). Good first issues are a gentle start.
2. Click **Claim on GitHub** so nobody duplicates your work.
3. Fork, branch as `feat/<task-id>-short-name`, and open a PR with tests.
4. Mark the task `"status": "done"` in `tasks.json` in the same PR.
5. Run `npm run verify` locally before you push. There is no hosted CI; verification is local.

### Monthly challenge

Make **50 meaningful commits this month** and you'll get a **certificate of appreciation**, plus a feature on SJA Pathway's LinkedIn and website. Meaningful means real work: features, fixes, tests and docs.

> This is separate from the **internship certificate and reference letter** that come with the paid [internship plans](https://sjapathway.com/#pricing).

## Community

| | |
|---|---|
| Discord (100+ members) | [discord.gg/N2hvaYvQDS](https://discord.gg/N2hvaYvQDS) |
| WhatsApp channel (1,000+ followers) | [Follow the channel](https://whatsapp.com/channel/0029Vb6wksoL7UVaeAyIRA1N) |
| GitHub | [github.com/SJA-Pathway/FinPath](https://github.com/SJA-Pathway/FinPath) |
| Other Paths | [Cairn (WebPath)](https://webpath.sjapathway.com) · [AIPath](https://aipath.sjapathway.com) · [Lifeloop (AppPath)](https://apppath.sjapathway.com) · [PlayPath](https://playpath.sjapathway.com) · [DataPath](https://datapath.sjapathway.com) |
| Contact | info@sjapathway.com |

## Deployment

The live site at [finpath.sjapathway.com](https://finpath.sjapathway.com) is served by one shared Cloudflare Worker that hosts every SJA Pathway Path site. Its source is in [`SJA-Pathway/AIPath` → `hub/`](https://github.com/SJA-Pathway/AIPath/tree/main/hub). `npm run deploy` in `site/` builds `site/dist` locally; maintainers then deploy from the hub (`cd hub && node build.mjs && npx wrangler deploy`), which picks up this repo's `site/` build.

## Licence

MIT. See [LICENSE](LICENSE).
