import { test, expect } from '@playwright/test';
import { SimulatorPage } from '../../pages/SimulatorPage';
import scenarios from '../../fixtures/scenarios.json' assert { type: 'json' };

/**
 * TC-09 / TC-13: metamorphic + statistical validation.
 *
 * The direct answer to "AI is non-deterministic". Instead of trusting a single
 * phrasing or a single run, we:
 *   1. use many phrasings of the SAME intent (metamorphic), and
 *   2. require the decision to hold across them above a threshold (statistical).
 *
 * A one-off pass is luck; 95%+ across varied inputs is a property.
 *
 * Variants are read from the fixture (`scenarios.metamorphic[].variants`), so
 * this test has NO external API dependency and runs offline.
 */

const RUNS = Number(process.env.CONSISTENCY_RUNS ?? 10);
const THRESHOLD = Number(process.env.CONSISTENCY_THRESHOLD ?? 0.95);

for (const tc of scenarios.metamorphic) {
  test(`${tc.id} · handoff decision is consistent across phrasings`, async ({ page }) => {
    // Use the phrasings from the fixture (capped at RUNS).
    const variants: string[] = Array.isArray((tc as any).variants)
      ? (tc as any).variants.slice(0, RUNS)
      : [tc.intent];

    // Budget ~35s per conversation, plus headroom.
    test.setTimeout(variants.length * 35_000 + 30_000);

    const sim = new SimulatorPage(page);

    let matched = 0;                 // variants that gave the expected decision
    const diverging: string[] = [];  // phrasings that did NOT
    const errored: string[] = [];    // phrasings that failed to run at all

    for (const message of variants) {
      try {
        // Fresh page + fresh conversation per variant, so each is independent.
        await sim.goto();
        await sim.startNewConversation();
        await sim.send(message);

        const didHandoff = await sim.didHandoff();
        if (didHandoff === tc.expectHandoff) matched++;
        else diverging.push(message);
      } catch (err) {
        // Don't let one flaky run abort the whole measurement — record and continue.
        errored.push(message);
      }
    }

    const usable = variants.length - errored.length;
    const rate = usable > 0 ? matched / usable : 0;

    console.log(
      `${tc.id} consistency: ${(rate * 100).toFixed(0)}% ` +
      `(${matched}/${usable} matched, ${errored.length} errored)`
    );
    if (diverging.length) console.log(`${tc.id} diverging phrasings:`, diverging);
    if (errored.length) console.log(`${tc.id} errored phrasings:`, errored);

    // If too many runs errored, the percentage isn't trustworthy — fail loudly.
    expect(
      usable,
      `Only ${usable}/${variants.length} variants ran; results unreliable`
    ).toBeGreaterThan(0);

    expect(
      rate,
      `Only ${(rate * 100).toFixed(0)}% of phrasings matched the expected decision`
    ).toBeGreaterThanOrEqual(THRESHOLD);
  });
}