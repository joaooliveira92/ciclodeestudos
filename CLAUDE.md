# Instructions for Claude

Optimize for simple systems and obvious behavior.
• Remove existing complexity that no longer pays for itself.
• Do not add speculative or decorative architecture.
• Identify the real constraint first, then use the smallest model that makes correct behavior the default.

## Pull requests

When asked to watch a pull request, merge it once it has no merge conflicts and CI has passed.

## Issues and tasks

When given a task, such as a link to a GitHub issue, carry it through without asking for further approval: implement it, open the pull request, watch it, and merge it into `main` once it has no merge conflicts and CI has passed.
