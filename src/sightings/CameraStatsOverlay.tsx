// Statistik einer Wildkamera, geöffnet aus dem Dialog der Kamera auf der Revierkarte.
// Zeigt alle Sichtungen (ohne den Filter der Seite „Sichtungen“), die Kamera ist vorausgewählt.
import { useLiveQuery } from 'dexie-react-hooks'
import { Overlay } from '../components/Zoomable'
import { db } from '../db/db'
import { useSpecies } from '../journal/hooks'
import { SightingStats } from './SightingStats'

export function CameraStatsOverlay({ cameraId, name, onClose }: { cameraId: string; name: string; onClose: () => void }) {
  const sightings = useLiveQuery(() => db.sightings.toArray(), [])
  const cameras = useLiveQuery(() => db.facilities.filter((f) => f.type === 'wildkamera').toArray(), [])
  const species = useSpecies()
  return (
    <Overlay title={`Statistik: ${name || 'Wildkamera'}`} onClose={onClose}>
      {sightings && cameras ? (
        <SightingStats sightings={sightings} species={species} filterHint={null} cameras={cameras} initialScope={cameraId} />
      ) : (
        <p className="text-ink-dim">Lade …</p>
      )}
    </Overlay>
  )
}
