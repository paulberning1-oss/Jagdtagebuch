// Statistik der Sichtungen: Uhrzeit × Monat (Wunsch des Nutzers 11.12.2026, Seite „Sichtungen“ → „Statistik“).
// Je Sichtung ein Punkt (Monat, Uhrzeit Berliner Zeit). Je Wildart: aktivste Monate, beste 2 Stunden,
// Durchschnittszeiten je Tageszeit und Monat und Abstand zu Sonnenauf-/-untergang.
import { sunTimes } from '../lib/sun'
import { berlinParts } from '../lib/time'
import type { DayPeriod, Sighting } from './hunt'
import { periodOf } from './sightings'

export interface StatPoint {
  id: string
  speciesId: string
  /** 0 = Januar */
  month: number
  /** Lage auf der Monatsachse: Monat + Anteil im Monat (0…12) */
  x: number
  /** Uhrzeit als Dezimalstunde 0…24 (Berliner Zeit) */
  hour: number
  count: number
  period: DayPeriod
  time: number
  source: Sighting['source']
  demo: boolean
}

const daysIn = (year: number, month1: number) => new Date(Date.UTC(year, month1, 0)).getUTCDate()

export function statPoints(list: Sighting[]): StatPoint[] {
  return list.map((s) => {
    const p = berlinParts(new Date(s.time))
    const month = p.month - 1
    return {
      id: s.id,
      speciesId: s.speciesId,
      month,
      x: month + (p.day - 0.5) / daysIn(p.year, p.month),
      hour: p.hour + p.minute / 60,
      count: s.count,
      period: periodOf(s),
      time: s.time,
      source: s.source,
      demo: !!s.demo,
    }
  })
}

/** Kreismittel von Uhrzeiten (über Mitternacht hinweg richtig: 23 Uhr und 1 Uhr → 0 Uhr) */
export function meanHour(hours: number[]): number | null {
  if (!hours.length) return null
  let x = 0
  let y = 0
  for (const h of hours) {
    const a = (h / 24) * 2 * Math.PI
    x += Math.cos(a)
    y += Math.sin(a)
  }
  if (Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9) return null
  const h = ((Math.atan2(y, x) / (2 * Math.PI)) * 24 + 24) % 24
  return Math.round(h * 60) / 60
}

export interface TimeWindow {
  /** Beginn (Dezimalstunde), Ende = Beginn + 2 h (kann über Mitternacht gehen) */
  from: number
  to: number
  n: number
  share: number
}

/** Beste 2 Stunden (in 30-Minuten-Schritten, über Mitternacht hinweg); erst ab 3 Sichtungen */
export function bestWindow(hours: number[], len = 2, min = 3): TimeWindow | null {
  if (hours.length < min) return null
  let best: TimeWindow | null = null
  for (let from = 0; from < 24; from += 0.5) {
    const n = hours.filter((h) => {
      const d = (h - from + 24) % 24
      return d < len
    }).length
    if (!best || n > best.n) best = { from, to: (from + len) % 24, n, share: n / hours.length }
  }
  return best
}

export type MainPeriod = 'Morgen' | 'Abend' | 'Nacht' | 'Tag'
export const MAIN_PERIODS: MainPeriod[] = ['Morgen', 'Tag', 'Abend', 'Nacht']

export interface MonthStats {
  month: number
  n: number
  stueck: number
  /** Durchschnittliche Uhrzeit je Tageszeit (nur mit mind. 1 Sichtung) */
  mean: Partial<Record<MainPeriod, { hour: number; n: number }>>
  best: TimeWindow | null
}

export interface SpeciesStats {
  speciesId: string
  n: number
  stueck: number
  byMonth: number[]
  /** aktivste Monate (meiste Sichtungen), höchstens 3, nur Monate mit mind. 1 Sichtung */
  bestMonths: number[]
  best: TimeWindow | null
  /** Durchschnitt über alle Monate je Tageszeit */
  mean: Partial<Record<MainPeriod, { hour: number; n: number }>>
  /** Morgens: Minuten relativ zum Sonnenaufgang, abends: relativ zum Sonnenuntergang (negativ = vorher) */
  sun: { morgen: { min: number; n: number } | null; abend: { min: number; n: number } | null }
  months: MonthStats[]
}

function meansByPeriod(pts: StatPoint[]): Partial<Record<MainPeriod, { hour: number; n: number }>> {
  const out: Partial<Record<MainPeriod, { hour: number; n: number }>> = {}
  for (const per of MAIN_PERIODS) {
    const hs = pts.filter((p) => p.period === per).map((p) => p.hour)
    const m = meanHour(hs)
    if (m != null) out[per] = { hour: m, n: hs.length }
  }
  return out
}

/** Minuten zwischen Sichtung und Sonnenauf- bzw. -untergang am Ort der Sichtung */
function sunOffsets(pts: StatPoint[], byId: Map<string, Sighting>) {
  const calc = (per: 'Morgen' | 'Abend') => {
    const mins: number[] = []
    for (const p of pts) {
      if (p.period !== per) continue
      const s = byId.get(p.id)
      if (!s) continue
      const st = sunTimes(new Date(s.time), s.lat, s.lng)
      const ref = per === 'Morgen' ? st.sunrise : st.sunset
      if (!ref || isNaN(ref.getTime())) continue
      mins.push((s.time - ref.getTime()) / 60000)
    }
    if (!mins.length) return null
    return { min: Math.round(mins.reduce((a, b) => a + b, 0) / mins.length), n: mins.length }
  }
  return { morgen: calc('Morgen'), abend: calc('Abend') }
}

export function speciesStats(list: Sighting[], speciesId: string): SpeciesStats {
  const own = list.filter((s) => s.speciesId === speciesId)
  const byId = new Map(own.map((s) => [s.id, s]))
  const pts = statPoints(own)
  const byMonth = Array.from({ length: 12 }, (_, m) => pts.filter((p) => p.month === m).length)
  const max = Math.max(0, ...byMonth)
  const bestMonths = max > 0 ? byMonth.map((n, m) => ({ n, m })).filter((x) => x.n === max || x.n >= max * 0.8).sort((a, b) => b.n - a.n).slice(0, 3).map((x) => x.m) : []
  const months: MonthStats[] = []
  for (let m = 0; m < 12; m++) {
    const mp = pts.filter((p) => p.month === m)
    if (!mp.length) continue
    months.push({
      month: m,
      n: mp.length,
      stueck: mp.reduce((a, p) => a + p.count, 0),
      mean: meansByPeriod(mp),
      best: bestWindow(mp.map((p) => p.hour)),
    })
  }
  return {
    speciesId,
    n: pts.length,
    stueck: pts.reduce((a, p) => a + p.count, 0),
    byMonth,
    bestMonths,
    best: bestWindow(pts.map((p) => p.hour)),
    mean: meansByPeriod(pts),
    sun: sunOffsets(pts, byId),
    months,
  }
}

/** Sonnenauf- und -untergang über das Jahr (für die Linien im Diagramm), alle `step` Tage */
export function sunCurve(lat: number, lng: number, year: number, step = 4): { x: number; rise: number; set: number }[] {
  const out: { x: number; rise: number; set: number }[] = []
  for (let d = 0; d < 366; d += step) {
    const t = new Date(Date.UTC(year, 0, 1, 11) + d * 86400000)
    const p = berlinParts(t)
    if (p.year !== year) break
    const st = sunTimes(t, lat, lng)
    const hourOf = (x: Date) => {
      const q = berlinParts(x)
      return q.hour + q.minute / 60
    }
    if (isNaN(st.sunrise.getTime()) || isNaN(st.sunset.getTime())) continue
    out.push({ x: p.month - 1 + (p.day - 0.5) / daysIn(p.year, p.month), rise: hourOf(st.sunrise), set: hourOf(st.sunset) })
  }
  return out
}

/** „18:30“ aus Dezimalstunde */
export function hm(h: number): string {
  const t = Math.round(h * 60) % (24 * 60)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

/** „25 min nach Sonnenuntergang“ / „1 h 10 min vor Sonnenaufgang“ */
export function sunOffsetText(min: number, what: 'Sonnenaufgang' | 'Sonnenuntergang'): string {
  const a = Math.abs(min)
  if (a < 5) return `etwa zum ${what}`
  const t = a >= 60 ? `${Math.floor(a / 60)} h${a % 60 ? ` ${a % 60} min` : ''}` : `${a} min`
  return `${t} ${min < 0 ? 'vor' : 'nach'} ${what}`
}

// ---------- Wildkamera-Statistik: Auswahl Alle / alle Kameras / eine Kamera ----------

/** 'alle' = alle Sichtungen, 'kameras' = alle Wildkamera-Sichtungen, sonst Kennung einer Kamera */
export type CameraScope = string

export const isCameraSighting = (s: Pick<Sighting, 'cameraId' | 'source'>) => !!s.cameraId || s.source === 'wildkamera'

export function scopeSightings<T extends Pick<Sighting, 'cameraId' | 'source'>>(list: T[], scope: CameraScope): T[] {
  if (scope === 'alle') return list
  if (scope === 'kameras') return list.filter(isCameraSighting)
  return list.filter((s) => s.cameraId === scope)
}

/** Zahl der Sichtungen je Kamera, in der Reihenfolge der Kameras */
export function cameraCounts(list: Pick<Sighting, 'cameraId'>[], cameras: { id: string; name: string }[]): { id: string; name: string; n: number }[] {
  const n = new Map<string, number>()
  for (const s of list) if (s.cameraId) n.set(s.cameraId, (n.get(s.cameraId) ?? 0) + 1)
  return cameras.map((c) => ({ id: c.id, name: c.name || 'Wildkamera', n: n.get(c.id) ?? 0 }))
}
