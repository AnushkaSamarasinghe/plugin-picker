export type Picked = string[]

declare module 'claude-code' {
  interface PluginState {
    'plugin-picker': { picked: Shaped<Picked>; isHidden: boolean; isMin: boolean; scrollRow: number; hasUpdate: boolean }
  }
}
