import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

const picked = atom({ plugin: 'plugin-picker', key: 'picked' } as const, [], { shape: 'picked-1' })
const isMin = atom({ plugin: 'plugin-picker', key: 'isMin' } as const, true)
const isHidden = atom({ plugin: 'plugin-picker', key: 'isHidden' } as const, false)

export const register: Register = on => {
  let names: string[] | undefined

  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'picker', description: 'Show or hide the plugin chips above the prompt' })
    return next(e)
  })

  on('command.run', { command: 'picker' }, async $ => {
    await update($, isHidden, h => !h)
    return { text: 'Plugin chips toggled.' }
  })

  // Ticked plugins are named in the prompt; Claude is told to use them.
  on('prompt.submit', async ($, e, next) => {
    const ticked = await read($, picked)
    if (e.origin || ticked.length === 0) return next(e)
    return next({ ...e, text: `[Use these plugins/skills for this request: ${ticked.join(', ')}]\n${e.text}` })
  })

  // A row above the prompt, like the ponytail band: one chip per plugin.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, isHidden))) return next(e)
    if (!names) {
      try {
        // shortcut: assumes the default ~/.claude config folder; upgrade if CLAUDE_CONFIG_DIR is used.
        const home = await $.env.get('HOME')
        const j = JSON.parse(await $.fs.read(`${home}/.claude/plugins/installed_plugins.json`))
        names = [...new Set(Object.keys(j.plugins ?? j).map(k => k.split('@')[0]))].sort()
      } catch {
        names = []
      }
    }
    const ticked = await read($, picked)
    const { Box, Text, Button } = $.ui.resolve(e)
    const isCollapsed = await read($, isMin)
    const toggle = (n: string) => update($, picked, l => (l.includes(n) ? l.filter(x => x !== n) : [...l, n]))
    const chips = (isCollapsed ? ticked : names).map(n => (
      <Button
        key={n}
        label={n}
        variant={ticked.includes(n) ? 'primary' : 'secondary'}
        onPress={() => toggle(n)}
      />
    ))
    // shortcut: no icon element on this build, so glyphs stand in (open / closed eye, cross).
    return (
      <Box flexDirection="column" marginBottom={1}>
        <Box justifyContent="space-between" columnGap={1}>
          {isCollapsed ? (
            // Minimized: no title, the ticked chips scroll in the bar itself.
            <Box overflowX="scroll" flexGrow={1}>
              <Box columnGap={1} marginTop={1} marginBottom={1}>
                {chips}
              </Box>
            </Box>
          ) : (
            <Text dimColor>Plugins ({ticked.length} on)</Text>
          )}
          <Box gap={1}>
            <Button key="details" label={isCollapsed ? '⊖' : '◉'} onPress={() => update($, isMin, c => !c)} />
            <Button key="hide" label="✕" onPress={() => update($, isHidden, () => true)} />
          </Box>
        </Box>
        {!isCollapsed && (
          // Each chip carries its own bottom margin: rowGap is not honoured on wrapped rows here.
          <Box flexWrap="wrap" columnGap={1} marginTop={2}>
            {names.map(n => (
              <Box key={n} marginBottom={2}>
                {chips[names.indexOf(n)]}
              </Box>
            ))}
          </Box>
        )}
      </Box>
    )
  })
}
