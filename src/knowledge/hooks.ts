// Jagdwissen, Jagdkalender und eigene Jagdzeiten aus der Datenbank (mit den Vorschlägen zusammengeführt).
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db } from '../db/db'
import { DEFAULT_CALENDAR, mergeWithDefaults, type CalendarPhase, type KnowledgeEntry, type Season } from '../domain/knowledge'
import { DEFAULT_KNOWLEDGE } from '../domain/knowledgeDefaults'
import { useSpecies } from '../journal/hooks'
import { WILD_CATALOG } from '../domain/jagdzeiten/catalog'

/** Alle Wissensabschnitte (Vorschläge + eigene Änderungen/Abschnitte) */
export function useKnowledge(): KnowledgeEntry[] | undefined {
  const stored = useLiveQuery(() => db.knowledge.toArray(), [])
  return useMemo(() => stored && mergeWithDefaults(DEFAULT_KNOWLEDGE, stored), [stored])
}

/** Jagdkalender (Vorschläge + eigene Änderungen/Phasen), auch ausgeschaltete */
export function useCalendar(): CalendarPhase[] | undefined {
  const stored = useLiveQuery(() => db.calendar.toArray(), [])
  return useMemo(() => stored && mergeWithDefaults(DEFAULT_CALENDAR, stored), [stored])
}

/** Eigene Jagdzeiten */
export function useSeasons(): Season[] | undefined {
  return useLiveQuery(() => db.seasons.toArray(), [])
}

/** Wildart-Kennung → Name (eigene Liste, sonst Name aus dem Katalog aller jagdbaren Arten) */
export function useSpeciesNames(): Map<string, string> {
  const species = useSpecies()
  return useMemo(
    () => new Map<string, string>([...WILD_CATALOG.map((a) => [a.id, a.name] as [string, string]), ...species.map((s) => [s.id, s.name] as [string, string])]),
    [species],
  )
}

/**
 * Wildarten für Wissen/Kalender: `mine` = Meine Wildarten, `alle` = alle jagdbaren Arten (Katalog) + selbst angelegte.
 * Reihenfolge: eigene Liste, dann Katalog.
 */
export function useSpeciesScope(scope: 'mine' | 'alle'): { id: string; name: string }[] {
  const species = useSpecies()
  const mine = useMySpeciesIds()
  return useMemo(() => {
    const names = new Map<string, string>([...WILD_CATALOG.map((a) => [a.id, a.name] as [string, string]), ...species.map((s) => [s.id, s.name] as [string, string])])
    const ids = [...new Set([...species.map((s) => s.id), ...WILD_CATALOG.map((a) => a.id)])]
    return ids.filter((id) => scope === 'alle' || mine.has(id)).map((id) => ({ id, name: names.get(id) ?? id }))
  }, [species, mine, scope])
}

/** Kennungen „Meine Wildarten“: gewählte Arten aus der Auswahl, sonst die Wildarten-Liste */
export function useMySpeciesIds(): Set<string> {
  const species = useSpecies()
  const wahl = useLiveQuery(() => db.settings.get('meineWildarten'), [])
  const ids = (wahl?.value as { ids?: string[] } | null | undefined)?.ids
  return useMemo(() => new Set(ids ?? species.map((s) => s.id)), [ids, species])
}

export const saveKnowledge = (k: KnowledgeEntry) => db.knowledge.put({ ...k, updatedAt: Date.now() })
export const saveCalendarPhase = (p: CalendarPhase) => db.calendar.put({ ...p, updatedAt: Date.now() })
export const saveSeason = (s: Season) => db.seasons.put({ ...s, updatedAt: Date.now() })
