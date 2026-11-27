# plugin-picker

A Claude Code mod: a row of clickable chips above the prompt, one per installed plugin. Tick the ones you want and your next prompts are prefixed with a note telling Claude to use them.

- Minimized (default): only ticked plugins show, in a sideways-scrolling bar.
- Expanded: every installed plugin, wrapped over rows.
- Buttons: the circle toggles expand/minimize, the cross hides the row. `/picker` shows or hides it again.

It cannot enable or disable plugins in the app. It only tells Claude which ones to use.

## Install

In a terminal Claude Code session:

```
/plugin install plugin-picker --marketplace AnushkaSamarasinghe/plugin-picker
```

From a shell:

```
claude plugin install plugin-picker --marketplace AnushkaSamarasinghe/plugin-picker
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `AnushkaSamarasinghe/plugin-picker`, then Add plugin.

Installed at the user scope, it loads at the start of every chat.

## Limits

- Reads the installed list from `~/.claude/plugins/installed_plugins.json`.
- Drawn with text glyphs (no icon element on this build).

MIT licensed.
