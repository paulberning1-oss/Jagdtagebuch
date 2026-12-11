// Windlage: Stärke, Böen und ob der Wind gleichmäßig aus einer Richtung kommt.
// Wunsch des Nutzers (11.12.2026): Wind, der ständig die Richtung wechselt, ist ein klarer Minuspunkt;
// starke oder sehr ungleichmäßige Böen ebenso. Perfekt = gleichmäßiger, mäßiger Wind aus einer Richtung
// (nicht zu stark, aber auch nicht Windstille). Gemeinsam für Regelwerk (rules.ts) und Wochenplan (weekPlan.ts).
import { angleDiff, compass16, normDeg } from '../lib/geo'
import { CALM_WIND_KMH } from './scent'

/** Mittlere Richtung (Kreismittel); null, wenn sich die Richtungen aufheben */
function meanDir(degs: number[]): number | null {
  let x = 0
  let y = 0
  for (const d of degs) {
    x += Math.cos((d * Math.PI) / 180)
    y += Math.sin((d * Math.PI) / 180)
  }
  if (Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9) return null
  return normDeg((Math.atan2(y, x) * 180) / Math.PI)
}

/** Wind dreht „etwas“ bzw. „stark“ (größte Abweichung der Stundenwerte von der mittleren Richtung) */
export const WIND_TURN_SOME = 25
export const WIND_TURN_STRONG = 45
/** Starke Böen bzw. böig = Böen deutlich über dem Mittelwind */
export const GUSTS_STRONG = 40
export const GUSTY_MIN = 25
export const GUSTY_SPREAD = 15
/** Gleichmäßiger, mäßiger Wind */
export const STEADY_MIN = 5
export const STEADY_MAX = 20

export interface WindTurn {
  /** größte Abweichung von der mittleren Richtung in Grad */
  change: number
  /** erste und letzte Richtung (woher) */
  from: number
  to: number
}

/**
 * Wie stark dreht der Wind? Aus mehreren Stundenwerten (Richtung + Stärke).
 * Stunden mit kaum Wind (< 4 km/h) zählen nicht – da ist die Richtung ohnehin unbestimmt.
 */
export function windTurn(dirs: (number | null)[], speeds: (number | null)[]): WindTurn | null {
  const use = dirs
    .map((d, i) => ({ d, s: speeds[i] }))
    .filter((x): x is { d: number; s: number | null } => x.d != null && (x.s == null || x.s >= CALM_WIND_KMH))
    .map((x) => x.d)
  if (use.length < 2) return null
  const mean = meanDir(use)
  if (mean == null) return { change: 180, from: use[0], to: use[use.length - 1] }
  return { change: Math.round(Math.max(...use.map((d) => angleDiff(d, mean)))), from: use[0], to: use[use.length - 1] }
}

export interface WindLageInput {
  /** Mittelwind km/h */
  speed: number | null
  /** stärkste Böe km/h */
  gusts: number | null
  /** größte Richtungsabweichung in Grad (null = unbekannt, z. B. Wind von Hand) */
  change: number | null
  from?: number | null
  to?: number | null
}

export interface WindLagePoint {
  points: number
  text: string
}

/** Bewertung der Windlage (ohne Windstille – die bewertet die Regel „Wind & Witterung“) */
export function judgeWindLage({ speed, gusts, change, from, to }: WindLageInput): WindLagePoint[] {
  const out: WindLagePoint[] = []
  const s = speed ?? null
  const g = gusts ?? null
  const turnText = from != null && to != null && compass16(from) !== compass16(to) ? ` (von ${compass16(from)} auf ${compass16(to)})` : ''

  // Wind dreht
  if (change != null && change >= WIND_TURN_STRONG)
    out.push({ points: -12, text: `Wind dreht stark${turnText}, um bis zu ${change}° – Witterung zieht mal hierhin, mal dorthin. Klarer Minuspunkt.` })
  else if (change != null && change >= WIND_TURN_SOME)
    out.push({ points: -5, text: `Wind dreht etwas${turnText}, um bis zu ${change}° – auf die Witterung achten.` })

  // Böen und Stärke
  if (g != null && g >= GUSTS_STRONG) out.push({ points: -12, text: `Starke Böen bis ${Math.round(g)} km/h – Wild ist unruhig, Wind wechselt ständig.` })
  else if (s != null && s >= 30) out.push({ points: -8, text: `Kräftiger Wind (${Math.round(s)} km/h) – Wild ist unruhig und hört schlecht.` })
  else if (g != null && g >= GUSTY_MIN && g - (s ?? 0) >= GUSTY_SPREAD)
    out.push({ points: -6, text: `Böiger, unruhiger Wind (Mittel ${Math.round(s ?? 0)}, Böen bis ${Math.round(g)} km/h) – die Witterung wird verwirbelt.` })

  // Perfekt: gleichmäßig, mäßig, aus einer Richtung
  if (
    !out.length &&
    s != null &&
    s >= STEADY_MIN &&
    s <= STEADY_MAX &&
    (g == null || (g < 30 && g - s < GUSTY_SPREAD)) &&
    (change == null || change < WIND_TURN_SOME)
  )
    out.push({
      points: 8,
      text: `Gleichmäßiger, mäßiger Wind (${Math.round(s)} km/h${g != null ? `, Böen bis ${Math.round(g)}` : ''})${change != null ? ' aus einer Richtung' : ''} – Witterung zieht berechenbar. Perfekt.`,
    })

  // Nie mehr als −20 nur aus der Windlage
  const sum = out.reduce((a, b) => a + b.points, 0)
  if (sum < -20) {
    const f = -20 / sum
    return out.map((p) => ({ ...p, points: Math.round(p.points * f) }))
  }
  return out
}
