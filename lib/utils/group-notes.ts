import { useSyncExternalStore } from "react"
import { format } from "date-fns"
import type { Note } from "@/lib/types"

function groupBy(notes: Note[], dayOf: (d: Date) => string): Map<string, Note[]> {
  const grouped = new Map<string, Note[]>()
  notes.forEach((note) => {
    const dateKey = dayOf(new Date(note.createdAt))
    if (!grouped.has(dateKey)) grouped.set(dateKey, [])
    grouped.get(dateKey)!.push(note)
  })
  return grouped
}

// Groups by the viewer's local day, matching the headings the views render.
export function groupNotesByDate(notes: Note[]): Map<string, Note[]> {
  return groupBy(notes, (d) => format(d, "yyyy-MM-dd"))
}

export function groupNotesByUtcDate(notes: Note[]): Map<string, Note[]> {
  return groupBy(notes, (d) => d.toISOString().slice(0, 10))
}

const subscribeNever = () => () => {}

// The server render has no viewer time zone, so match it with UTC groups until hydration, then regroup locally.
export function useNotesByDay(notes: Note[]): Map<string, Note[]> {
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false)
  return hydrated ? groupNotesByDate(notes) : groupNotesByUtcDate(notes)
}
