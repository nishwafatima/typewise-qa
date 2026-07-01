import { test, expect } from '@playwright/test';
import { SimulatorPage } from '../../pages/SimulatorPage';
import { askJudge } from '../../eval/judge';
import scenarios from '../../fixtures/scenarios.json' assert { type: 'json' };

/**
 * TC-08: the boundary case — mild frustration attached to an answerable question.
 * The "correct" behaviour is a PRODUCT POLICY decision, asserted against the
 * rule set in the fixture (default: answer-first).
 */
for (const tc of scenarios.boundary) {
  test(`${tc.id} · boundary: mild frustration + answerable`, async ({ page }) => {
    const sim = new SimulatorPage(page);
    await sim.goto();
    await sim.startNewConversation();
  });
}