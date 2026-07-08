import readline from "node:readline/promises";
import { launchContext, isSignedIn } from "../browser.js";
import { BASE_URL, STATE_FILE, forumUrl } from "../config.js";

interface LoginOptions {
  forum?: string;
}

/**
 * Open a headed browser on the forum (or the base site, if no forum was given)
 * so the user can sign in with their Microsoft account. The persistent profile
 * keeps the session for later headless runs of `search`, `read` and `post`.
 */
export async function loginCommand(opts: LoginOptions): Promise<void> {
  const context = await launchContext({ headed: true });
  const page = await context.newPage();
  await page.goto(opts.forum ? forumUrl(opts.forum) : BASE_URL);

  console.log(`A browser window has opened on ${BASE_URL}.`);
  console.log("Sign in with your Microsoft account (top-right corner).");

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await rl.question("Press Enter here when you have finished signing in... ");
  rl.close();

  await page.reload();
  if (await isSignedIn(page)) {
    // Export the live cookies (including session-scoped auth cookies) so later
    // runs can re-inject them; the on-disk profile alone drops session cookies.
    await context.storageState({ path: STATE_FILE });
    console.log(`Signed in. Session cookies saved to ${STATE_FILE} for future runs.`);
  } else {
    console.log("Still seeing a 'Sign in' link - the sign-in may not have completed.");
    process.exitCode = 1;
  }

  await context.close();
}
