import { test as setup, expect } from '@playwright/test';
import fs from 'node:fs';

const AUTH_FILE = 'playwright/.auth/user.json';

/**
 * Magic-link authentication, run once before the suite.
 *
 * Flow:
 *  1. Go to the app, enter the QA email, request the magic link.
 *  2. Poll the test inbox (Mailosaur / Mailinator / Gmail API) for the email.
 *  3. Extract the login URL and visit it.
 *  4. Persist the authenticated session to storageState, which every spec reuses.
 *
 * The mailbox part is intentionally abstracted behind getMagicLink() so you can
 * plug in whatever inbox service the team already uses. The shape below matches
 * a typical test-inbox REST API.
 */

async function getMagicLink(): Promise<string> {
  // --- Replace this block with your real test-inbox integration. ---
  // Example (Mailosaur-style): poll the server for the newest message to
  // TYPEWISE_EMAIL, then pull the first link whose href contains "login"/"magic".
  //
  //   const msg = await mailClient.messages.get(SERVER_ID, { sentTo: EMAIL });
  //   return msg.html.links.find(l => /login|magic|verify/.test(l.href))!.href;
  //
  throw new Error(
    'getMagicLink() not wired up — connect your test inbox API (see .env.example).'
  );
}

setup('authenticate via magic link', async ({ page }) => {
  fs.mkdirSync('playwright/.auth', { recursive: true });

  await page.goto('/');
  await page.getByPlaceholder(/email/i).fill(process.env.TYPEWISE_EMAIL!);
  await page.getByRole('button', { name: /continue|send|magic|log ?in/i }).click();

  const link = await getMagicLink();
  await page.goto(link);

  // Confirm we're actually in — the left nav / a known page should be present.
  await expect(page.getByText(/Simulator|Inbox|Knowledge/i).first()).toBeVisible({
    timeout: 30_000,
  });

  await page.context().storageState({ path: AUTH_FILE });
});
