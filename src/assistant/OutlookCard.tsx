// Zukunftsbericht – ganz oben im Assistenten (Reiter „Empfehlung“). Logik: `src/domain/outlook.ts`.
// Jeder Abschnitt zeigt erst eine Kurzfassung und klappt auf Tippen auf (wenig auf einmal).
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, ChevronRight, ChevronUp, Loader2, Sparkles, Telescope } from 'lucide-react'
import { useMemo, useState } from 'react'
import { askKi, KI_CONSENT_VERSION, KiError, type KiAnswer } from '../ai/ki'
import { KiErrorBox } from '../ai/KiSection'
import { useAccount } from '../cloud/auth'
import { cloudEnabled } from '../cloud/supabase'
import { Zoomable } from '../components/Zoomable'
import { useSetting } from '../db/settings'
import { db } from '../db/db'
import { weatherCodeText } from '../domain/environment'
import type { HuntEnv } from '../domain/hunt'
import { buildOutlook, hhmm, outlookToText, type OutlookBlock, type OutlookDay, type OutlookLine } from '../domain/outlook'
import { useCalendar, useKnowledge, useMySpeciesIds, useSeasons, useSpeciesNames } from '../knowledge/hooks'
import { compass16, type LatLng } from '../lib/geo'
import { navigate } from '../lib/router'
import { fmtDate, fmtTime, fromBerlinLocal } from '../lib/time'
import { useForecast } from './shared'

const SOURCE: Record<OutlookLine['source'], string> = {
  kalender: 'Kalender',
  wissen: 'Jagdwissen',
  tagebuch: 'deine Sichtungen',
  tabelle: 'deine Tabelle',
  wetter: 'Vorhersage',
  rechnung: 'berechnet',
}
const TONE: Record<string, string> = { good: 'text-good', warn: 'text-warn', hint: 'text-hint', dim: 'text-ink-dim' }

const dayFmt = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', weekday: 'short', day: '2-digit', month: '2-digit' })
const fmtDay = (ymd: string) => dayFmt.format(new Date(fromBerlinLocal(`${ymd}T12:00`).getTime()))

export function OutlookCard({
  start,
  center,
  env,
  manualWind,
  speciesIds,
  speciesName,
}: {
  start: number
  center: LatLng | null
  env: HuntEnv | null
  manualWind: boolean
  /** Gewählte Zielwildarten ([] = Meine Wildarten) */
  speciesIds: string[]
  speciesName: string
}) {
  const speciesId = speciesIds[0] ?? null
  const calendar = useCalendar()
  const knowledge = useKnowledge()
  const seasons = useSeasons()
  const names = useSpeciesNames()
  const mine = useMySpeciesIds()
  const sightings = useLiveQuery(() => db.sightings.toArray(), [])
  const hunts = useLiveQuery(() => db.hunts.toArray(), [])
  // Vorhersage: Tag vorher bis 7 Tage nach dem gewählten Zeitpunkt (nur bis gut zwei Wochen voraus möglich)
  const tooFar = start > Date.now() + 14 * 86400000
  const forecast = useForecast(tooFar ? null : center, -1, 7, 0, start)

  const kiDemo = useSetting('kiDemo') ?? false
  const kiUnverified = useSetting('kiUnverified') ?? false
  const input = useMemo(() => {
    if (!center || !calendar || !knowledge || !seasons || !sightings || !hunts) return null
    return {
      time: start,
      lat: center.lat,
      lng: center.lng,
      speciesIds: speciesIds.length ? speciesIds : [...mine],
      names,
      env,
      manualWind,
      series: forecast.status === 'ok' ? forecast.series : null,
      calendar,
      knowledge,
      seasons,
      sightings,
      hunts,
    }
  }, [center, calendar, knowledge, seasons, sightings, hunts, start, speciesIds, mine, names, env, manualWind, forecast])
  const outlook = useMemo(() => (input ? buildOutlook(input) : null), [input])
  // Klartext für „KI fasst zusammen“: Testdaten nur mit „Testdaten mitschicken“, Ungeprüftes nur auf Wunsch
  const kiText = useMemo(() => {
    if (!input || !outlook) return null
    const o = kiDemo ? buildOutlook({ ...input, includeDemo: true }) : outlook
    return outlookToText(o, {
      includeUnverified: kiUnverified,
      title: `Zukunftsbericht für ${speciesIds.length ? speciesName : 'die eigenen Wildarten'}, geplant ${fmtDate(new Date(start))}, ${fmtTime(new Date(start))} Uhr${kiDemo ? ' (ACHTUNG: enthält Testdaten)' : ''}`,
    })
  }, [input, outlook, kiDemo, kiUnverified, speciesIds, speciesName, start])

  if (!center) return null
  return (
    <section className="card mb-4 !border-accent/70">
      <div className="mb-2 flex items-start gap-2">
        <Telescope className="mt-0.5 size-6 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold">Zukunftsbericht</h2>
          <p className="text-sm text-ink-dim">
            {speciesIds.length ? speciesName : 'Meine Wildarten'} · {fmtDate(new Date(start))}, {fmtTime(new Date(start))} Uhr
          </p>
        </div>
      </div>
      {!outlook ? (
        <p className="text-ink-dim">Lade…</p>
      ) : (
        <div className="divide-y divide-line">
          <Block block={outlook.day} />
          <Block block={outlook.weather}>
            {forecast.status === 'loading' && !tooFar && (
              <p className="flex items-center gap-2 text-sm text-ink-dim">
                <Loader2 className="size-4 animate-spin" /> 7-Tage-Vorhersage lädt…
              </p>
            )}
            {outlook.days.length > 0 && (
              <div className="mt-2 rounded-xl border border-line p-2">
                <Zoomable title="Ausblick 7 Tage">{(big) => <DaysTable days={outlook.days} big={big} />}</Zoomable>
              </div>
            )}
          </Block>
          {outlook.species.map((s) => (
            <div key={s.speciesId}>
              {outlook.species.length > 1 && <h3 className="pt-3 text-sm font-semibold uppercase tracking-wide text-accent">{s.name}</h3>}
              <div className="divide-y divide-line">
                {s.parts.map((p) => (
                  <Block key={p.key} block={p} />
                ))}
              </div>
            </div>
          ))}
          {!outlook.species.length && <p className="py-2 text-sm text-ink-dim">Wähle oben eine Wildart oder unter „Aktuell“ deine Wildarten.</p>}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <button className="text-accent underline" onClick={() => navigate('wissen', 'pruefen', 'wissen', speciesId ?? 'rehwild', 'mine')}>
          Wissen prüfen und bearbeiten
        </button>
        <button className="text-accent underline" onClick={() => navigate('wissen', 'pruefen', 'kalender', speciesId ?? 'rehwild', 'mine')}>
          Kalender prüfen
        </button>
      </div>
      <p className="mt-1 text-xs text-ink-dim">Jagdzeiten nur aus deiner eigenen Tabelle – maßgeblich ist das Jagdrecht deines Bundeslandes.</p>
      {kiText && <KiSummary text={kiText} resultKey={`${start}|${speciesIds.join(',')}|${kiDemo}|${kiUnverified}`} />}
    </section>
  )
}

function Block({ block, children }: { block: OutlookBlock; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const unchecked = block.lines.some((l) => l.unchecked)
  return (
    <div className="py-1">
      <button className="flex w-full items-start gap-2 py-2 text-left" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {open ? <ChevronDown className="mt-0.5 size-5 shrink-0 text-accent" /> : <ChevronRight className="mt-0.5 size-5 shrink-0 text-accent" />}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{block.title}</span>
          {!open && <span className="block text-sm text-ink-dim">{block.summary}</span>}
        </span>
        {unchecked && !open && <span className="shrink-0 text-xs text-hint">ungeprüft</span>}
      </button>
      {open && (
        <div className="pb-2 pl-7">
          <ul className="grid gap-1.5">
            {block.lines.map((l, i) => (
              <li key={i} className={l.tone ? TONE[l.tone] : ''}>
                {l.text}
                <span className="ml-1 text-xs text-ink-dim">
                  · {SOURCE[l.source]}
                  {l.unchecked && <span className="text-hint"> · ungeprüft</span>}
                </span>
              </li>
            ))}
          </ul>
          {children}
        </div>
      )}
    </div>
  )
}

function DaysTable({ days, big }: { days: OutlookDay[]; big: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full border-collapse ${big ? 'text-base' : 'text-sm'}`}>
        <thead>
          <tr className="text-left text-xs text-ink-dim">
            <th className="py-1 pr-2 font-normal">Tag</th>
            <th className="py-1 pr-2 font-normal">Wetter</th>
            <th className="py-1 pr-2 font-normal">°C</th>
            <th className="py-1 pr-2 font-normal">Wind</th>
            <th className="py-1 pr-2 font-normal">Regen</th>
            <th className="py-1 font-normal">Sonne</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.date} className="border-t border-line align-top">
              <td className="whitespace-nowrap py-1.5 pr-2 font-semibold">{fmtDay(d.date)}</td>
              <td className="py-1.5 pr-2">{d.code != null ? weatherCodeText(d.code) : '–'}</td>
              <td className="whitespace-nowrap py-1.5 pr-2">
                {d.tMin != null ? Math.round(d.tMin) : '–'} / {d.tMax != null ? Math.round(d.tMax) : '–'}
              </td>
              <td className="whitespace-nowrap py-1.5 pr-2">
                {d.windDir != null ? compass16(d.windDir) : '–'} {d.wind ?? '–'}
                {d.gust != null && d.gust >= 40 && <span className="text-warn"> (B. {Math.round(d.gust)})</span>}
              </td>
              <td className="whitespace-nowrap py-1.5 pr-2">{d.rain ? `${String(d.rain).replace('.', ',')} mm` : '–'}</td>
              <td className="whitespace-nowrap py-1.5">
                {hhmm(d.sunrise)}–{hhmm(d.sunset)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---------- „KI fasst zusammen“ ----------

/** Letzte Zusammenfassung bleibt erhalten, solange die App offen ist und Zeit/Wildart gleich bleiben */
let lastSummary: { key: string; answer: KiAnswer } | null = null

function KiSummary({ text, resultKey }: { text: string; resultKey: string }) {
  const account = useAccount()
  const consent = useSetting('kiConsent')
  const agreed = !!consent && consent.version >= KI_CONSENT_VERSION
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<KiError | null>(null)
  const [result, setResult] = useState(lastSummary)
  const [showData, setShowData] = useState(false)
  const shown = result?.key === resultKey ? result.answer : null

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const answer = await askKi('bericht', [{ role: 'user', content: text }])
      lastSummary = { key: resultKey, answer }
      setResult(lastSummary)
    } catch (e) {
      setError(e instanceof KiError ? e : new KiError('api', String(e)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-3 border-t border-line pt-3">
      {!cloudEnabled || !account ? (
        <p className="text-sm text-ink-dim">„KI fasst zusammen“ geht nur mit Konto – bitte unter „Mehr → Mein Konto“ anmelden.</p>
      ) : agreed ? (
        <button className="btn w-full" onClick={run} disabled={busy}>
          <Sparkles className="text-accent" /> {busy ? 'Claude fasst zusammen …' : shown ? 'Neu zusammenfassen' : 'KI fasst zusammen'}
        </button>
      ) : (
        <div className="rounded-xl border border-hint/60 p-3 text-sm">
          <p className="mb-2">Für „KI fasst zusammen“ brauchst du einmal die Datenschutz-Zustimmung. Was gesendet würde, siehst du unten.</p>
          <button className="btn w-full !min-h-12 !text-base" onClick={() => navigate('mehr')}>
            Zu „Mehr → KI-Assistent“
          </button>
        </div>
      )}
      <button className="mt-2 flex w-full items-center gap-1 text-left text-sm text-ink-dim" onClick={() => setShowData((x) => !x)}>
        {showData ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        Was wird gesendet? Nur dieser Bericht als Text (ohne Koordinaten), ca. {Math.max(1, Math.round(text.length / 3.5 / 100) / 10).toLocaleString('de-DE')} Tsd. Token
      </button>
      {showData && <pre className="mt-2 max-h-80 overflow-auto rounded-xl border border-line bg-bg p-2 text-xs whitespace-pre-wrap">{text}</pre>}
      {error && <KiErrorBox error={error} />}
      {shown && (
        <div className="mt-3 rounded-xl border border-accent/60 bg-panel-2 p-3">
          <p className="mb-1 flex items-center gap-1 text-sm font-semibold text-accent">
            <Sparkles className="size-4" /> Zusammenfassung von Claude
          </p>
          <p className="whitespace-pre-line">{shown.text}</p>
          <p className="mt-2 text-xs text-ink-dim">
            {shown.model} · heute {shown.used} von {shown.limit} Anfragen · nur aus dem Bericht oben, Angaben bitte prüfen
          </p>
        </div>
      )}
    </div>
  )
}
