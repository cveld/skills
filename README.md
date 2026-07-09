# skills

Personal collection of [Agent Skills](https://agentskills.io) for Claude Code and other
skills-compatible agents.

## What's here

| Skill | Description |
| --- | --- |
| [feedback-azure-cli](skills/feedback-azure-cli) | Search, read, vote on, post, and delete feature-request ideas on feedback.azure.com |

## Installing a skill

Via [skills.sh](https://skills.sh), the Agent Skills installer (no clone needed):

```bash
npx skills add cveld/skills/feedback-azure-cli
```

Or from a local clone of this repo:

```bash
git clone https://github.com/cveld/skills.git
cd skills
./skills.sh feedback-azure-cli
```

Or as a oneliner using this repo's own installer script, without cloning first:

```bash
curl -fsSL https://raw.githubusercontent.com/cveld/skills/main/skills.sh | bash -s -- feedback-azure-cli
```

The last two forms copy `skills/<skill-name>` into `~/.claude/skills/<skill-name>`
(override the target with the `CLAUDE_SKILLS_DIR` environment variable).

## Skill format

Each skill is a folder containing a `SKILL.md` file with YAML frontmatter (`name`,
`description`) plus instructions, and optional `scripts/`, `references/`, and `assets/`
subfolders. This follows the open [Agent Skills specification](https://agentskills.io/specification)
([source](https://github.com/agentskills/agentskills)).
