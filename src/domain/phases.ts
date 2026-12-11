// Jagdliche Phasen (Verhalten des Wildes im Jahreslauf) – Grundstock für den Jagdkalender.
// VORSCHLAG – ungeprüft. Zeiträume sind grobe, regional schwankende Richtwerte aus allgemeiner Jagdpraxis.
// In der App unter „Jagdwissen → Kalender“ bearbeitbar (`src/domain/knowledge.ts`).
// KEINE Jagd- oder Schonzeiten – die pflegt der Nutzer selbst.
import { berlinParts } from '../lib/time'
import { WILD_CATALOG } from './jagdzeiten/catalog'

export interface PhaseDef {
  /** Wildart (Kennung) oder null = allgemein */
  speciesId: string | null
  label: string
  /** Beginn/Ende als „MM-TT“, darf über den Jahreswechsel gehen */
  from: string
  to: string
  /** Ausgeschaltet (nur im Kalender) – wird nicht vorgeschlagen */
  active?: boolean
}

export const DEFAULT_PHASES: PhaseDef[] = [
  // Rehwild
  { speciesId: 'rehwild', label: 'Fegezeit', from: '03-15', to: '05-31' },
  { speciesId: 'rehwild', label: 'Haarwechsel (Sommerhaar)', from: '04-15', to: '06-15' },
  { speciesId: 'rehwild', label: 'Setzzeit', from: '05-01', to: '06-30' },
  { speciesId: 'rehwild', label: 'Säugezeit (Kitze werden gesäugt)', from: '05-01', to: '12-09' },
  { speciesId: 'rehwild', label: 'Blattzeit', from: '07-15', to: '08-15' },
  { speciesId: 'rehwild', label: 'Haarwechsel (Winterhaar)', from: '09-01', to: '10-15' },
  { speciesId: 'rehwild', label: 'Gehörnabwurf', from: '10-15', to: '12-31' },
  { speciesId: 'rehwild', label: 'Schieben (Gehörn im Bast)', from: '11-01', to: '03-31' },
  // Schwarzwild
  { speciesId: 'schwarzwild', label: 'Rauschzeit', from: '11-01', to: '01-31' },
  { speciesId: 'schwarzwild', label: 'Frischzeit', from: '02-01', to: '04-30' },
  { speciesId: 'schwarzwild', label: 'Säugezeit (Frischlinge werden gesäugt)', from: '02-01', to: '07-31' },
  { speciesId: 'schwarzwild', label: 'Sauen im Getreide/Mais', from: '06-15', to: '09-30' },
  { speciesId: 'schwarzwild', label: 'Mast (Eicheln/Bucheckern)', from: '09-15', to: '12-31' },
  // Rotwild
  { speciesId: 'rotwild', label: 'Geweihabwurf', from: '02-15', to: '04-30' },
  { speciesId: 'rotwild', label: 'Kolbenzeit (Geweih im Bast)', from: '03-01', to: '07-31' },
  { speciesId: 'rotwild', label: 'Setzzeit', from: '05-15', to: '06-30' },
  { speciesId: 'rotwild', label: 'Säugezeit (Kälber werden gesäugt)', from: '05-15', to: '01-31' },
  { speciesId: 'rotwild', label: 'Fegen', from: '07-15', to: '08-31' },
  { speciesId: 'rotwild', label: 'Brunft', from: '09-10', to: '10-15' },
  // Damwild
  { speciesId: 'damwild', label: 'Geweihabwurf', from: '04-01', to: '05-15' },
  { speciesId: 'damwild', label: 'Setzzeit', from: '06-01', to: '06-30' },
  { speciesId: 'damwild', label: 'Säugezeit (Kälber werden gesäugt)', from: '06-01', to: '01-15' },
  { speciesId: 'damwild', label: 'Fegen', from: '08-15', to: '09-15' },
  { speciesId: 'damwild', label: 'Brunft', from: '10-15', to: '11-15' },
  // Raubwild
  { speciesId: 'fuchs', label: 'Ranz', from: '01-01', to: '02-28' },
  { speciesId: 'fuchs', label: 'Jungfüchse am Bau', from: '04-01', to: '06-15' },
  { speciesId: 'fuchs', label: 'Winterbalg', from: '11-15', to: '02-15' },
  { speciesId: 'dachs', label: 'Junge im Bau', from: '02-01', to: '04-30' },
  { speciesId: 'dachs', label: 'Winterruhe (bei Frost)', from: '12-01', to: '02-28' },
  { speciesId: 'waschbaer', label: 'Paarungszeit', from: '01-15', to: '03-15' },
  { speciesId: 'waschbaer', label: 'Junge im Geheck', from: '04-15', to: '07-31' },
  // Niederwild
  { speciesId: 'hase', label: 'Rammelzeit', from: '01-15', to: '03-31' },
  { speciesId: 'hase', label: 'Satzzeit (Junghasen)', from: '03-01', to: '09-30' },
  { speciesId: 'wildgaense', label: 'Zugzeit', from: '10-01', to: '02-28' },
  { speciesId: 'wildenten', label: 'Brutzeit', from: '03-15', to: '06-30' },
  { speciesId: 'wildenten', label: 'Mauser (Erpel flugunfähig)', from: '06-15', to: '08-15' },
  // Weiteres Schalenwild
  { speciesId: 'sikawild', label: 'Geweihabwurf', from: '04-01', to: '05-15' },
  { speciesId: 'sikawild', label: 'Setzzeit', from: '06-01', to: '06-30' },
  { speciesId: 'sikawild', label: 'Säugezeit (Kälber werden gesäugt)', from: '06-01', to: '01-15' },
  { speciesId: 'sikawild', label: 'Fegen', from: '08-15', to: '09-15' },
  { speciesId: 'sikawild', label: 'Brunft', from: '10-01', to: '11-15' },
  { speciesId: 'muffelwild', label: 'Lammzeit', from: '03-15', to: '05-15' },
  { speciesId: 'muffelwild', label: 'Säugezeit (Lämmer werden gesäugt)', from: '03-15', to: '10-31' },
  { speciesId: 'muffelwild', label: 'Brunft', from: '10-15', to: '12-15' },
  { speciesId: 'gamswild', label: 'Setzzeit', from: '05-15', to: '06-15' },
  { speciesId: 'gamswild', label: 'Brunft', from: '11-01', to: '12-15' },
  { speciesId: 'steinwild', label: 'Setzzeit', from: '05-15', to: '06-30' },
  { speciesId: 'steinwild', label: 'Brunft', from: '12-01', to: '01-15' },
  { speciesId: 'elchwild', label: 'Setzzeit', from: '05-01', to: '06-15' },
  { speciesId: 'elchwild', label: 'Brunft', from: '09-01', to: '10-15' },
  { speciesId: 'elchwild', label: 'Geweihabwurf', from: '12-01', to: '02-28' },
  { speciesId: 'wisent', label: 'Kalbezeit', from: '05-01', to: '07-31' },
  { speciesId: 'wisent', label: 'Brunft', from: '08-01', to: '09-30' },
  // Weiteres Raubwild
  { speciesId: 'steinmarder', label: 'Wurfzeit', from: '03-15', to: '04-30' },
  { speciesId: 'steinmarder', label: 'Ranz', from: '06-15', to: '08-15' },
  { speciesId: 'baummarder', label: 'Wurfzeit', from: '03-15', to: '04-30' },
  { speciesId: 'baummarder', label: 'Ranz', from: '06-15', to: '08-15' },
  { speciesId: 'iltis', label: 'Ranz', from: '03-01', to: '04-30' },
  { speciesId: 'iltis', label: 'Wurfzeit', from: '05-01', to: '06-15' },
  { speciesId: 'hermelin', label: 'Wurfzeit', from: '04-01', to: '05-15' },
  { speciesId: 'hermelin', label: 'Ranz', from: '05-01', to: '07-31' },
  { speciesId: 'hermelin', label: 'Winterkleid (weiß)', from: '11-15', to: '03-15' },
  { speciesId: 'mauswiesel', label: 'Fortpflanzungszeit', from: '03-01', to: '08-31' },
  { speciesId: 'marderhund', label: 'Ranz', from: '02-01', to: '03-31' },
  { speciesId: 'marderhund', label: 'Welpen im Bau', from: '04-15', to: '06-30' },
  { speciesId: 'marderhund', label: 'Winterruhe (bei Frost)', from: '12-01', to: '02-28' },
  { speciesId: 'mink', label: 'Ranz', from: '02-15', to: '03-31' },
  { speciesId: 'mink', label: 'Wurfzeit', from: '04-15', to: '05-31' },
  { speciesId: 'goldschakal', label: 'Ranz', from: '01-15', to: '02-28' },
  { speciesId: 'goldschakal', label: 'Welpenzeit', from: '04-01', to: '06-15' },
  { speciesId: 'wolf', label: 'Ranz', from: '01-15', to: '03-15' },
  { speciesId: 'wolf', label: 'Welpenzeit', from: '04-15', to: '06-30' },
  { speciesId: 'luchs', label: 'Ranz', from: '02-15', to: '03-31' },
  { speciesId: 'luchs', label: 'Jungenzeit', from: '05-01', to: '06-30' },
  { speciesId: 'wildkatze', label: 'Ranz', from: '01-15', to: '03-15' },
  { speciesId: 'wildkatze', label: 'Jungenzeit', from: '04-01', to: '05-31' },
  // Weiteres Haarwild
  { speciesId: 'wildkaninchen', label: 'Satzzeit', from: '02-15', to: '09-30' },
  { speciesId: 'schneehase', label: 'Rammelzeit', from: '03-01', to: '04-30' },
  { speciesId: 'schneehase', label: 'Winterkleid (weiß)', from: '11-01', to: '04-15' },
  { speciesId: 'murmeltier', label: 'Winterschlaf', from: '10-01', to: '04-15' },
  { speciesId: 'seehund', label: 'Wurfzeit', from: '06-01', to: '07-15' },
  { speciesId: 'seehund', label: 'Haarwechsel', from: '07-15', to: '08-31' },
  // Federwild
  { speciesId: 'fasan', label: 'Balz', from: '03-15', to: '05-15' },
  { speciesId: 'fasan', label: 'Brutzeit', from: '04-15', to: '06-30' },
  { speciesId: 'rebhuhn', label: 'Paarbildung', from: '02-01', to: '03-31' },
  { speciesId: 'rebhuhn', label: 'Brutzeit', from: '05-01', to: '07-15' },
  { speciesId: 'rebhuhn', label: 'Ketten (Familienverbände)', from: '09-01', to: '02-15' },
  { speciesId: 'wachtel', label: 'Anwesenheit (Zugvogel)', from: '05-01', to: '09-15' },
  { speciesId: 'wildtruthuhn', label: 'Balz', from: '03-15', to: '05-15' },
  { speciesId: 'auerwild', label: 'Balz', from: '04-01', to: '05-15' },
  { speciesId: 'auerwild', label: 'Brutzeit', from: '05-01', to: '06-30' },
  { speciesId: 'birkwild', label: 'Balz', from: '04-01', to: '05-31' },
  { speciesId: 'haselwild', label: 'Frühjahrsbalz', from: '03-15', to: '04-30' },
  { speciesId: 'haselwild', label: 'Herbstbalz', from: '09-15', to: '10-31' },
  { speciesId: 'alpenschneehuhn', label: 'Brutzeit', from: '06-01', to: '07-31' },
  { speciesId: 'wildgaense', label: 'Brutzeit (Graugans)', from: '03-01', to: '05-31' },
  { speciesId: 'wildgaense', label: 'Mauser (flugunfähig)', from: '06-01', to: '07-15' },
  { speciesId: 'saeger', label: 'Wintergäste', from: '11-01', to: '03-15' },
  { speciesId: 'hoeckerschwan', label: 'Brutzeit', from: '04-01', to: '06-15' },
  { speciesId: 'hoeckerschwan', label: 'Mauser (flugunfähig)', from: '07-01', to: '08-31' },
  { speciesId: 'blaesshuhn', label: 'Brutzeit', from: '04-01', to: '06-30' },
  { speciesId: 'haubentaucher', label: 'Brutzeit', from: '04-15', to: '07-31' },
  { speciesId: 'moewen', label: 'Brutzeit', from: '05-01', to: '07-15' },
  { speciesId: 'graureiher', label: 'Brutzeit', from: '02-15', to: '06-30' },
  { speciesId: 'kormoran', label: 'Brutzeit', from: '03-15', to: '06-30' },
  { speciesId: 'kormoran', label: 'Wintergäste', from: '10-01', to: '03-31' },
  { speciesId: 'wildtauben', label: 'Brutzeit (Ringeltaube)', from: '04-01', to: '09-30' },
  { speciesId: 'wildtauben', label: 'Große Trupps auf Feldern', from: '10-01', to: '02-28' },
  { speciesId: 'waldschnepfe', label: 'Frühjahrszug', from: '03-01', to: '04-15' },
  { speciesId: 'waldschnepfe', label: 'Schnepfenstrich (Balzflug)', from: '03-15', to: '06-30' },
  { speciesId: 'waldschnepfe', label: 'Herbstzug', from: '10-15', to: '11-30' },
  { speciesId: 'rabenkraehe', label: 'Brutzeit', from: '03-15', to: '05-31' },
  { speciesId: 'nebelkraehe', label: 'Brutzeit', from: '03-15', to: '05-31' },
  { speciesId: 'elster', label: 'Brutzeit', from: '03-15', to: '05-31' },
  { speciesId: 'eichelhaeher', label: 'Brutzeit', from: '04-15', to: '06-15' },
  { speciesId: 'eichelhaeher', label: 'Eicheln verstecken', from: '09-15', to: '11-15' },
  { speciesId: 'kolkrabe', label: 'Brutzeit', from: '02-01', to: '04-30' },
  { speciesId: 'greife', label: 'Brutzeit (z. B. Mäusebussard)', from: '03-15', to: '06-30' },
  { speciesId: 'falken', label: 'Brutzeit', from: '04-01', to: '06-30' },
  { speciesId: 'grosstrappe', label: 'Balz', from: '04-01', to: '05-15' },
  // Allgemein (Landwirtschaft) – Richtwerte für flaches Tiefland (z. B. Niedersachsen), je nach Jahr/Region ± 2–3 Wochen
  // Frühjahr
  { speciesId: null, label: 'Gülle/Dünger auf Acker und Grünland', from: '02-01', to: '04-30' },
  { speciesId: null, label: 'Sommergetreide-Aussaat', from: '03-01', to: '04-15' },
  { speciesId: null, label: 'Zuckerrüben-Aussaat', from: '03-20', to: '04-25' },
  { speciesId: null, label: 'Kartoffeln legen', from: '04-01', to: '05-10' },
  { speciesId: null, label: 'Rapsblüte', from: '04-15', to: '05-20' },
  { speciesId: null, label: 'Maisaussaat (Maislegen)', from: '04-20', to: '05-20' },
  { speciesId: null, label: 'Wildacker-Aussaat', from: '04-15', to: '06-15' },
  // Sommer
  { speciesId: null, label: 'Erster Grünlandschnitt (Mahd)', from: '05-01', to: '06-10' },
  { speciesId: null, label: 'Kitzrettung vor der Mahd', from: '05-01', to: '06-20' },
  { speciesId: null, label: 'Weitere Grünlandschnitte', from: '06-15', to: '09-30' },
  { speciesId: null, label: 'Mais hoch (Deckung bis zur Ernte)', from: '07-01', to: '10-31' },
  { speciesId: null, label: 'Wintergersten-Ernte', from: '06-25', to: '07-20' },
  { speciesId: null, label: 'Rapsernte', from: '07-05', to: '08-05' },
  { speciesId: null, label: 'Getreideernte', from: '07-15', to: '08-31' },
  { speciesId: null, label: 'Stoppelumbruch / Zwischenfrucht-Aussaat', from: '08-01', to: '09-15' },
  // Herbst
  { speciesId: null, label: 'Rapsaussaat', from: '08-15', to: '09-10' },
  { speciesId: null, label: 'Kartoffelernte', from: '08-20', to: '10-31' },
  { speciesId: null, label: 'Maisernte', from: '09-15', to: '10-31' },
  { speciesId: null, label: 'Zuckerrüben-Rodung', from: '09-15', to: '12-15' },
  { speciesId: null, label: 'Wintergetreide-Aussaat', from: '09-20', to: '11-15' },
  { speciesId: null, label: 'Körnermais-Ernte', from: '10-10', to: '11-30' },
  // Wald und Revier
  { speciesId: null, label: 'Brut- und Setzzeit (Hunde an die Leine, Ruhe)', from: '04-01', to: '07-15' },
  { speciesId: null, label: 'Holzeinschlag im Wald (Unruhe)', from: '10-01', to: '03-15' },
  { speciesId: null, label: 'Bewegungsjagden (Drückjagden)', from: '10-15', to: '01-31' },
]

const SPECIES_NAMES: Record<string, string> = {
  ...Object.fromEntries(WILD_CATALOG.map((a) => [a.id, a.name])),
  rehwild: 'Rehwild',
  schwarzwild: 'Schwarzwild',
  rotwild: 'Rotwild',
  damwild: 'Damwild',
  fuchs: 'Fuchs',
  dachs: 'Dachs',
  waschbaer: 'Waschbär',
  hase: 'Hase',
  wildgaense: 'Wildgänse',
  wildenten: 'Wildenten',
}

const md = (s: string) => {
  const [m, d] = s.split('-').map(Number)
  return m * 100 + d
}

/** Liegt der Tag (Berliner Datum) in der Phase? Über den Jahreswechsel möglich. */
export function inPhase(p: PhaseDef, time: number): boolean {
  const { month, day } = berlinParts(new Date(time))
  const x = month * 100 + day
  const a = md(p.from)
  const b = md(p.to)
  return a <= b ? x >= a && x <= b : x >= a || x <= b
}

/** Anzeigename, z. B. „Blattzeit (Rehwild)“ */
export const phaseLabel = (p: PhaseDef, names?: Map<string, string>) =>
  p.speciesId ? `${p.label} (${names?.get(p.speciesId) ?? SPECIES_NAMES[p.speciesId] ?? p.speciesId})` : p.label

/**
 * Phasen, die zum Datum passen. Mit Zielwildarten: deren Phasen zuerst, dann allgemeine,
 * dann die übrigen Wildarten; innerhalb davon kurze (besondere) Phasen vor langen (z. B. Blattzeit vor Säugezeit).
 * Ausgeschaltete Phasen (`active: false`) fehlen.
 */
export function suggestPhases(
  time: number,
  speciesIds: string[] = [],
  defs: PhaseDef[] = DEFAULT_PHASES,
  names?: Map<string, string>,
): string[] {
  const active = defs.filter((p) => p.active !== false && inPhase(p, time))
  const rank = (p: PhaseDef) => (p.speciesId && speciesIds.includes(p.speciesId) ? 0 : p.speciesId == null ? 1 : 2)
  const len = (p: PhaseDef) => {
    const d = md(p.to) - md(p.from)
    return d >= 0 ? d : d + 1231
  }
  return [...new Set([...active].sort((a, b) => rank(a) - rank(b) || len(a) - len(b)).map((p) => phaseLabel(p, names)))]
}
