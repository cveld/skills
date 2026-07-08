import readline from "node:readline/promises";
import { launchContext, checkSession, waitForApp } from "../browser.js";
import { STATE_FILE, ideaUrl } from "../config.js";
import fs from "node:fs";

interface DeleteOptions {
  headed?: boolean;
  yes?: boolean;
}

/**
 * Delete an idea you authored. This is irreversible and removes all
 * comments, votes, flags and follows on it (the portal's own warning) — asks
 * for interactive confirmation unless --yes is passed.
 */
export async function deleteCommand(idea: string, opts: DeleteOptions): Promise<void> {
  if (!fs.existsSync(STATE_FILE)) {
    console.error("No saved session found. Run the `login` command first.");
    process.exitCode = 1;
    return;
  }

  if (!opts.yes) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question(
      `This will permanently delete the idea (and its comments/votes/flags). Type "yes" to confirm: `
    );
    rl.close();
    if (answer.trim().toLowerCase() !== "yes") {
      console.log("Aborted.");
      return;
    }
  }

  const context = await launchContext(opts);
  const page = await context.newPage();

  await page.goto(ideaUrl(idea));
  await waitForApp(page);

  const session = await checkSession(page);
  if (!session.rendered) {
    console.error(
      "Could not read the idea page (it may not have rendered, or the idea " +
        "doesn't exist). Re-run with --headed to inspect."
    );
    await context.close();
    process.exitCode = 1;
    return;
  }
  if (!session.signedIn) {
    console.error(
      "Session is no longer valid (session cookies likely expired). Run the " +
        "`login` command again to refresh it."
    );
    await context.close();
    process.exitCode = 1;
    return;
  }

  // Clicking "Delete" opens a confirmation dialog that portal renders as a
  // second element also named "Delete" (a Fluent UI Dialog/Layer portal, not
  // a nested DOM child of the page's action button) — after the click there
  // are two "Delete"-named buttons; pick the one that became visible.
  const deleteButton = page.getByRole("button", { name: "Delete", exact: true });
  await deleteButton.waitFor({ timeout: 15000 });
  await deleteButton.click();

  await page.waitForTimeout(1000);
  const deleteButtons = page.getByRole("button", { name: "Delete", exact: true });
  const count = await deleteButtons.count();
  let confirmIndex = -1;
  for (let i = count - 1; i >= 0; i--) {
    if (await deleteButtons.nth(i).isVisible()) {
      confirmIndex = i;
      break;
    }
  }
  if (confirmIndex === -1) {
    console.error("Could not find the delete confirmation dialog. Re-run with --headed to inspect.");
    await context.close();
    process.exitCode = 1;
    return;
  }
  await deleteButtons.nth(confirmIndex).click();

  await page.waitForTimeout(2000);
  if (page.url() === ideaUrl(idea)) {
    console.error("Still on the idea page after confirming; the delete may have failed.");
    process.exitCode = 1;
  } else {
    console.log("Idea deleted.");
  }

  await context.close();
}
