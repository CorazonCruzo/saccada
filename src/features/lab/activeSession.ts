const PREFIX = 'saccada-lab-'

/**
 * Marks a session as running for every tab of the browser. The lock disappears
 * by itself when the tab is closed or crashes, unlike a flag in storage.
 * Without the Web Locks API nothing is marked.
 */
export function holdLabSession(id: string): () => void {
  let release = () => {}
  const held = new Promise<void>(resolve => { release = resolve })
  void navigator.locks?.request(PREFIX + id, () => held).catch(() => {})
  return release
}

/** Ids of the sessions running in any tab. */
export async function listActiveLabSessions(): Promise<string[]> {
  try {
    const { held = [] } = await navigator.locks?.query() ?? {}
    return held.flatMap(({ name }) => name?.startsWith(PREFIX) ? [name.slice(PREFIX.length)] : [])
  } catch {
    return []
  }
}
