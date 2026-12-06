// Unterseite des Assistenten: Die besten Jagdzeiten der nächsten 7 Tage.
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, CalendarDays, ChevronDown, ChevronUp, CloudOff, Info, Loader2, Minus, Moon, Plus, RefreshCw, Sunrise, Sunset } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { db } from '../db/db'
import { useSetting } from '../db/settings'
import { rateStands, type StandRating } from '../domain/assistant'
import { HUNT_WEATHER_VARS, weatherCodeText } from '../domain/environment'
import { typeInfo } from '../domain/facilityTypes'
import { seasonOverview } from '../domain/knowledge'
import { FACTOR_LABEL, planWeek, type WeekDay, type WeekPlan, type WeekWindow } from '../domain/weekPlan'
import { useCalendar, useSeasons, useSpeciesNames } from '../knowledge/hooks'
import { compass16, type LatLng } from '../lib/geo'
import { navigate } from '../lib/router'
import { fmtTime, fromBerlinLocal, toBerlinDate, toBerlinLocal } from '../lib/time'
import type { HourlySeries } from '../services/openMeteo'
import { fetchHourlyWithSource } from '../services/openMeteo'
import { scoreColor, SpeciesPicker, useStandCenter, useStands, useTarget } from './shared'

// ---------- Wettervorhersage für 7 Tage (+ 4 Vortage für Druck/Temperatur-Verlauf) ----------

type Forecast = { status: 'loading' } | { status: 'ok'; series: HourlySeries; at: number } | { status: 'error'; message: string }
const cache = new Map<string, { series: HourlySeries; at: number }>()

function useWeekForecast(center: LatLng | null, reload: number): Forecast {
  const [state, setState] = useState<Forecast>({ status: 'loading' })
  useEffect(() => {
    if (!center) return
    const key = `${center.lat.toFixed(3)},${center.lng.toFixed(3)}`
    const hit = cache.get(key)
    // 30 Minuten zwischenspeichern
    if (hit && Date.now() - hit.at < 30 * 60000 && reload === 0) return setState({ status: 'ok', ...hit })
    let cancelled = false
    setState({ status: 'loading' })
    const now = Date.now()
    fetchHourlyWithSource(center.lat, center.lng, toBerlinDate(new Date(now - 4 * 86400000)), toBerlinDate(new Date(now + 7 * 86400000)), HUNT_WEATHER_VARS)
      .then(({ series }) => {
        const v = { series, at: Date.now() }
        cache.set(key, v)
        if (!cancelled) setState({ status: 'ok', ...v })
      })
      .catch((e) => !cancelled && setState({ status: 'error', message: (e as Error).message }))
    return () => {
      cancelled = true
    }
  }, [center?.lat, center?.lng, reload]) // eslint-disable-line react-hooks/exhaustive-deps
  return state
}

// ---------- Seite ----------

const dayFmt = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', weekday: 'short', day: '2-digit', month: '2-digit' })
const fmtDay = (ymd: string) => dayFmt.format(new Date(fromBerlinLocal(`${ymd}T12:00`).getTime()))
const KIND_ICON = { Morgen: Sunrise, Abend: Sunset, Nacht: Moon }
const wdShort = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', weekday: 'short' })

/** z. B. „Do., 10.12. · Abend“ bzw. „Do., 10.12. · Nacht auf Fr.“ */
function windowTitle(w: WeekWindow) {
  if (w.kind !== 'Nacht') return `${fmtDay(w.day)} · ${w.kind}`
  const next = wdShort.format(new Date(fromBerlinLocal(`${w.day}T12:00`).getTime() + 86400000))
  return `${fmtDay(w.day)} · Nacht auf ${next.endsWith('.') ? next : next + '.'}`
}

export function WeekPlanPage() {
  const stands = useStands()
  const center = useStandCenter(stands)
  const facilities = useLiveQuery(() => db.facilities.toArray(), [])
  const hunts = useLiveQuery(() => db.hunts.toArray(), [])
  const sightings = useLiveQuery(() => db.sightings.toArray(), [])
  const calendar = useCalendar()
  const seasons = useSeasons()
  const names = useSpeciesNames()
  const ruleSettings = useSetting('ruleSettings')
  const scentLength = useSetting('scentLength') ?? 300
  const scentWidth = useSetting('scentWidth') ?? 40
  const { speciesId, speciesName } = useTarget()
  const [reload, setReload] = useState(0)
  const forecast = useWeekForecast(center, reload)
  const [open, setOpen] = useState<string | null>(null)
  const [howOpen, setHowOpen] = useState(false)
  // „Jetzt“ nur beim Öffnen bzw. Neuladen festhalten (sonst rechnet die Seite ständig neu)
  const [now, setNow] = useState(() => Date.now())

  const plan: WeekPlan | null = useMemo(() => {
    if (!center || !hunts || !sightings || forecast.status === 'loading') return null
    return planWeek({
      now,
      lat: center.lat,
      lng: center.lng,
      speciesId,
      speciesName,
      series: forecast.status === 'ok' ? forecast.series : null,
      source: 'forecast',
      hunts,
      sightings,
      phases: (calendar ?? []).filter((p) => p.active !== false),
    })
  }, [center, hunts, sightings, forecast, now, speciesId, speciesName, calendar])

  // Jagdzeit laut eigener Tabelle je Tag (null = nichts eingetragen)
  const openOn = useMemo(() => {
    const m = new Map<string, boolean | null>()
    if (!plan || !seasons || !speciesId) return m
    const rows = seasons.filter((s) => s.speciesId === speciesId)
    for (const d of plan.days) {
      if (!rows.length) m.set(d.date, null)
      else m.set(d.date, seasonOverview(rows, fromBerlinLocal(`${d.date}T12:00`).getTime(), names)[0]?.anyOpen ?? null)
    }
    return m
  }, [plan, seasons, speciesId, names])

  // Bester Sitz je Zeitfenster (Regelwerk + Tagebuch mit dem Wind dieses Fensters)
  const standsFor = useMemo(() => {
    const m = new Map<string, StandRating[]>()
    if (!plan || !stands?.length || !facilities || !hunts || !sightings) return m
    for (const w of plan.days.flatMap((d) => d.windows)) {
      m.set(
        w.id,
        rateStands(stands, { start: w.start, env: w.env, speciesId, speciesName, facilities, sightings, hunts, scentLength, scentWidth, settings: ruleSettings ?? {} }).slice(0, 3),
      )
    }
    return m
  }, [plan, stands, facilities, hunts, sightings, speciesId, speciesName, scentLength, scentWidth, ruleSettings])

  const top = useMemo(() => (plan ? plan.top.filter((w) => openOn.get(w.day) !== false) : []), [plan, openOn])
  const closedDays = plan ? plan.days.filter((d) => openOn.get(d.date) === false).length : 0

  return (
    <div className="h-full overflow-y-auto p-4 pt-safe">
      <div className="mb-3 flex items-center gap-2">
        <button className="btn-round !size-12 shrink-0" onClick={() => navigate('assistent')} aria-label="Zurück zum Assistenten">
          <ArrowLeft />
        </button>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold leading-tight">Beste Jagdzeiten</h1>
          <p className="text-sm text-ink-dim">die nächsten 7 Tage</p>
        </div>
      </div>
      <SpeciesPicker />

      {stands !== undefined && !stands.length && (
        <div className="card mb-4">
          <p className="mb-3">Für den Wochenplan braucht die App die Lage deines Reviers. Lege zuerst auf der Karte deine Sitze an.</p>
          <button className="btn w-full" onClick={() => navigate('karte')}>
            Zur Karte
          </button>
        </div>
      )}

      {forecast.status === 'error' && (
        <div className="card mb-4 flex items-start gap-3 border-hint/60">
          <CloudOff className="mt-0.5 shrink-0 text-hint" />
          <div className="flex-1">
            <p className="mb-2 text-sm">Keine Wettervorhersage ({forecast.message}). Berechnet nur mit Licht, Mond, Solunar, Störung und Jahreszeit.</p>
            <button className="btn !min-h-11 !text-base" onClick={() => setReload((r) => r + 1)}>
              <RefreshCw /> Erneut laden
            </button>
          </div>
        </div>
      )}

      {stands?.length !== 0 && !plan && (
        <p className="flex items-center gap-2 text-ink-dim">
          <Loader2 className="animate-spin" /> Lade Vorhersage und rechne…
        </p>
      )}

      {plan && (
        <>
          {speciesId && closedDays === plan.days.length && (
            <p className="card mb-4 border-warn/60 text-warn">
              {speciesName}: laut deiner Jagdzeiten-Tabelle die ganze Woche keine Jagdzeit. Die Zeiten unten zeigen nur, wann das Wild rege ist.
            </p>
          )}

          <section className="mb-6">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-dim">Die besten Zeiträume</h2>
            {!top.length && <p className="text-ink-dim">Keine passenden Zeiträume gefunden.</p>}
            <div className="grid gap-3">
              {top.map((w, i) => (
                <WindowCard key={w.id} w={w} rank={i + 1} open={open === `top-${w.id}`} onToggle={() => setOpen(open === `top-${w.id}` ? null : `top-${w.id}`)} stands={standsFor.get(w.id)} />
              ))}
            </div>
          </section>

          <section className="mb-6">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-dim">Tag für Tag</h2>
            <div className="grid gap-3">
              {plan.days.map((d) => (
                <DayRow key={d.date} d={d} closed={openOn.get(d.date) === false} speciesName={speciesName} open={open} setOpen={setOpen} standsFor={standsFor} />
              ))}
            </div>
          </section>

          <section className="card mb-6">
            <button className="flex w-full items-center gap-2 text-left" onClick={() => setHowOpen(!howOpen)}>
              <Info className="shrink-0 text-accent" />
              <span className="flex-1 font-bold">So wird gerechnet</span>
              {howOpen ? <ChevronUp /> : <ChevronDown />}
            </button>
            {howOpen && <HowItWorks notes={plan.notes} />}
          </section>

          <div className="mb-6 flex items-center justify-between gap-2 text-xs text-ink-dim">
            <span>
              Vorhersage: Open-Meteo{forecast.status === 'ok' ? `, Stand ${fmtTime(new Date(forecast.at))} Uhr` : ''} · Sonne/Mond: SunCalc
            </span>
            <button
              className="text-accent underline"
              onClick={() => {
                setNow(Date.now())
                setReload((r) => r + 1)
              }}
            >
              Aktualisieren
            </button>
          </div>
        </>
      )}
    </div>
  )
}

// ---------- Bausteine ----------

function DayRow({
  d,
  closed,
  speciesName,
  open,
  setOpen,
  standsFor,
}: {
  d: WeekDay
  closed: boolean
  speciesName: string
  open: string | null
  setOpen: (id: string | null) => void
  standsFor: Map<string, StandRating[]>
}) {
  const sel = d.windows.find((w) => open === `day-${w.id}`)
  return (
    <div className={`card !p-3 ${closed ? 'opacity-60' : ''}`}>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-2">
        <p className="text-lg font-bold">{fmtDay(d.date)}</p>
        {d.holiday && <span className="badge border-hint/60 text-hint">{d.holiday}</span>}
        {!d.holiday && d.weekend && <span className="badge border-line text-ink-dim">Wochenende</span>}
        {closed && <span className="badge border-warn/60 text-warn">{speciesName}: Schonzeit laut Tabelle</span>}
      </div>
      <p className="mb-2 text-sm text-ink-dim">
        {d.sunrise && `☀ ${fmtTime(new Date(d.sunrise))}`}
        {d.sunset && `–${fmtTime(new Date(d.sunset))}`} · Mond {d.moonIllumination} % ({d.moonPhase})
        {d.summary && ` · ${d.summary}`}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {d.windows.map((w) => {
          const Icon = KIND_ICON[w.kind]
          const active = open === `day-${w.id}`
          return (
            <button
              key={w.id}
              onClick={() => setOpen(active ? null : `day-${w.id}`)}
              className={`flex min-h-16 flex-col items-center justify-center rounded-xl border px-1 py-1 ${active ? 'border-accent' : 'border-line'}`}
            >
              <span className="flex items-center gap-1 text-xs text-ink-dim">
                <Icon className="size-3.5" /> {w.kind}
              </span>
              <span className={`mt-0.5 rounded-lg px-2 text-base font-bold ${scoreColor(w.score)}`}>{w.score}</span>
              <span className="text-[11px] text-ink-dim">
                {fmtTime(new Date(w.start))}–{fmtTime(new Date(w.end))}
              </span>
            </button>
          )
        })}
        {!d.windows.length && <p className="col-span-3 text-sm text-ink-dim">Heute kein Zeitfenster mehr.</p>}
      </div>
      {sel && (
        <div className="mt-3 border-t border-line pt-3">
          <WindowDetails w={sel} stands={standsFor.get(sel.id)} />
        </div>
      )}
    </div>
  )
}

function WindowCard({ w, rank, open, onToggle, stands }: { w: WeekWindow; rank: number; open: boolean; onToggle: () => void; stands?: StandRating[] }) {
  const Icon = KIND_ICON[w.kind]
  const pros = w.factors.filter((f) => f.points > 0).slice(0, 2)
  return (
    <div className={`card ${rank === 1 ? 'border-accent' : ''}`}>
      <button className="flex w-full items-center gap-3 text-left" onClick={onToggle}>
        <span className={`flex size-14 shrink-0 items-center justify-center rounded-2xl text-xl font-bold ${scoreColor(w.score)}`}>{w.score}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-lg font-bold">
            <Icon className="size-4 shrink-0 text-accent" />
            {windowTitle(w)}
          </span>
          <span className="block text-sm">
            {fmtTime(new Date(w.start))}–{fmtTime(new Date(w.end))} Uhr
            {stands?.[0] && <span className="text-ink-dim"> · {stands[0].stand.name || typeInfo(stands[0].stand.type).label}</span>}
            {w.uncertain && <span className="text-hint"> · Vorhersage unsicherer</span>}
          </span>
          {pros.length > 0 && <span className="block truncate text-sm text-ink-dim">{pros.map((f) => `+ ${FACTOR_LABEL[f.key]}`).join(' · ')}</span>}
        </span>
        {open ? <ChevronUp className="shrink-0" /> : <ChevronDown className="shrink-0" />}
      </button>
      {open && (
        <div className="mt-3 border-t border-line pt-3">
          <WindowDetails w={w} stands={stands} />
        </div>
      )}
    </div>
  )
}

function WindowDetails({ w, stands }: { w: WeekWindow; stands?: StandRating[] }) {
  const we = w.env.weather
  const cond: string[] = []
  const windFrom = we?.windDirectionAvg ?? we?.windDirection ?? null
  if (windFrom != null) cond.push(`Wind aus ${compass16(windFrom)}${we?.windSpeedAvg != null ? ` ${Math.round(we.windSpeedAvg)} km/h` : ''}`)
  if (we?.temperature != null) cond.push(`${Math.round(we.temperature)} °C`)
  if (we?.weatherCode != null && weatherCodeText(we.weatherCode)) cond.push(weatherCodeText(we.weatherCode))
  if (we?.humidity != null) cond.push(`Feuchte ${Math.round(we.humidity)} %`)
  if (we?.pressureTrend) cond.push(`Luftdruck ${we.pressureTrend}`)
  cond.push(`Mond ${w.env.moon.illumination} %${w.env.moon.upDuringHunt ? ' am Himmel' : ', nicht am Himmel'}`)
  for (const p of w.solunar) cond.push(`${p.kind === 'major' ? 'Solunar-Hauptzeit' : 'Solunar-Nebenzeit'} ${fmtTime(new Date(p.center))} (${p.label})`)

  return (
    <>
      <p className="mb-3 text-sm text-ink-dim">{cond.join(' · ')}</p>
      <ul className="mb-3 grid gap-2">
        {w.factors.map((f, i) => (
          <li key={i} className="flex items-start gap-2 text-sm">
            <span
              className={`mt-0.5 inline-flex min-w-11 shrink-0 items-center justify-center gap-0.5 rounded-lg px-1.5 py-0.5 text-xs font-bold ${
                f.points > 0 ? 'bg-good/20 text-good' : f.points < 0 ? 'bg-warn/20 text-warn' : 'bg-panel-2 text-ink-dim'
              }`}
            >
              {f.points > 0 ? <Plus className="size-3" /> : f.points < 0 ? <Minus className="size-3" /> : <Info className="size-3" />}
              {f.points !== 0 ? Math.abs(f.points) : ''}
            </span>
            <span>
              <span className="font-semibold">{FACTOR_LABEL[f.key]}: </span>
              {f.text}
            </span>
          </li>
        ))}
      </ul>
      <p className="mb-3 text-xs text-ink-dim">
        Faktoren: {w.ruleScore} Punkte
        {w.own.score != null && ` · Tagebuch: ${w.own.score} (zählt zu ${Math.round(w.own.share * 100)} %)`} → {w.score}
      </p>
      {stands && stands.length > 0 && (
        <div className="mb-3 rounded-xl bg-panel-2 p-3 text-sm">
          <p className="mb-1 font-semibold">Passende Sitze bei diesem Wind</p>
          <ol className="grid gap-1">
            {stands.map((r) => (
              <li key={r.stand.id} className="flex items-center gap-2">
                <span className={`inline-flex min-w-9 justify-center rounded-md px-1 text-xs font-bold ${scoreColor(r.score)}`}>{r.score}</span>
                <span className="truncate">{r.stand.name || typeInfo(r.stand.type).label}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      <button className="btn w-full" onClick={() => navigate('assistent', 'zeit', encodeURIComponent(toBerlinLocal(new Date(w.start))))}>
        <CalendarDays /> Im Assistenten genauer ansehen
      </button>
    </>
  )
}

function HowItWorks({ notes }: { notes: string[] }) {
  return (
    <div className="mt-3 grid gap-2 text-sm text-ink-dim">
      <p>
        Jede halbe Stunde der nächsten 7 Tage bekommt Punkte (Start 50). Daraus werden je Tag die besten 2 Stunden morgens und abends gesucht –
        für nachtaktive Arten (Sauen, Fuchs, Dachs, Waschbär) auch die besten 3 Stunden in der Nacht. Für tagaktive Arten nur Zeiten mit Licht
        (bis zur nautischen Dämmerung). Maßgeblich bleibt das Jagdrecht.
      </p>
      <ul className="list-disc pl-5">
        <li>
          <b>Tageszeit & Licht:</b> Aktivität der Wildart in Dämmerung, Tag und Nacht.
        </li>
        <li>
          <b>Verschiebung:</b> Helle Mondnacht und Störung tagsüber (Wochenende, Feiertag) verschieben das abendliche Austreten nach hinten in
          die Nacht. Nach einer hellen Mondnacht ist das Wild morgens früher satt. Bedeckter Himmel und kurze Wintertage → früher, Hitze → später.
        </li>
        <li>
          <b>Solunar:</b> Haupt- und Nebenzeiten nach Mondstand (umstritten, daher nur wenige Punkte).
        </li>
        <li>
          <b>Wetter:</b> Luftdruck (steigend nach Regen gut, Sturz schlecht), Temperatursturz, Hitze, Regen, nach dem Regen, Wind und Böen, Nebel
          und Luftfeuchte.
        </li>
        <li>
          <b>Mondlicht:</b> nachts für Sauen & Co.: Mond am Himmel und wenig Wolken = Licht zum Ansprechen.
        </li>
        <li>
          <b>Jahreszeit:</b> Brunft, Blattzeit, Rauschzeit, Ranz aus deinem Jagdkalender.
        </li>
        <li>
          <b>Dein Tagebuch:</b> Erfolg ähnlicher früherer Ansitze – je mehr Einträge, desto stärker (wie im Assistenten).
        </li>
        <li>
          <b>Sitze:</b> je Zeitfenster bewertet mit dem Regelwerk des Assistenten (Wind, Umfeld, letzte Anblicke …).
        </li>
      </ul>
      <p>Alle Faktoren sind Vorschläge aus allgemeiner Jagdpraxis – bitte prüfen. Ab dem 4. Tag ist die Wettervorhersage unsicherer.</p>
      {notes.map((n, i) => (
        <p key={i}>{n}</p>
      ))}
    </div>
  )
}
