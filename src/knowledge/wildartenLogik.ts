// Umfrage „Meine Wildarten“ (je Konto) und Übernahme der amtlichen Jagdzeiten des gewählten Bundeslandes.
import { db } from '../db/db'
import { setSetting } from '../db/settings'
import { trashSeasons, trashSpeciesList } from '../db/trash'
import { buildLandSeasons, isTemplateSeason, sameSeason } from '../domain/jagdzeiten/build'
import { CATALOG_BY_ID } from '../domain/jagdzeiten/catalog'
import type { Season } from '../domain/knowledge'
import { SPECIES_PALETTE, type Species } from '../domain/species'

/** Wildarten, die in Einträgen vorkommen: `own` = eigene Einträge, `any` = auch Testdaten */
export async function usedSpecies(): Promise<{ own: Set<string>; any: Set<string> }> {
  const own = new Set<string>()
  const any = new Set<string>()
  const add = (id: string, demo?: boolean) => {
    any.add(id)
    if (!demo) own.add(id)
  }
  for (const s of await db.sightings.toArray()) add(s.speciesId, s.demo)
  for (const h of await db.hunts.toArray()) {
    for (const id of h.targetSpecies ?? []) add(id, h.demo)
    for (const k of h.kills ?? []) add(k.speciesId, h.demo)
  }
  return { own, any }
}

/** Wie oft kommt jede Wildart in eigenen Einträgen vor (Sichtungen, Zielwildart/Erlegung im Tagebuch)? Ohne Testdaten. */
export async function speciesCounts(): Promise<Map<string, number>> {
  const n = new Map<string, number>()
  const add = (id: string) => n.set(id, (n.get(id) ?? 0) + 1)
  for (const s of await db.sightings.toArray()) if (!s.demo) add(s.speciesId)
  for (const h of await db.hunts.toArray()) {
    if (h.demo) continue
    for (const id of new Set([...(h.targetSpecies ?? []), ...(h.kills ?? []).map((k) => k.speciesId)])) add(id)
  }
  return n
}

export interface WahlResult {
  added: number
  trashed: number
  /** Nicht gewählt, aber in Einträgen verwendet – bleibt in der Liste */
  kept: string[]
}

/**
 * Auswahl speichern: gewählte Katalog-Arten in die Wildarten-Liste aufnehmen, nicht gewählte und
 * unbenutzte Arten in „Zuletzt gelöscht“ verschieben (30 Tage wiederherstellbar).
 */
export async function applyWildartenWahl(land: string, selected: string[], now = Date.now()): Promise<WahlResult> {
  const chosen = new Set(selected)
  const list = await db.species.orderBy('order').toArray()
  const have = new Set(list.map((s) => s.id))
  const { any } = await usedSpecies()

  let order = list.reduce((m, s) => Math.max(m, s.order), 0)
  const fresh: Species[] = []
  for (const id of selected) {
    if (have.has(id)) continue
    const art = CATALOG_BY_ID.get(id)
    if (!art) continue
    order += 1
    fresh.push({ id, name: art.name, short: art.short, order, sexAge: art.sexAge ?? [], color: SPECIES_PALETTE[order % SPECIES_PALETTE.length] })
  }
  if (fresh.length) await db.species.bulkAdd(fresh)

  const drop = list.filter((s) => !chosen.has(s.id))
  const kept = drop.filter((s) => any.has(s.id))
  const gone = drop.filter((s) => !any.has(s.id))
  if (gone.length) await trashSpeciesList(gone, now)

  await setSetting('revierLand', land)
  await setSetting('meineWildarten', { at: now, ids: [...selected] })
  return { added: fresh.length, trashed: gone.length, kept: kept.map((s) => s.name) }
}

export interface LandStatus {
  rows: Season[]
  /** Neue oder geänderte Zeilen der Vorlage */
  todo: Season[]
  /** Alte Vorlagen-Zeilen (anderes Land, alte Niedersachsen-Vorlage, geänderte Fassung), die ersetzt werden */
  stale: Season[]
}

/** Vergleicht die eigene Tabelle mit der Vorlage des Landes */
export function landStatus(land: string, existing: Season[], species: { id: string }[]): LandStatus {
  const rows = buildLandSeasons(land, species)
  const byId = new Map(existing.map((s) => [s.id, s]))
  const want = new Map(rows.map((r) => [r.id, r]))
  const todo = rows.filter((r) => {
    const e = byId.get(r.id)
    return !e || !sameSeason(e, r)
  })
  const stale = existing.filter((s) => isTemplateSeason(s.id) && (!want.has(s.id) || !sameSeason(s, want.get(s.id)!)))
  return { rows, todo, stale }
}

/** Vorlage übernehmen: Altes/Geändertes in „Zuletzt gelöscht“, dann die neuen Zeilen eintragen */
export async function importLandSeasons(land: string, now = Date.now()): Promise<{ written: number; trashed: number }> {
  const existing = await db.seasons.toArray()
  const species = await db.species.toArray()
  const names = new Map(species.map((s) => [s.id, s.name]))
  const { todo, stale } = landStatus(land, existing, species)
  if (stale.length) await trashSeasons(stale.map((s) => ({ season: s, speciesName: names.get(s.speciesId) ?? s.name ?? s.speciesId })), now)
  if (todo.length) await db.seasons.bulkPut(todo.map((s) => ({ ...s, updatedAt: now })))
  return { written: todo.length, trashed: stale.length }
}
