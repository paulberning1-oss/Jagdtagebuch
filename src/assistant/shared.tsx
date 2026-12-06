// Gemeinsame Bausteine für Assistent und Wochenplan.
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { Chip } from '../components/ui'
import { db, type Facility } from '../db/db'
import { setSetting, useSetting } from '../db/settings'
import { typeInfo } from '../domain/facilityTypes'
import { useSpecies } from '../journal/hooks'
import { fromPos, type LatLng } from '../lib/geo'

export function useStands(): Facility[] | undefined {
  return useLiveQuery(async () => (await db.facilities.toArray()).filter((f) => typeInfo(f.type).isStand && f.geometry.type === 'Point'), [])
}

/** Zielwildart – Auswahl als wischbare Zeile (gilt für Assistent und Wochenplan) */
export function SpeciesPicker() {
  const species = useSpecies()
  const value = useSetting('assistantSpecies') ?? 'rehwild'
  return (
    <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 whitespace-nowrap [&>*]:shrink-0">
      <Chip active={value === 'alle'} onClick={() => setSetting('assistantSpecies', 'alle')}>
        Alle
      </Chip>
      {species.map((s) => (
        <Chip key={s.id} active={value === s.id} onClick={() => setSetting('assistantSpecies', s.id)}>
          {s.name}
        </Chip>
      ))}
    </div>
  )
}

export function useTarget() {
  const species = useSpecies()
  const value = useSetting('assistantSpecies') ?? 'rehwild'
  const speciesId = value === 'alle' ? null : value
  return { speciesId, speciesName: species.find((s) => s.id === speciesId)?.name ?? 'Wild' }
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
