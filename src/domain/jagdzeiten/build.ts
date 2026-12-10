// Baut aus Bund + Land die vollständige Jagdzeiten-Tabelle eines Bundeslandes – für JEDE Wildart des Katalogs
// (Arten ohne Jagdzeit als Zeile „keine Jagdzeit“). Kennungen „<land>:<wildart>:<klasse>[:2]“, damit erneutes
// Übernehmen (oder ein zweites Gerät) keine Doppelten erzeugt.
import type { Season } from '../knowledge'
import { CATALOG_BY_ID, WILD_CATALOG, type WildArt } from './catalog'
import { BUND, GEPRUEFT_AM, LAND_BY_CODE, LAENDER, type LandDef, type ZRow } from './laender'

export { LAENDER, LAND_BY_CODE, GEPRUEFT_AM }

export const slugLabel = (s: string) =>
  s
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Ersetzt eine Landes-Zeile die Bundes-Zeile? (gleicher Name oder „Name (…)“) */
const replaces = (landLabel: string, baseLabel: string) => landLabel === baseLabel || landLabel.startsWith(`${baseLabel} (`)
const covers = (rows: ZRow[], member: string) => rows.some((r) => replaces(r.label, member))

interface BuiltRow extends ZRow {
  /** Zeile stammt aus der JagdzeitV des Bundes (im Land nicht abweichend geregelt) */
  fromBund?: boolean
  /** Ergänzt: Art ohne genannte Jagdzeit */
  implicit?: boolean
}

function closedNote(land: LandDef, art: WildArt): string {
  if (land.base === 'eigen') return `in ${land.name} keine Jagdzeit genannt – ganzjährig geschont bzw. nicht jagdbar`
  if (art.bund) return 'keine Jagdzeit (weder Bund noch Land) – ganzjährig geschont (§ 22 Abs. 2 BJagdG)'
  return `in ${land.name} keine Jagdzeit genannt – ganzjährig geschont bzw. nicht jagdbar`
}

/** Zeilen einer Wildart in einem Land (Bund + Abweichungen + fehlende Einzelarten als „keine“) */
export function rowsFor(land: LandDef, art: WildArt): BuiltRow[] {
  const base: BuiltRow[] = land.base === 'bund' ? (BUND.arten[art.id] ?? []).map((r) => ({ ...r, fromBund: true })) : []
  const spec = land.arten[art.id]
  let rows: BuiltRow[]
  if (!spec) rows = base
  else if ('nur' in spec) rows = spec.nur
  else {
    rows = []
    const used = new Set<ZRow>()
    for (const b of base) {
      const reps = spec.filter((l) => replaces(l.label, b.label))
      if (!reps.length) {
        rows.push(b)
        continue
      }
      for (const r of reps) if (!used.has(r)) (used.add(r), rows.push(r))
    }
    for (const l of spec) if (!used.has(l)) rows.push(l)
  }
  const note = closedNote(land, art)
  if (art.members) {
    for (const m of art.members) if (!covers(rows, m)) rows.push({ label: m, ranges: [], closed: true, note, implicit: true })
  }
  if (!rows.length) rows = [{ label: art.name, ranges: [], closed: true, note, implicit: true }]
  return rows
}

/** Kurzquelle einer Zeile */
export const landSource = (land: LandDef) => `${land.quelle}, Stand geprüft ${GEPRUEFT_AM}`
const BUND_SOURCE = `JagdzeitV des Bundes (gilt im Land unverändert), Stand geprüft ${GEPRUEFT_AM}`

/**
 * Alle Zeilen eines Landes als Jagdzeiten. `species` = Wildarten-Liste des Kontos: Arten, die dort fehlen,
 * bekommen ihren Namen mit (werden unter „Weitere Arten“ gezeigt).
 */
export function buildLandSeasons(code: string, species: { id: string }[] = []): Season[] {
  const land = LAND_BY_CODE.get(code)
  if (!land) return []
  const own = new Set(species.map((s) => s.id))
  const out: Season[] = []
  for (const art of WILD_CATALOG) {
    const seen = new Map<string, number>()
    for (const row of rowsFor(land, art)) {
      let id = `${land.code}:${art.id}:${slugLabel(row.label)}`
      const n = (seen.get(id) ?? 0) + 1
      seen.set(id, n)
      if (n > 1) id += `-${n}`
      const src = row.fromBund ? BUND_SOURCE : landSource(land)
      const note = row.note ? `${row.note} · Quelle: ${src}` : `Quelle: ${src}`
      const common = { speciesId: art.id, label: row.label, note, ...(own.has(art.id) ? {} : { name: art.name }) }
      if (row.closed || !row.ranges.length) out.push({ ...common, id, from: '01-01', to: '12-31', closed: true })
      else row.ranges.forEach(([from, to], i) => out.push({ ...common, id: i ? `${id}:${i + 1}` : id, from, to }))
    }
  }
  return out
}

/** Stammt die Zeile aus einer Länder-Vorlage (oder der alten Niedersachsen-Vorlage)? */
export const isTemplateSeason = (id: string) => /^(nds|bw|by|be|bb|hb|hh|he|mv|ni|nw|rp|sl|sn|st|sh|th):/.test(id)

/** Vergleich für „Vorlage aktuell?“ – ohne Name (hängt nur an der Wildarten-Liste) und ohne Zeitstempel */
export const sameSeason = (a: Season, b: Season) =>
  a.speciesId === b.speciesId && a.label === b.label && !!a.closed === !!b.closed && a.note === b.note && (a.closed || (a.from === b.from && a.to === b.to))

/** Katalog-Art zu einer Kennung */
export const catalogArt = (id: string) => CATALOG_BY_ID.get(id)
