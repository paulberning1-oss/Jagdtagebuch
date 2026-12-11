import { describe, expect, it } from 'vitest'
import { dayLabel, eveningStart, morningStart } from './sun'
import { fromBerlinLocal, toBerlinDate } from './time'

const LAT = 52.6
const LNG = 9.2
const at = (s: string) => fromBerlinLocal(s)

describe('Abend-/Morgenansitz: immer der nächste, der noch nicht vorbei ist', () => {
  it('Abendansitz: nachmittags heute, nach Sonnenuntergang morgen', () => {
    const before = at('2026-12-11T14:00')
    expect(toBerlinDate(eveningStart(LAT, LNG, before))).toBe('2026-12-11')
    expect(dayLabel(eveningStart(LAT, LNG, before), before)).toBe('heute')
    // Beginn ~15:05, bis eine Stunde danach gilt er noch als „heute“
    const justStarted = at('2026-12-11T15:30')
    expect(toBerlinDate(eveningStart(LAT, LNG, justStarted))).toBe('2026-12-11')
    const evening = at('2026-12-11T18:00')
    expect(toBerlinDate(eveningStart(LAT, LNG, evening))).toBe('2026-12-12')
    expect(dayLabel(eveningStart(LAT, LNG, evening), evening)).toBe('morgen (Sa)')
  })

  it('Morgenansitz: nachts der kommende Morgen, vormittags erst morgen', () => {
    const night = at('2026-12-12T03:00')
    expect(toBerlinDate(morningStart(LAT, LNG, night))).toBe('2026-12-12')
    expect(dayLabel(morningStart(LAT, LNG, night), night)).toBe('heute')
    const day = at('2026-12-11T10:00')
    expect(toBerlinDate(morningStart(LAT, LNG, day))).toBe('2026-12-12')
    const evening = at('2026-12-11T18:00')
    expect(dayLabel(morningStart(LAT, LNG, evening), evening)).toBe('morgen (Sa)')
  })

  it('Tagesangabe weiter weg mit Wochentag und Datum', () => {
    expect(dayLabel(at('2026-12-13T16:00'), at('2026-12-11T18:00'))).toBe('So, 13.12.')
  })
})
