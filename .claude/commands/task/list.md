---
allowed-tools: mcp__taskmaster-ai__get_tasks
description: List all tasks in current tag
---

- @.cursor/rules/taskmaster/taskmaster.mdc - Task Master command reference
- @.cursor/rules/taskmaster/dev-workflow.mdc - Development workflow patterns

# List Tasks

**User Request:** $ARGUMENTS

## Goal

Show all tasks with their status, priority, and progress.

## What You Can Say

```
/list              # All tasks
/list pending      # Only pending tasks
/list done         # Completed tasks
/list blocked      # Blocked tasks
```
