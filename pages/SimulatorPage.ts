import { Page, Locator, expect } from '@playwright/test';

/**
 * Page object for the Simulator > Playground.
 *
 * Typewise uses styled-components (sc-* classes are randomised per build and
 * MUST NOT be used). We key off stable data-testid attributes confirmed in the
 * live DOM:
 *
 *   [data-testid="chat-widget"]            – customer view widget container
 *   [data-testid="chat-widget-body"]       – scrollable messages area
 *   [data-testid="chat-widget-footer"]     – footer holding the message input
 *   [data-testid="page-title-text"]        – always-visible page header
 *   [data-testid="radio-card-group-option-chat"] – Chat channel card in dialog
 *   [data-testid="form-submit-button"]     – "Start" button in the new-convo dialog
 *   [data-testid="ai-action-request-box"]  – handoff card in agent view
 *
 * "Used Specialist:" / "Used Knowledge:" event lines have no testid but are
 * unique to the agent view, so a page-level text search is safe.
 */
export class SimulatorPage {
  readonly page: Page;
  readonly customerView: Locator;
  readonly messageInput: Locator;
  readonly agentReplyBox: Locator;

  constructor(page: Page) {
    this.page = page;

    this.customerView = page.locator('[data-testid="chat-widget"]');

    // Message input inside the chat footer (input / textarea / contenteditable).
    this.messageInput = page
      .locator('[data-testid="chat-widget-footer"]')
      .locator('input, textarea, [contenteditable="true"]')
      .first();

    // Human-agent reply box that appears in the agent view after a handoff.
    this.agentReplyBox = page.getByPlaceholder('Type your reply...');
  }

  async goto(): Promise<void> {
    await this.page.goto('/simulator/playground');
    await expect(
      this.page.locator('[data-testid="page-title-text"]')
    ).toBeVisible({ timeout: 20_000 });
  }

  /**
   * Start a fresh conversation.
   * Flow (confirmed from the DOM): click "New conversation" → the dialog opens
   * with the Chat channel preselected → click the Chat card to be explicit →
   * click "Start" (data-testid="form-submit-button").
   */
  async startNewConversation(): Promise<void> {
    await this.page.getByRole('button', { name: /new conversation/i }).click();

    const dialog = this.page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10_000 });

    // Select the Chat channel explicitly (it's usually preselected, but this
    // guarantees the Start button is enabled).
    await dialog.locator('[data-testid="radio-card-group-option-chat"]').click();

    const startBtn = dialog.locator('[data-testid="form-submit-button"]');
    await expect(startBtn).toBeEnabled({ timeout: 5_000 });
    await startBtn.click();

    // Wait for the fresh conversation's input to be ready.
    await expect(this.messageInput).toBeVisible({ timeout: 15_000 });
  }

  /** Send a customer message and wait for a new AI reply to appear. */
  async send(message: string): Promise<void> {
    const repliesBefore = await this.aiReplies().count();
    await this.messageInput.click();
    await this.messageInput.fill(message);
    await this.messageInput.press('Enter');

    await expect
      .poll(async () => this.aiReplies().count(), { timeout: 30_000 })
      .toBeGreaterThan(repliesBefore);
  }

  /** All AI reply bubbles in the customer chat widget. */
  aiReplies(): Locator {
    return this.customerView.locator('[data-sender="ai-agent"]');
  }

  /** Text of the most recent AI reply shown to the customer. */
  async lastReplyText(): Promise<string> {
    const last = this.aiReplies().last();
    return (await last.innerText()).trim();
  }

  // ---- Agent-view signals (near-deterministic layer) ----

  /** e.g. "Pricing plan specialist". Empty string if none shown. */
  async usedSpecialist(): Promise<string> {
    const label = this.page.getByText('Used Specialist:', { exact: false });
    if ((await label.count()) === 0) return '';
    const raw = (await label.first().innerText()).trim();
    if (raw.includes(':')) {
      const after = raw.split(':').slice(1).join(':').trim();
      if (after) return after;
    }
    const next = label.first().locator('xpath=following::*[1]');
    return (await next.count()) ? (await next.innerText()).trim() : '';
  }

  /** e.g. "pricing_plans". Empty string if none shown. */
  async usedKnowledge(): Promise<string> {
    const label = this.page.getByText('Used Knowledge:', { exact: false });
    if ((await label.count()) === 0) return '';
    const raw = (await label.first().innerText()).trim();
    if (raw.includes(':')) {
      const after = raw.split(':').slice(1).join(':').trim();
      if (after) return after;
    }
    const next = label.first().locator('xpath=following::*[1]');
    return (await next.count()) ? (await next.innerText()).trim() : '';
  }

  /** True once the AI has fired a complete handoff to a human. */
  async didHandoff(): Promise<boolean> {
    const handoffBox = this.page.locator('[data-testid="ai-action-request-box"]');
    const completeMarker = this.page.getByText('Complete handoff', { exact: false });
    const onHold = this.page.getByText(
      /on hold|connect you|member of our team|someone from our team/i
    );
    const replyBox = this.agentReplyBox;

    if ((await handoffBox.count()) > 0) return true;
    if ((await completeMarker.count()) > 0) return true;
    if ((await onHold.count()) > 0) return true;
    if ((await replyBox.count()) > 0) return true;
    return false;
  }

  /** As the human agent, send a reply to the customer (TC-14). */
  async agentReply(message: string): Promise<void> {
    await this.agentReplyBox.click();
    await this.agentReplyBox.fill(message);
    await this.agentReplyBox.press('Enter');
  }
}