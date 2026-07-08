import fs from "node:fs";
import { launchContext, checkSession, waitForApp } from "../browser.js";
import { STATE_FILE, forumUrl } from "../config.js";

interface StatusOptions {
  forum: string;
  headed?: boolean;
}

/**
 * Report whether the saved session is still valid, without posting anything.
 * Sets a non-zero exit code when not signed in, so it can gate scripts.
 */
export async function statusCommand(opts: StatusOptions): Promise<void> {
  if (!fs.existsSync(STATE_FILE)) {
    console.log("Not signed in: no saved session. Run the `login` command first.");
    process.exitCode = 1;
    return;
  }

  const context = await launchContext(opts);
  const page = await context.newPage();
  await page.goto(forumUrl(opts.forum));
  await waitForApp(page);

  const session = await checkSession(page);
  if (!session.rendered) {
    console.log("Unknown: could not read the forum header. Re-run with --headed to inspect.");
    process.exitCode = 2;
  } else if (session.signedIn) {
    console.log("Signed in: the saved session is valid.");
  } else {
    console.log("Not signed in: the session has expired. Run the `login` command again.");
    process.exitCode = 1;
  }

  await context.close();
}
