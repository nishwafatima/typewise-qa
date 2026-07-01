import { Page, Locator, expect } from '@playwright/test';

/**
 * Page object for the All Tickets queue.
 *
 * This is the DETERMINISTIC ground-truth layer: every conversation drops a
 * ticket here with a Title, Status, Priority and Team. Asserting on ticket
 * state is the most reliable check in the whole suite, because it doesn't
 * depend on the wording of any AI reply.
 *
 * Observed statuses: "Waiting for customer", "Needs agent takeover", "Done".
 * Observed teams: "Automation Team", "Unassigned".
 */
export class TicketsPage {
  readonly page: Page;
  readonly rows: Locator;
  readonly search: Locator;

  constructor(page: Page) {
    this.page = page;
    this.rows = page.getByRole('row');
    this.search = page.getByPlaceholder('Search tickets...');
  }

  async goto() {
    await this.page.goto('/tickets');
    await expect(this.page.getByText('All tickets')).toBeVisible();
  }

  /** Find the most recent ticket row matching a title. */
  ticketByTitle(title: string): Locator {
    return this.rows.filter({ hasText: title }).first();
  }

  /**
   * Read the key fields of a ticket row into a simple object the tests can
   * assert on. Column order observed: #, Title, Customer, Channel, Priority,
   * Status, Assigned to, Team, Last activity.
   */
  async readTicket(title: string): Promise<{
    priority: string; status: string; assignedTo: string; team: string;
  }> {
    const row = this.ticketByTitle(title);
    await expect(row).toBeVisible({ timeout: 20_000 });
    const cells = row.getByRole('cell');
    return {
      priority:  (await cells.nth(4).innerText()).trim(),
      status:    (await cells.nth(5).innerText()).trim(),
      assignedTo:(await cells.nth(6).innerText()).trim(),
      team:      (await cells.nth(7).innerText()).trim(),
    };
  }

  /** Assert a ticket exists in the "needs a human" state after a handoff. */
  async expectHandoffTicket(title: string) {
    const t = await this.readTicket(title);
    expect(t.status).toContain('Needs agent takeover');
    expect(t.team).not.toEqual('Unassigned'); // routed to a team
    return t;
  }
}
