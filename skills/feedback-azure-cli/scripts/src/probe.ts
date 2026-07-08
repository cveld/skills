// One-off probe: log the community API calls a page makes, with a payload
// preview, so a command can be adjusted to capture the right responses.
// Use this when a selector or scraping approach stops working — see
// references/troubleshooting.md.
import { launchContext, waitForApp } from "./browser.js";

const url = process.argv[2];
if (!url) {
  console.error("Usage: tsx src/probe.ts <page-url>");
  process.exit(1);
}

const context = await launchContext();
const page = await context.newPage();

page.on("response", async (response) => {
  const u = response.url();
  if (!u.includes("/_services/")) return;
  let preview = "";
  try {
    preview = JSON.stringify(await response.json()).slice(0, 400);
  } catch {
    preview = `(non-JSON, status ${response.status()})`;
  }
  console.log(`${response.request().method()} ${u}\n    ${preview}\n`);
});

await page.goto(url);
await waitForApp(page);
await page.waitForTimeout(3000);
await context.close();
