// Wochenplan: Wann jagen in den nächsten 7 Tagen?
//
// Jede halbe Stunde bekommt Punkte (Start 50, ± Gründe) – nachvollziehbar, keine Blackbox:
//   Aktivität der Wildart je nach Licht (Dämmerung, Nacht, Tag), verschoben durch Mondlicht,
//   Störung, Wolken, Hitze und Jahreszeit · Solunarzeiten · Luftdruck · Temperatursturz/Hitze ·
//   Regen · Wind/Böen · Luftfeuchte/Nebel · Mondlicht zum Ansprechen · Wochenende/Feiertag ·
//   Brunft/Blattzeit aus dem eigenen Jagdkalender.
// Aus den Halbstunden werden je Tag die besten Zeitfenster (Morgen, Abend, für nachtaktive Arten
// auch Nacht) gesucht und – wie im Assistenten – mit der eigenen Tagebuch-Erfahrung gemischt:
//   Punkte = (1 − a) · Regelwerk + a · eigene Daten,  a = n / (n + 10)
//
// ALLE Faktoren und Schwellen sind Vorschläge aus allgemeiner Jagdpraxis – bitte prüfen.
import SunCalc from 'suncalc'
import { compass16 } from '../lib/geo'
import { holidayName } from '../lib/holidays'
import { berlinParts, fromBerlinLocal, toBerlinDate, TZ } from '../lib/time'
import type { HourlySeries } from '../services/openMeteo'
import { groupByHunt, OWN_DATA_HALF, outcomeOf, similarity } from './assistant'
import { computeLocalEnv, computeWeather } from './environment'
import { effectiveEnv, type Hunt, type HuntEnv, type Sighting } from './hunt'
import { judgeWindLage, windTurn } from './windLage'
import type { PhaseDef } from './phases'
import { profileOf } from './rules'
import { solunarAt, solunarPeriods, type SolunarPeriod } from './solunar'

const MIN = 60000
const H = 3600000
const DAY = 86400000
const SLOT = 30 * MIN

export type WindowKind = 'Morgen' | 'Abend' | 'Nacht'

export type FactorKey =
  | 'aktivitaet'
  | 'verschiebung'
  | 'solunar'
  | 'luftdruck'
  | 'temperatur'
  | 'regen'
  | 'wind'
  | 'feuchte'
  | 'mond'
  | 'stoerung'
  | 'jahreszeit'
  | 'erfahrung'

export const FACTOR_LABEL: Record<FactorKey, string> = {
  aktivitaet: 'Tageszeit & Licht',
  verschiebung: 'Verschiebung',
  solunar: 'Solunar',
  luftdruck: 'Luftdruck',
  temperatur: 'Temperatur',
  regen: 'Regen',
  wind: 'Wind',
  feuchte: 'Luftfeuchte',
  mond: 'Mondlicht',
  stoerung: 'Störung',
  jahreszeit: 'Jahreszeit',
  erfahrung: 'Dein Tagebuch',
}

export interface Factor {
  key: FactorKey
  /** Punkte (0 = nur Hinweis) */
  points: number
  text: string
}

export interface SlotWeather {
  temperature: number | null
  humidity: number | null
  cloud: number | null
  precipitation: number | null
  /** Regen in den 6 Stunden davor */
  precipPrev6: number | null
  windSpeed: number | null
  windDir: number | null
  gusts: number | null
  /** Drehen des Windes in der Stunde davor bis 2 Stunden danach */
  turn: { change: number; from: number; to: number } | null
  /** stärkste Böe in diesem Zeitraum */
  gustsAround: number | null
  pressure: number | null
  d3: number | null
  d12: number | null
  code: number | null
}

export interface Slot {
  start: number
  score: number
  activity: number
  factors: Factor[]
}

export interface WeekWindow {
  id: string
  day: string
  kind: WindowKind
  start: number
  end: number
  /** Gesamtpunkte 0–100 */
  score: number
  /** Punkte nur aus den Faktoren (ohne eigene Daten) */
  ruleScore: number
  own: { n: number; score: number | null; share: number }
  factors: Factor[]
  /** Tag 4–7: Vorhersage unsicherer */
  uncertain: boolean
  /** Bedingungen des Fensters (für Sitz-Bewertung und Anzeige) */
  env: HuntEnv
  solunar: SolunarPeriod[]
  /** Bei mehreren Zielwildarten: für welche Art dieses Fenster gilt */
  speciesId?: string
  speciesName?: string
}

export interface WeekDay {
  date: string
  weekday: string
  holiday: string | null
  weekend: boolean
  sunrise: number | null
  sunset: number | null
  dayLengthMin: number | null
  moonIllumination: number
  moonPhase: string
  windows: WeekWindow[]
  /** Kurzer Wetter-Überblick des Tages */
  summary: string
}

export interface WeekPlan {
  days: WeekDay[]
  /** Die besten Zeitfenster der Woche (absteigend) */
  top: WeekWindow[]
  hasWeather: boolean
  /** Hinweise zur Berechnung (z. B. eigene Störungsdaten) */
  notes: string[]
}

export interface WeekInput {
  now: number
  days?: number
  lat: number
  lng: number
  speciesId: string | null
  speciesName: string
  series: HourlySeries | null
  source?: 'forecast' | 'archive'
  hunts: Hunt[]
  sightings: Sighting[]
  /** Aktive Phasen aus dem eigenen Jagdkalender */
  phases: PhaseDef[]
}

// ---------- Hilfen ----------

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
const de = (x: number) => x.toLocaleString('de-DE', { maximumFractionDigits: 1 })
const weekdayFmt = new Intl.DateTimeFormat('de-DE', { timeZone: TZ, weekday: 'long' })
const timeFmt = new Intl.DateTimeFormat('de-DE', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
const hhmm = (t: number) => timeFmt.format(new Date(t))
const gauss = (x: number, sd: number) => Math.exp(-(x * x) / (2 * sd * sd))
const valid = (d: Date | undefined) => (d && !isNaN(d.getTime()) ? d.getTime() : null)

/** Ist der Berliner Tag Wochenende oder Feiertag? */
export function dayType(ymd: string) {
  const holiday = holidayName(ymd)
  const wd = new Date(`${ymd}T12:00:00Z`).getUTCDay()
  return { holiday, weekend: wd === 0 || wd === 6, busy: wd === 0 || wd === 6 || !!holiday }
}

/** Stundenwerte als schnell durchsuchbare Tabelle */
export function hourlyTable(series: HourlySeries | null) {
  if (!series?.time?.length) return null
  const times = (series.time as string[]).map((t) => fromBerlinLocal(t).getTime())
  const col = (v: string) => (series[v] as (number | null)[] | undefined) ?? []
  return {
    times,
    temp: col('temperature_2m'),
    hum: col('relative_humidity_2m'),
    precip: col('precipitation'),
    cloud: col('cloud_cover'),
    pressure: col('pressure_msl'),
    wind: col('wind_speed_10m'),
    dir: col('wind_direction_10m'),
    gust: col('wind_gusts_10m'),
    code: col('weather_code'),
  }
}
type Table = NonNullable<ReturnType<typeof hourlyTable>>

function indexAt(tb: Table, t: number): number {
  // Stunde, die dem Zeitpunkt am nächsten liegt
  let lo = 0
  let hi = tb.times.length - 1
  if (t <= tb.times[0]) return t >= tb.times[0] - H ? 0 : -1
  if (t >= tb.times[hi]) return t <= tb.times[hi] + H ? hi : -1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (tb.times[mid] <= t) lo = mid
    else hi = mid
  }
  return t - tb.times[lo] <= tb.times[hi] - t ? lo : hi
}

export function slotWeather(tb: Table | null, t: number): SlotWeather | null {
  if (!tb) return null
  const i = indexAt(tb, t)
  if (i < 0) return null
  const v = (a: (number | null)[], j: number) => (j >= 0 && j < a.length ? (a[j] ?? null) : null)
  const p = v(tb.pressure, i)
  const p3 = v(tb.pressure, i - 3)
  const p12 = v(tb.pressure, i - 12)
  let prev6: number | null = null
  for (let j = i - 6; j < i; j++) {
    const x = v(tb.precip, j)
    if (x != null) prev6 = (prev6 ?? 0) + x
  }
  return {
    temperature: v(tb.temp, i),
    humidity: v(tb.hum, i),
    cloud: v(tb.cloud, i),
    // Niederschlag der Stunde, in die der Zeitpunkt fällt (Open-Meteo: Summe der Vorstunde)
    precipitation: v(tb.precip, Math.min(tb.times.length - 1, i + (t > tb.times[i] ? 1 : 0))),
    precipPrev6: prev6,
    windSpeed: v(tb.wind, i),
    windDir: v(tb.dir, i),
    gusts: v(tb.gust, i),
    turn: windTurn([i - 1, i, i + 1, i + 2].map((j) => v(tb.dir, j)), [i - 1, i, i + 1, i + 2].map((j) => v(tb.wind, j))),
    gustsAround: (() => {
      const g = [i - 1, i, i + 1, i + 2].map((j) => v(tb.gust, j)).filter((x): x is number => x != null)
      return g.length ? Math.max(...g) : null
    })(),
    pressure: p,
    d3: p != null && p3 != null ? Math.round((p - p3) * 10) / 10 : null,
    d12: p != null && p12 != null ? Math.round((p - p12) * 10) / 10 : null,
    code: v(tb.code, i),
  }
}

/** Tagesmittel der Temperatur je Berliner Datum */
function dailyMeanTemps(tb: Table | null): Map<string, number> {
  const m = new Map<string, { s: number; n: number }>()
  if (!tb) return new Map()
  tb.times.forEach((t, i) => {
    const x = tb.temp[i]
    if (x == null) return
    const d = toBerlinDate(new Date(t))
    const e = m.get(d) ?? { s: 0, n: 0 }
    e.s += x
    e.n++
    m.set(d, e)
  })
  return new Map([...m].filter(([, e]) => e.n >= 12).map(([d, e]) => [d, e.s / e.n]))
}

/**
 * Mondlicht einer Nacht (Sonnenuntergang bis Sonnenaufgang), 0–1:
 * Beleuchtung × Anteil der Nacht über dem Horizont × Wolken (dichte Wolken schlucken ~75 %).
 */
export function nightMoonlight(sunset: number, sunrise: number, lat: number, lng: number, tb: Table | null): number {
  if (!(sunrise > sunset)) return 0
  let sum = 0
  let n = 0
  for (let t = sunset; t <= sunrise; t += SLOT) {
    n++
    const pos = SunCalc.getMoonPosition(new Date(t), lat, lng)
    if (pos.altitude <= 0) continue
    const ill = SunCalc.getMoonIllumination(new Date(t)).fraction
    const w = slotWeather(tb, t)
    const cloud = w?.cloud ?? 30
    sum += ill * Math.min(1, Math.sin(pos.altitude) * 2.5) * (1 - 0.75 * (cloud / 100))
  }
  return n ? sum / n : 0
}

/** Störungsanteil aus dem eigenen Tagebuch: Werktag vs. Wochenende/Feiertag (nur mit genug Ansitzen) */
export function disturbanceFromDiary(hunts: Hunt[]) {
  const acc = { busy: { n: 0, d: 0 }, quiet: { n: 0, d: 0 } }
  for (const h of hunts) {
    if (h.status !== 'done') continue
    const k = dayType(toBerlinDate(new Date(h.start))).busy ? 'busy' : 'quiet'
    acc[k].n++
    if (h.disturbances?.length) acc[k].d++
  }
  const share = (x: { n: number; d: number }) => (x.n >= 4 ? x.d / x.n : null)
  return { busy: share(acc.busy), quiet: share(acc.quiet), nBusy: acc.busy.n, nQuiet: acc.quiet.n }
}

const PEAK_PHASE = /brunft|blatt|rausch|ranz/i

// ---------- Kern ----------

interface DayCtx {
  date: string
  sunrise: number | null
  sunset: number | null
  dawn: number | null
  dusk: number | null
  busy: boolean
  holiday: string | null
  weekend: boolean
  /** Mondlicht der Nacht davor bzw. danach (0–1) */
  moonBefore: number
  moonAfter: number
  dayLengthMin: number | null
}

/** Sonnenstand, Tagesdaten und Mondlicht für alle Tage (mit Vortag/Folgetag) */
function buildDays(start: string, count: number, lat: number, lng: number, tb: Table | null): DayCtx[] {
  const raw = []
  for (let i = -1; i <= count; i++) {
    const noon = fromBerlinLocal(`${start}T12:00`).getTime() + i * DAY
    const date = toBerlinDate(new Date(noon))
    const st = SunCalc.getTimes(new Date(fromBerlinLocal(`${date}T12:00`).getTime()), lat, lng)
    raw.push({ date, sunrise: valid(st.sunrise), sunset: valid(st.sunset), dawn: valid(st.nauticalDawn), dusk: valid(st.nauticalDusk) })
  }
  const out: DayCtx[] = []
  for (let i = 1; i < raw.length - 1; i++) {
    const d = raw[i]
    const prev = raw[i - 1]
    const next = raw[i + 1]
    const dt = dayType(d.date)
    out.push({
      ...d,
      ...dt,
      moonBefore: prev.sunset && d.sunrise ? nightMoonlight(prev.sunset, d.sunrise, lat, lng, tb) : 0,
      moonAfter: d.sunset && next.sunrise ? nightMoonlight(d.sunset, next.sunrise, lat, lng, tb) : 0,
      dayLengthMin: d.sunrise && d.sunset ? Math.round((d.sunset - d.sunrise) / MIN) : null,
    })
  }
  return out
}

interface ScoreCtx {
  input: WeekInput
  tb: Table | null
  days: DayCtx[]
  temps: Map<string, number>
  solunar: SolunarPeriod[]
  diary: ReturnType<typeof disturbanceFromDiary>
}

/** Zum Zeitpunkt passender Tag (Abend/Nacht gehören zum Tag des Sonnenuntergangs) */
function dayOf(ctx: ScoreCtx, t: number): DayCtx | null {
  let best: DayCtx | null = null
  for (const d of ctx.days) {
    if (d.sunrise == null) continue
    // Ein Tag reicht von 4 h vor Sonnenaufgang bis 4 h vor dem nächsten Sonnenaufgang
    if (t >= d.sunrise - 4 * H) best = d
  }
  return best
}

/** Verschiebung der Abend-/Morgenaktivität in Minuten (positiv = später in die Nacht) */
export function activityShift(o: {
  night: boolean
  moonAfter: number
  moonBefore: number
  busy: number
  cloudDusk: number | null
  tempDusk: number | null
  dayLengthMin: number | null
}) {
  const reasons: string[] = []
  let evening = 0
  const moonMin = Math.round((o.night ? 70 : 40) * o.moonAfter)
  if (moonMin >= 10) {
    evening += moonMin
    reasons.push(`helle Mondnacht (+${moonMin} min)`)
  }
  const busyMin = Math.round(30 * o.busy)
  if (busyMin >= 10) {
    evening += busyMin
    reasons.push(`Störung tagsüber (+${busyMin} min)`)
  }
  if ((o.cloudDusk ?? 0) >= 85) {
    evening -= 15
    reasons.push('bedeckter Himmel, es dunkelt früher (−15 min)')
  }
  if ((o.tempDusk ?? 0) >= 25) {
    evening += 20
    reasons.push('Hitze, Wild zieht erst bei Abkühlung (+20 min)')
  }
  if (o.dayLengthMin != null && o.dayLengthMin < 9 * 60) {
    evening -= 10
    reasons.push('kurze Wintertage, Wild äst mehr bei Tageslicht (−10 min)')
  }
  // Morgens: nach heller Mondnacht ist das Wild früher satt und früher wieder im Einstand
  const morning = -Math.round(25 * o.moonBefore)
  return { evening, morning, reasons }
}

/** Aktivität 0–1 der Wildart zu einem Zeitpunkt (Dämmerungsspitzen, verschoben) */
export function activityAt(speciesId: string | null, t: number, d: DayCtx, shift: ReturnType<typeof activityShift>, sunAltDeg: number) {
  const prof = profileOf(speciesId).activity
  const dark = clamp(-sunAltDeg / 12, 0, 1)
  const base = dark * prof.Nacht + (1 - dark) * prof.Tag
  const sd = 75 * MIN
  let dusk = 0
  let dawn = 0
  if (d.sunset != null) dusk = prof.Abend * gauss(t - (d.sunset + 15 * MIN + shift.evening * MIN), sd)
  if (d.sunrise != null) {
    // Nach heller Mondnacht schwächere Morgenspitze
    const amp = prof.Morgen * (1 - 0.35 * d.moonBefore)
    dawn = amp * gauss(t - (d.sunrise - 15 * MIN + shift.morning * MIN), sd)
  }
  // auch die Morgenspitze des Folgetags (für späte Nachtstunden)
  return Math.max(base, dusk, dawn)
}

function scoreSlot(ctx: ScoreCtx, t: number): Slot | null {
  const { input } = ctx
  const d = dayOf(ctx, t)
  if (!d) return null
  const prof = profileOf(input.speciesId)
  const who = input.speciesName
  const sunAlt = (SunCalc.getPosition(new Date(t), input.lat, input.lng).altitude * 180) / Math.PI
  const w = slotWeather(ctx.tb, t)
  const busyShare = d.busy ? (ctx.diary.busy ?? 0.8) : (ctx.diary.quiet ?? 0.2)
  const dusk = d.sunset ? slotWeather(ctx.tb, d.sunset) : null
  const shift = activityShift({
    night: prof.night,
    moonAfter: d.moonAfter,
    moonBefore: d.moonBefore,
    busy: busyShare,
    cloudDusk: dusk?.cloud ?? null,
    tempDusk: d.sunset ? (slotWeather(ctx.tb, d.sunset - 2 * H)?.temperature ?? null) : null,
    dayLengthMin: d.dayLengthMin,
  })
  // Morgens zählt der Folgetag (nach Mitternacht gehört t schon zum neuen Sonnenaufgang)
  const act = activityAt(input.speciesId, t, d, shift, sunAlt)
  const f: Factor[] = []
  const add = (key: FactorKey, points: number, text: string) => f.push({ key, points: Math.round(points), text })

  // --- Tageszeit & Licht ---
  const when = sunAlt > 0 ? (t < (d.sunrise ?? 0) + 4 * H ? 'am Morgen' : t > (d.sunset ?? 0) - 4 * H ? 'am Abend' : 'tagsüber') : sunAlt > -12 ? 'in der Dämmerung' : 'in der Nacht'
  add('aktivitaet', (act - 0.5) * 60, `${who} ist ${when} ${act >= 0.8 ? 'sehr rege' : act >= 0.5 ? 'mäßig rege' : act >= 0.25 ? 'wenig rege' : 'kaum unterwegs'}.`)
  if (shift.reasons.length && sunAlt < 15) {
    const ev = shift.evening
    const dir = ev > 0 ? `später (ca. ${ev} min)` : `früher (ca. ${-ev} min)`
    if (Math.abs(ev) >= 10) add('verschiebung', 0, `Abendliches Austreten verschiebt sich ${dir}: ${shift.reasons.join(', ')}.`)
  }

  // --- Solunar (umstritten, kleines Gewicht) ---
  const sol = solunarAt(ctx.solunar, t)
  if (sol) {
    const pts = sol.kind === 'major' ? (act >= 0.6 ? 8 : 5) : 3
    add('solunar', pts, `${sol.kind === 'major' ? 'Solunar-Hauptzeit' : 'Solunar-Nebenzeit'} (${sol.label} ${hhmm(sol.center)} Uhr)${sol.kind === 'major' && act >= 0.6 ? ' fällt in die Hauptaktivität' : ''}.`)
  }

  if (w) {
    // --- Luftdruck ---
    if (w.d12 != null && w.d12 <= -5) add('luftdruck', -6, `Luftdruck fällt stark (${de(w.d12)} hPa in 12 h) – Wetterumschwung, Wild oft unruhig.`)
    else if (w.d3 != null && w.d3 >= 1 && (w.precipPrev6 ?? 0) >= 1) add('luftdruck', 7, 'Luftdruck steigt nach Regen – Wetterberuhigung, Wild zieht gern aus.')
    else if (w.d3 != null && w.d3 >= 1) add('luftdruck', 5, `Luftdruck steigt (+${de(w.d3)} hPa in 3 h) – Wild bewegt sich meist vertraut.`)
    else if (w.d3 != null && Math.abs(w.d3) < 1 && (w.pressure ?? 0) >= 1018) add('luftdruck', 3, 'Stabiles Hochdruckwetter.')

    // --- Temperatur ---
    const today = toBerlinDate(new Date(t))
    const tMean = ctx.temps.get(today)
    const prevMeans = [1, 2, 3].map((k) => ctx.temps.get(toBerlinDate(new Date(t - k * DAY)))).filter((x): x is number => x != null)
    if (tMean != null && prevMeans.length >= 2) {
      const delta = tMean - prevMeans.reduce((a, b) => a + b, 0) / prevMeans.length
      if (delta <= -4) add('temperatur', 5, `Temperatursturz (${de(Math.round(delta))} °C gegenüber den Vortagen) – höherer Äsungsbedarf, Wild zieht eher aus.`)
      else if (delta >= 5 && (w.temperature ?? 0) >= 18) add('temperatur', -4, `Deutlich wärmer als an den Vortagen (+${de(Math.round(delta))} °C) – Wild bleibt länger im Einstand.`)
    }
    if ((w.temperature ?? 0) >= 25 && sunAlt > 0) add('temperatur', -6, `Hitze (${Math.round(w.temperature!)} °C) – Wild ruht, zieht erst bei Abkühlung.`)

    // --- Regen ---
    const pr = w.precipitation ?? 0
    if (pr >= 2) add('regen', -14, `Kräftiger Regen (${de(pr)} mm/h) – kaum Bewegung, schlechte Sicht.`)
    else if (pr >= 0.5) add('regen', -7, `Regen (${de(pr)} mm/h) – weniger Anblick.`)
    else if ((w.precipPrev6 ?? 0) >= 2) add('regen', 6, `Nach dem Regen (${de(w.precipPrev6!)} mm in 6 h) – Wild zieht oft früh und gern aus.`)

    // --- Wind ---
    // gleiche Bewertung wie im Regelwerk („Windlage“): Böen, drehender Wind, gleichmäßiger Wind
    const ws = w.windSpeed
    if (ws != null && ws < 4) add('wind', -4, 'Kaum Wind – die Luft kann umlaufen, Witterung schwer einzuschätzen.')
    else {
      const lage = judgeWindLage({ speed: ws, gusts: w.gustsAround ?? w.gusts, change: w.turn?.change ?? null, from: w.turn?.from, to: w.turn?.to })
      for (const p of lage) add('wind', p.points, p.points > 0 && w.windDir != null ? p.text.replace('Wind (', `Wind aus ${compass16(w.windDir)} (`) : p.text)
    }

    // --- Luftfeuchte / Nebel ---
    if (w.code === 45 || w.code === 48) add('feuchte', -5, 'Nebel – schlechte Sicht zum Ansprechen.')
    else if ((w.humidity ?? 0) >= 95) add('feuchte', -2, 'Sehr feuchte Luft – Sicht oft schlecht, Geräusche und Witterung tragen weit.')
    else if (w.humidity != null && w.humidity <= 45 && (w.temperature ?? 0) >= 15) add('feuchte', -3, 'Trockene, warme Luft – Wild bleibt eher im Einstand.')
  }

  // --- Mondlicht zum Ansprechen (nachts, nachtaktive Arten) ---
  if (sunAlt < -6 && prof.night) {
    const mp = SunCalc.getMoonPosition(new Date(t), input.lat, input.lng)
    const ill = SunCalc.getMoonIllumination(new Date(t)).fraction
    const cloud = w?.cloud ?? null
    if (mp.altitude > 0.1 && ill >= 0.5 && (cloud == null || cloud < 60))
      add('mond', 8, `Mond steht am Himmel (${Math.round(ill * 100)} %)${cloud != null ? `, ${cloud} % Wolken` : ''} – gutes Licht zum Ansprechen.`)
    else if (mp.altitude <= 0 || ill < 0.2 || (cloud ?? 0) >= 85) add('mond', -6, 'Dunkel (Mond nicht am Himmel, schmal oder hinter Wolken) – Ansprechen schwierig.')
  }

  // --- Störung ---
  if (d.busy && sunAlt > -6) {
    const why = d.holiday ? `Feiertag (${d.holiday})` : 'Wochenende'
    const own = ctx.diary.busy != null ? ` – laut deinem Tagebuch an ${Math.round(ctx.diary.busy * 100)} % solcher Tage Störungen` : ''
    add('stoerung', -6, `${why}: mehr Spaziergänger, Hunde und Radfahrer im Revier${own}.`)
  }

  // --- Jahreszeit ---
  const month = berlinParts(new Date(t)).month
  const peakPhases = input.phases.filter((p) => (p.speciesId == null || p.speciesId === input.speciesId) && PEAK_PHASE.test(p.label) && isInPhase(p, t))
  if (peakPhases.length) add('jahreszeit', 6, `${peakPhases.map((p) => p.label).join(', ')} laut deinem Jagdkalender – Wild ist rege.`)
  else if (prof.peakMonths.includes(month)) add('jahreszeit', 4, `Gute Zeit für ${who}: ${prof.peakText}.`)

  const score = Math.round(clamp(50 + f.reduce((a, x) => a + x.points, 0), 0, 100))
  return { start: t, score, activity: act, factors: f }
}

function isInPhase(p: PhaseDef, t: number) {
  const { month, day } = berlinParts(new Date(t))
  const x = month * 100 + day
  const md = (s: string) => Number(s.slice(0, 2)) * 100 + Number(s.slice(3, 5))
  const a = md(p.from)
  const b = md(p.to)
  return a <= b ? x >= a && x <= b : x >= a || x <= b
}

/** Bestes zusammenhängendes Fenster (Länge `len` Halbstunden) innerhalb der Slots */
export function bestSpan(slots: Slot[], len: number): Slot[] | null {
  if (slots.length < len) return slots.length ? slots : null
  let best = -1
  let bi = 0
  for (let i = 0; i + len <= slots.length; i++) {
    const m = slots.slice(i, i + len).reduce((a, s) => a + s.score, 0) / len
    if (m > best) {
      best = m
      bi = i
    }
  }
  return slots.slice(bi, bi + len)
}

/**
 * Gründe eines Fensters: je Faktor EINE Zeile. Punkte = Mittel über alle Halbstunden des Fensters
 * (Halbstunden ohne diesen Grund zählen mit 0); Text = der stärkste Grund dieser Art.
 */
function mergeFactors(slots: Slot[]): Factor[] {
  const m = new Map<FactorKey, { best: Factor; sum: number }>()
  for (const s of slots)
    for (const f of s.factors) {
      const e = m.get(f.key)
      if (!e) m.set(f.key, { best: f, sum: f.points })
      else {
        e.sum += f.points
        if (Math.abs(f.points) > Math.abs(e.best.points)) e.best = f
      }
    }
  return [...m.values()]
    .map(({ best, sum }) => ({ ...best, points: Math.round(sum / slots.length) }))
    .filter((f) => f.points !== 0 || f.key === 'verschiebung')
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
}

export function planWeek(input: WeekInput): WeekPlan {
  const count = input.days ?? 7
  const tb = hourlyTable(input.series)
  const first = toBerlinDate(new Date(input.now))
  const days = buildDays(first, count, input.lat, input.lng, tb)
  const from = fromBerlinLocal(`${first}T00:00`).getTime() - 6 * H
  const to = from + (count + 1) * DAY
  const ctx: ScoreCtx = {
    input,
    tb,
    days,
    temps: dailyMeanTemps(tb),
    solunar: solunarPeriods(from, to, input.lat, input.lng),
    diary: disturbanceFromDiary(input.hunts),
  }
  const prof = profileOf(input.speciesId)
  const byHunt = groupByHunt(input.sightings)
  const pastHunts = input.hunts.filter((h) => h.status === 'done' && h.env && h.start < input.now)

  const ranges = (d: DayCtx): { kind: WindowKind; a: number; b: number; len: number }[] => {
    const out: { kind: WindowKind; a: number; b: number; len: number }[] = []
    if (d.sunrise) out.push({ kind: 'Morgen', a: d.sunrise - 2.5 * H, b: d.sunrise + 2.5 * H, len: 4 })
    if (d.sunset) out.push({ kind: 'Abend', a: d.sunset - 3 * H, b: d.sunset + 2.5 * H, len: 4 })
    const next = days[days.indexOf(d) + 1]
    const nextRise = next?.sunrise ?? (d.sunrise ? d.sunrise + DAY : null)
    if ((prof.night || input.speciesId == null) && d.sunset && nextRise) out.push({ kind: 'Nacht', a: d.sunset + 2.5 * H, b: nextRise - 2.5 * H, len: 6 })
    return out
  }

  const outDays: WeekDay[] = days.map((d, di) => {
    const windows: WeekWindow[] = []
    for (const r of ranges(d)) {
      const slots: Slot[] = []
      for (let t = Math.ceil(r.a / SLOT) * SLOT; t + SLOT <= r.b; t += SLOT) {
        if (t + SLOT < input.now) continue
        // Tagaktive Arten: nur mit Licht (bis nautische Dämmerung)
        const alt = (SunCalc.getPosition(new Date(t + SLOT / 2), input.lat, input.lng).altitude * 180) / Math.PI
        if (!prof.night && input.speciesId != null && alt < -12) continue
        const s = scoreSlot(ctx, t)
        if (s) slots.push(s)
      }
      const span = bestSpan(slots, r.len)
      if (!span?.length) continue
      const start = span[0].start
      const end = span[span.length - 1].start + SLOT
      const ruleScore = Math.round(span.reduce((a, s) => a + s.score, 0) / span.length)
      const weather = input.series ? computeWeather(input.series, start, end, input.source ?? 'forecast') : null
      const env: HuntEnv = { weather, ...computeLocalEnv(start, end, input.lat, input.lng) }
      // Eigene Erfahrung: ähnliche frühere Ansitze (alle Sitze)
      let n = 0
      let sum = 0
      for (const h of pastHunts) {
        const sim = similarity(env, effectiveEnv(h)!)
        n += sim
        sum += sim * outcomeOf(h, byHunt.get(h.id) ?? [], input.speciesId).score
      }
      const ownScore = n > 0 ? Math.round(sum / n) : null
      const share = n / (n + OWN_DATA_HALF)
      const score = ownScore == null ? ruleScore : Math.round((1 - share) * ruleScore + share * ownScore)
      const factors = mergeFactors(span)
      if (ownScore != null && n >= 1)
        factors.push({
          key: 'erfahrung',
          points: score - ruleScore,
          text: `${de(Math.round(n * 10) / 10)} ähnliche Ansitze in deinem Tagebuch, Erfolg im Schnitt ${ownScore} von 100 (zählt zu ${Math.round(share * 100)} %).`,
        })
      windows.push({
        id: `${d.date}-${r.kind}`,
        day: d.date,
        kind: r.kind,
        start,
        end,
        score,
        ruleScore,
        own: { n: Math.round(n * 10) / 10, score: ownScore, share },
        factors,
        uncertain: di >= 3,
        env,
        solunar: ctx.solunar.filter((p) => p.end >= start && p.start <= end),
      })
    }
    const ill = SunCalc.getMoonIllumination(new Date(fromBerlinLocal(`${d.date}T22:00`).getTime()))
    const env0 = computeLocalEnv(fromBerlinLocal(`${d.date}T22:00`).getTime(), fromBerlinLocal(`${d.date}T22:00`).getTime(), input.lat, input.lng)
    return {
      date: d.date,
      weekday: weekdayFmt.format(new Date(fromBerlinLocal(`${d.date}T12:00`).getTime())),
      holiday: d.holiday,
      weekend: d.weekend,
      sunrise: d.sunrise,
      sunset: d.sunset,
      dayLengthMin: d.dayLengthMin,
      moonIllumination: Math.round(ill.fraction * 100),
      moonPhase: env0.moon.phaseName,
      windows,
      summary: daySummary(tb, d),
    }
  })

  const all = outDays.flatMap((d) => d.windows)
  const top = [...all].sort((a, b) => b.score - a.score || a.start - b.start).slice(0, 5)
  const notes: string[] = []
  if (!tb) notes.push('Ohne Wettervorhersage berechnet (kein Internet?) – nur Licht, Mond, Solunar, Störung und Jahreszeit.')
  if (ctx.diary.busy != null || ctx.diary.quiet != null)
    notes.push(
      `Störungsdruck aus deinem Tagebuch: Wochenende/Feiertag ${ctx.diary.busy != null ? `${Math.round(ctx.diary.busy * 100)} %` : 'zu wenig Daten'}, Werktag ${ctx.diary.quiet != null ? `${Math.round(ctx.diary.quiet * 100)} %` : 'zu wenig Daten'} der Ansitze mit Störung.`,
    )
  return { days: outDays, top, hasWeather: !!tb, notes }
}

/**
 * Mehrere Zielwildarten: Wochenplan je Art, je Tag und Fensterart (Morgen/Abend/Nacht) das beste Fenster
 * (mit Wildart); „beste Zeiträume“ aus allen Arten. Bei 0 oder 1 Art wie `planWeek`.
 */
export function planWeekFor(input: Omit<WeekInput, 'speciesId' | 'speciesName'>, ids: string[], names: Map<string, string>): WeekPlan {
  if (ids.length <= 1) {
    const id = ids[0] ?? null
    return planWeek({ ...input, speciesId: id, speciesName: id ? (names.get(id) ?? id) : 'Wild' })
  }
  const plans = ids.map((id) => {
    const name = names.get(id) ?? id
    const p = planWeek({ ...input, speciesId: id, speciesName: name })
    for (const d of p.days) for (const w of d.windows) Object.assign(w, { speciesId: id, speciesName: name })
    return p
  })
  const days = plans[0].days.map((d, i) => {
    const best = new Map<WindowKind, WeekWindow>()
    for (const p of plans)
      for (const w of p.days[i]?.windows ?? []) {
        const prev = best.get(w.kind)
        if (!prev || w.score > prev.score) best.set(w.kind, w)
      }
    const windows = [...best.values()].sort((a, b) => a.start - b.start)
    return { ...d, windows }
  })
  const top = days
    .flatMap((d) => d.windows)
    .sort((a, b) => b.score - a.score || a.start - b.start)
    .slice(0, 5)
  return { days, top, hasWeather: plans[0].hasWeather, notes: plans[0].notes }
}

function daySummary(tb: Table | null, d: DayCtx): string {
  if (!tb || !d.sunrise || !d.sunset) return ''
  const idx = tb.times.map((t, i) => [t, i] as const).filter(([t]) => t >= d.sunrise! && t <= d.sunset!).map(([, i]) => i)
  if (!idx.length) return ''
  const temps = idx.map((i) => tb.temp[i]).filter((x): x is number => x != null)
  const rain = idx.reduce((a, i) => a + (tb.precip[i] ?? 0), 0)
  const winds = idx.map((i) => tb.wind[i]).filter((x): x is number => x != null)
  const parts: string[] = []
  if (temps.length) parts.push(`${Math.round(Math.min(...temps))} bis ${Math.round(Math.max(...temps))} °C`)
  if (winds.length) parts.push(`Wind bis ${Math.round(Math.max(...winds))} km/h`)
  parts.push(rain >= 0.5 ? `${de(Math.round(rain * 10) / 10)} mm Regen` : 'trocken')
  return parts.join(' · ')
}
