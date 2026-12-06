// Solunarzeiten: Zeiten, zu denen Wild nach der Solunar-Theorie (J. A. Knight) besonders rege sein soll.
//   Hauptzeiten (je ca. 2 h): Mond im Süden (oberer Durchgang) und Mond „unter den Füßen“ (unterer Durchgang)
//   Nebenzeiten (je ca. 1 h): Mondaufgang und Monduntergang
// Die Wirkung ist unter Jägern umstritten → im Wochenplan nur mit kleinem Gewicht (Vorschlag, bitte prüfen).
//
// Berechnung über die Mondhöhe (SunCalc) in 5-Minuten-Schritten: Nulldurchgänge = Auf-/Untergang,
// Höchst-/Tiefststand = Durchgänge. Das ist robust gegenüber Tagesgrenzen und Zeitzonen.
import SunCalc from 'suncalc'

export type SolunarKind = 'major' | 'minor'

export interface SolunarPeriod {
  kind: SolunarKind
  /** Mitte des Zeitraums (ms) */
  center: number
  start: number
  end: number
  label: string
}

const STEP = 5 * 60000

export function solunarPeriods(from: number, to: number, lat: number, lng: number): SolunarPeriod[] {
  const out: SolunarPeriod[] = []
  const t0 = from - 3 * 3600000
  const t1 = to + 3 * 3600000
  const alt = (t: number) => SunCalc.getMoonPosition(new Date(t), lat, lng).altitude
  let prev2 = alt(t0 - STEP)
  let prev = alt(t0)
  for (let t = t0 + STEP; t <= t1; t += STEP) {
    const cur = alt(t)
    const tp = t - STEP
    // Auf-/Untergang: Vorzeichenwechsel der Höhe (genauer Zeitpunkt linear zwischen den Stützstellen)
    if (prev <= 0 && cur > 0) {
      const tc = tp + (STEP * -prev) / (cur - prev)
      out.push({ kind: 'minor', center: tc, start: tc - 30 * 60000, end: tc + 30 * 60000, label: 'Mondaufgang' })
    } else if (prev > 0 && cur <= 0) {
      const tc = tp + (STEP * prev) / (prev - cur)
      out.push({ kind: 'minor', center: tc, start: tc - 30 * 60000, end: tc + 30 * 60000, label: 'Monduntergang' })
    }
    // Höchst-/Tiefststand
    if (prev > prev2 && prev >= cur) out.push({ kind: 'major', center: tp, start: tp - 60 * 60000, end: tp + 60 * 60000, label: 'Mond im Süden' })
    if (prev < prev2 && prev <= cur) out.push({ kind: 'major', center: tp, start: tp - 60 * 60000, end: tp + 60 * 60000, label: 'Mond unter den Füßen' })
    prev2 = prev
    prev = cur
  }
  return out.filter((p) => p.end >= from && p.start <= to).sort((a, b) => a.center - b.center)
}

/** Welche Solunarzeit fällt auf den Zeitpunkt? Hauptzeit vor Nebenzeit. */
export function solunarAt(periods: SolunarPeriod[], t: number): SolunarPeriod | null {
  const hits = periods.filter((p) => t >= p.start && t <= p.end)
  return hits.find((p) => p.kind === 'major') ?? hits[0] ?? null
}
