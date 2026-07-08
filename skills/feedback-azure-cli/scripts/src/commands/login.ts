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
  console.log("Leave the browser open — it closes itself once you press Enter below.");

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  // If the user closes the browser window before answering the prompt below,
  // `page`/`context` die with it; racing the prompt against the context's own
  // "close" event lets us stop waiting and fail with a clear message instead
  // of the readline promise hanging or a raw Playwright "Target closed" error
  // surfacing from the reload() below.
  let closedEarly = false;
  const closed = new Promise<void>((resolve) => context.once("close", () => { closedEarly = true; resolve(); }));

  await Promise.race([rl.question("Press Enter here when you have finished signing in... "), closed]);
  rl.close();

  if (closedEarly) {
    console.error(
      "The browser window was closed before you pressed Enter, so the session " +
        "could not be saved. Run `login` again and leave the browser open until " +
        "this command finishes."
    );
    process.exitCode = 1;
    return;
  }

  try {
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
  } catch {
    console.error(
      "The browser window closed while finishing sign-in, so the session could " +
        "not be verified or saved. Run `login` again and leave the browser open " +
        "until this command finishes."
    );
    process.exitCode = 1;
    return;
  }

  await context.close();
}
