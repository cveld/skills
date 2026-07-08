import { Command } from "commander";
import { loginCommand } from "./commands/login.js";
import { searchCommand } from "./commands/search.js";
import { readCommand } from "./commands/read.js";
import { postCommand } from "./commands/post.js";
import { deleteCommand } from "./commands/delete.js";
import { statusCommand } from "./commands/status.js";
import { voteCommand } from "./commands/vote.js";

const program = new Command();

program
  .name("feedback-azure")
  .description("Search, read, vote on, post, and delete ideas on feedback.azure.com");

program
  .command("login")
  .description("Open a browser to sign in with your Microsoft account (session is persisted)")
  .option("-f, --forum <id>", "forum ID to land on after sign-in (optional)")
  .action(loginCommand);

program
  .command("status")
  .description("Check whether the saved session is still valid")
  .requiredOption("-f, --forum <id>", "forum ID")
  .option("--headed", "show the browser window")
  .action(statusCommand);

program
  .command("search")
  .description("Search a feedback forum for ideas")
  .argument("<query>", "search terms")
  .requiredOption("-f, --forum <id>", "forum ID")
  .option("--headed", "show the browser window")
  .option("--json", "output scraped results as JSON")
  .option("--raw", "output the raw search API payload")
  .action(searchCommand);

program
  .command("read")
  .description("Read an idea (pass an idea ID or full URL)")
  .argument("<idea>", "idea ID or URL")
  .option("--headed", "show the browser window")
  .option("--json", "output as JSON")
  .action(readCommand);

program
  .command("vote")
  .description("Vote for an idea (requires login); pass --remove to remove your vote")
  .argument("<idea>", "idea ID or URL")
  .option("--headed", "show the browser window")
  .option("--remove", "remove your vote instead of adding it")
  .action(voteCommand);

program
  .command("post")
  .description("Post a new idea (requires login)")
  .requiredOption("-t, --title <title>", "idea title")
  .requiredOption("-f, --forum <id>", "forum ID")
  .option("-b, --body <text>", "idea description text")
  .option("--body-file <path>", "read the idea description from a file (markdown/plain text/HTML)")
  .option("--headed", "show the browser window")
  .option("--dry-run", "fill the form but do not submit")
  .action(postCommand);

program
  .command("delete")
  .description("Delete an idea you authored (irreversible; requires login)")
  .argument("<idea>", "idea ID or URL")
  .option("--headed", "show the browser window")
  .option("-y, --yes", "skip the interactive confirmation prompt")
  .action(deleteCommand);

program.parseAsync().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
