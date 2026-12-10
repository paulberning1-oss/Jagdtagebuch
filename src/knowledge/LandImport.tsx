// Knopf „Jagdzeiten <Bundesland> übernehmen“: schreibt die amtliche Vorlage des gewählten Landes in die eigene Tabelle.
// Ältere Vorlagen-Zeilen (anderes Land, alte Niedersachsen-Vorlage, geänderte Fassung) gehen nach „Zuletzt gelöscht“;
// selbst eingetragene Zeilen bleiben unberührt.
import { useLiveQuery } from 'dexie-react-hooks'
import { Download, ExternalLink } from 'lucide-react'
import { useMemo } from 'react'
import { ask } from '../components/ConfirmDialog'
import { useToast } from '../components/ui'
import { db } from '../db/db'
import { useSetting } from '../db/settings'
import { GEPRUEFT_AM, LAND_BY_CODE } from '../domain/jagdzeiten/build'
import { useSpecies } from '../journal/hooks'
import { navigate } from '../lib/router'
import { importLandSeasons, landStatus } from './wildartenLogik'

export function LandImport({ compact = false }: { compact?: boolean }) {
  const toast = useToast()
  const land = useSetting('revierLand')
  const species = useSpecies()
  const seasons = useLiveQuery(() => db.seasons.toArray(), [])
  const st = useMemo(() => (land && seasons ? landStatus(land, seasons, species) : null), [land, seasons, species])
  if (land === undefined || !seasons) return null
  const def = land ? LAND_BY_CODE.get(land) : undefined

  if (!def)
    return (
      <div>
        <p className="mb-2 text-sm text-ink-dim">Wähle zuerst dein Bundesland und deine Wildarten – danach kannst du die amtlichen Jagdzeiten übernehmen.</p>
        <button className="btn btn-primary w-full" onClick={() => navigate('mehr', 'wildarten')}>
          Bundesland und Wildarten wählen
        </button>
      </div>
    )

  const source = (
    <span>
      Quelle: {def.quelle} ({def.stand}),{' '}
      <a className="inline-flex items-center gap-0.5 text-accent underline" href={def.url} target="_blank" rel="noreferrer">
        amtliches Portal <ExternalLink className="size-3" />
      </a>
      , geprüft am {GEPRUEFT_AM}.
    </span>
  )

  if (st && !st.todo.length && !st.stale.length)
    return compact ? (
      <div className="text-sm text-ink-dim">
        <p className="mb-1 text-good">
          ✓ Jagdzeiten {def.name} sind übernommen ({st.rows.length} Zeilen, alle Wildarten).
        </p>
        <p>{source}</p>
      </div>
    ) : null

  const run = async () => {
    if (!st) return
    const update = st.todo.length < st.rows.length
    const ok = await ask(
      `Jagdzeiten für ${def.name} übernehmen?\n\n${st.todo.length} von ${st.rows.length} Zeilen werden eingetragen ` +
        `(alle Wildarten, auch ohne Jagdzeit). Quelle: ${def.quelle}, geprüft am ${GEPRUEFT_AM}.` +
        (st.stale.length ? `\n\n${st.stale.length} ältere Vorlagen-Zeilen werden ersetzt und kommen nach „Zuletzt gelöscht“ (30 Tage wiederherstellbar).` : '') +
        (update ? '\n\nSelbst eingetragene Zeilen bleiben unverändert.' : ''),
      { ok: 'Übernehmen' },
    )
    if (!ok) return
    const r = await importLandSeasons(def.code)
    toast(`${r.written} Jagdzeiten übernommen`, 'success')
  }

  const partly = st && st.todo.length < st.rows.length
  return (
    <div>
      <button className="btn btn-primary w-full" onClick={run}>
        <Download /> Jagdzeiten {def.name} {partly ? 'aktualisieren' : 'übernehmen'}
      </button>
      <p className="mt-1 text-xs text-ink-dim">
        {partly ? `${st!.todo.length} Zeilen neu oder geändert. ` : ''}
        {source} Danach normal bearbeitbar.
      </p>
    </div>
  )
}
