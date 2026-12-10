// Jagdliche Phasen (Verhalten des Wildes im Jahreslauf) – Grundstock für den Jagdkalender.
// VORSCHLAG – ungeprüft. Zeiträume sind grobe, regional schwankende Richtwerte aus allgemeiner Jagdpraxis.
// In der App unter „Jagdwissen → Kalender“ bearbeitbar (`src/domain/knowledge.ts`).
// KEINE Jagd- oder Schonzeiten – die pflegt der Nutzer selbst.
import { berlinParts } from '../lib/time'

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
  { speciesId: 'rehwild', label: 'Blattzeit', from: '07-15', to: '08-15' },
  { speciesId: 'rehwild', label: 'Haarwechsel (Winterhaar)', from: '09-01', to: '10-15' },
  { speciesId: 'rehwild', label: 'Gehörnabwurf', from: '10-15', to: '12-31' },
  { speciesId: 'rehwild', label: 'Schieben (Gehörn im Bast)', from: '11-01', to: '03-31' },
  // Schwarzwild
  { speciesId: 'schwarzwild', label: 'Rauschzeit', from: '11-01', to: '01-31' },
  { speciesId: 'schwarzwild', label: 'Frischzeit', from: '02-01', to: '04-30' },
  { speciesId: 'schwarzwild', label: 'Sauen im Getreide/Mais', from: '06-15', to: '09-30' },
  { speciesId: 'schwarzwild', label: 'Mast (Eicheln/Bucheckern)', from: '09-15', to: '12-31' },
  // Rotwild
  { speciesId: 'rotwild', label: 'Geweihabwurf', from: '02-15', to: '04-30' },
  { speciesId: 'rotwild', label: 'Kolbenzeit (Geweih im Bast)', from: '03-01', to: '07-31' },
  { speciesId: 'rotwild', label: 'Setzzeit', from: '05-15', to: '06-30' },
  { speciesId: 'rotwild', label: 'Fegen', from: '07-15', to: '08-31' },
  { speciesId: 'rotwild', label: 'Brunft', from: '09-10', to: '10-15' },
  // Damwild
  { speciesId: 'damwild', label: 'Geweihabwurf', from: '04-01', to: '05-15' },
  { speciesId: 'damwild', label: 'Setzzeit', from: '06-01', to: '06-30' },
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
 * dann die übrigen Wildarten. Ausgeschaltete Phasen (`active: false`) fehlen.
 */
export function suggestPhases(
  time: number,
  speciesIds: string[] = [],
  defs: PhaseDef[] = DEFAULT_PHASES,
  names?: Map<string, string>,
): string[] {
  const active = defs.filter((p) => p.active !== false && inPhase(p, time))
  const rank = (p: PhaseDef) => (p.speciesId && speciesIds.includes(p.speciesId) ? 0 : p.speciesId == null ? 1 : 2)
  return [...new Set([...active].sort((a, b) => rank(a) - rank(b)).map((p) => phaseLabel(p, names)))]
}
