import fs from "node:fs";
import { launchContext, checkSession, waitForApp } from "../browser.js";
import { STATE_FILE, ideaUrl } from "../config.js";

interface VoteOptions {
  headed?: boolean;
  remove?: boolean;
}

/**
 * Vote (or remove your vote) on an idea. The portal exposes voting as a
 * single toggle button (POST /_services/apps/community/api/vote/?type=idea,
 * no separate add/remove endpoint) whose aria-pressed state flips each
 * click — so this checks that state first and only clicks when it doesn't
 * already match what was asked for, otherwise running `vote` a second time
 * would silently undo the first.
 */
export async function voteCommand(idea: string, opts: VoteOptions): Promise<void> {
  if (!fs.existsSync(STATE_FILE)) {
    console.error("No saved session found. Run the `login` command first.");
    process.exitCode = 1;
    return;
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

  const voteButton = page.getByRole("button", { name: /votes?$/i });
  await voteButton.waitFor({ timeout: 15000 });

  const wantPressed = !opts.remove;
  const isPressed = (await voteButton.getAttribute("aria-pressed")) === "true";

  if (isPressed === wantPressed) {
    const label = await voteButton.getAttribute("aria-label");
    console.log(`Already ${wantPressed ? "voted" : "not voted"} (${label}). Nothing to do.`);
    await context.close();
    return;
  }

  await voteButton.click();
  await page.waitForTimeout(1500);

  const label = await voteButton.getAttribute("aria-label");
  const nowPressed = (await voteButton.getAttribute("aria-pressed")) === "true";
  if (nowPressed === wantPressed) {
    console.log(`${wantPressed ? "Voted." : "Vote removed."} ${label}.`);
  } else {
    console.error("The click did not change the vote state as expected. Re-run with --headed to inspect.");
    process.exitCode = 1;
  }

  await context.close();
}
