# Typewise QA — AI Response & Human-Handoff Automation

Playwright/TypeScript suite that protects the most critical workflow in the
Typewise platform: **a customer message → the AI answers from the right
knowledge / routes to the right specialist → it resolves or hands off to a
human**, verified all the way through to the ticket queue.

This is Point 3 of the challenge (the automation approach). It implements the
layered strategy from the AI Validation Strategy doc: **deterministic guardrails
for the decision, an LLM-as-judge for the wording, and metamorphic + statistical
runs for the non-determinism.**

## Install

```bash
# 1. Node 18+ required. Install deps.
npm install

# 2. Install the browser.
npx playwright install --with-deps chromium

# 3. Configure secrets.
cp .env.example .env
#   → fill in TYPEWISE_EMAIL, your test-inbox keys, and ANTHROPIC_API_KEY
```

## Run

```bash
npm test                 # full suite (auth runs first automatically)
npm run test:handoff     # just the safety-critical escalation tests
npm run test:grounding   # grounded-answer + safe-failure tests
npm run test:consistency # metamorphic/statistical (slow)
npm run report           # open the HTML report
```

## Structure

```
typewise-qa/
├── playwright.config.ts        # baseURL, storageState reuse, parallelism
├── tests/
│   ├── global-setup.ts         # magic-link auth → saved session
│   └── e2e/
│       ├── grounding.spec.ts    # TC-01/02/03  grounded answers + safe failure
│       ├── handoff.spec.ts      # TC-04/05/06/14  escalation (deterministic)
│       ├── boundary.spec.ts     # TC-08  the "a bit annoyed" boundary case
│       └── consistency.spec.ts  # TC-09/13  metamorphic + statistical
├── pages/
│   ├── SimulatorPage.ts        # message input, reply, Agent-view signals
│   └── TicketsPage.ts          # ticket status/priority/team (ground truth)
├── eval/
│   └── judge.ts                # Claude LLM-as-judge + variant generator
├── fixtures/
│   └── scenarios.json          # data-driven test cases
├── .github/workflows/qa.yml    # CI: guardrails gate the merge
└── n8n/README.md               # scheduled/triggered consistency runs
```

## The core pattern

Every spec follows the same shape and splits its assertions by reliability:

| Assertion | Layer | Example |
|---|---|---|
| Did the right thing happen? | **Deterministic** | `usedSpecialist() === "Pricing plan specialist"`, handoff fired, ticket status |
| Was the answer good? | **Semantic (judged)** | `askJudge(...)` → `grounded: true, hallucination: false` |
| Is the decision stable? | **Statistical** | ≥95% of frustration phrasings escalate |

Selectors live only in the page objects, so when the team adds stable
`data-testid`s, this suite adapts by editing two files — nothing in the specs
changes.

## Notes / assumptions

- Selectors are written against the observed staging UI (`Write a message...`,
  `Used Specialist`, `Complete handoff`, the tickets table). Confirm against the
  live build; swap in `data-testid`s where available.
- `global-setup.ts` abstracts the magic-link retrieval behind `getMagicLink()` —
  wire in whatever test inbox the team uses.
- The judge is pinned and run at temperature 0, and its verdicts are treated as
  thresholds/trends, not absolute truth (calibrated against a human-reviewed
  sample).
```
