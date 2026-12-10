// Umfrage „Meine Wildarten“ – je Konto: erst Bundesland, dann die Wildarten nach Oberbegriffen.
// Nichts ist vorausgewählt außer Arten, die schon in eigenen Einträgen vorkommen, und selbst angelegten Arten.
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronLeft, MapPin } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ask } from '../components/ConfirmDialog'
import { useToast } from '../components/ui'
import { db } from '../db/db'
import { useSetting } from '../db/settings'
import { buildLandSeasons, LAENDER, LAND_BY_CODE } from '../domain/jagdzeiten/build'
import { CATALOG_BY_ID, GROUP_LABEL, GROUP_ORDER, WILD_CATALOG } from '../domain/jagdzeiten/catalog'
import { applyWildartenWahl, importLandSeasons, usedSpecies } from './wildartenLogik'

export function WildartenWahl({ onDone, onCancel }: { onDone?: () => void; onCancel?: () => void }) {
  const toast = useToast()
  const savedLand = useSetting('revierLand')
  const done = useSetting('meineWildarten')
  const list = useLiveQuery(() => db.species.orderBy('order').toArray(), [])
  const [land, setLand] = useState<string | null>(null)
  const [step, setStep] = useState<1 | 2>(1)
  const [sel, setSel] = useState<Set<string> | null>(null)
  const [used, setUsed] = useState<{ own: Set<string>; any: Set<string> } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    usedSpecies().then(setUsed)
  }, [])
  useEffect(() => {
    if (land == null && savedLand) setLand(savedLand)
  }, [savedLand, land])

  const own = useMemo(() => (list ?? []).filter((s) => !CATALOG_BY_ID.has(s.id)), [list])

  // Vorauswahl: bei Wiederholung die aktuelle Liste, beim ersten Mal nur Verwendetes und Eigenes
  useEffect(() => {
    if (sel || !list || !used || done === undefined) return
    const ids = done ? list.map((s) => s.id) : [...used.own, ...own.map((s) => s.id)]
    setSel(new Set(ids.filter((id) => CATALOG_BY_ID.has(id) || own.some((s) => s.id === id))))
  }, [list, used, done, own, sel])

  const status = useMemo(() => {
    const m = new Map<string, boolean>()
    if (!land) return m
    for (const r of buildLandSeasons(land)) m.set(r.speciesId, (m.get(r.speciesId) ?? false) || !r.closed)
    return m
  }, [land])

  if (!sel || !used) return <p className="text-ink-dim">Lade…</p>
  const landName = land ? LAND_BY_CODE.get(land)?.name : ''
  const toggle = (id: string) => {
    const n = new Set(sel)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    setSel(n)
  }

  const save = async () => {
    if (!land) return
    if (!sel.size) return toast('Bitte mindestens eine Wildart wählen', 'error')
    setBusy(true)
    try {
      const r = await applyWildartenWahl(land, [...sel])
      const parts = [`${sel.size} Wildarten gespeichert`]
      if (r.trashed) parts.push(`${r.trashed} nicht gewählte nach „Zuletzt gelöscht“`)
      toast(parts.join(' · '), 'success')
      if (r.kept.length)
        await ask(
          `Diese Wildarten hast du nicht gewählt, sie kommen aber in Einträgen vor (auch Testdaten) und bleiben deshalb in der Liste:\n\n${r.kept.join(', ')}`,
          { ok: 'Verstanden', cancel: '' },
        )
      if (
        await ask(
          `Jagdzeiten für ${landName} in deine Tabelle übernehmen?\n\nAlle Wildarten nach dem amtlichen Landesrecht (geprüft am 10.12.2026). ` +
            'Eine ältere Vorlage wird ersetzt und landet in „Zuletzt gelöscht“; selbst eingetragene Zeilen bleiben.',
          { ok: 'Übernehmen', cancel: 'Später' },
        )
      ) {
        const res = await importLandSeasons(land)
        toast(`${res.written} Jagdzeiten übernommen`, 'success')
      }
      onDone?.()
    } finally {
      setBusy(false)
    }
  }

  if (step === 1)
    return (
      <div>
        <p className="mb-1 font-semibold">Schritt 1 von 2: In welchem Bundesland liegt dein Revier?</p>
        <p className="mb-3 text-sm text-ink-dim">Danach richten sich die Jagdzeiten.</p>
        <div className="grid grid-cols-2 gap-2">
          {LAENDER.map((l) => (
            <button
              key={l.code}
              onClick={() => setLand(l.code)}
              aria-pressed={land === l.code}
              className={`min-h-12 rounded-xl border px-3 text-left font-semibold ${
                land === l.code ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-panel-2 text-ink'
              }`}
            >
              {l.name}
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-[auto_1fr] gap-2">
          {onCancel && (
            <button className="btn" onClick={onCancel}>
              Abbrechen
            </button>
          )}
          <button className={`btn btn-primary ${onCancel ? '' : 'col-span-2'}`} disabled={!land} onClick={() => setStep(2)}>
            <MapPin /> Weiter
          </button>
        </div>
      </div>
    )

  return (
    <div>
      <button className="mb-2 flex items-center gap-1 text-accent" onClick={() => setStep(1)}>
        <ChevronLeft className="size-5" /> {landName} – ändern
      </button>
      <p className="mb-1 font-semibold">Schritt 2 von 2: Welche Wildarten gibt es in deinem Revier?</p>
      <p className="mb-3 text-sm text-ink-dim">
        Antippen zum Auswählen. Nur deine Wildarten erscheinen später in den Auswahllisten; die Jagdzeiten aller anderen bleiben unter „Alle
        Arten“ einsehbar.
      </p>
      {GROUP_ORDER.map((g) => {
        const arts = WILD_CATALOG.filter((a) => a.group === g)
        const all = arts.every((a) => sel.has(a.id))
        return (
          <section key={g} className="mb-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-lg font-bold">{GROUP_LABEL[g]}</h3>
              <button
                className="text-sm text-accent underline"
                onClick={() => {
                  const n = new Set(sel)
                  for (const a of arts) if (all) n.delete(a.id)
                  else n.add(a.id)
                  setSel(n)
                }}
              >
                {all ? 'keine' : 'alle'}
              </button>
            </div>
            <div className="grid gap-2">
              {arts.map((a) => (
                <Item
                  key={a.id}
                  name={a.name}
                  on={sel.has(a.id)}
                  onToggle={() => toggle(a.id)}
                  info={status.get(a.id) ? `Jagdzeit in ${landName}` : `keine Jagdzeit in ${landName}`}
                  warn={!status.get(a.id)}
                  used={used.own.has(a.id)}
                />
              ))}
            </div>
          </section>
        )
      })}
      {own.length > 0 && (
        <section className="mb-4">
          <h3 className="mb-2 text-lg font-bold">Selbst angelegt</h3>
          <div className="grid gap-2">
            {own.map((s) => (
              <Item key={s.id} name={s.name} on={sel.has(s.id)} onToggle={() => toggle(s.id)} info="eigene Wildart" used={used.own.has(s.id)} />
            ))}
          </div>
        </section>
      )}
      <div className="sticky bottom-0 -mx-4 border-t border-line bg-panel px-4 py-3">
        <button className="btn btn-primary w-full" disabled={busy || !sel.size} onClick={save}>
          <Check /> {sel.size} {sel.size === 1 ? 'Wildart' : 'Wildarten'} speichern
        </button>
      </div>
    </div>
  )
}

function Item({ name, on, onToggle, info, warn, used }: { name: string; on: boolean; onToggle: () => void; info: string; warn?: boolean; used?: boolean }) {
  return (
    <button
      onClick={onToggle}
      aria-pressed={on}
      className={`flex min-h-14 items-center gap-3 rounded-xl border px-3 text-left ${on ? 'border-accent bg-accent/15' : 'border-line bg-panel-2'}`}
    >
      <span className={`flex size-7 shrink-0 items-center justify-center rounded-md border-2 ${on ? 'border-accent bg-accent text-accent-ink' : 'border-line'}`}>
        {on && <Check className="size-5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{name}</span>
        <span className={`block text-sm ${warn ? 'text-ink-dim/70' : 'text-ink-dim'}`}>
          {info}
          {used && ' · kommt in deinen Einträgen vor'}
        </span>
      </span>
    </button>
  )
}
