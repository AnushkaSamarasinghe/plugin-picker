import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

const picked = atom({ plugin: 'plugin-picker', key: 'picked' } as const, [], { shape: 'picked-1' })
const isMin = atom({ plugin: 'plugin-picker', key: 'isMin' } as const, true)
const isHidden = atom({ plugin: 'plugin-picker', key: 'isHidden' } as const, false)
const scrollRow = atom({ plugin: 'plugin-picker', key: 'scrollRow' } as const, 0)

const hasUpdate = atom({ plugin: 'plugin-picker', key: 'hasUpdate' } as const, false)

const VISIBLE = 2 // rows of chips shown at once in the expanded list

// shortcut: chips are packed into rows by an estimated pixel width (about 700), not the real one.
const rowsOf = (l: string[]) => {
  const out: string[][] = [[]]
  let w = 0
  for (const n of l) {
    const c = n.length * 5.2 + 48
    if (w + c > 700 && out[out.length - 1].length) {
      out.push([])
      w = 0
    }
    out[out.length - 1].push(n)
    w += c
  }
  return out
}

let rowCount = 0 // rows of chips as last drawn, for clamping the scroll

function scrollBy($: Parameters<typeof update>[0], by: number) {
  return update($, scrollRow, o => Math.min(Math.max(o + by, 0), Math.max(rowCount - VISIBLE, 0)))
}

const SELF = 'plugin-picker'
const REMOTE = 'https://raw.githubusercontent.com/AnushkaSamarasinghe/plugin-picker/main/.claude-plugin/plugin.json'

// Once per session: is the version on GitHub different from the installed one?
async function checkUpdate($: Parameters<typeof update>[0], installed: string | undefined) {
  try {
    const r = await $.http.fetch(REMOTE)
    const latest = r.ok ? JSON.parse(r.text).version : undefined
    if (latest && installed && latest !== installed) await update($, hasUpdate, () => true)
  } catch {
    // offline or no access: show no button
  }
}

async function runUpdate($: Parameters<typeof update>[0]) {
  const a = await $.process.run(['claude', 'plugin', 'marketplace', 'update', SELF])
  const b = await $.process.run(['claude', 'plugin', 'update', SELF])
  const ok = a.exitCode === 0 && b.exitCode === 0
  if (ok) await update($, hasUpdate, () => false)
  await $.ui.toast(ok ? 'plugin-picker updated. Restart to apply.' : 'Update failed. Run: claude plugin update plugin-picker')
}

export const register: Register = on => {
  let names: string[] | undefined
  let version: string | undefined
  let checked = false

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

  // Our own window of rows moves by the ▲ ▼ buttons, and by the wheel where the band sends one.
  on('ui.scroll', { component: 'AbovePrompt' }, async ($, e, next) => {
    if ((await read($, isMin)) || rowCount <= VISIBLE) return next(e)
    await scrollBy($, e.by)
    return {}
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
        version = j.plugins?.['plugin-picker@plugin-picker']?.[0]?.version
      } catch {
        names = []
      }
    }
    if (!checked) {
      checked = true
      void checkUpdate($, version)
    }
    const canUpdate = await read($, hasUpdate)
    const ticked = await read($, picked)
    const { Box, Text, Button } = $.ui.resolve(e)
    const isCollapsed = await read($, isMin)
    // VS Code draws a vertical cell as a full line, has a narrower real width, and shows primary and
    // secondary buttons alike: it gets plain wrapping chips, tight rows, and a tick for the picked ones.
    const vs = e.surface === 'vscode'
    const toggle = (n: string) => update($, picked, l => (l.includes(n) ? l.filter(x => x !== n) : [...l, n]))
    const chip = (n: string) => (
      <Button
        key={n}
        label={vs && ticked.includes(n) ? `✓ ${n}` : n}
        variant={ticked.includes(n) ? 'primary' : 'secondary'}
        dimColor={vs && !ticked.includes(n)}
        onPress={() => toggle(n)}
      />
    )
    const rows = rowsOf(names)
    rowCount = vs ? 0 : rows.length
    const top = Math.min(await read($, scrollRow), Math.max(rows.length - VISIBLE, 0))
    const canScroll = !vs && rows.length > VISIBLE
    // shortcut: no icon element on this build, so glyphs stand in (open / closed eye, cross).
    return (
      // Glass card: rounded border with a faint translucent fill.
      <Box
        flexDirection="column"
        marginBottom={1}
        borderStyle="round"
        borderColor="#ffffff33"
        backgroundColor="#ffffff0d"
        paddingX={1}
      >
        <Box justifyContent="space-between" columnGap={1}>
          {isCollapsed && ticked.length === 0 ? (
            <Text dimColor>No plugins picked. Press ⊖ to choose some.</Text>
          ) : isCollapsed ? (
            // Minimized: no title, the ticked chips scroll in the bar itself.
            vs ? (
              <Box flexWrap="wrap" flexGrow={1} flexShrink={1} minWidth={0} columnGap={1} marginTop={1} marginBottom={1}>
                {ticked.map(chip)}
              </Box>
            ) : (
              <Box overflowX="scroll" flexGrow={1}>
                <Box columnGap={1} marginTop={1} marginBottom={1}>
                  {ticked.map(chip)}
                </Box>
              </Box>
            )
          ) : (
            <Text dimColor>Plugins ({ticked.length} on)</Text>
          )}
          <Box gap={1} flexShrink={0}>
            {canUpdate && <Button key="update" label="↻" variant="primary" onPress={() => runUpdate($)} />}
            <Button key="details" label={isCollapsed ? '⊖' : '◉'} onPress={() => update($, isMin, c => !c)} />
            <Button key="hide" label="✕" onPress={() => update($, isHidden, () => true)} />
          </Box>
        </Box>
        {!isCollapsed && vs && (
          <Box flexWrap="wrap" columnGap={1} marginBottom={1}>
            {names.map(chip)}
          </Box>
        )}
        {!isCollapsed && !vs && (
          <Box columnGap={1} marginTop={2} marginBottom={1}>
            <Box flexDirection="column" flexGrow={1}>
              {rows.slice(top, top + VISIBLE).map((r, i, shown) => (
                // No margin under the last row, so the ▲ ▼ column is exactly as tall as the rows.
                <Box key={top + i} columnGap={1} marginBottom={i < shown.length - 1 ? 2 : 0}>
                  {r.map(chip)}
                </Box>
              ))}
            </Box>
            {canScroll && (
              <Box flexDirection="column" justifyContent="space-between">
                <Button key="up" label="▲" onPress={() => scrollBy($, -1)} />
                <Button key="down" label="▼" onPress={() => scrollBy($, 1)} />
              </Box>
            )}
          </Box>
        )}
      </Box>
    )
  })
}
