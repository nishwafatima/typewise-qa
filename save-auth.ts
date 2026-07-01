import { chromium } from '@playwright/test';
import fs from 'node:fs';

const MAGIC_LINK = 'https://platform.staging.typewise.app/auth/callback?token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiIwMTlmMThjZi1kMjA2LTc3ZWUtYTQzYy01NDlhYTZjNTYzMzAiLCJleHAiOjE3ODMwMDIxODYsImlhdCI6MTc4MjkxNTc4Nn0.Q3PiaMFA5tBfaZYRrpBsihOueGjMgeuuBnIXA_f1CwU';

(async () => {
  fs.mkdirSync('playwright/.auth', { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();

  await page.goto(MAGIC_LINK);
  await page.waitForURL(/platform\.staging\.typewise\.app\/(?!auth)/, { timeout: 30000 });
  await page.getByText(/Simulator|Inbox|Knowledge/i).first().waitFor({ timeout: 30000 });

  await page.context().storageState({ path: 'playwright/.auth/user.json' });
  console.log('Saved session to playwright/.auth/user.json');
  await browser.close();
})();