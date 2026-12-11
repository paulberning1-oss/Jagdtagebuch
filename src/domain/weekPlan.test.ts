import SunCalc from 'suncalc'
import { describe, expect, it } from 'vitest'
import { fromBerlinLocal, toBerlinDate } from '../lib/time'
import type { HourlySeries } from '../services/openMeteo'
import { activityAt, activityShift, bestSpan, dayType, planWeek, planWeekFor, type WeekInput } from './weekPlan'

const lat = 52.64
const lng = 10.3
// Montag, 7.12.2026, 8 Uhr
const now = fromBerlinLocal('2026-12-07T08:00').getTime()

/** Künstliche Stundenreihe: ruhiges Wetter, auf Wunsch Regen an einem Abend */
function series(opts: { rainOn?: string } = {}): HourlySeries {
  const time: string[] = []
  const start = new Date(now - 4 * 86400000)
  for (let i = 0; i < 13 * 24; i++) {
    const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()) + i * 3600000)
    time.push(d.toISOString().slice(0, 13) + ':00')
  }
  const v = (f: (t: string, i: number) => number) => time.map(f)
  return {
    time,
    temperature_2m: v(() => 4),
    relative_humidity_2m: v(() => 80),
    precipitation: v((t) => (opts.rainOn && t.startsWith(opts.rainOn) && Number(t.slice(11, 13)) >= 14 && Number(t.slice(11, 13)) <= 20 ? 3 : 0)),
    cloud_cover: v(() => 40),
    pressure_msl: v(() => 1015),
    wind_speed_10m: v(() => 12),
    wind_direction_10m: v(() => 250),
    wind_gusts_10m: v(() => 22),
    snow_depth: v(() => 0),
    weather_code: v(() => 2),
  }
}

const base: WeekInput = { now, lat, lng, speciesId: 'rehwild', speciesName: 'Rehwild', series: null, hunts: [], sightings: [], phases: [] }

describe('Verschiebung der Aktivität', () => {
  it('heller Mond und Störung → später, bedeckt/Winter → früher', () => {
    const s = activityShift({ night: false, moonAfter: 0.8, moonBefore: 0, busy: 0.8, cloudDusk: 30, tempDusk: 5, dayLengthMin: 600 })
    expect(s.evening).toBe(32 + 24)
    expect(s.reasons.join(' ')).toMatch(/Mondnacht.*Störung/)
    const t = activityShift({ night: false, moonAfter: 0, moonBefore: 0.9, busy: 0, cloudDusk: 95, tempDusk: 2, dayLengthMin: 470 })
    expect(t.evening).toBe(-25)
    expect(t.morning).toBeLessThan(0)
  })

  it('Rehwild: Aktivität in der Dämmerung höher als mittags; Verschiebung schiebt die Spitze nach hinten', () => {
    const date = '2026-12-07'
    const st = SunCalc.getTimes(new Date(fromBerlinLocal(`${date}T12:00`).getTime()), lat, lng)
    const d = { date, sunrise: st.sunrise.getTime(), sunset: st.sunset.getTime(), dawn: null, dusk: null, busy: false, holiday: null, weekend: false, moonBefore: 0, moonAfter: 0, dayLengthMin: 480 }
    const none = { evening: 0, morning: 0, reasons: [] }
    const late = { evening: 60, morning: 0, reasons: [] }
    const noon = fromBerlinLocal(`${date}T12:30`).getTime()
    expect(activityAt('rehwild', d.sunset + 15 * 60000, d, none, -3)).toBeGreaterThan(activityAt('rehwild', noon, d, none, 12))
    const early = d.sunset - 60 * 60000
    const after = d.sunset + 90 * 60000
    expect(activityAt('rehwild', early, d, late, 5)).toBeLessThan(activityAt('rehwild', early, d, none, 5))
    expect(activityAt('rehwild', after, d, late, -10)).toBeGreaterThan(activityAt('rehwild', after, d, none, -10))
  })
})

describe('Wochenplan', () => {
  it('7 Tage mit Morgen- und Abendfenster für Rehwild, keine Nacht', () => {
    const p = planWeek({ ...base, series: series() })
    expect(p.days).toHaveLength(7)
    expect(p.days[0].date).toBe('2026-12-07')
    expect(p.days[1].windows.map((w) => w.kind)).toEqual(['Morgen', 'Abend'])
    expect(p.top.length).toBeGreaterThan(0)
    expect(p.top.length).toBeLessThanOrEqual(5)
    expect(p.top[0].score).toBeGreaterThanOrEqual(p.top[p.top.length - 1].score)
    // Fenster sind 2 h lang und liegen im Hellen bzw. in der Dämmerung
    for (const w of p.days.flatMap((d) => d.windows)) {
      expect(w.end - w.start).toBe(2 * 3600000)
      const alt = (SunCalc.getPosition(new Date(w.start), lat, lng).altitude * 180) / Math.PI
      expect(alt).toBeGreaterThan(-12)
    }
    // Je Faktor nur eine Zeile
    for (const w of p.days.flatMap((d) => d.windows)) expect(new Set(w.factors.map((f) => f.key)).size).toBe(w.factors.length)
    // Ab Tag 4 als unsicher markiert
    expect(p.days[3].windows[0].uncertain).toBe(true)
    expect(p.days[0].windows.at(-1)!.uncertain).toBe(false)
  })

  it('Sauen: zusätzlich Nachtfenster mit Mondlicht-Begründung', () => {
    const p = planWeek({ ...base, speciesId: 'schwarzwild', speciesName: 'Schwarzwild', series: series() })
    const night = p.days[1].windows.find((w) => w.kind === 'Nacht')
    expect(night).toBeTruthy()
    expect(night!.end - night!.start).toBe(3 * 3600000)
    expect(night!.factors.some((f) => f.key === 'mond')).toBe(true)
  })

  it('Regen am Abend senkt die Punkte dieses Abends', () => {
    const dry = planWeek({ ...base, series: series() })
    const wet = planWeek({ ...base, series: series({ rainOn: '2026-12-09' }) })
    const ev = (p: ReturnType<typeof planWeek>) => p.days.find((d) => d.date === '2026-12-09')!.windows.find((w) => w.kind === 'Abend')!
    expect(ev(wet).score).toBeLessThan(ev(dry).score)
    expect(ev(wet).factors.some((f) => f.key === 'regen' && f.points < 0)).toBe(true)
  })

  it('Wochenende: Störung als Grund', () => {
    expect(dayType('2026-12-12').busy).toBe(true)
    expect(dayType('2026-12-09').busy).toBe(false)
    expect(dayType('2026-12-25').holiday).toBe('1. Weihnachtstag')
    const p = planWeek({ ...base, series: series() })
    const sat = p.days.find((d) => d.date === '2026-12-12')!
    expect(sat.weekend).toBe(true)
    expect(sat.windows.find((w) => w.kind === 'Abend')!.factors.some((f) => f.key === 'stoerung')).toBe(true)
  })

  it('ohne Internet: trotzdem Fenster, mit Hinweis', () => {
    const p = planWeek(base)
    expect(p.hasWeather).toBe(false)
    expect(p.days[2].windows.length).toBe(2)
    expect(p.notes[0]).toMatch(/Ohne Wettervorhersage/)
  })

  it('vergangene Zeiten werden nicht vorgeschlagen', () => {
    const p = planWeek({ ...base, series: series() })
    expect(p.days[0].windows.every((w) => w.end > now)).toBe(true)
    expect(toBerlinDate(new Date(p.days[0].windows[0].start))).toBe('2026-12-07')
  })
})

describe('bestes Fenster', () => {
  it('nimmt den höchsten Mittelwert', () => {
    const s = [40, 50, 70, 80, 75, 30].map((score, i) => ({ start: i, score, activity: 0, factors: [] }))
    expect(bestSpan(s, 3)!.map((x) => x.score)).toEqual([70, 80, 75])
  })
})

describe('Wochenplan für mehrere Wildarten', () => {
  it('je Tag und Fenster das beste der gewählten Arten, mit Wildart', () => {
    const names = new Map([['rehwild', 'Rehwild'], ['schwarzwild', 'Schwarzwild']])
    const { speciesId: _a, speciesName: _b, ...rest } = { ...base, series: series() }
    const multi = planWeekFor(rest, ['rehwild', 'schwarzwild'], names)
    const reh = planWeek({ ...base, series: series() })
    const sau = planWeek({ ...base, speciesId: 'schwarzwild', speciesName: 'Schwarzwild', series: series() })
    multi.days.forEach((d, i) => {
      for (const w of d.windows) {
        const r = reh.days[i].windows.find((x) => x.kind === w.kind)?.score ?? -1
        const s = sau.days[i].windows.find((x) => x.kind === w.kind)?.score ?? -1
        expect(w.score).toBe(Math.max(r, s))
        expect(w.speciesName).toBe(s > r ? 'Schwarzwild' : 'Rehwild')
      }
    })
    // Nacht gibt es nur durch Schwarzwild
    expect(multi.days.some((d) => d.windows.some((w) => w.kind === 'Nacht' && w.speciesId === 'schwarzwild'))).toBe(true)
    expect(multi.top.length).toBeGreaterThan(0)
  })
})
