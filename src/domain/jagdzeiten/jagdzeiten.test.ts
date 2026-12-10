import { describe, expect, it } from 'vitest'
import type { Season } from '../knowledge'
import { buildLandSeasons, isTemplateSeason, LAENDER, rowsFor, sameSeason } from './build'
import { CATALOG_BY_ID, WILD_CATALOG } from './catalog'

const get = (land: string, art: string, label: string): Season[] =>
  buildLandSeasons(land).filter((s) => s.speciesId === art && s.label === label)
const ranges = (land: string, art: string, label: string) => {
  const rows = get(land, art, label)
  expect(rows.length, `${land} ${art} ${label}`).toBeGreaterThan(0)
  return rows.every((r) => r.closed) ? 'keine' : rows.map((r) => `${r.from}..${r.to}`).join(',')
}

describe('Jagdzeiten aller Länder', () => {
  it('hat alle 16 Länder', () => {
    expect(LAENDER.map((l) => l.code).sort()).toEqual(['bb', 'be', 'bw', 'by', 'hb', 'he', 'hh', 'mv', 'ni', 'nw', 'rp', 'sh', 'sl', 'sn', 'st', 'th'])
  })

  it('lässt in keinem Land eine Wildart des Katalogs aus', () => {
    for (const l of LAENDER) {
      const ids = new Set(buildLandSeasons(l.code).map((s) => s.speciesId))
      for (const a of WILD_CATALOG) expect(ids.has(a.id), `${l.code} ${a.id}`).toBe(true)
    }
  })

  it('hat eindeutige Kennungen und gültige Daten', () => {
    for (const l of LAENDER) {
      const rows = buildLandSeasons(l.code)
      expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length)
      for (const r of rows) {
        expect(r.from).toMatch(/^(0[1-9]|1[0-2])-([0-2][0-9]|3[01])$/)
        expect(r.to).toMatch(/^(0[1-9]|1[0-2])-([0-2][0-9]|3[01])$/)
        expect(isTemplateSeason(r.id)).toBe(true)
        expect(r.note).toContain('Quelle:')
      }
    }
  })

  it('nimmt in „bund“-Ländern die Bundeszeit, wo das Land nichts regelt', () => {
    expect(ranges('he', 'rotwild', 'Hirsche')).toBe('08-01..01-31')
    expect(ranges('he', 'fuchs', 'Fuchs')).toBe('01-01..12-31')
    expect(ranges('sh', 'waldschnepfe', 'Waldschnepfe')).toBe('10-16..01-15')
    expect(ranges('hh', 'rehwild', 'Böcke')).toBe('05-01..10-15')
    expect(get('he', 'fuchs', 'Fuchs')[0].note).toContain('JagdzeitV des Bundes')
  })

  it('Stichproben Niedersachsen (DVO-NJagdG 2026)', () => {
    expect(ranges('ni', 'rehwild', 'Böcke')).toBe('04-01..01-31')
    expect(ranges('ni', 'rehwild', 'Schmalrehe')).toBe('04-01..05-15,09-01..01-31')
    expect(ranges('ni', 'rehwild', 'Ricken')).toBe('09-01..01-31')
    expect(ranges('ni', 'fuchs', 'Alt')).toBe('06-16..02-28')
    expect(ranges('ni', 'wildgaense', 'Blässgans')).toBe('keine')
    expect(ranges('ni', 'wildenten', 'Stockente')).toBe('09-01..01-15')
    expect(ranges('ni', 'moewen', 'Silbermöwe')).toBe('10-01..02-10')
    expect(ranges('ni', 'wildtauben', 'Ringeltaube (Alttauben)')).toBe('08-20..03-31')
    // Bundes-Zeile „Ringeltaube“ ist durch Alt-/Jungtauben ersetzt
    expect(get('ni', 'wildtauben', 'Ringeltaube')).toHaveLength(0)
  })

  it('Stichproben weiterer Länder', () => {
    expect(ranges('nw', 'rebhuhn', 'Rebhuhn')).toBe('keine')
    expect(ranges('nw', 'hase', 'Feldhase')).toBe('10-16..12-31')
    expect(ranges('by', 'rehwild', 'Böcke')).toBe('04-16..10-15')
    expect(ranges('bw', 'waschbaer', 'Waschbär')).toBe('04-16..02-15')
    expect(ranges('bw', 'rebhuhn', 'Rebhuhn')).toBe('keine')
    expect(ranges('sn', 'damwild', 'Hirsche')).toBe('08-01..01-31')
    expect(ranges('sn', 'rotwild', 'Hirsche')).toBe('08-01..01-31')
    expect(ranges('bb', 'muffelwild', 'Muffelwild')).toBe('keine')
    expect(ranges('mv', 'steinmarder', 'Steinmarder')).toBe('01-01..12-31')
    expect(ranges('th', 'schwarzwild', 'Bachen')).toBe('07-01..01-31')
    expect(ranges('th', 'schwarzwild', 'Frischlinge')).toBe('01-01..12-31')
    expect(ranges('st', 'sikawild', 'Sikawild')).toBe('01-01..12-31')
    expect(ranges('rp', 'sikawild', 'Sikawild')).toBe('01-01..12-31')
    expect(ranges('sl', 'rabenkraehe', 'Rabenkrähe')).toBe('keine')
    expect(ranges('be', 'hase', 'Feldhase')).toBe('keine')
    expect(ranges('hh', 'dachs', 'Dachs')).toBe('09-16..10-31')
    expect(ranges('hb', 'dachs', 'Dachs')).toBe('keine')
    expect(ranges('sh', 'fasan', 'Fasanenhennen')).toBe('keine')
  })

  it('setzt fehlende Einzelarten von Sammel-Wildarten als „keine Jagdzeit“', () => {
    const geese = rowsFor(LAENDER.find((l) => l.code === 'nw')!, CATALOG_BY_ID.get('wildgaense')!)
    expect(geese.find((r) => r.label === 'Blässgans')?.closed).toBe(true)
    expect(geese.find((r) => r.label === 'Graugans')?.closed).toBeFalsy()
  })

  it('gibt Arten außerhalb der Wildarten-Liste einen Namen mit', () => {
    const rows = buildLandSeasons('ni', [{ id: 'rehwild' }])
    expect(rows.find((r) => r.speciesId === 'rehwild')?.name).toBeUndefined()
    expect(rows.find((r) => r.speciesId === 'steinmarder')?.name).toBe('Steinmarder')
  })

  it('erkennt unveränderte Vorlagen-Zeilen', () => {
    const [a] = buildLandSeasons('ni')
    expect(sameSeason(a, { ...a, name: 'x', updatedAt: 5 })).toBe(true)
    expect(sameSeason(a, { ...a, to: '12-24' })).toBe(a.closed ? true : false)
  })
})
