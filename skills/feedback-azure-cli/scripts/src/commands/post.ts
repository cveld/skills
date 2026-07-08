import fs from "node:fs";
import type { Page } from "playwright";
import { launchContext, checkSession, waitForApp } from "../browser.js";
import { STATE_FILE, forumUrl } from "../config.js";

interface PostOptions {
  forum: string;
  title: string;
  body?: string;
  bodyFile?: string;
  headed?: boolean;
  dryRun?: boolean;
}

/**
 * Post a new idea to a forum. Requires a signed-in session (run `login` first).
 * With --dry-run the form is filled but not submitted; combine with --headed
 * to review the result and submit manually.
 */
export async function postCommand(opts: PostOptions): Promise<void> {
  const body = opts.bodyFile ? fs.readFileSync(opts.bodyFile, "utf8") : opts.body;
  if (!body) {
    console.error("Provide the idea text via --body or --body-file.");
    process.exitCode = 1;
    return;
  }

  // Fail fast, before launching a browser, if the user never signed in.
  if (!fs.existsSync(STATE_FILE)) {
    console.error("No saved session found. Run the `login` command first.");
    process.exitCode = 1;
    return;
  }

  const context = await launchContext(opts);
  const page = await context.newPage();

  await page.goto(forumUrl(opts.forum));
  await waitForApp(page);

  const session = await checkSession(page);
  if (!session.rendered) {
    console.error(
      "Could not read the forum header (the page may not have rendered, or the " +
        "portal changed). Re-run with --headed to inspect."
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

  // Open the "new idea" form. The button label has varied over time,
  // so try a few known variants.
  const newButton = page
    .locator("a, button")
    .filter({ hasText: /new idea|post a new idea|suggest a new idea|^\s*new\s*$/i })
    .first();
  await newButton.waitFor({ timeout: 15000 });
  await newButton.click();

  await fillTitle(page, opts.title);
  await fillBody(page, body);

  if (opts.dryRun) {
    console.log("Dry run: form filled, not submitted.");
    if (opts.headed) {
      console.log("Review the form in the browser; it stays open for 5 minutes.");
      await page.waitForTimeout(300000).catch(() => {});
    }
    await context.close();
    return;
  }

  const submit = page
    .locator("button, input[type=submit]")
    .filter({ hasText: /post|submit|save/i })
    .first();
  await submit.click();

  // A successful post navigates to the new idea's page.
  try {
    await page.waitForURL(/\/d365community\/idea\//, { timeout: 30000 });
    console.log(`Idea posted: ${page.url()}`);
  } catch {
    console.error("No navigation to an idea page detected; the post may have failed.");
    console.error(`Current URL: ${page.url()}`);
    process.exitCode = 1;
  }

  await context.close();
}

async function fillTitle(page: Page, title: string): Promise<void> {
  // The portal is a Fluent UI React app with no <form> element, so the title
  // field can only be found by its label text or placeholder ("What is your
  // idea?"), not by name/type/form-ancestor selectors.
  const titleInput = page
    .locator(
      'input[aria-label*="title" i], input[aria-label*="idea" i], input[placeholder*="title" i], input[placeholder*="idea" i], input[name*="title" i]'
    )
    .first();
  await titleInput.waitFor({ timeout: 15000 });
  await titleInput.fill(title);
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function fillBody(page: Page, body: string): Promise<void> {
  // The description field is a CKEditor 4 rich-text widget. Prefer its
  // global CKEDITOR.instances API to set real HTML (headings, bold, lists) —
  // typing markdown syntax into the widget just inserts it as literal text.
  const isHtml = /<[a-z][\s\S]*>/i.test(body);
  const html = isHtml
    ? body
    : body
        .split(/\n{2,}/)
        .map((para) => `<p>${escapeHtml(para).replace(/\n/g, "<br>")}</p>`)
        .join("");

  const usedCkApi = await page.evaluate((htmlContent) => {
    const w = window as unknown as { CKEDITOR?: { instances: Record<string, { setData(html: string): void }> } };
    if (!w.CKEDITOR) return false;
    const names = Object.keys(w.CKEDITOR.instances || {});
    if (!names.length) return false;
    w.CKEDITOR.instances[names[0]].setData(htmlContent);
    return true;
  }, html);
  if (usedCkApi) return;

  // Fallback for when the CKEDITOR global isn't exposed: fill the iframe
  // body directly as plain text, or a plain textarea/contenteditable.
  const ckFrame = page.frameLocator('iframe[class*="cke" i], iframe[title*="editor" i]').first();
  try {
    const editorBody = ckFrame.locator("body");
    await editorBody.waitFor({ timeout: 5000 });
    await editorBody.click();
    await editorBody.fill(body);
    return;
  } catch {
    // No CKEditor iframe found.
  }

  const fallback = page.locator('textarea, [contenteditable="true"]').first();
  await fallback.waitFor({ timeout: 5000 });
  await fallback.fill(body);
}
