// GBM and Heston use separate v1 collections. A missing key is empty, but
// an unreadable collection must never be replaced with an empty one.
const sceneStore = (() => {
  const snapshots = new WeakMap()
  const status = text => put($('gbStatus'), text)
  function read(key) {
    try {
      const raw = localStorage.getItem(key) ?? '[]'
      const items = JSON.parse(raw)
      if (Array.isArray(items)) return { raw, items }
    } catch {}
    status('Could not read saved scenes. Device storage was left unchanged.')
  }
  function write(key, items) {
    try {
      localStorage.setItem(key, JSON.stringify(items))
      return true
    } catch {
      status('Could not save changes to scenes on this device.')
      return false
    }
  }
  function list(key, views) {
    const store = read(key)
    if (!store) return []
    // Keep unfamiliar records on disk. Display only supported snapshots.
    return store.items.filter((item, index) => {
      if (typeof item?.name !== 'string' || !Number.isInteger(item.mode) || !views[item.mode]) return false
      if (!item.state || typeof item.state !== 'object' || Array.isArray(item.state)) return false
      snapshots.set(item, { key, index, raw: store.raw })
      return true
    })
  }
  function save(key, item) {
    const store = read(key)
    return !!store && write(key, [item, ...store.items])
  }
  function remove(item, refresh) {
    // Names can repeat and legacy scenes have no IDs. An index is safe only
    // against the exact list displayed before confirmation, including records
    // the reader skipped and fields migrated in memory for older versions.
    const { key, index, raw } = snapshots.get(item)
    const current = read(key)
    if (!current) return
    if (current.raw !== raw) {
      refresh()
      status('Saved scenes changed. Check the refreshed list and try again.')
      return
    }
    current.items.splice(index, 1)
    if (!write(key, current.items)) return
    status('')
    refresh()
  }
  return { list, save, remove }
})()
