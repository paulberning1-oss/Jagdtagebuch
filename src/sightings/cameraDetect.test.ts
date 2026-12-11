import { describe, expect, it } from 'vitest'
import { parseKamera, type KameraBild } from '../../supabase/functions/ki/schemas'
import { DEFAULT_SPECIES } from '../domain/species'
import { fromBerlinLocal } from '../lib/time'
import { aiNote, applyDetection, barTime, detectRequestText, matchResults, type DetectItem } from './cameraDetect'

const NOW = fromBerlinLocal('2026-12-11T20:00').getTime()
const item = (over: Partial<DetectItem> = {}): DetectItem => ({ time: null, exif: false, speciesId: null, count: 1, sexAge: [], skip: false, ...over })
const res = (over: Partial<KameraBild> = {}): KameraBild => ({
  bild: 1,
  wild: true,
  mensch: false,
  wildart: 'rehwild',
  anzahl: 2,
  klassen: ['Ricke', 'Kitz'],
  sicherheit: 'hoch',
  leiste: '',
  zeit: '',
  hinweis: '',
  ...over,
})

describe('Wildkamera: Wild automatisch erkennen', () => {
  it('Anfrage-Text nennt Kennungen, Klassen und Bildzahl', () => {
    const t = detectRequestText(DEFAULT_SPECIES.slice(0, 2), 3)
    expect(t).toContain('- rehwild: Rehwild')
    expect(t).toContain('Ricke')
    expect(t).toContain('Bild 1 bis Bild 3')
  })

  it('erkanntes Wild wird vorausgefüllt, Klassen nur aus der Liste', () => {
    const a = applyDetection(item(), res({ klassen: ['Ricke', 'Kitz', 'Einhorn'] }), DEFAULT_SPECIES, NOW)
    expect(a.skip).toBe(false)
    expect(a.speciesId).toBe('rehwild')
    expect(a.count).toBe(2)
    expect(a.sexAge).toEqual(['Ricke', 'Kitz'])
    expect(a.ai?.status).toBe('ok')
    expect(a.ai?.text).toContain('Rehwild · 2')
  })

  it('unsicher → vorausgefüllt, aber „bitte prüfen“', () => {
    const a = applyDetection(item(), res({ sicherheit: 'niedrig' }), DEFAULT_SPECIES, NOW)
    expect(a.skip).toBe(false)
    expect(a.ai?.status).toBe('unsicher')
    expect(a.ai?.text).toContain('bitte prüfen')
  })

  it('kein Wild oder unbekannte Art → ausgelassen', () => {
    expect(applyDetection(item(), res({ wild: false, wildart: '', anzahl: 0 }), DEFAULT_SPECIES, NOW)).toMatchObject({ skip: true, ai: { status: 'kein' } })
    const u = applyDetection(item(), res({ wildart: 'elch' }), DEFAULT_SPECIES, NOW)
    expect(u.skip).toBe(true)
    expect(u.ai?.text).toContain('Art nicht erkannt')
  })

  it('Mensch → nie übernommen', () => {
    const a = applyDetection(item({ speciesId: 'rehwild' }), res({ mensch: true }), DEFAULT_SPECIES, NOW)
    expect(a.skip).toBe(true)
    expect(a.speciesId).toBeNull()
    expect(a.ai?.status).toBe('mensch')
  })

  it('Zeit: EXIF hat Vorrang, sonst Leiste (gültig, nicht in der Zukunft)', () => {
    const exif = new Date(NOW - 86400000)
    expect(applyDetection(item({ time: exif, exif: true }), res({ zeit: '2026-12-10T19:30' }), DEFAULT_SPECIES, NOW).time).toBe(exif)
    const b = applyDetection(item(), res({ zeit: '2026-12-10T19:30' }), DEFAULT_SPECIES, NOW)
    expect(b.time?.getTime()).toBe(fromBerlinLocal('2026-12-10T19:30').getTime())
    expect(b.ai?.timeFromBar).toBe(true)
    expect(barTime('2026-12-12T19:30', NOW)).toBeNull() // Zukunft
    expect(barTime('2026-02-31T10:00', NOW)).toBeNull() // gibt es nicht
    expect(barTime('11.12.2026 19:30', NOW)).toBeNull() // falsches Format
  })

  it('Antworten den Bildern zuordnen, fehlende Antwort bleibt offen', () => {
    const m = matchResults(3, [res({ bild: 3 }), res({ bild: 1 })])
    expect(m[0]?.bild).toBe(1)
    expect(m[1]).toBeUndefined()
    expect(m[2]?.bild).toBe(3)
    const a = applyDetection(item(), undefined, DEFAULT_SPECIES, NOW)
    expect(a.skip).toBe(false)
    expect(a.ai?.text).toContain('selbst zuordnen')
  })

  it('Antwort prüfen und Notiz', () => {
    expect(parseKamera('kein json')).toBeNull()
    expect(parseKamera('{"bilder":[{"bild":1,"wild":true,"wildart":"fuchs","anzahl":1,"sicherheit":"egal"}]}')![0]).toMatchObject({ wildart: 'fuchs', sicherheit: 'niedrig', klassen: [] })
    expect(aiNote([{ status: 'ok', text: '' }, { status: 'unsicher', text: '', timeFromBar: true }])).toBe('Wildart von KI erkannt (unsicher), Zeit aus der Bildleiste')
    expect(aiNote([undefined])).toBe('')
  })
})
