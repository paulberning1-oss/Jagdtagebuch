import { describe, expect, it } from 'vitest'
import { fromBerlinLocal } from '../lib/time'
import type { Sighting } from './hunt'
import { DEFAULT_CALENDAR, type Season } from './knowledge'
import { DEFAULT_KNOWLEDGE } from './knowledgeDefaults'
import { activeShotHints, buildOutlook, huntingYearStart, outlookToText, populationStats, youngState } from './outlook'

const at = (s: string) => fromBerlinLocal(s).getTime()
const LAT = 52.6
const LNG = 9.2

const sight = (p: Partial<Sighting>): Sighting => ({
  id: Math.random().toString(36),
  huntId: null,
  time: at('2026-11-01T16:00'),
  speciesId: 'rehwild',
  count: 1,
  sexAge: [],
  behavior: '',
  direction: null,
  lat: LAT,
  lng: LNG,
  source: 'eigen',
  notes: '',
  photoIds: [],
  createdAt: 0,
  ...p,
})

describe('Zukunftsbericht', () => {
  it('Jagdjahr beginnt am 1. April', () => {
    expect(huntingYearStart(at('2026-12-11T12:00'))).toBe(at('2026-04-01T00:00'))
    expect(huntingYearStart(at('2027-02-11T12:00'))).toBe(at('2026-04-01T00:00'))
    expect(huntingYearStart(at('2027-04-02T12:00'))).toBe(at('2027-04-01T00:00'))
  })

  it('Kitze: Alter aus der Setzzeit, gesäugt laut Säugezeit', () => {
    const nov = youngState('rehwild', at('2026-11-20T12:00'), DEFAULT_CALENDAR)
    expect(nov.word).toBe('Kitze')
    expect(nov.ageMonths).toBe(5.5)
    expect(nov.nursingState).toBe('klingt aus')
    expect(youngState('rehwild', at('2026-09-01T12:00'), DEFAULT_CALENDAR).nursingState).toBe('ja')
    expect(youngState('rehwild', at('2026-12-12T12:00'), DEFAULT_CALENDAR).nursingState).toBe('nein')
    expect(youngState('rehwild', at('2026-05-20T12:00'), DEFAULT_CALENDAR).ageText).toMatch(/läuft gerade/)
  })

  it('Ricken-Hinweis: vor dem 10.12. warten, ab dann bejagen; Ricke mit 2 Kitzen gilt im Winter', () => {
    const before = activeShotHints('rehwild', at('2026-12-05T12:00'), DEFAULT_KNOWLEDGE).map((k) => k.id)
    expect(before).toContain('w:rehwild:abschuss-ricken')
    expect(before).not.toContain('w:rehwild:abschuss-ricken-frei')
    expect(before).toContain('w:rehwild:abschuss-kitz')
    const after = activeShotHints('rehwild', at('2026-12-12T12:00'), DEFAULT_KNOWLEDGE).map((k) => k.id)
    expect(after).toContain('w:rehwild:abschuss-ricken-frei')
    expect(after).not.toContain('w:rehwild:abschuss-ricken')
  })

  it('Population: Jagdjahr, Familien, ohne Testdaten', () => {
    const list = [
      sight({ count: 3, sexAge: ['Ricke', 'Kitz'] }),
      sight({ count: 3, sexAge: ['Ricke', 'Kitz'] }),
      sight({ count: 2, sexAge: ['Ricke', 'Kitz'] }),
      sight({ count: 1, sexAge: ['Bock'] }),
      sight({ count: 5, sexAge: ['Ricke'], demo: true }),
      sight({ count: 4, sexAge: ['Ricke'], time: at('2026-03-20T12:00') }),
    ]
    const p = populationStats('rehwild', at('2026-12-11T12:00'), list)
    expect(p.sightings).toBe(4)
    expect(p.pieces).toBe(9)
    expect(p.families).toEqual([
      [1, 1],
      [2, 2],
    ])
    expect(p.youngPerMother).toBe(1.7)
    expect(p.byClass).toEqual([['Bock', 1]])
    expect(populationStats('rehwild', at('2026-12-11T12:00'), list, true).sightings).toBe(5)
  })

  it('Bericht: Abschnitte und Warnung, wenn die Jagdzeit offen ist, die Regel aber warten sagt', () => {
    const seasons: Season[] = [{ id: 's1', speciesId: 'rehwild', label: 'Ricken', from: '09-01', to: '01-31' }]
    const o = buildOutlook({
      time: at('2026-12-05T15:00'),
      lat: LAT,
      lng: LNG,
      speciesIds: ['rehwild'],
      names: new Map([['rehwild', 'Rehwild']]),
      env: null,
      manualWind: false,
      series: null,
      calendar: DEFAULT_CALENDAR,
      knowledge: DEFAULT_KNOWLEDGE,
      seasons,
      sightings: [],
      hunts: [],
    })
    expect(o.day.lines[0].text).toMatch(/Winter · Tag \d+ im Jagdjahr/)
    expect(o.weather.summary).toMatch(/Keine Vorhersage/)
    const keys = o.species[0].parts.map((p) => p.key)
    expect(keys).toEqual(['rhythmus', 'stand', 'population', 'achten'])
    const achten = o.species[0].parts.find((p) => p.key === 'achten')!
    expect(achten.lines.some((l) => /Ricken: Jagdzeit bis 31\.01\./.test(l.text))).toBe(true)
    expect(achten.lines.some((l) => /deine Regel sagt aber noch warten/.test(l.text))).toBe(true)

    // Klartext für die KI: Ungeprüftes nur auf Wunsch, Jagdzeit drin, keine Koordinaten
    const off = outlookToText(o)
    expect(off).toContain('Ricken: Jagdzeit bis 31.01.')
    expect(off).toContain('Ricken erst ab Mitte Dezember') // vom Nutzer, geprüft
    expect(off).not.toContain('[UNGEPRÜFT]')
    expect(off).not.toContain('Gehörnabwurf') // Kalender-Vorschlag ungeprüft
    expect(off).not.toMatch(/52[.,]6|9[.,]2\b/)
    const on = outlookToText(o, { includeUnverified: true })
    expect(on).toContain('Gehörnabwurf')
    expect(on).toContain('[UNGEPRÜFT]')
  })
})
