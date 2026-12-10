export function fakeStorage(initial: Record<string, string> = {}, opts: { failWrites?: boolean } = {}): Storage {
  const data = new Map(Object.entries(initial))
  return {
    get length() { return data.size },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => { data.delete(k) },
    setItem: (k, v) => {
      if (opts.failWrites) throw new DOMException('QuotaExceededError')
      data.set(k, v)
    },
  }
}
