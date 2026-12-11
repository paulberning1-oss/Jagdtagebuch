// Statistik der Sichtungen (Seite „Sichtungen“ → Knopf „Statistik“): Diagramm Uhrzeit (0–24 Uhr) × Monat,
// je Sichtung ein Punkt in der Farbe der Wildart. Legende antippen → nur diese Wildart, Durchschnittswerte je Monat
// (Striche), aktivste Monate, beste 2 Stunden, Abstand zu Sonnenauf-/-untergang und Monats-Tabelle.
// Auswahlreihe oben: alle Sichtungen / alle Wildkameras / eine Kamera (Wildkamera-Statistik, auch von der Kamera auf der Karte).
import { useMemo, useState } from 'react'
import type { Facility } from '../db/db'
import type { Sighting } from '../domain/hunt'
import { MONTH_SHORT } from '../domain/sightings'
import { cameraCounts, hm, isCameraSighting, MAIN_PERIODS, scopeSightings, speciesStats, statPoints, sunCurve, sunOffsetText, type CameraScope, type MainPeriod, type SpeciesStats, type StatPoint, type TimeWindow } from '../domain/sightingStats'
import { speciesColor, type Species } from '../domain/species'
import { fmtDateTime } from '../lib/time'

const UNKNOWN = '__nicht_erkannt'
const UNKNOWN_COLOR = '#9e9e9e'
const SOURCE: Record<Sighting['source'], string> = { eigen: 'eigene Sichtung', wildkamera: 'Wildkamera', mitjaeger: 'Mitjäger' }

// Diagramm-Maße (viewBox)
const W = 360
const H = 330
const L = 34
const R = 30
const T = 8
const B = 22
const PW = W - L - R
const PH = H - T - B
const xOf = (x: number) => L + (x / 12) * PW
const yOf = (h: number) => T + ((24 - h) / 24) * PH

const windowText = (w: TimeWindow) => `${hm(w.from)}–${hm(w.to)} Uhr`

export function SightingStats({
  sightings: all,
  species,
  filterHint,
  cameras = [],
  initialScope = 'alle',
}: {
  sightings: Sighting[]
  species: Species[]
  /** z. B. „2 Filter aktiv“ – die Statistik zeigt dasselbe wie Karte und Liste */
  filterHint: string | null
  /** Wildkameras des Reviers (Auswahlreihe oben) */
  cameras?: Facility[]
  /** 'alle', 'kameras' oder Kennung einer Kamera */
  initialScope?: CameraScope
}) {
  const [scope, setScope] = useState<CameraScope>(initialScope)
  const sightings = useMemo(() => scopeSightings(all, scope), [all, scope])
  const camRows = useMemo(() => cameraCounts(all, cameras), [all, cameras])
  const camTotal = useMemo(() => all.filter(isCameraSighting).length, [all])
  const camName = camRows.find((c) => c.id === scope)?.name
  const byId = useMemo(() => new Map(species.map((s) => [s.id, s])), [species])
  const keyOf = (speciesId: string) => (byId.has(speciesId) ? speciesId : UNKNOWN)
  const points = useMemo(() => statPoints(sightings), [sightings])
  const [sel, setSel] = useState<string | null>(null)
  const [tapped, setTapped] = useState<StatPoint | null>(null)

  // Legende: Wildarten mit Sichtungen, in der Reihenfolge der Wildarten-Liste; „Nicht erkannt“ zuletzt
  const legend = useMemo(() => {
    const n = new Map<string, number>()
    for (const p of points) n.set(keyOf(p.speciesId), (n.get(keyOf(p.speciesId)) ?? 0) + 1)
    const rows = species.filter((s) => n.has(s.id)).map((s) => ({ key: s.id, name: s.name, color: speciesColor(s), n: n.get(s.id)! }))
    if (n.has(UNKNOWN)) rows.push({ key: UNKNOWN, name: 'Nicht erkannt', color: UNKNOWN_COLOR, n: n.get(UNKNOWN)! })
    return rows
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, species])
  const selected = sel && legend.some((l) => l.key === sel) ? sel : null

  // Sonnenauf-/-untergang über das Jahr am Mittelpunkt der Sichtungen
  const curve = useMemo(() => {
    if (!sightings.length) return []
    const lat = sightings.reduce((a, s) => a + s.lat, 0) / sightings.length
    const lng = sightings.reduce((a, s) => a + s.lng, 0) / sightings.length
    return sunCurve(lat, lng, new Date().getFullYear())
  }, [sightings])

  const stats = useMemo(() => {
    if (!selected) return null
    const ids = selected === UNKNOWN ? new Set(sightings.filter((s) => !byId.has(s.speciesId)).map((s) => s.speciesId)) : null
    const list = ids ? sightings.map((s) => (ids.has(s.speciesId) ? { ...s, speciesId: UNKNOWN } : s)) : sightings
    return speciesStats(list, selected)
  }, [selected, sightings, byId])
  const overview = useMemo(
    () => (selected ? [] : legend.filter((l) => l.key !== UNKNOWN).map((l) => ({ l, st: speciesStats(sightings, l.key) }))),
    [selected, legend, sightings],
  )

  // Auswahl Alle / Wildkameras / einzelne Kamera (nur, wenn es Kameras oder Kamera-Sichtungen gibt)
  const scopeRow =
    cameras.length || camTotal ? (
      <div className="mb-3 rounded-2xl border border-line bg-panel p-2">
        <p className="mb-1.5 px-1 text-xs font-bold tracking-wide text-ink-dim uppercase">Welche Sichtungen?</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Sichtungen oder Wildkamera wählen">
          <LegendChip active={scope === 'alle'} onClick={() => setScope('alle')} label={`Alle Sichtungen (${all.length})`} />
          <LegendChip active={scope === 'kameras'} onClick={() => setScope('kameras')} label={`Alle Wildkameras (${camTotal})`} />
          {camRows.map((c) => (
            <LegendChip key={c.id} active={scope === c.id} onClick={() => setScope(c.id)} label={`${c.name} (${c.n})`} muted={!c.n} />
          ))}
        </div>
      </div>
    ) : null

  if (!sightings.length)
    return (
      <div className="mx-auto max-w-2xl">
        {scopeRow}
        <p className="text-ink-dim">
          {scope === 'alle' ? (
            <>
              Noch keine Sichtungen{filterHint ? ' für diesen Filter' : ''}. Trage Sichtungen ein oder importiere Wildkamera-Bilder – dann zeigt die Statistik, zu
              welcher Uhrzeit und in welchem Monat das Wild unterwegs ist.
            </>
          ) : (
            <>
              Noch keine Wildkamera-Bilder{camName ? ` von „${camName}“` : ''}{filterHint ? ' für diesen Filter' : ''}. Bilder übernimmst du unter Sichtungen →
              Wildkamera.
            </>
          )}
        </p>
      </div>
    )

  const colorOf = (p: StatPoint) => (keyOf(p.speciesId) === UNKNOWN ? UNKNOWN_COLOR : speciesColor(byId.get(p.speciesId)))
  const dim = (p: StatPoint) => selected != null && keyOf(p.speciesId) !== selected
  const ordered = [...points].sort((a, b) => Number(!dim(a)) - Number(!dim(b)))
  const selColor = legend.find((l) => l.key === selected)?.color ?? UNKNOWN_COLOR
  const bestMonths = new Set(stats?.bestMonths ?? [])
  const path = (k: 'rise' | 'set') => curve.map((c, i) => `${i ? 'L' : 'M'}${xOf(c.x).toFixed(1)},${yOf(c[k]).toFixed(1)}`).join('')
  const demoCount = sightings.filter((s) => s.demo).length

  return (
    <div className="mx-auto max-w-2xl">
      {scopeRow}
      <p className="mb-2 text-sm text-ink-dim">
        {scope === 'alle' ? 'Jeder Punkt ist eine Sichtung' : `Jeder Punkt ist eine Sichtung ${camName ? `der Kamera „${camName}“` : 'deiner Wildkameras'}`}: nach rechts
        der Monat, nach oben die Uhrzeit.
        {filterHint && <> Es gilt dein Filter ({filterHint}).</>}
        {demoCount > 0 && <> Enthält {demoCount} Beispiel-Sichtungen.</>}
      </p>

      {/* Legende = Auswahl */}
      <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Wildart wählen">
        <LegendChip active={!selected} onClick={() => setSel(null)} label={`Alle (${points.length})`} />
        {legend.map((l) => (
          <LegendChip key={l.key} active={selected === l.key} onClick={() => setSel(selected === l.key ? null : l.key)} label={`${l.name} (${l.n})`} color={l.color} />
        ))}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Sichtungen nach Monat und Uhrzeit">
        {/* Tag (zwischen Sonnenauf- und -untergang) etwas heller */}
        {curve.length > 1 && (
          <path
            d={`${path('rise')}${[...curve].reverse().map((c) => `L${xOf(c.x).toFixed(1)},${yOf(c.set).toFixed(1)}`).join('')}Z`}
            fill="var(--color-ink)"
            opacity={0.05}
          />
        )}
        {/* Raster: alle 3 Stunden, Monatsgrenzen */}
        {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
          <g key={h}>
            <line x1={L} x2={W - R} y1={yOf(h)} y2={yOf(h)} stroke="var(--color-line)" strokeWidth={1} />
            <text x={L - 4} y={yOf(h) + 3.5} textAnchor="end" fontSize={10} fill="var(--color-ink-dim)">
              {h} Uhr
            </text>
          </g>
        ))}
        {Array.from({ length: 13 }, (_, m) => (
          <line key={m} x1={xOf(m)} x2={xOf(m)} y1={T} y2={T + PH} stroke="var(--color-line)" strokeWidth={m % 12 === 0 ? 1 : 0.5} opacity={0.7} />
        ))}
        {MONTH_SHORT.map((m, i) => (
          <text
            key={m}
            x={xOf(i + 0.5)}
            y={H - 7}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={bestMonths.has(i) ? 700 : 400}
            fill={bestMonths.has(i) ? 'var(--color-ink)' : 'var(--color-ink-dim)'}
          >
            {m}
          </text>
        ))}
        {/* Sonnenauf- und -untergang */}
        {curve.length > 1 && (
          <>
            <path d={path('rise')} fill="none" stroke="var(--color-ink-dim)" strokeWidth={1.5} strokeDasharray="4 3" />
            <path d={path('set')} fill="none" stroke="var(--color-ink-dim)" strokeWidth={1.5} strokeDasharray="4 3" />
            {/* Symbole rechts am Ende der Linien */}
            <SunIcon x={W - R + 14} y={yOf(curve[curve.length - 1].rise)} up />
            <SunIcon x={W - R + 14} y={yOf(curve[curve.length - 1].set)} />
          </>
        )}
        {/* Punkte */}
        {ordered.map((p) => (
          <circle
            key={p.id}
            cx={xOf(p.x)}
            cy={yOf(p.hour)}
            r={p.count > 1 ? 4.5 : 3.5}
            fill={colorOf(p)}
            stroke="var(--color-bg)"
            strokeWidth={1.5}
            opacity={dim(p) ? 0.12 : 1}
          />
        ))}
        {/* Durchschnitt je Monat und Tageszeit (nur ausgewählte Wildart) */}
        {stats?.months.flatMap((m) =>
          (Object.entries(m.mean) as [MainPeriod, { hour: number; n: number }][]).map(([per, v]) => (
            <g key={`${m.month}-${per}`}>
              <line x1={xOf(m.month + 0.12)} x2={xOf(m.month + 0.88)} y1={yOf(v.hour)} y2={yOf(v.hour)} stroke="var(--color-bg)" strokeWidth={6} strokeLinecap="round" />
              <line x1={xOf(m.month + 0.12)} x2={xOf(m.month + 0.88)} y1={yOf(v.hour)} y2={yOf(v.hour)} stroke={selColor} strokeWidth={3} strokeLinecap="round" />
            </g>
          )),
        )}
        {/* Markierung des angetippten Punkts */}
        {tapped && <circle cx={xOf(tapped.x)} cy={yOf(tapped.hour)} r={8} fill="none" stroke="var(--color-ink)" strokeWidth={2} />}
        {/* Trefferflächen (größer als die Punkte) */}
        {ordered
          .filter((p) => !dim(p))
          .map((p) => (
            <circle key={`hit-${p.id}`} cx={xOf(p.x)} cy={yOf(p.hour)} r={11} fill="transparent" onClick={() => setTapped(tapped?.id === p.id ? null : p)} style={{ cursor: 'pointer' }}>
              <title>{`${fmtDateTime(new Date(p.time))} · ${legend.find((l) => l.key === keyOf(p.speciesId))?.name ?? ''} · ${p.count} Stück`}</title>
            </circle>
          ))}
      </svg>

      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-dim">
        <span className="flex items-center gap-1.5">
          <svg viewBox="0 0 28 20" className="h-5 w-7" aria-hidden="true">
            <SunIcon x={14} y={10} up />
          </svg>
          Sonnenaufgang
        </span>
        <span className="flex items-center gap-1.5">
          <svg viewBox="0 0 28 20" className="h-5 w-7" aria-hidden="true">
            <SunIcon x={14} y={10} />
          </svg>
          Sonnenuntergang
        </span>
        <span className="flex items-center gap-1.5">
          <svg viewBox="0 0 28 20" className="h-5 w-7" aria-hidden="true">
            <line x1={2} x2={26} y1={10} y2={10} stroke="var(--color-ink-dim)" strokeWidth={1.5} strokeDasharray="4 3" />
          </svg>
          dazwischen: Tag (heller)
        </span>
      </div>

      <div className="mb-3 min-h-6 text-sm">
        {tapped ? (
          <span>
            <span className="mr-1 inline-block size-2.5 rounded-full align-middle" style={{ background: colorOf(tapped) }} />
            <b>{fmtDateTime(new Date(tapped.time))} Uhr</b> · {legend.find((l) => l.key === keyOf(tapped.speciesId))?.name} · {tapped.count} Stück · {SOURCE[tapped.source]}
            {tapped.demo && ' · Beispiel'}
          </span>
        ) : (
          <span className="text-ink-dim">
            Punkt antippen für Datum und Uhrzeit.{selected && ' Striche: durchschnittliche Uhrzeit im Monat (morgens, tagsüber, abends, nachts).'}
          </span>
        )}
      </div>

      {stats ? (
        <SpeciesSummary stats={stats} name={legend.find((l) => l.key === selected)?.name ?? ''} />
      ) : (
        <Overview rows={overview} onPick={setSel} />
      )}

      <p className="mt-4 text-xs text-ink-dim">
        Nur deine eingetragenen Sichtungen – je mehr Einträge, desto verlässlicher. Uhrzeiten in deutscher Ortszeit (mit Sommerzeit). Wildkamera-Bilder zählen
        mit; über den Filter kannst du nach Quelle (eigene / Wildkamera) trennen.
      </p>
    </div>
  )
}

/** Kleines Sonnen-Symbol: halbe Sonne am Horizont mit Strahlen, Pfeil hoch (Aufgang) oder runter (Untergang) */
function SunIcon({ x, y, up = false }: { x: number; y: number; up?: boolean }) {
  const c = 'var(--color-hint)'
  // halbe Sonne links am Horizont, deutlicher Pfeil rechts daneben (hoch = Aufgang, runter = Untergang)
  return (
    <g transform={`translate(${x},${y})`} aria-hidden="true">
      <line x1={-12} x2={12} y1={3} y2={3} stroke="var(--color-ink-dim)" strokeWidth={1.5} strokeLinecap="round" />
      <path d="M-9,3 A5,5 0 0 1 1,3 Z" fill={c} />
      {[-60, -20, 20, 60].map((deg) => {
        const r = (deg * Math.PI) / 180
        return <line key={deg} x1={-4 + Math.sin(r) * 7} y1={3 - Math.cos(r) * 7} x2={-4 + Math.sin(r) * 9.5} y2={3 - Math.cos(r) * 9.5} stroke={c} strokeWidth={1.3} strokeLinecap="round" />
      })}
      <path
        d={up ? 'M8,1 L8,-8 M4.8,-4.8 L8,-8 L11.2,-4.8' : 'M8,-8 L8,1 M4.8,-2.2 L8,1 L11.2,-2.2'}
        fill="none"
        stroke={c}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  )
}

function LegendChip({ active, onClick, label, color, muted }: { active: boolean; onClick: () => void; label: string; color?: string; muted?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-semibold ${active ? 'border-accent bg-panel-2 text-ink' : 'border-line bg-panel text-ink-dim'} ${muted && !active ? 'opacity-50' : ''}`}
    >
      {color && <span className="inline-block size-3 shrink-0 rounded-full" style={{ background: color }} />}
      {label}
    </button>
  )
}

const PER_LABEL: Record<MainPeriod, string> = { Morgen: 'morgens', Tag: 'tagsüber', Abend: 'abends', Nacht: 'nachts' }

function SpeciesSummary({ stats, name }: { stats: SpeciesStats; name: string }) {
  const few = stats.n < 5
  return (
    <section className="card">
      <h3 className="mb-2 text-lg font-bold">{name}</h3>
      <ul className="mb-3 space-y-1.5">
        <li>
          <b>{stats.n}</b> Sichtungen · <b>{stats.stueck}</b> Stück
        </li>
        {stats.bestMonths.length > 0 && (
          <li>
            Am aktivsten: <b>{stats.bestMonths.map((m) => MONTH_SHORT[m]).join(', ')}</b> ({stats.byMonth[stats.bestMonths[0]]} Sichtungen
            {stats.bestMonths.length > 1 ? ' im stärksten Monat' : ''})
          </li>
        )}
        {stats.best ? (
          <li>
            Beste Zeit zum Ansitzen: <b>{windowText(stats.best)}</b> – {Math.round(stats.best.share * 100)} % der Sichtungen
          </li>
        ) : (
          <li className="text-ink-dim">Für eine „beste Zeit“ braucht es mindestens 3 Sichtungen.</li>
        )}
        {stats.sun.abend && (
          <li>
            Abends im Schnitt <b>{sunOffsetText(stats.sun.abend.min, 'Sonnenuntergang')}</b> ({stats.sun.abend.n} Sichtungen)
          </li>
        )}
        {stats.sun.morgen && (
          <li>
            Morgens im Schnitt <b>{sunOffsetText(stats.sun.morgen.min, 'Sonnenaufgang')}</b> ({stats.sun.morgen.n} Sichtungen)
          </li>
        )}
        {stats.mean.Nacht && (
          <li>
            Nachts im Schnitt um <b>{hm(stats.mean.Nacht.hour)} Uhr</b> ({stats.mean.Nacht.n} Sichtungen)
          </li>
        )}
        {few && <li className="text-sm text-hint">Noch wenige Sichtungen – die Werte sind nur ein erster Anhalt.</li>}
      </ul>

      <h4 className="mb-1 font-semibold">Je Monat</h4>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-ink-dim">
              <th className="py-1 pr-2 font-normal">Monat</th>
              <th className="py-1 pr-2 text-right font-normal">Anzahl</th>
              {MAIN_PERIODS.filter((p) => stats.months.some((m) => m.mean[p])).map((p) => (
                <th key={p} className="py-1 pr-2 font-normal">
                  Ø {PER_LABEL[p]}
                </th>
              ))}
              <th className="py-1 font-normal">beste 2 h</th>
            </tr>
          </thead>
          <tbody>
            {stats.months.map((m) => (
              <tr key={m.month} className="border-t border-line">
                <td className={`py-1.5 pr-2 ${stats.bestMonths.includes(m.month) ? 'font-bold' : ''}`}>{MONTH_SHORT[m.month]}</td>
                <td className="py-1.5 pr-2 text-right tabular-nums">{m.n}</td>
                {MAIN_PERIODS.filter((p) => stats.months.some((x) => x.mean[p])).map((p) => (
                  <td key={p} className="py-1.5 pr-2 tabular-nums">
                    {m.mean[p] ? hm(m.mean[p]!.hour) : '–'}
                  </td>
                ))}
                <td className="py-1.5 tabular-nums">{m.best ? windowText(m.best).replace(' Uhr', '') : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Overview({ rows, onPick }: { rows: { l: { key: string; name: string; color: string; n: number }; st: SpeciesStats }[]; onPick: (k: string) => void }) {
  if (!rows.length) return null
  return (
    <section className="card">
      <h3 className="mb-1 text-lg font-bold">Übersicht</h3>
      <p className="mb-2 text-sm text-ink-dim">Wildart antippen (hier oder oben) für Durchschnittswerte je Monat.</p>
      <ul className="divide-y divide-line">
        {rows.map(({ l, st }) => (
          <li key={l.key}>
            <button className="flex w-full items-start gap-2 py-2 text-left" onClick={() => onPick(l.key)}>
              <span className="mt-1.5 inline-block size-3 shrink-0 rounded-full" style={{ background: l.color }} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {l.name} <span className="font-normal text-ink-dim">· {st.n} Sichtungen</span>
                </span>
                <span className="block text-sm text-ink-dim">
                  {st.bestMonths.length ? `aktivste Monate ${st.bestMonths.map((m) => MONTH_SHORT[m]).join(', ')}` : ''}
                  {st.best ? ` · beste Zeit ${windowText(st.best)}` : ' · zu wenige Sichtungen für eine beste Zeit'}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
