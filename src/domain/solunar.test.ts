import SunCalc from 'suncalc'
import { describe, expect, it } from 'vitest'
import { easterSunday, holidayName } from '../lib/holidays'
import { fromBerlinLocal } from '../lib/time'
import { solunarAt, solunarPeriods } from './solunar'

const lat = 52.64
const lng = 10.3

describe('Solunarzeiten', () => {
  const from = fromBerlinLocal('2026-12-07T00:00').getTime()
  const to = fromBerlinLocal('2026-12-08T00:00').getTime()
  const p = solunarPeriods(from, to, lat, lng)

  it('findet je Tag etwa 2 Haupt- und 2 Nebenzeiten', () => {
    const major = p.filter((x) => x.kind === 'major')
    const minor = p.filter((x) => x.kind === 'minor')
    expect(major.length).toBeGreaterThanOrEqual(1)
    expect(major.length).toBeLessThanOrEqual(3)
    expect(minor.length).toBeGreaterThanOrEqual(1)
    expect(minor.length).toBeLessThanOrEqual(3)
  })

  it('Mondaufgang stimmt mit SunCalc überein (± 10 min)', () => {
    const rise = p.find((x) => x.label === 'Mondaufgang')!
    const sc = SunCalc.getMoonTimes(new Date(rise.center), lat, lng, true) as { rise?: Date }
    const ref = [sc.rise, (SunCalc.getMoonTimes(new Date(rise.center - 86400000), lat, lng, true) as { rise?: Date }).rise]
      .filter((d): d is Date => !!d)
      .map((d) => Math.abs(d.getTime() - rise.center))
    expect(Math.min(...ref)).toBeLessThan(10 * 60000)
  })

  it('"Mond im Süden" = höchster Stand', () => {
    const top = p.find((x) => x.label === 'Mond im Süden')!
    const alt = (t: number) => SunCalc.getMoonPosition(new Date(t), lat, lng).altitude
    expect(alt(top.center)).toBeGreaterThan(alt(top.center - 3600000))
    expect(alt(top.center)).toBeGreaterThan(alt(top.center + 3600000))
    expect(solunarAt(p, top.center + 30 * 60000)?.kind).toBe('major')
  })
})

describe('Feiertage', () => {
  it('Ostern', () => {
    expect(easterSunday(2026)).toBe('2026-04-05')
    expect(easterSunday(2027)).toBe('2027-03-28')
  })
  it('bewegliche und feste Feiertage', () => {
    expect(holidayName('2026-04-03')).toBe('Karfreitag')
    expect(holidayName('2026-05-14')).toBe('Christi Himmelfahrt')
    expect(holidayName('2026-05-25')).toBe('Pfingstmontag')
    expect(holidayName('2026-10-31')).toBe('Reformationstag')
    expect(holidayName('2026-12-26')).toBe('2. Weihnachtstag')
    expect(holidayName('2026-12-08')).toBeNull()
  })
})
