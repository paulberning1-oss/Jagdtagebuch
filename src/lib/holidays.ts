// Gesetzliche Feiertage (bundesweit + Niedersachsen). An Feiertagen ist – wie am Wochenende –
// mehr Betrieb im Revier (Spaziergänger, Hunde, Radfahrer). Für den Störungsdruck im Wochenplan.

/** Ostersonntag (gregorianisch, Gauß/Meeus) als "YYYY-MM-DD" */
export function easterSunday(year: number): string {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Feiertage eines Jahres: Datum → Name */
export function holidays(year: number): Map<string, string> {
  const e = easterSunday(year)
  const m = new Map<string, string>([
    [`${year}-01-01`, 'Neujahr'],
    [addDays(e, -2), 'Karfreitag'],
    [e, 'Ostersonntag'],
    [addDays(e, 1), 'Ostermontag'],
    [`${year}-05-01`, 'Tag der Arbeit'],
    [addDays(e, 39), 'Christi Himmelfahrt'],
    [addDays(e, 49), 'Pfingstsonntag'],
    [addDays(e, 50), 'Pfingstmontag'],
    [`${year}-10-03`, 'Tag der Deutschen Einheit'],
    [`${year}-10-31`, 'Reformationstag'],
    [`${year}-12-24`, 'Heiligabend'],
    [`${year}-12-25`, '1. Weihnachtstag'],
    [`${year}-12-26`, '2. Weihnachtstag'],
    [`${year}-12-31`, 'Silvester'],
  ])
  return m
}

/** Name des Feiertags (Berliner Datum "YYYY-MM-DD") oder null */
export function holidayName(ymd: string): string | null {
  return holidays(Number(ymd.slice(0, 4))).get(ymd) ?? null
}
