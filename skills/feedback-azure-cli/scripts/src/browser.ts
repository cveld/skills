import fs from "node:fs";
import { chromium, type BrowserContext, type Page } from "playwright";
import { PROFILE_DIR, STATE_FILE } from "./config.js";

export interface BrowserOptions {
  headed?: boolean;
}

export async function launchContext(opts: BrowserOptions = {}): Promise<BrowserContext> {
  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    headless: !opts.headed,
    viewport: { width: 1400, height: 900 },
    // A realistic UA avoids the portal's "you're offline" fallback page.
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  });

  // Re-inject session cookies (Entra ESTSAUTH, the Power Pages portal auth cookie)
  // that Chromium keeps only in memory and never writes to the on-disk profile,
  // so a `login` session survives into later `search`/`read`/`post` runs.
  if (fs.existsSync(STATE_FILE)) {
    try {
      const state = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
      if (state.cookies?.length) await context.addCookies(state.cookies);
    } catch {
      // Ignore a missing/corrupt state file; the user can re-run `login`.
    }
  }

  return context;
}

export interface SessionStatus {
  /** True when the app rendered a header we can reason about (not the offline shell). */
  rendered: boolean;
  /** True only when the app rendered AND no "Sign in" link is present. */
  signedIn: boolean;
}

/**
 * Inspect the current page's header to decide whether the session is valid.
 * Uses both a negative signal (a "Sign in" link means anonymous) and positive
 * ones (a "Sign out"/account control, the "New idea" button, or the header's
 * "Account Menu" avatar button — which the portal only shows to signed-in
 * users) so we can tell "signed out" apart from "the page never rendered"
 * (offline shell / DOM change). Idea-detail pages render only the avatar, not
 * "Sign out"/"New idea" text, so all three positive signals matter.
 */
export async function checkSession(page: Page): Promise<SessionStatus> {
  try {
    await page.waitForLoadState("networkidle", { timeout: 15000 });
  } catch {
    // Ignore: some background requests never settle; the header is rendered by then.
  }
  const signIn = await page.locator("a, button").filter({ hasText: /^\s*sign in\s*$/i }).count();
  const signOut = await page
    .locator("a, button")
    .filter({ hasText: /sign out|log ?out/i })
    .count();
  const newIdea = await page
    .locator("a, button")
    .filter({ hasText: /new idea|post a new idea|suggest a new idea/i })
    .count();
  const accountMenu = await page.getByRole("button", { name: "Account Menu" }).count();

  const rendered = signIn > 0 || signOut > 0 || newIdea > 0 || accountMenu > 0;
  return { rendered, signedIn: rendered && signIn === 0 };
}

/** The portal header shows a "Sign in" link when anonymous. */
export async function isSignedIn(page: Page): Promise<boolean> {
  return (await checkSession(page)).signedIn;
}

/** Wait until the client-side app has rendered something meaningful. */
export async function waitForApp(page: Page): Promise<void> {
  await page.waitForLoadState("domcontentloaded");
  try {
    await page.waitForLoadState("networkidle", { timeout: 20000 });
  } catch {
    // Same as above: best effort.
  }
}
