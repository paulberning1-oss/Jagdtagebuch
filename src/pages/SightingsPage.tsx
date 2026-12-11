import { useLiveQuery } from 'dexie-react-hooks'
import { BarChart3, Camera, Crosshair, Flame, List, MapPin, Plus, SlidersHorizontal, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { MapContainer } from 'react-leaflet'
import { confirmTrash, SelectActions, SelectButton, SelectCheck, SelectToolbar, TRASH_HINT, useSelection } from '../components/Selection'
import { Sheet, useToast } from '../components/ui'
import { Overlay } from '../components/Zoomable'
import { db } from '../db/db'
import { trashSightings } from '../db/trash'
import { getSetting, setSetting, useSetting } from '../db/settings'
import type { Sighting } from '../domain/hunt'
import { EMPTY_FILTER, filterSightings, individualText } from '../domain/sightings'
import type { LatLng } from '../lib/geo'
import { fmtDateTime } from '../lib/time'
import { useSpecies, useSpeciesMap } from '../journal/hooks'
import { newSighting } from '../journal/huntActions'
import { SightingEditor } from '../journal/SightingEditor'
import { BaseLayer, BoundaryLayer, FacilityLayer, FlyTo, MapClicks } from '../map/MapLayers'
import { PhotoOverlayLayer } from '../map/PhotoOverlay'
import { FALLBACK_PROVIDER } from '../map/providers'
import { CameraImport } from '../sightings/CameraImport'
import { activeFilterCount, FilterSheet } from '../sightings/FilterSheet'
import { SightingHeatmap, SightingPoints } from '../sightings/SightingLayers'
import { SightingStats } from '../sightings/SightingStats'

type Panel = 'none' | 'filter' | 'list' | 'camera' | 'stats'

export default function SightingsPage() {
  const all = useLiveQuery(() => db.sightings.toArray(), [])
  const hunts = useLiveQuery(() => db.hunts.toArray(), []) ?? []
  const facilities = useLiveQuery(() => db.facilities.toArray(), []) ?? []
  const boundaries = useLiveQuery(() => db.boundaries.toArray(), []) ?? []
  const overlays = useLiveQuery(() => db.overlays.filter((o) => o.visible).toArray(), []) ?? []
  const baseLayer = useSetting('baseLayer')
  const filter = useSetting('sightingFilter') ?? EMPTY_FILTER
  const view = useSetting('sightingView') ?? 'punkte'
  const species = useSpecies()
  const speciesMap = useSpeciesMap()
  const toast = useToast()

  const [initialView, setInitialView] = useState<{ lat: number; lng: number; zoom: number } | null>(null)
  const [zoom, setZoom] = useState(15)
  const [panel, setPanel] = useState<Panel>('none')
  const [adding, setAdding] = useState(false)
  const [edit, setEdit] = useState<{ s: Sighting; isNew: boolean } | null>(null)
  const [fly, setFly] = useState<{ pos: LatLng; zoom?: number; raise?: boolean; n: number } | null>(null)

  useEffect(() => {
    getSetting('mapView').then((v) => setInitialView(v ?? { lat: 51.2, lng: 10.4, zoom: 6 }))
  }, [])

  const filtered = useMemo(() => (all ? filterSightings(all, filter) : []), [all, filter])
  const totalCount = filtered.reduce((a, s) => a + s.count, 0)
  // Fester Bezugspunkt für das Heatmap-Raster (damit Zellen beim Filtern nicht springen)
  const origin = useMemo(() => (all && all.length ? { lat: all[0].lat, lng: all[0].lng } : null), [all])
  const huntsById = useMemo(() => new Map(hunts.map((h) => [h.id, h])), [hunts])

  const onUnavailable = useCallback(() => setSetting('baseLayer', FALLBACK_PROVIDER.id), [])
  const noop = useCallback(() => {}, [])

  const open = (s: Sighting) => {
    setPanel('none')
    setEdit({ s, isNew: false })
  }

  // Mehrfachauswahl in der Liste (Hook muss vor dem „Lade…“-Rücksprung stehen)
  const listSel = useSelection()
  const removeSelected = async () => {
    const ids = [...listSel.sel]
    if (!ids.length || !await confirmTrash(ids.length)) return
    const n = await trashSightings(ids)
    toast(`${n} Sichtung(en) gelöscht – ${TRASH_HINT}`, 'success')
    listSel.stop()
  }

  if (!initialView || !all || baseLayer === undefined) return <div className="flex h-full items-center justify-center text-ink-dim">Lade…</div>

  const editStandPos = (() => {
    if (!edit?.s.huntId) return null
    const h = huntsById.get(edit.s.huntId)
    return h ? { lat: h.lat, lng: h.lng } : null
  })()
  const nFilters = activeFilterCount(filter)
  const resultText = `${filtered.length} Sichtungen · ${totalCount} Stück`

  return (
    <div className="relative h-full">
      <MapContainer center={[initialView.lat, initialView.lng]} zoom={initialView.zoom} maxZoom={21} zoomControl={false} className="h-full w-full">
        <BaseLayer providerId={baseLayer} onUnavailable={onUnavailable} />
        {overlays.map((o) => (
          <PhotoOverlayLayer key={o.id} overlay={o} />
        ))}
        <BoundaryLayer boundaries={boundaries} interactive={false} onSelect={noop} />
        <FacilityLayer facilities={facilities} interactive={false} showLabels zoom={zoom} onSelect={noop} />
        <MapClicks
          onClick={(p) => {
            if (!adding) return
            setAdding(false)
            setEdit({ s: newSighting(null, p, filter.speciesIds[0] ?? 'rehwild'), isNew: true })
          }}
          onZoom={setZoom}
        />
        <FlyTo target={fly} />
        {view === 'heatmap' ? (
          <SightingHeatmap sightings={filtered} zoom={zoom} origin={origin} />
        ) : (
          <SightingPoints sightings={filtered} species={speciesMap} onSelect={(s) => !adding && open(s)} />
        )}
      </MapContainer>

      {/* Kopfzeile: Zusammenfassung + Filter (rechts frei für die Knopfleiste) */}
      {!adding && (
        <div className="pt-safe absolute left-3 right-20 top-3 z-[900]">
          <button className="flex min-h-14 w-full items-center gap-2 rounded-2xl border border-line bg-panel/95 px-4 text-left shadow-xl" onClick={() => setPanel('filter')}>
            <SlidersHorizontal className="shrink-0 text-accent" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{resultText}</span>
              <span className="block truncate text-xs text-ink-dim">{nFilters ? `${nFilters} Filter aktiv` : 'Alle Sichtungen – tippen zum Filtern'}</span>
            </span>
          </button>
        </div>
      )}

      {/* Knopfleiste rechts, von oben nach unten (wie auf der Karte), mit Beschriftung */}
      {!adding && (
        <div className="pt-safe absolute right-3 top-3 z-[900] flex flex-col gap-3">
          <button className="btn-round !h-16 flex-col !gap-0" onClick={() => setPanel('stats')} aria-label="Statistik">
            <BarChart3 className="size-6" />
            <span className="text-[11px] font-bold leading-tight">Statistik</span>
          </button>
          <button className="btn-round !h-16 flex-col !gap-0" onClick={() => setPanel('list')} aria-label="Liste">
            <List className="size-6" />
            <span className="text-[11px] font-bold leading-tight">Liste</span>
          </button>
          <button
            className={`btn-round !h-16 flex-col !gap-0 ${view === 'heatmap' ? '!bg-accent !text-accent-ink' : ''}`}
            onClick={() => setSetting('sightingView', view === 'heatmap' ? 'punkte' : 'heatmap')}
            aria-label={view === 'heatmap' ? 'Punkte zeigen' : 'Heatmap zeigen'}
          >
            {view === 'heatmap' ? <MapPin className="size-6" /> : <Flame className="size-6" />}
            <span className="text-[11px] font-bold leading-tight">{view === 'heatmap' ? 'Punkte' : 'Heatmap'}</span>
          </button>
        </div>
      )}

      {/* Legende Heatmap */}
      {view === 'heatmap' && !adding && panel === 'none' && filtered.length > 0 && (
        <div className="absolute bottom-24 left-3 z-[900] rounded-xl border border-line bg-panel/90 px-3 py-2 text-xs">
          <div className="mb-1 h-2 w-32 rounded" style={{ background: 'linear-gradient(90deg, rgb(255,235,120), rgb(255,160,60), rgb(230,60,40))' }} />
          <div className="flex justify-between text-ink-dim">
            <span>wenig</span>
            <span>viel Wild</span>
          </div>
        </div>
      )}

      {/* Hinweis beim Setzen */}
      {adding && (
        <div className="pt-safe absolute inset-x-0 top-0 z-[1100] p-3">
          <div className="flex items-center gap-3 rounded-2xl border border-accent bg-panel/95 p-3 shadow-xl">
            <Crosshair className="shrink-0 text-accent" />
            <p className="flex-1 text-base font-semibold">Tippe auf die Karte, wo du das Wild gesehen hast</p>
            <button className="btn-round !size-12" onClick={() => setAdding(false)} aria-label="Abbrechen">
              <X />
            </button>
          </div>
        </div>
      )}

      {/* Knöpfe unten */}
      {!adding && panel === 'none' && (
        <div className="absolute inset-x-3 bottom-4 z-[900] grid grid-cols-2 gap-2">
          <button className="btn btn-primary shadow-xl" onClick={() => setAdding(true)}>
            <Plus /> Sichtung
          </button>
          <button className="btn shadow-xl" onClick={() => setPanel('camera')}>
            <Camera /> Wildkamera
          </button>
        </div>
      )}

      {panel === 'stats' && (
        <Overlay title="Statistik: Wann ist das Wild unterwegs?" onClose={() => setPanel('none')}>
          <SightingStats sightings={filtered} species={species} filterHint={nFilters ? `${nFilters} Filter aktiv` : null} />
        </Overlay>
      )}

      {panel === 'filter' && (
        <FilterSheet filter={filter} species={species} onChange={(f) => setSetting('sightingFilter', f)} onClose={() => setPanel('none')} resultText={resultText} />
      )}

      {panel === 'list' && (
        <Sheet
          title={listSel.selecting ? `${listSel.sel.size} ausgewählt` : resultText}
          onClose={() => {
            listSel.stop()
            setPanel('none')
          }}
          footer={listSel.selecting ? <SelectActions s={listSel} onDelete={removeSelected} /> : undefined}
        >
          {!filtered.length && <p className="text-ink-dim">Keine Sichtungen für diesen Filter.</p>}
          {filtered.length > 0 && !listSel.selecting && (
            <div className="mb-3 flex justify-end">
              <SelectButton s={listSel} />
            </div>
          )}
          {listSel.selecting && (
            <SelectToolbar s={listSel} allKeys={filtered.map((s) => s.id)} demoKeys={filtered.filter((s) => s.demo).map((s) => s.id)} />
          )}
          <div className="grid gap-2">
            {[...filtered]
              .sort((a, b) => b.time - a.time)
              .slice(0, listSel.selecting ? 2000 : 300)
              .map((s) => (
                <button
                  key={s.id}
                  className={`btn !justify-start text-left ${listSel.sel.has(s.id) ? '!border-accent' : ''}`}
                  aria-pressed={listSel.selecting ? listSel.sel.has(s.id) : undefined}
                  onClick={() => {
                    if (listSel.selecting) return listSel.toggle(s.id)
                    setFly({ pos: { lat: s.lat, lng: s.lng }, zoom: 17, raise: true, n: Date.now() })
                    open(s)
                  }}
                >
                  {listSel.selecting && <SelectCheck on={listSel.sel.has(s.id)} />}
                  <span className="flex-1">
                    <span className="block">
                      {s.count}× {speciesMap.get(s.speciesId)?.name ?? s.speciesId}
                      {s.sexAge.length ? ` (${s.sexAge.join(', ')})` : ''}
                      {s.recognition ? ` · ${individualText(s)}` : ''}
                      {s.demo && <span className="ml-2 text-xs font-normal text-ink-dim">Beispiel</span>}
                    </span>
                    <span className="block text-sm font-normal text-ink-dim">
                      {fmtDateTime(new Date(s.time))} ·{' '}
                      {s.source === 'wildkamera' ? 'Wildkamera' : s.source === 'mitjaeger' ? 'Mitjäger' : s.huntId ? `Ansitz ${huntsById.get(s.huntId)?.standName ?? ''}` : 'eigener Anblick'}
                    </span>
                  </span>
                </button>
              ))}
          </div>
        </Sheet>
      )}

      {panel === 'camera' && <CameraImport onClose={() => setPanel('none')} />}

      {edit && (
        <SightingEditor
          key={edit.s.id}
          initial={edit.s}
          isNew={edit.isNew}
          standPos={editStandPos}
          onClose={(saved) => {
            if (saved && edit.isNew) toast('Sichtung gespeichert – Wetter wird ergänzt', 'success')
            setEdit(null)
          }}
        />
      )}
    </div>
  )
}
