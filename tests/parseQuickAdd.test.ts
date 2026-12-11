import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from '../src/lib/parseQuickAdd'

// Wednesday 10 Dec 2025, 09:00 local
const NOW = new Date(2025, 11, 10, 9, 0)

describe('parseQuickAdd', () => {
  it('parses shorthand date, time, list and priority', () => {
    const r = parseQuickAdd('gym tmrw 7am #health !', NOW)
    expect(r.title).toBe('gym')
    expect(r.day).toBe('2025-12-11')
    expect(r.time).toBe('07:00')
    expect(r.listName).toBe('health')
    expect(r.priority).toBe(1)
    expect(r.tokens.map((t) => t.kind)).toEqual(['date', 'list', 'priority'])
    expect(r.tokens[0].text).toBe('tmrw 7am')
  })

  it('leaves plain titles alone', () => {
    const r = parseQuickAdd('call mom', NOW)
    expect(r).toMatchObject({ title: 'call mom', day: undefined, time: undefined, priority: 0, someday: false })
  })

  it('handles weekdays and !! as high priority', () => {
    const r = parseQuickAdd('essay due friday !!', NOW)
    expect(r.day).toBe('2025-12-12')
    expect(r.time).toBeUndefined()
    expect(r.priority).toBe(2)
    expect(r.title).toBe('essay')
  })

  it('treats someday as parked with no date', () => {
    const r = parseQuickAdd('learn guitar someday', NOW)
    expect(r.someday).toBe(true)
    expect(r.day).toBeUndefined()
    expect(r.title).toBe('learn guitar')
  })

  it('does not read a #list as a date', () => {
    const r = parseQuickAdd('stretch #monday', NOW)
    expect(r.listName).toBe('monday')
    expect(r.day).toBeUndefined()
  })
})
