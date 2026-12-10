// Jahreskalender als Balken: eine Zeile je Phase, Monate als Raster, heute als Linie.
// `big` = vergrößerte Ansicht (Vollbild über `Zoomable`): größere Schrift, ganze Namen, Zeitraum unter dem Namen.
import { dayOfYear, fmtMonthDay, todayMonthDay, yearSegments, type KnowStatus } from '../domain/knowledge'

export interface YearBarRow {
  id: string
  label: string
  from: string
  to: string
  status: KnowStatus
  active?: boolean
}

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
const MONTHS_LONG = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']
const monthStart = (m: number) => (dayOfYear(`${String(m).padStart(2, '0')}-01`) / 365) * 100

export function YearBar({ rows, onPick, big = false }: { rows: YearBarRow[]; onPick?: (id: string) => void; big?: boolean }) {
  const today = (dayOfYear(todayMonthDay()) / 365) * 100
  if (!rows.length) return <p className="text-sm text-ink-dim">Keine Phasen eingetragen.</p>
  // Groß: Name über dem Balken, Balken über die ganze Breite
  const labelW = big ? 'hidden' : 'w-[38%]'
  return (
    <div className={big ? 'text-base' : 'text-sm'}>

      {/* Monatsleiste */}
      <div className={`flex ${big ? 'sticky top-0 z-10 bg-bg pb-1' : ''}`}>
        <div className={`${labelW} shrink-0`} />
        <div className={`relative flex-1 text-ink-dim ${big ? 'h-6 text-xs font-semibold sm:text-sm' : 'h-5 text-[11px]'}`}>
          {(big ? MONTHS_LONG : MONTHS).map((m, i) => (
            <span key={i} className="absolute top-0 -translate-x-1/2" style={{ left: `${monthStart(i + 1) + 100 / 24}%` }}>
              {m}
            </span>
          ))}
        </div>
      </div>
      {rows.map((r) => (
        <button
          key={r.id}
          type="button"
          className={`flex w-full text-left ${big ? 'flex-col border-b border-line/50 py-2' : 'items-center py-0.5'}`}
          onClick={() => onPick?.(r.id)}
          title={`${r.label}: ${fmtMonthDay(r.from)}–${fmtMonthDay(r.to)}`}
        >
          <span className={`shrink-0 pr-2 ${big ? 'mb-1 font-semibold' : 'w-[38%] truncate'} ${r.active === false ? 'text-ink-dim line-through' : ''}`}>
            {r.label}
            {big && (
              <span className="ml-2 text-sm font-normal text-ink-dim">
                {fmtMonthDay(r.from)} – {fmtMonthDay(r.to)}
              </span>
            )}
          </span>
          <span className={`relative overflow-hidden rounded bg-panel-2 ${big ? 'h-7 w-full' : 'h-5 flex-1'}`}>
            {Array.from({ length: 11 }, (_, i) => (
              <span key={i} className="absolute inset-y-0 w-px bg-line" style={{ left: `${monthStart(i + 2)}%` }} />
            ))}
            {yearSegments(r.from, r.to).map(([a, b], i) => (
              <span
                key={i}
                className={`absolute inset-y-0.5 rounded-sm ${
                  r.active === false ? 'bg-line' : r.status === 'geprueft' ? 'bg-good' : 'bg-hint/70'
                }`}
                style={{ left: `${a * 100}%`, width: `${Math.max(0.8, (b - a) * 100)}%` }}
              />
            ))}
            <span className="absolute inset-y-0 w-0.5 bg-warn" style={{ left: `${today}%` }} aria-hidden />
          </span>
        </button>
      ))}
      <p className={`mt-1 flex flex-wrap gap-x-3 text-ink-dim ${big ? 'mt-3 text-sm' : 'text-xs'}`}>
        <span>
          <span className="mr-1 inline-block size-2.5 rounded-sm bg-hint/70" />
          Vorschlag – ungeprüft
        </span>
        <span>
          <span className="mr-1 inline-block size-2.5 rounded-sm bg-good" />
          geprüft
        </span>
        <span>
          <span className="mr-1 inline-block h-2.5 w-0.5 bg-warn" />
          heute
        </span>
      </p>
    </div>
  )
}
