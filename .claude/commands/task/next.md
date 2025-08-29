---
allowed-tools: mcp__taskmaster-ai__next_task, mcp__taskmaster-ai__get_task, TodoWrite, Read, Write, MultiEdit, Bash, Grep, Glob
description: Get next task and start implementing it immediately
---

- @.cursor/rules/taskmaster/taskmaster.mdc - Task Master command reference
- @.cursor/rules/taskmaster/dev-workflow.mdc - Development workflow patterns

# Next Task & Implement

**User Request:** $ARGUMENTS

## Goal

Find the next task and start implementing it right away (unless you say otherwise).

## How It Works

1. **Find next task** based on priorities and dependencies
2. **Show task details** briefly
3. **Start implementation** immediately
