// Zukunftsbericht (Assistent → Empfehlung, ganz oben): alles, was man vor dem Ansitz wissen sollte –
// Tag & Jahreszeit, Wetter (+ 7 Tage), Äsungsrhythmus, Stand der Wildart (Jungtiere, gesäugt?),
// Population aus den eigenen Sichtungen im Jagdjahr, Worauf achten / Abschuss.
// Rein und ohne UI (Vitest). Quelle jeder Zeile wird mitgegeben, damit die Anzeige (und später die KI)
// sie kennzeichnen kann. Jagdzeiten NUR aus der eigenen Tabelle.
import SunCalc from 'suncalc'
import { compass16 } from '../lib/geo'
import { berlinParts, fromBerlinLocal, toBerlinDate } from '../lib/time'
import { circularMean, seasonOfMonth, weatherCodeText } from './environment'
import type { Hunt, HuntEnv, Sighting } from './hunt'
import { classStateText, inRange, isShotHint, seasonOverview, type CalendarPhase, type KnowledgeEntry, type Season } from './knowledge'
import { profileOf } from './rules'
import { activityShift, dayType, disturbanceFromDiary, hourlyTable, nightMoonlight } from './weekPlan'
import type { HourlySeries } from '../services/openMeteo'

const MIN = 60000
const H = 60 * MIN
const DAY = 24 * H

export type LineSource = 'kalender' | 'wissen' | 'tagebuch' | 'tabelle' | 'wetter' | 'rechnung'
export type Tone = 'good' | 'warn' | 'hint' | 'dim'

export interface OutlookLine {
  text: string
  tone?: Tone
  source: LineSource
  /** aus ungeprüftem Vorschlag */
  unchecked?: boolean
}

export interface OutlookPart {
  key: 'rhythmus' | 'stand' | 'population' | 'achten'
  title: string
  summary: string
  lines: OutlookLine[]
}

export interface SpeciesOutlook {
  speciesId: string
  name: string
  parts: OutlookPart[]
}

export interface OutlookBlock {
  title: string
  summary: string
  lines: OutlookLine[]
}

export interface OutlookDay {
  date: string
  code: number | null
  tMin: number | null
  tMax: number | null
  rain: number | null
  wind: number | null
  windDir: number | null
  gust: number | null
  sunrise: number | null
  sunset: number | null
}

export interface Outlook {
  day: OutlookBlock
  weather: OutlookBlock
  days: OutlookDay[]
  species: SpeciesOutlook[]
}

export interface OutlookInput {
  time: number
  lat: number
  lng: number
  /** Wildarten des Berichts (eine Zielwildart oder „Meine Wildarten“) */
  speciesIds: string[]
  names: Map<string, string>
  /** Bedingungen zum gewählten Zeitpunkt (Wind ggf. von Hand) */
  env: HuntEnv | null
  manualWind: boolean
  /** Stundenwerte der Vorhersage (für den 7-Tage-Ausblick und die Aktivitätszeiten) */
  series: HourlySeries | null
  calendar: CalendarPhase[]
  knowledge: KnowledgeEntry[]
  seasons: Season[]
  sightings: Sighting[]
  hunts: Hunt[]
  /** Testdaten mitzählen (Standard: nein) */
  includeDemo?: boolean
}

// ---------- kleine Helfer ----------

const timeFmt = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' })
export const hhmm = (t: number | null) => (t == null ? '–' : timeFmt.format(new Date(t)))
const dateFmt = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
const valid = (d: Date | undefined) => (d && !isNaN(d.getTime()) ? d.getTime() : null)
const durText = (min: number) => `${Math.floor(min / 60)} h ${String(Math.abs(min % 60)).padStart(2, '0')} min`
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Beginn des Jagdjahrs (1. April, Berlin) zum Zeitpunkt */
export function huntingYearStart(time: number): number {
  const { year, month } = berlinParts(new Date(time))
  return fromBerlinLocal(`${month >= 4 ? year : year - 1}-04-01T00:00`).getTime()
}

/** Sonnenzeiten eines Berliner Kalendertags */
export function dayLight(date: string, lat: number, lng: number) {
  const st = SunCalc.getTimes(new Date(fromBerlinLocal(`${date}T12:00`).getTime()), lat, lng)
  const sunrise = valid(st.sunrise)
  const sunset = valid(st.sunset)
  return {
    sunrise,
    sunset,
    dawn: valid(st.dawn),
    dusk: valid(st.dusk),
    lengthMin: sunrise && sunset ? Math.round((sunset - sunrise) / MIN) : null,
  }
}

// ---------- Tag & Jahreszeit ----------

function dayPart(i: OutlookInput) {
  const date = toBerlinDate(new Date(i.time))
  const today = dayLight(date, i.lat, i.lng)
  const weekAgo = dayLight(toBerlinDate(new Date(i.time - 7 * DAY)), i.lat, i.lng)
  const { month } = berlinParts(new Date(i.time))
  const jyDay = Math.floor((i.time - huntingYearStart(i.time)) / DAY) + 1
  const lines: OutlookLine[] = [
    { text: `${dateFmt.format(new Date(i.time))} · ${seasonOfMonth(month)} · Tag ${jyDay} im Jagdjahr`, source: 'rechnung' },
    { text: `Sonnenaufgang ${hhmm(today.sunrise)} · Sonnenuntergang ${hhmm(today.sunset)}`, source: 'rechnung' },
  ]
  if (today.lengthMin != null) {
    const delta = weekAgo.lengthMin != null ? today.lengthMin - weekAgo.lengthMin : null
    lines.push({
      text:
        `Tageslänge ${durText(today.lengthMin)}` +
        (delta != null && delta !== 0 ? ` (${delta > 0 ? '+' : '−'}${Math.abs(delta)} min gegenüber vor einer Woche)` : ''),
      source: 'rechnung',
    })
  }
  if (today.dawn && today.dusk)
    lines.push({
      text: `Bürgerliche Dämmerung ${hhmm(today.dawn)} bzw. bis ${hhmm(today.dusk)} – grober Anhalt fürs Büchsenlicht (hängt von Wetter und Optik ab)`,
      source: 'rechnung',
      tone: 'dim',
    })
  if (i.env) {
    const m = i.env.moon
    lines.push({
      text: `Mond ${m.illumination} % (${m.phaseName})${m.upPercent ? `, ${m.upPercent} % der Ansitzzeit am Himmel` : ', während des Ansitzes nicht am Himmel'}`,
      source: 'rechnung',
    })
  }
  return {
    title: 'Tag & Jahreszeit',
    summary: `${seasonOfMonth(month)} · Sonne ${hhmm(today.sunrise)}–${hhmm(today.sunset)}${i.env ? ` · Mond ${i.env.moon.illumination} %` : ''}`,
    lines,
  }
}

// ---------- Wetter ----------

function weatherPart(i: OutlookInput) {
  const w = i.env?.weather
  if (!w) return { title: 'Wetter', summary: 'Keine Vorhersage für diesen Zeitpunkt.', lines: [{ text: 'Keine Wetterdaten (offline oder zu weit in der Zukunft).', source: 'wetter' as const, tone: 'dim' as const }] }
  const lines: OutlookLine[] = []
  const dir = w.windDirectionAvg ?? w.windDirection
  const wind =
    dir != null
      ? `Wind aus ${compass16(dir)}${i.manualWind ? ' (selbst gewählt)' : `${w.windSpeedAvg != null ? `, ${Math.round(w.windSpeedAvg)} km/h` : ''}${w.gustsMax != null ? `, Böen bis ${Math.round(w.gustsMax)}` : ''}`}`
      : 'Wind unbekannt'
  const sky = w.weatherCode != null ? weatherCodeText(w.weatherCode) : ''
  if (w.temperature != null || sky) lines.push({ text: [w.temperature != null ? `${Math.round(w.temperature)} °C` : '', sky].filter(Boolean).join(' · '), source: 'wetter' })
  lines.push({ text: wind, source: 'wetter', tone: (w.gustsMax ?? 0) >= 40 ? 'warn' : undefined })
  if (w.pressure != null) lines.push({ text: `Luftdruck ${Math.round(w.pressure)} hPa${w.pressureTrend ? `, ${w.pressureTrend}` : ''}`, source: 'wetter' })
  if ((w.precipitation24h ?? 0) > 0) lines.push({ text: `Regen der letzten 24 h: ${String(Math.round((w.precipitation24h ?? 0) * 10) / 10).replace('.', ',')} mm`, source: 'wetter' })
  if ((w.humidity ?? 0) >= 95 && (w.windSpeedAvg ?? 99) < 8) lines.push({ text: 'Sehr feucht und kaum Wind – Nebel möglich', source: 'wetter', tone: 'hint' })
  return {
    title: 'Wetter',
    summary: [w.temperature != null ? `${Math.round(w.temperature)} °C` : '', sky, dir != null ? `Wind ${compass16(dir)}` : '', w.pressureTrend ? `Druck ${w.pressureTrend}` : '']
      .filter(Boolean)
      .join(' · '),
    lines,
  }
}


/** 7-Tage-Ausblick ab dem Tag des Zeitpunkts (Tage ohne Vorhersage fehlen) */
export function outlookDays(series: HourlySeries | null, time: number, lat: number, lng: number, n = 7): OutlookDay[] {
  const tb = hourlyTable(series)
  if (!tb) return []
  const out: OutlookDay[] = []
  const first = toBerlinDate(new Date(time))
  for (let k = 0; k < n; k++) {
    const date = toBerlinDate(new Date(fromBerlinLocal(`${first}T12:00`).getTime() + k * DAY))
    const a = fromBerlinLocal(`${date}T00:00`).getTime()
    const b = a + DAY
    const idx = tb.times.map((t, j) => (t >= a && t < b ? j : -1)).filter((j) => j >= 0)
    if (idx.length < 12) continue
    const pick = (arr: (number | null)[]) => idx.map((j) => arr[j]).filter((x): x is number => x != null)
    const temps = pick(tb.temp)
    const winds = pick(tb.wind)
    const gusts = pick(tb.gust)
    const rains = pick(tb.precip)
    const dirs = pick(tb.dir)
    const noon = idx.reduce((best, j) => (Math.abs(tb.times[j] - (a + 13 * H)) < Math.abs(tb.times[best] - (a + 13 * H)) ? j : best), idx[0])
    const sun = dayLight(date, lat, lng)
    out.push({
      date,
      code: tb.code[noon] ?? null,
      tMin: temps.length ? Math.min(...temps) : null,
      tMax: temps.length ? Math.max(...temps) : null,
      rain: rains.length ? Math.round(rains.reduce((x, y) => x + y, 0) * 10) / 10 : null,
      wind: winds.length ? Math.round(winds.reduce((x, y) => x + y, 0) / winds.length) : null,
      windDir: circularMean(dirs),
      gust: gusts.length ? Math.max(...gusts) : null,
      sunrise: sun.sunrise,
      sunset: sun.sunset,
    })
  }
  return out
}

// ---------- Jungtiere ----------

const BIRTH = /^(setzzeit|frischzeit|lammzeit|kalbezeit|wurfzeit|satzzeit)/i
const NURSING = /^säugezeit/i
const YOUNG_WORD: Record<string, string> = { rehwild: 'Kitze', schwarzwild: 'Frischlinge', muffelwild: 'Lämmer', hase: 'Junghasen' }
const youngWord = (speciesId: string) => YOUNG_WORD[speciesId] ?? (/wild$/.test(speciesId) ? 'Kälber' : 'Jungtiere')

const mdTime = (mmdd: string, year: number) => fromBerlinLocal(`${year}-${mmdd}T12:00`).getTime()

/** Alter der Jungtiere (aus der Setz-/Frischzeit im Kalender) und ob sie noch gesäugt werden (Säugezeit) */
export function youngState(speciesId: string, time: number, calendar: CalendarPhase[]) {
  const mine = calendar.filter((p) => p.speciesId === speciesId && p.active !== false)
  const birth = mine.find((p) => BIRTH.test(p.label))
  const nursing = mine.find((p) => NURSING.test(p.label))
  const word = youngWord(speciesId)
  let ageText: string | null = null
  let ageMonths: number | null = null
  if (birth) {
    const { year } = berlinParts(new Date(time))
    if (inRange(birth.from, birth.to, time)) ageText = `${birth.label} läuft gerade – die ersten ${word} sind da oder kommen bald`
    else {
      // Mitte der Setzzeit des letzten Jahres, das vor dem Zeitpunkt liegt
      let a = mdTime(birth.from, year)
      let b = mdTime(birth.to, year)
      if (b < a) a -= 365 * DAY
      let mid = (a + b) / 2
      if (mid > time) mid -= 365 * DAY
      ageMonths = Math.round(((time - mid) / (30.44 * DAY)) * 2) / 2
      ageText = `${word} etwa ${String(ageMonths).replace('.', ',')} Monate alt (gerechnet ab Mitte ${birth.label}, ${birth.from.split('-').reverse().join('.')}.–${birth.to.split('-').reverse().join('.')}.)`
    }
  }
  let nursingState: 'ja' | 'klingt aus' | 'nein' | null = null
  let nursingDaysLeft: number | null = null
  if (nursing) {
    if (inRange(nursing.from, nursing.to, time)) {
      const { year } = berlinParts(new Date(time))
      let end = mdTime(nursing.to, year)
      if (end < time - DAY) end = mdTime(nursing.to, year + 1)
      nursingDaysLeft = Math.max(0, Math.round((end - time) / DAY))
      nursingState = nursingDaysLeft <= 21 ? 'klingt aus' : 'ja'
    } else nursingState = 'nein'
  }
  return { word, birth, nursing, ageText, ageMonths, nursingState, nursingDaysLeft }
}

// ---------- Population (eigene Sichtungen im Jagdjahr) ----------

const YOUNG = /kitz|frischling|kalb|lamm|junghase|jung/i
const MOTHER = /^(ricke|bache|leitbache|alttier|tier|schaf|fähe|häsin)$/i

export function populationStats(speciesId: string, time: number, sightings: Sighting[], includeDemo = false) {
  const from = huntingYearStart(time)
  const list = sightings.filter((s) => s.speciesId === speciesId && s.time >= from && s.time <= time && (includeDemo || !s.demo))
  const recent = list.filter((s) => s.time >= time - 30 * DAY)
  const byClass = new Map<string, number>()
  let mixed = 0
  const families = new Map<number, number>()
  let familyYoung = 0
  let familyMothers = 0
  for (const s of list) {
    const cls = s.sexAge ?? []
    if (cls.length === 1) byClass.set(cls[0], (byClass.get(cls[0]) ?? 0) + s.count)
    else if (cls.length > 1) mixed += s.count
    // Familie: genau eine Mutter-Klasse + Jungtier-Klasse(n), Rest der Anzahl = Jungtiere
    const hasMother = cls.some((c) => MOTHER.test(c))
    const hasYoung = cls.some((c) => YOUNG.test(c))
    if (hasMother && hasYoung && cls.every((c) => MOTHER.test(c) || YOUNG.test(c)) && s.count >= 2 && s.count <= 6) {
      const young = s.count - 1
      families.set(young, (families.get(young) ?? 0) + 1)
      familyYoung += young
      familyMothers++
    }
  }
  const individuals = new Set(list.filter((s) => s.individual?.trim()).map((s) => s.individual!.trim().toLowerCase()))
  return {
    sightings: list.length,
    pieces: list.reduce((a, s) => a + s.count, 0),
    recentSightings: recent.length,
    recentPieces: recent.reduce((a, s) => a + s.count, 0),
    byClass: [...byClass.entries()].sort((a, b) => b[1] - a[1]),
    mixed,
    /** Anzahl Jungtiere je Familie → wie oft gesehen */
    families: [...families.entries()].sort((a, b) => a[0] - b[0]),
    youngPerMother: familyMothers ? Math.round((familyYoung / familyMothers) * 10) / 10 : null,
    individuals: individuals.size,
  }
}

// ---------- Abschuss-Hinweise ----------

/** Abschuss-Hinweise der Wildart, die zum Datum gelten (ohne Zeitraum: immer) */
export function activeShotHints(speciesId: string, time: number, knowledge: KnowledgeEntry[]) {
  return knowledge.filter((k) => k.speciesId === speciesId && isShotHint(k) && (!k.from || !k.to || inRange(k.from, k.to, time)))
}

const WAIT = /erst ab|schonen|nicht schon|noch nicht/i

// ---------- Wildart ----------

function speciesOutlook(i: OutlookInput, speciesId: string, tbCache: ReturnType<typeof hourlyTable>): SpeciesOutlook {
  const name = i.names.get(speciesId) ?? speciesId
  const parts: OutlookPart[] = []
  const prof = profileOf(speciesId)

  // 1. Äsungsrhythmus & Aktivität
  {
    const lines: OutlookLine[] = []
    const rhythm = i.knowledge.find((k) => k.id === `w:${speciesId}:aesungsrhythmus`)
    if (rhythm) {
      for (const t of rhythm.text.split('\n').filter(Boolean)) lines.push({ text: t, source: 'wissen', unchecked: rhythm.status !== 'geprueft' && !rhythm.own })
      if (rhythm.addition?.trim()) lines.push({ text: `Ergänzung: ${rhythm.addition.trim()}`, source: 'wissen' })
    }
    const date = toBerlinDate(new Date(i.time))
    const today = dayLight(date, i.lat, i.lng)
    const prev = dayLight(toBerlinDate(new Date(i.time - DAY)), i.lat, i.lng)
    const next = dayLight(toBerlinDate(new Date(i.time + DAY)), i.lat, i.lng)
    let summary = ''
    if (today.sunrise && today.sunset) {
      const diary = disturbanceFromDiary(i.hunts.filter((h) => i.includeDemo || !h.demo))
      const busy = dayType(date).busy ? (diary.busy ?? 0.8) : (diary.quiet ?? 0.2)
      const shift = activityShift({
        night: prof.night,
        moonAfter: next.sunrise ? nightMoonlight(today.sunset, next.sunrise, i.lat, i.lng, tbCache) : 0,
        moonBefore: prev.sunset ? nightMoonlight(prev.sunset, today.sunrise, i.lat, i.lng, tbCache) : 0,
        busy,
        cloudDusk: i.env?.weather?.cloudCover ?? null,
        tempDusk: i.env?.weather?.temperature ?? null,
        dayLengthMin: today.lengthMin,
      })
      const morning = today.sunrise - 15 * MIN + shift.morning * MIN
      const evening = today.sunset + 15 * MIN + shift.evening * MIN + (prof.night ? 45 * MIN : 0)
      summary = prof.night ? `Austreten etwa ab ${hhmm(evening)}` : `Morgens etwa ${hhmm(morning)}, abends etwa ${hhmm(evening)}`
      lines.push({
        text: prof.night
          ? `Heute: Austreten voraussichtlich etwa ab ${hhmm(evening)} (nach Einbruch der Dunkelheit)`
          : `Heute: Hauptaktivität morgens um ${hhmm(morning)}, abends um ${hhmm(evening)} (±1 h)`,
        source: 'rechnung',
      })
      if (shift.reasons.length) lines.push({ text: `Verschiebung: ${shift.reasons.join(', ')}`, source: 'rechnung', tone: 'dim' })
    }
    if (lines.length) parts.push({ key: 'rhythmus', title: 'Äsungsrhythmus & Aktivität', summary: summary || lines[0].text, lines })
  }

  // 2. Stand im Jahreslauf
  {
    const lines: OutlookLine[] = []
    const y = youngState(speciesId, i.time, i.calendar)
    if (y.ageText) lines.push({ text: y.ageText, source: 'kalender', unchecked: !!y.birth && y.birth.status !== 'geprueft' && !y.birth.own })
    if (y.nursingState) {
      const t =
        y.nursingState === 'ja'
          ? `${y.word} werden noch gesäugt (laut Kalender bis ${y.nursing!.to.split('-').reverse().join('.')}.)`
          : y.nursingState === 'klingt aus'
            ? `Säugen klingt aus (noch etwa ${plural(y.nursingDaysLeft ?? 0, 'Tag', 'Tage')} laut Kalender)`
            : `${y.word} werden nicht mehr gesäugt`
      lines.push({ text: t, source: 'kalender', tone: y.nursingState === 'nein' ? 'good' : 'warn', unchecked: y.nursing!.status !== 'geprueft' && !y.nursing!.own })
    }
    const phases = i.calendar.filter(
      (p) => p.speciesId === speciesId && p.active !== false && inRange(p.from, p.to, i.time) && !NURSING.test(p.label) && !BIRTH.test(p.label),
    )
    for (const p of phases) lines.push({ text: `${p.label} (${p.from.split('-').reverse().join('.')}.–${p.to.split('-').reverse().join('.')}.)`, source: 'kalender', unchecked: p.status !== 'geprueft' && !p.own })
    if (lines.length)
      parts.push({
        key: 'stand',
        title: 'Stand im Jahreslauf',
        summary: [y.nursingState ? `gesäugt: ${y.nursingState}` : '', y.ageMonths != null ? `${y.word} ~${String(y.ageMonths).replace('.', ',')} Monate` : '', ...phases.map((p) => p.label)]
          .filter(Boolean)
          .join(' · '),
        lines,
      })
  }

  // 3. Population
  {
    const p = populationStats(speciesId, i.time, i.sightings, i.includeDemo)
    const lines: OutlookLine[] = []
    if (!p.sightings) lines.push({ text: 'Im laufenden Jagdjahr noch keine Sichtungen eingetragen – dazu kann der Bericht nichts sagen.', source: 'tagebuch', tone: 'dim' })
    else {
      lines.push({ text: `Seit 1. April: ${plural(p.sightings, 'Sichtung', 'Sichtungen')}, zusammen ${p.pieces} Stück; letzte 30 Tage: ${p.recentSightings} (${p.recentPieces} Stück)`, source: 'tagebuch' })
      if (p.byClass.length) lines.push({ text: `Nach Klasse: ${p.byClass.map(([c, n]) => `${c} ${n}`).join(', ')}${p.mixed ? ` · gemischt angesprochen: ${p.mixed}` : ''}`, source: 'tagebuch' })
      if (p.families.length)
        lines.push({
          text: `Familien gesehen: ${p.families.map(([young, n]) => `${n}× mit ${young} ${young === 1 ? 'Jungtier' : 'Jungtieren'}`).join(', ')} – im Schnitt ${String(p.youngPerMother).replace('.', ',')} je Muttertier`,
          source: 'tagebuch',
        })
      if (p.individuals) lines.push({ text: `${plural(p.individuals, 'wiedererkanntes Stück', 'wiedererkannte Stücke')} eingetragen`, source: 'tagebuch' })
      if (p.sightings < 5) lines.push({ text: 'Noch wenige Sichtungen – die Zahlen sind nur ein grober Anhalt.', source: 'tagebuch', tone: 'dim' })
    }
    parts.push({
      key: 'population',
      title: 'Population – deine Sichtungen',
      summary: p.sightings ? `${p.pieces} Stück in ${p.sightings} Sichtungen seit 1.4.${p.youngPerMother != null ? ` · ${String(p.youngPerMother).replace('.', ',')} Jungtiere je Muttertier` : ''}` : 'noch keine Sichtungen im Jagdjahr',
      lines,
    })
  }

  // 4. Worauf achten / Abschuss
  {
    const lines: OutlookLine[] = []
    const states = seasonOverview(i.seasons.filter((s) => s.speciesId === speciesId), i.time, i.names)[0]?.classes ?? []
    const hints = activeShotHints(speciesId, i.time, i.knowledge)
    for (const c of states) lines.push({ text: `${c.label || name}: ${classStateText(c)}`, source: 'tabelle', tone: c.open ? 'good' : 'warn' })
    if (!states.length) lines.push({ text: `Jagdzeit für ${name}: nicht in deiner Tabelle eingetragen.`, source: 'tabelle', tone: 'dim' })
    for (const h of hints) {
      lines.push({ text: `${h.title.replace(/^Abschuss:\s*/i, '')}: ${h.text}`, source: 'wissen', unchecked: h.status !== 'geprueft' && !h.own, tone: 'hint' })
      if (h.addition?.trim()) lines.push({ text: `Ergänzung: ${h.addition.trim()}`, source: 'wissen' })
      // Jagdzeit offen, eigene Regel sagt aber noch warten?
      const open = states.filter((c) => c.open && c.label && h.title.toLowerCase().includes(c.label.toLowerCase()))
      if (WAIT.test(h.title + ' ' + h.text) && open.length)
        lines.push({ text: `Achtung: ${open.map((c) => c.label).join(', ')} haben laut Tabelle Jagdzeit – deine Regel sagt aber noch warten.`, source: 'wissen', tone: 'warn' })
    }
    // Hinweis auf den Elterntierschutz nur, wenn er in der eigenen Tabelle steht (amtliche Vorlage)
    const y = youngState(speciesId, i.time, i.calendar)
    const protect = i.seasons.find((x) => x.speciesId === speciesId && /elterntierschutz/i.test(x.note ?? ''))
    if (protect && y.nursingState && y.nursingState !== 'nein')
      lines.push({ text: `${y.word} werden noch gesäugt – ${protect.note!.split('·')[0].trim()}`, source: 'tabelle', tone: 'warn' })
    parts.push({
      key: 'achten',
      title: 'Worauf achten / Abschuss',
      summary:
        [
          states.length ? `${states.filter((c) => c.open).length} von ${states.length} Klassen frei` : '',
          hints.length ? hints.map((h) => h.title.replace(/^Abschuss:\s*/i, '')).join(' · ') : '',
        ]
          .filter(Boolean)
          .join(' · ') || 'keine Hinweise',
      lines,
    })
  }

  return { speciesId, name, parts }
}

// ---------- Gesamt ----------

export function buildOutlook(i: OutlookInput): Outlook {
  const tb = hourlyTable(i.series)
  return {
    day: dayPart(i),
    weather: weatherPart(i),
    days: outlookDays(i.series, i.time, i.lat, i.lng),
    species: i.speciesIds.map((id) => speciesOutlook(i, id, tb)),
  }
}

// ---------- Klartext für die KI („KI fasst zusammen“) ----------

const TEXT_SOURCE: Record<LineSource, string> = {
  kalender: 'Kalender',
  wissen: 'Jagdwissen',
  tagebuch: 'aus deinen Sichtungen',
  tabelle: 'deine Jagdzeiten-Tabelle',
  wetter: 'Vorhersage',
  rechnung: 'berechnet',
}

/**
 * Bericht als Klartext für die KI. Ungeprüftes fehlt, außer `includeUnverified` (dann „[UNGEPRÜFT]“).
 * Enthält keine Koordinaten – nur Datum, Uhrzeit, Wetter, Zahlen und Texte.
 */
export function outlookToText(o: Outlook, opts: { includeUnverified?: boolean; title?: string } = {}): string {
  const fmtLine = (l: OutlookLine) => (l.unchecked && !opts.includeUnverified ? null : `- ${l.text} (${TEXT_SOURCE[l.source]})${l.unchecked ? ' [UNGEPRÜFT]' : ''}`)
  const block = (title: string, lines: OutlookLine[]) => {
    const body = lines.map(fmtLine).filter((x): x is string => !!x)
    return body.length ? [`## ${title}`, ...body] : []
  }
  const out: string[] = [opts.title ?? 'Zukunftsbericht', '']
  out.push(...block(o.day.title, o.day.lines), '')
  out.push(...block(o.weather.title, o.weather.lines))
  if (o.days.length) {
    out.push('Ausblick 7 Tage (Vorhersage):')
    for (const d of o.days)
      out.push(
        `- ${d.date}: ${d.code != null ? weatherCodeText(d.code) || 'k. A.' : 'k. A.'}, ${d.tMin != null ? Math.round(d.tMin) : '?'} bis ${d.tMax != null ? Math.round(d.tMax) : '?'} °C, ` +
          `Wind ${d.windDir != null ? compass16(d.windDir) : '?'} ${d.wind ?? '?'} km/h${d.gust != null ? ` (Böen ${Math.round(d.gust)})` : ''}, ` +
          `Regen ${d.rain ?? 0} mm, Sonne ${hhmm(d.sunrise)}–${hhmm(d.sunset)}`,
      )
  }
  for (const s of o.species) {
    out.push('', `# ${s.name}`)
    for (const p of s.parts) out.push(...block(p.title, p.lines))
  }
  if (!opts.includeUnverified) out.push('', 'Hinweis: Ungeprüftes Jagdwissen und ungeprüfte Kalender-Angaben sind nicht enthalten.')
  out.push('Jagdzeiten stammen nur aus der eigenen Tabelle des Jägers – maßgeblich ist das Landesjagdrecht.')
  return out.join('\n').replace(/\n{3,}/g, '\n\n')
}
