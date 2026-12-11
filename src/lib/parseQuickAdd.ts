import * as chrono from 'chrono-node/en'
import { dayKey, type DayKey } from './dates'
import type { Priority } from '@/store/schema'

export type TokenKind = 'date' | 'list' | 'priority' | 'someday'

export interface Token {
  kind: TokenKind
  /** Text as typed, e.g. "tmrw 7am", "#gym", "!!" */
  text: string
  start: number
  end: number
}

export interface ParsedQuickAdd {
  title: string
  day?: DayKey
  time?: string
  listName?: string
  priority: Priority
  someday: boolean
  tokens: Token[]
}

// Gen Z shorthand that chrono doesn't know, mapped to words it does. Same length isn't required:
// we parse the normalized string but map indexes back through `aliasSpans`.
const ALIASES: [RegExp, string][] = [
  [/\b(tmrw|tmrrw|tmw|tmr|tomoz|2moro|2mrw)\b/gi, 'tomorrow'],
  [/\b(tdy|2day)\b/gi, 'today'],
  [/\b(tn|2nite|tonite)\b/gi, 'tonight'],
  [/\b(nxt wk|nxt week)\b/gi, 'next week'],
]

const LIST_RE = /(^|\s)#([\p{L}\p{N}_-]+)/gu
const PRIORITY_RE = /(^|\s)(!{1,2})(?=\s|$)/g
const SOMEDAY_RE = /(^|\s)(~?someday|~later)(?=\s|$)/gi

/** Normalize aliases while tracking how each normalized index maps back to the original. */
function normalize(input: string): { text: string; toOriginal: (i: number) => number } {
  let text = input
  // index map: normalized position -> original position
  let map = Array.from({ length: input.length + 1 }, (_, i) => i)
  for (const [re, replacement] of ALIASES) {
    let out = ''
    const outMap: number[] = []
    let last = 0
    re.lastIndex = 0
    for (const m of text.matchAll(re)) {
      const idx = m.index ?? 0
      out += text.slice(last, idx)
      for (let i = last; i < idx; i++) outMap.push(map[i])
      const rep = m[0].replace(re, replacement)
      re.lastIndex = 0
      out += rep
      for (let i = 0; i < rep.length; i++) outMap.push(map[idx + Math.min(i, m[0].length - 1)])
      last = idx + m[0].length
    }
    out += text.slice(last)
    for (let i = last; i <= text.length; i++) outMap.push(map[i])
    text = out
    map = outMap
  }
  return { text, toOriginal: (i) => map[Math.min(i, map.length - 1)] }
}

export function parseQuickAdd(input: string, now: Date = new Date()): ParsedQuickAdd {
  const tokens: Token[] = []
  let priority: Priority = 0
  let listName: string | undefined
  let someday = false

  for (const m of input.matchAll(LIST_RE)) {
    const start = (m.index ?? 0) + m[1].length
    listName = m[2]
    tokens.push({ kind: 'list', text: `#${m[2]}`, start, end: start + m[2].length + 1 })
  }
  for (const m of input.matchAll(PRIORITY_RE)) {
    const start = (m.index ?? 0) + m[1].length
    priority = (m[2].length >= 2 ? 2 : 1) as Priority
    tokens.push({ kind: 'priority', text: m[2], start, end: start + m[2].length })
  }
  for (const m of input.matchAll(SOMEDAY_RE)) {
    const start = (m.index ?? 0) + m[1].length
    someday = true
    tokens.push({ kind: 'someday', text: m[2], start, end: start + m[2].length })
  }

  let day: DayKey | undefined
  let time: string | undefined
  if (!someday) {
    const { text, toOriginal } = normalize(input)
    const results = chrono.parse(text, now, { forwardDate: true })
    const taken = (s: number, e: number) => tokens.some((t) => s < t.end && e > t.start)
    const r = results.find((res) => {
      const s = toOriginal(res.index)
      return !taken(s, toOriginal(res.index + res.text.length - 1) + 1)
    })
    if (r) {
      const date = r.start.date()
      day = dayKey(date)
      if (r.start.isCertain('hour')) {
        time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
      }
      const start = toOriginal(r.index)
      const end = toOriginal(r.index + r.text.length - 1) + 1
      tokens.push({ kind: 'date', text: input.slice(start, end), start, end })
    }
  }

  tokens.sort((a, b) => a.start - b.start)
  let title = ''
  let cursor = 0
  for (const t of tokens) {
    title += input.slice(cursor, t.start)
    cursor = t.end
  }
  title += input.slice(cursor)
  title = title
    .replace(/\s+(at|on|by|for|due)\s*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim()

  return { title, day, time, listName, priority, someday, tokens }
}
