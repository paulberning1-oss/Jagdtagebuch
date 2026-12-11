// Gemeinsame Bausteine für Assistent und Wochenplan.
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { Chip } from '../components/ui'
import { db, type Facility } from '../db/db'
import { getSetting, setSetting, useSetting } from '../db/settings'
import { targetIdsFrom } from '../domain/assistant'
import { typeInfo } from '../domain/facilityTypes'
import { useSpecies } from '../journal/hooks'
import { HUNT_WEATHER_VARS } from '../domain/environment'
import { fromPos, type LatLng } from '../lib/geo'
import { toBerlinDate } from '../lib/time'
import { fetchHourlyWithSource, type HourlySeries } from '../services/openMeteo'

export function useStands(): Facility[] | undefined {
  return useLiveQuery(async () => (await db.facilities.toArray()).filter((f) => typeInfo(f.type).isStand && f.geometry.type === 'Point'), [])
}

/** Gewählte Zielwildarten ([] = alle), nur Arten aus der eigenen Liste */
function useSelectedIds(): string[] {
  const species = useSpecies()
  const ids = useSetting('assistantSpeciesIds')
  const old = useSetting('assistantSpecies')
  return useMemo(() => {
    const known = new Set(species.map((s) => s.id))
    return targetIdsFrom(ids, old ?? 'rehwild').filter((id) => known.has(id))
  }, [ids, old, species])
}

// Änderungen nacheinander aus dem gespeicherten Stand rechnen (schnelles Tippen darf keine Auswahl verlieren)
let pending: Promise<unknown> = Promise.resolve()
function changeTargets(f: (cur: string[]) => string[]) {
  pending = pending.then(async () => {
    const cur = targetIdsFrom(await getSetting('assistantSpeciesIds'), await getSetting('assistantSpecies'))
    await setSetting('assistantSpeciesIds', f(cur))
  })
  return pending
}

/** Zielwildarten – Mehrfachauswahl als wischbare Zeile (gilt für Assistent und Wochenplan).
 *  Antippen schaltet eine Art ein/aus; „Alle“ hebt die Auswahl auf. */
export function SpeciesPicker() {
  const species = useSpecies()
  const ids = useSelectedIds()
  const toggle = (id: string) => changeTargets((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))
  return (
    <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 whitespace-nowrap [&>*]:shrink-0" role="group" aria-label="Zielwildarten (mehrere möglich)">
      <Chip active={!ids.length} onClick={() => changeTargets(() => [])}>
        Alle
      </Chip>
      {species.map((s) => (
        <Chip key={s.id} active={ids.includes(s.id)} onClick={() => toggle(s.id)}>
          {s.name}
        </Chip>
      ))}
    </div>
  )
}

const joinNames = (n: string[]) => (n.length <= 1 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} und ${n[n.length - 1]}`)

/** Zielwildarten: `speciesIds` ([] = alle), `speciesId` nur bei genau einer Art, `speciesName` = Namen verbunden */
export function useTarget() {
  const species = useSpecies()
  const speciesIds = useSelectedIds()
  const names = useMemo(() => new Map(species.map((s) => [s.id, s.name])), [species])
  const speciesId = speciesIds.length === 1 ? speciesIds[0] : null
  const speciesName = speciesIds.length ? joinNames(speciesIds.map((id) => names.get(id) ?? id)) : 'Wild'
  return { speciesIds, speciesId, speciesName, names }
}

export const scoreColor = (s: number) => (s >= 70 ? 'bg-good text-bg' : s >= 45 ? 'bg-hint text-bg' : 'bg-warn text-bg')

const round3 = (x: number) => Math.round(x * 1000) / 1000

/** Mittelpunkt der (eigenen) Sitze – dafür wird das Wetter abgefragt */
export function useStandCenter(stands: Facility[] | undefined): LatLng | null {
  return useMemo<LatLng | null>(() => {
    if (!stands?.length) return null
    const own = stands.filter((s) => !s.demo)
    const list = (own.length ? own : stands).map((s) => fromPos((s.geometry as { coordinates: number[] }).coordinates))
    return { lat: round3(list.reduce((a, p) => a + p.lat, 0) / list.length), lng: round3(list.reduce((a, p) => a + p.lng, 0) / list.length) }
  }, [stands])
}

// ---------- Wettervorhersage (Wochenplan und Zukunftsbericht) ----------

export type Forecast = { status: 'loading' } | { status: 'ok'; series: HourlySeries; at: number } | { status: 'error'; message: string }
const forecastCache = new Map<string, { series: HourlySeries; at: number }>()

/**
 * Stundenwerte von `fromDay` bis `toDay` Tage ab `base` (Standard: jetzt), 30 Minuten zwischengespeichert.
 * `reload` > 0 lädt neu.
 */
export function useForecast(center: LatLng | null, fromDay: number, toDay: number, reload = 0, base?: number): Forecast {
  const [state, setState] = useState<Forecast>({ status: 'loading' })
  const baseDay = toBerlinDate(new Date(base ?? Date.now()))
  useEffect(() => {
    if (!center) return
    const ref = base ?? Date.now()
    const from = toBerlinDate(new Date(ref + fromDay * 86400000))
    const to = toBerlinDate(new Date(ref + toDay * 86400000))
    const key = `${center.lat.toFixed(3)},${center.lng.toFixed(3)},${from},${to}`
    const hit = forecastCache.get(key)
    if (hit && Date.now() - hit.at < 30 * 60000 && reload === 0) return setState({ status: 'ok', ...hit })
    let cancelled = false
    setState({ status: 'loading' })
    fetchHourlyWithSource(center.lat, center.lng, from, to, HUNT_WEATHER_VARS)
      .then(({ series }) => {
        const v = { series, at: Date.now() }
        forecastCache.set(key, v)
        if (!cancelled) setState({ status: 'ok', ...v })
      })
      .catch((e) => !cancelled && setState({ status: 'error', message: (e as Error).message }))
    return () => {
      cancelled = true
    }
  }, [center?.lat, center?.lng, fromDay, toDay, reload, baseDay]) // eslint-disable-line react-hooks/exhaustive-deps
  return state
}
