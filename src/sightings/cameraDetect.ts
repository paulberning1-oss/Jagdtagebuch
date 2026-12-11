// Wildkamera: Wild automatisch erkennen (Aufgabe „wildkamera“ der KI-Funktion) – reine Logik, getestet.
// Regeln (Wunsch des Nutzers 11.12.2026): nicht erkannt / leer → ausgelassen; Mensch → nie übernehmen (Foto wird nicht gespeichert);
// unsicher → vorausgefüllt, aber „bitte prüfen“. Zeit: EXIF hat Vorrang, sonst aus der Info-Leiste (SPYPOINT u. a.) – mit Hinweis.
import type { KameraBild } from '../../supabase/functions/ki/schemas'
import { allClasses } from '../domain/speciesClasses'
import type { Species } from '../domain/species'
import { fromBerlinLocal } from '../lib/time'

/** Bilder je KI-Anfrage (Grenze der KI-Funktion: 6) – ein Paket zählt als eine Anfrage im Tageslimit */
export const DETECT_BATCH = 6

export type AiStatus = 'ok' | 'unsicher' | 'kein' | 'mensch'
export interface AiTag {
  status: AiStatus
  text: string
  /** Zeit wurde aus der Bildleiste gelesen (bitte prüfen) */
  timeFromBar?: boolean
}

export interface DetectItem {
  time: Date | null
  exif: boolean
  speciesId: string | null
  count: number
  sexAge: string[]
  skip: boolean
  ai?: AiTag
}

/** Text zur Anfrage: Wildarten-Liste mit Kennungen und Klassen + Zahl der Bilder */
export function detectRequestText(species: Species[], n: number): string {
  const lines = species.map((s) => {
    const cls = allClasses(s)
    return `- ${s.id}: ${s.name}${cls.length ? ` – Klassen: ${cls.join(', ')}` : ''}`
  })
  return [
    'Wildarten im Revier (Kennung: Name – Klassen):',
    ...lines,
    '',
    `Es folgen ${n} Wildkamera-Bild${n === 1 ? '' : 'er'} (Bild 1${n > 1 ? ` bis Bild ${n}` : ''}, in dieser Reihenfolge). Werte jedes Bild einzeln aus.`,
  ].join('\n')
}

/** Zeit aus der Leiste („JJJJ-MM-TTTHH:MM“) – nur, wenn gültig, nicht in der Zukunft und nicht älter als 5 Jahre */
export function barTime(zeit: string, now = Date.now()): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(zeit.trim())
  if (!m) return null
  const [, y, mo, d, h, mi] = m.map(Number)
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null
  const t = fromBerlinLocal(zeit.trim())
  const ms = t.getTime()
  // Kalendertag muss existieren (kein 31.02.)
  if (Number.isNaN(ms) || new Date(Date.UTC(y, mo - 1, d)).getUTCDate() !== d) return null
  if (ms > now + 10 * 60000 || ms < now - 5 * 365 * 86400000) return null
  return t
}

const SICHER_TEXT = { hoch: 'sicher', mittel: 'wahrscheinlich', niedrig: 'unsicher – bitte prüfen' } as const

/** Ergebnis der KI auf ein Bild anwenden (unverändert, wenn es keine Antwort zu diesem Bild gibt) */
export function applyDetection<T extends DetectItem>(item: T, r: KameraBild | undefined, species: Species[], now = Date.now()): T {
  if (!r) return { ...item, ai: { status: 'unsicher', text: 'Keine Antwort der KI zu diesem Bild – bitte selbst zuordnen' } }
  // Zeit: EXIF bzw. schon eingetragene Zeit hat Vorrang
  const t = !item.time ? barTime(r.zeit, now) : null
  const withTime = t ? { time: t, exif: false } : {}
  const timeFromBar = !!t

  if (r.mensch)
    return { ...item, ...withTime, skip: true, speciesId: null, sexAge: [], ai: { status: 'mensch', text: 'Mensch oder Fahrzeug auf dem Bild – wird nicht übernommen', timeFromBar } }
  const sp = species.find((s) => s.id === r.wildart)
  if (!r.wild || !sp)
    return {
      ...item,
      ...withTime,
      skip: true,
      ai: { status: 'kein', text: r.wild ? 'KI: Wild, aber Art nicht erkannt – ausgelassen' : 'KI: kein Wild erkannt – ausgelassen', timeFromBar },
    }
  const allowed = new Set(allClasses(sp))
  const sexAge = [...new Set(r.klassen.filter((k) => allowed.has(k)))]
  const count = Math.max(1, r.anzahl)
  return {
    ...item,
    ...withTime,
    skip: false,
    speciesId: sp.id,
    count,
    sexAge,
    ai: {
      status: r.sicherheit === 'niedrig' ? 'unsicher' : 'ok',
      text: `KI: ${sp.name} · ${count}${sexAge.length ? ` · ${sexAge.join(', ')}` : ''} – ${SICHER_TEXT[r.sicherheit]}${r.hinweis ? ` (${r.hinweis})` : ''}`,
      timeFromBar,
    },
  }
}

/** Antwort eines Pakets den Bildern zuordnen (Nummer „bild“, sonst Reihenfolge) */
export function matchResults(n: number, results: KameraBild[]): (KameraBild | undefined)[] {
  const byNr = new Map(results.filter((r) => r.bild >= 1 && r.bild <= n).map((r) => [r.bild, r]))
  if (byNr.size) return Array.from({ length: n }, (_, i) => byNr.get(i + 1))
  return Array.from({ length: n }, (_, i) => results[i])
}

/** Notiz für die gespeicherte Sichtung */
export function aiNote(tags: (AiTag | undefined)[]): string {
  const t = tags.filter((x): x is AiTag => !!x && (x.status === 'ok' || x.status === 'unsicher'))
  if (!t.length) return ''
  return `Wildart von KI erkannt (${t.some((x) => x.status === 'unsicher') ? 'unsicher' : 'sicher'})${t.some((x) => x.timeFromBar) ? ', Zeit aus der Bildleiste' : ''}`
}
