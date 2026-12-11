import { describe, expect, it } from 'vitest'
import type { Sighting } from './hunt'
import { bestWindow, cameraCounts, meanHour, scopeSightings, speciesStats, statPoints, sunCurve, sunOffsetText } from './sightingStats'
import { fromBerlinLocal } from '../lib/time'

const LAT = 52.6
const LNG = 9.2
let i = 0
const s = (when: string, speciesId = 'schwarzwild', count = 1): Sighting => ({
  id: `s${i++}`,
  huntId: null,
  time: fromBerlinLocal(when).getTime(),
  speciesId,
  count,
  sexAge: [],
  behavior: '',
  direction: null,
  lat: LAT,
  lng: LNG,
  source: 'eigen',
  notes: '',
  photoIds: [],
  createdAt: 0,
})

describe('Sichtungs-Statistik', () => {
  it('Punkte: Monat und Uhrzeit in Berliner Zeit', () => {
    const [p] = statPoints([s('2026-10-16T21:30')])
    expect(p.month).toBe(9)
    expect(p.hour).toBe(21.5)
    expect(p.x).toBeGreaterThan(9.4)
    expect(p.x).toBeLessThan(9.6)
  })

  it('Durchschnitt über Mitternacht und beste 2 Stunden', () => {
    expect(meanHour([23, 1])).toBe(0)
    expect(meanHour([18, 20])).toBe(19)
    expect(bestWindow([1, 2])).toBeNull() // zu wenig
    const w = bestWindow([23.5, 0.25, 0.75, 12])!
    expect(w.n).toBe(3)
    expect(w.from).toBeGreaterThanOrEqual(22.5)
  })

  it('je Wildart: aktivste Monate, beste Zeit, Abstand zum Sonnenuntergang', () => {
    const list = [
      s('2026-10-05T19:30'),
      s('2026-10-12T19:45'),
      s('2026-10-20T19:10'),
      s('2026-11-03T18:00'),
      s('2026-06-10T22:30'),
      s('2026-10-07T07:00', 'rehwild'),
    ]
    const st = speciesStats(list, 'schwarzwild')
    expect(st.n).toBe(5)
    expect(st.byMonth[9]).toBe(3)
    expect(st.bestMonths[0]).toBe(9)
    expect(st.best!.n).toBeGreaterThanOrEqual(3)
    const okt = st.months.find((m) => m.month === 9)!
    expect(okt.n).toBe(3)
    // im Oktober ist um 19:30 schon Nacht bzw. Abend – es gibt einen Durchschnitt
    expect(Object.keys(okt.mean).length).toBeGreaterThan(0)
    expect(st.sun.abend == null || Number.isFinite(st.sun.abend.min)).toBe(true)
  })

  it('Sonnenkurve über das Jahr und Texte', () => {
    const c = sunCurve(LAT, LNG, 2026)
    expect(c.length).toBeGreaterThan(80)
    const jun = c.find((p) => p.x > 5.6 && p.x < 5.8)!
    const dec = c.find((p) => p.x > 11.6 && p.x < 11.8)!
    expect(jun.set).toBeGreaterThan(21)
    expect(dec.set).toBeLessThan(16.5)
    expect(sunOffsetText(25, 'Sonnenuntergang')).toBe('25 min nach Sonnenuntergang')
    expect(sunOffsetText(-70, 'Sonnenaufgang')).toBe('1 h 10 min vor Sonnenaufgang')
    expect(sunOffsetText(2, 'Sonnenuntergang')).toBe('etwa zum Sonnenuntergang')
  })
})

describe('Wildkamera-Statistik', () => {
  const a = { ...s('2026-10-16T21:30'), cameraId: 'k1', source: 'wildkamera' as const }
  const b = { ...s('2026-10-17T05:30', 'rehwild'), cameraId: 'k2', source: 'wildkamera' as const }
  const c = s('2026-10-18T18:00', 'rehwild')
  const alt = { ...s('2026-10-19T22:00'), cameraId: null, source: 'wildkamera' as const } // Kamera gelöscht
  const list = [a, b, c, alt]

  it('Auswahl: alle, alle Kameras, eine Kamera', () => {
    expect(scopeSightings(list, 'alle')).toHaveLength(4)
    expect(scopeSightings(list, 'kameras').map((x) => x.id)).toEqual([a.id, b.id, alt.id])
    expect(scopeSightings(list, 'k1').map((x) => x.id)).toEqual([a.id])
    expect(scopeSightings(list, 'unbekannt')).toHaveLength(0)
  })

  it('Anzahl je Kamera in Reihenfolge der Kameras, auch ohne Sichtungen', () => {
    expect(cameraCounts(list, [{ id: 'k2', name: 'Eiche' }, { id: 'k1', name: 'Kirrung' }, { id: 'k3', name: '' }])).toEqual([
      { id: 'k2', name: 'Eiche', n: 1 },
      { id: 'k1', name: 'Kirrung', n: 1 },
      { id: 'k3', name: 'Wildkamera', n: 0 },
    ])
  })
})
