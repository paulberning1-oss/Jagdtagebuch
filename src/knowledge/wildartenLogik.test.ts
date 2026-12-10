import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/db'
import { getSetting } from '../db/settings'
import { applyWildartenWahl, importLandSeasons, landStatus } from './wildartenLogik'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('Umfrage „Meine Wildarten“', () => {
  it('nimmt gewählte Arten auf und verschiebt unbenutzte nicht gewählte in den Papierkorb', async () => {
    await db.sightings.add({ id: 's1', speciesId: 'fuchs', count: 1, sexAge: [], time: 0, lat: 0, lng: 0, behavior: [], notes: '', photoIds: [] } as never)
    const r = await applyWildartenWahl('ni', ['rehwild', 'schwarzwild', 'steinmarder'], 1000)
    const ids = (await db.species.toArray()).map((s) => s.id).sort()
    // Fuchs bleibt, weil er in einer Sichtung vorkommt
    expect(ids).toEqual(['fuchs', 'rehwild', 'schwarzwild', 'steinmarder'])
    expect(r.added).toBe(1)
    expect(r.kept).toEqual(['Fuchs'])
    expect(await db.trash.count()).toBe(r.trashed)
    expect(r.trashed).toBe(7)
    expect(await getSetting('revierLand')).toBe('ni')
    expect(await getSetting('meineWildarten')).toEqual({ at: 1000, ids: ['rehwild', 'schwarzwild', 'steinmarder'] })
  })

  it('übernimmt die Jagdzeiten und ersetzt eine alte Vorlage über den Papierkorb', async () => {
    await db.seasons.add({ id: 'nds:rehwild:boecke', speciesId: 'rehwild', label: 'Böcke', from: '05-01', to: '10-15' })
    await db.seasons.add({ id: 'eigen1', speciesId: 'rehwild', label: 'Meine Zeile', from: '05-01', to: '05-02' })
    const r = await importLandSeasons('ni', 5)
    expect(r.trashed).toBe(1)
    expect(await db.seasons.get('eigen1')).toBeTruthy()
    expect(await db.seasons.get('nds:rehwild:boecke')).toBeUndefined()
    expect((await db.seasons.get('ni:rehwild:boecke'))?.from).toBe('04-01')
    // danach ist nichts mehr zu tun
    const st = landStatus('ni', await db.seasons.toArray(), await db.species.toArray())
    expect(st.todo).toHaveLength(0)
    expect(st.stale).toHaveLength(0)
    // Wechsel des Landes ersetzt die Niedersachsen-Zeilen
    const r2 = await importLandSeasons('by', 6)
    expect(r2.trashed).toBe(r.written)
    expect(await db.seasons.get('eigen1')).toBeTruthy()
  })
})
