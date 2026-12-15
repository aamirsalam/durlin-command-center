import { useState } from 'react'
import { Button } from './Button'

const PAGE = 50

/** Draws long lists 50 rows at a time. Goes back to the first page when `resetKey` changes. */
export function usePaged<T>(rows: T[], resetKey: string) {
  const [state, setState] = useState({ key: resetKey, limit: PAGE })
  const limit = state.key === resetKey ? state.limit : PAGE
  const left = rows.length - limit
  const more = left > 0 && (
    <div className="flex justify-center py-4">
      <Button onClick={() => setState({ key: resetKey, limit: limit + PAGE })}>Show {Math.min(PAGE, left)} more of {left}</Button>
    </div>
  )
  return { visible: rows.slice(0, limit), more }
}
