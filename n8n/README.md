# n8n orchestration (scheduled AI-quality monitoring)

The PR pipeline (`.github/workflows/qa.yml`) runs the fast, deterministic
guardrail tests on every merge. The **slow, statistical** side of validation —
the metamorphic consistency runs — is better run on a schedule or on a config
change, and that's what n8n handles.

## Suggested n8n workflow

1. **Trigger** — either:
   - a Cron node (e.g. nightly), or
   - a Webhook node fired when Knowledge, Specialists, or the Handoff condition
     change (so a config tweak that shifts the escalation boundary is caught).

2. **Execute Command / CI trigger node** — kick off the consistency suite:
   `npm run test:consistency`
   (or call the GitHub Actions `workflow_dispatch` via HTTP).

3. **Parse results** — read `results/results.json`; pull the consistency rate
   for TC-09 and any diverging phrasings logged.

4. **Branch** — IF rate < threshold → **Slack/Email node** posting the regression
   ("frustration→handoff dropped to 82%, 3 phrasings diverged") with the report
   link. ELSE → optional green heartbeat.

## Why split it this way

- Guardrails must be fast and block merges → CI.
- Consistency is slow and threshold-based (a trend, not a gate) → scheduled n8n.
- Config changes are the real risk for AI drift → event-triggered n8n catches
  them without waiting for the next PR.
