// Amtliche Jagdzeiten: Bund (JagdzeitV) und alle 16 Länder.
// Abgeschrieben aus den amtlichen Gesetzes-Portalen von Bund und Ländern, Stand der Prüfung: 10.12.2026.
// NICHT von einer KI erfunden – auf ausdrücklichen Wunsch des Nutzers recherchiert und eingetragen.
// Wird nur auf Knopfdruck in die eigene Tabelle übernommen und ist danach normal bearbeitbar.
//
// Schreibweise der Zeiträume: „MMTT-MMTT“, mehrere mit Komma, „ganz“ = ganzjährig, „keine“ = keine Jagdzeit.
// Länder mit `base: 'bund'` weichen nur teilweise vom Bund ab: Eine Zeile ersetzt die Bundes-Zeile mit
// gleichem Namen (oder „Name (…)“), alles andere gilt wie im Bund. `nur(...)` ersetzt die ganze Wildart.
// Länder mit `base: 'eigen'` haben eine vollständige eigene Liste: nicht genannte Arten = keine Jagdzeit.

export interface ZRow {
  label: string
  ranges: [string, string][]
  note?: string
  closed?: boolean
}
export interface Nur {
  nur: ZRow[]
}
export type ArtSpec = ZRow[] | Nur

export interface LandDef {
  code: string
  name: string
  base: 'bund' | 'eigen'
  /** Kurzangabe der Rechtsgrundlage */
  quelle: string
  url: string
  /** Fassung/Stand laut Portal */
  stand: string
  hinweise: string[]
  arten: Record<string, ArtSpec>
}

export const GEPRUEFT_AM = '10.12.2026'

const parse = (spec: string): [string, string][] =>
  spec === 'ganz'
    ? [['01-01', '12-31']]
    : spec.split(',').map((part) => {
        const [x, y] = part.trim().split('-')
        return [`${x.slice(0, 2)}-${x.slice(2)}`, `${y.slice(0, 2)}-${y.slice(2)}`] as [string, string]
      })

/** Zeile: Bezeichnung, Zeitraum („0801-0131“, „ganz“, „keine“), Hinweis */
export const z = (label: string, spec: string, note?: string): ZRow =>
  spec === 'keine' ? { label, ranges: [], closed: true, ...(note ? { note } : {}) } : { label, ranges: parse(spec), ...(note ? { note } : {}) }
const nur = (...rows: ZRow[]): Nur => ({ nur: rows })
/** Alt/Jung als eigene Zeilen (ersetzt die Wildart ganz) */
const aj = (alt: string, jung: string, noteAlt?: string, noteJung?: string) => nur(z('Alt', alt, noteAlt), z('Jung', jung, noteJung))
const keineAll = (labels: string[], note?: string) => labels.map((l) => z(l, 'keine', note))
const same = (labels: string[], spec: string, note?: string) => labels.map((l) => z(l, spec, note))

const HIRSCHE = ['Hirsche', 'Alttiere', 'Schmalspießer', 'Schmaltiere', 'Kälber']
const SAUEN = ['Keiler', 'Bachen', 'Überläufer', 'Frischlinge']
const ENTEN8 = ['Pfeifente', 'Krickente', 'Spießente', 'Bergente', 'Reiherente', 'Tafelente', 'Samtente', 'Trauerente']
const MOEWEN5 = ['Lachmöwe', 'Sturmmöwe', 'Silbermöwe', 'Mantelmöwe', 'Heringsmöwe']
const ELTERN = 'Elterntierschutz beachten (§ 22 Abs. 4 BJagdG): führende Bachen nicht'
export const WOLF_BUND =
  'keine freie Jagdzeit: nur nach § 22d BJagdG – mit revierübergreifendem Managementplan 01.07.–31.10. nach dessen Maßgabe, sonst nur mit Genehmigung/Anordnung der Behörde (z. B. nach Rissen)'

// ---------------------------------------------------------------- Bund

export const BUND: { quelle: string; url: string; stand: string; arten: Record<string, ZRow[]> } = {
  quelle: 'Verordnung über die Jagdzeiten (JagdzeitV) des Bundes',
  url: 'https://www.gesetze-im-internet.de/jagdzeitv_1977/',
  stand: 'zuletzt geändert 07.03.2018',
  arten: {
    rotwild: [z('Hirsche', '0801-0131'), z('Alttiere', '0801-0131'), z('Schmalspießer', '0601-0228'), z('Schmaltiere', '0601-0131'), z('Kälber', '0801-0228')],
    damwild: [z('Hirsche', '0901-0131'), z('Alttiere', '0901-0131'), z('Schmalspießer', '0701-0228'), z('Schmaltiere', '0701-0131'), z('Kälber', '0901-0228')],
    sikawild: [z('Hirsche', '0901-0131'), z('Alttiere', '0901-0131'), z('Schmalspießer', '0701-0228'), z('Schmaltiere', '0701-0131'), z('Kälber', '0901-0228')],
    rehwild: [z('Böcke', '0501-1015'), z('Schmalrehe', '0501-0131'), z('Ricken', '0901-0131'), z('Kitze', '0901-0228')],
    gamswild: [z('Gamswild', '0801-1215')],
    muffelwild: [z('Muffelwild', '0801-0131')],
    schwarzwild: SAUEN.map((l) => z(l, 'ganz', l === 'Bachen' ? ELTERN : undefined)),
    hase: [z('Feldhase', '1001-0115')],
    wildkaninchen: [z('Wildkaninchen', 'ganz')],
    fuchs: [z('Fuchs', 'ganz')],
    steinmarder: [z('Steinmarder', '1016-0228')],
    baummarder: [z('Baummarder', '1016-0228')],
    iltis: [z('Iltis', '0801-0228')],
    hermelin: [z('Hermelin', '0801-0228')],
    mauswiesel: [z('Mauswiesel', '0801-0228')],
    dachs: [z('Dachs', '0801-1031')],
    rebhuhn: [z('Rebhuhn', '0901-1215')],
    fasan: [z('Fasan', '1001-0115')],
    wildtruthuhn: [z('Truthahn', '0315-0515,1001-0115'), z('Truthenne', '1001-0115')],
    wildtauben: [z('Ringeltaube', '1101-0220'), z('Türkentaube', '1101-0220')],
    hoeckerschwan: [z('Höckerschwan', '1101-0220')],
    wildgaense: [
      z('Graugans', '0801-0831,1101-0115'),
      z('Kanadagans', '1101-0115'),
      z('Blässgans', '1101-0115'),
      z('Saatgans', '1101-0115'),
      z('Ringelgans', '1101-0115'),
    ],
    wildenten: [z('Stockente', '0901-0115'), ...same(ENTEN8, '1001-0115')],
    waldschnepfe: [z('Waldschnepfe', '1016-0115')],
    blaesshuhn: [z('Blässhuhn', '0911-0220')],
    moewen: same(MOEWEN5, '1001-0210'),
    wolf: [z('Wolf', 'keine', WOLF_BUND)],
  },
}

// ---------------------------------------------------------------- Länder

const NI: LandDef = {
  code: 'ni',
  name: 'Niedersachsen',
  base: 'bund',
  quelle: 'DVO-NJagdG §§ 2, 3',
  url: 'https://voris.wolterskluwer-online.de/',
  stand: 'Fassung gültig ab 06.10.2026',
  hinweise: [
    'Vogelschutzgebiete laut Anlage 1 DVO-NJagdG (V01, V03, V04, V06, V09, V10, V16, V18, V27, V35, V37, V39, V42, V63, V64, V65).',
    'Elterntierschutz: § 22 Abs. 4 BJagdG und DVO-NJagdG beachten – auch bei ganzjähriger Jagdzeit.',
  ],
  arten: {
    rotwild: [z('Kälber', '0801-0131'), z('Schmalspießer', '0401-0515,0801-0131'), z('Schmaltiere', '0401-0515,0801-0131')],
    damwild: [z('Hirsche', '0801-0131'), z('Kälber', '0901-0131'), z('Schmalspießer', '0401-0515,0801-0131'), z('Schmaltiere', '0401-0515,0801-0131')],
    sikawild: [z('Hirsche', '0801-0131'), z('Kälber', '0901-0131'), z('Schmalspießer', '0801-0131'), z('Schmaltiere', '0801-0131')],
    rehwild: [z('Böcke', '0401-0131'), z('Schmalrehe', '0401-0515,0901-0131'), z('Kitze', '0901-0131')],
    hase: [z('Feldhase', '1001-1231')],
    wildkaninchen: aj('1001-0215', 'ganz'),
    fuchs: aj('0616-0228', 'ganz'),
    dachs: aj('0801-0131', 'ganz'),
    steinmarder: [z('Steinmarder', '0916-0228')],
    baummarder: [z('Baummarder', '0916-0228')],
    mauswiesel: [z('Mauswiesel', 'keine')],
    waschbaer: aj('0716-0331', 'ganz'),
    marderhund: aj('0901-0228', 'ganz'),
    mink: aj('0801-0228', 'ganz'),
    nutria: [z('Nutria (Sumpfbiber)', 'ganz')],
    rebhuhn: [z('Rebhuhn', '0916-1130')],
    wildtruthuhn: keineAll(['Truthahn', 'Truthenne']),
    wildtauben: [
      z(
        'Ringeltaube (Alttauben)',
        '0820-0331',
        '20.08.–31.10. und 21.02.–31.03. nur zur Schadensabwehr: Alttauben, die in Trupps auf Acker-, Grünland-Neueinsaaten oder Baumschulen einfallen',
      ),
      z('Ringeltaube (Jungtauben)', 'ganz', '21.02.–31.03. nur zur Schadensabwehr'),
      z('Türkentaube', '1101-1231'),
    ],
    hoeckerschwan: [
      z('Höckerschwan', '1101-0220', 'nur zur Schadensabwehr (Trupps auf Ackerkulturen/Grünland-Neueinsaaten); in Vogelschutzgebieten nur 01.11.–30.11.'),
    ],
    wildgaense: [
      z('Graugans', '0716-0215', 'in Vogelschutzgebieten nur 16.07.–30.11.'),
      z('Kanadagans', '0716-0215', 'in Vogelschutzgebieten nur 16.07.–30.11.'),
      z('Nilgans (alt)', '0716-0131'),
      z('Nilgans (jung)', 'ganz'),
      z(
        'Nonnengans',
        '0801-0115',
        'nur nach § 45 Abs. 7 BNatSchG: 01.08.–31.10. nur im Rahmen festgesetzter Abschusszahlen; 01.11.–15.01. nur in den Landkreisen Aurich, Cuxhaven, Friesland, Leer, Stade, Wesermarsch, Wittmund und der Stadt Emden, außerhalb von Vogelschutzgebieten, zur Schadensabwehr nach Feststellung durch Sachverständige',
      ),
      ...keineAll(['Blässgans', 'Saatgans', 'Ringelgans']),
    ],
    wildenten: keineAll(['Spießente', 'Bergente', 'Reiherente', 'Tafelente', 'Samtente', 'Trauerente']),
    waldschnepfe: [z('Waldschnepfe', '1016-1231')],
    moewen: keineAll(['Lachmöwe', 'Sturmmöwe', 'Mantelmöwe', 'Heringsmöwe']),
    rabenkraehe: [z('Rabenkrähe', '0801-0220')],
    elster: [z('Elster', '0801-0228')],
    wolf: [
      z(
        'Wolf',
        'keine',
        'keine freie Jagdzeit: nur nach Managementplan bzw. behördlicher Regelung (§ 22d BJagdG; DVO-NJagdG: Jungwölfe ab 01.07., übrige ab 01.11. bis Ende Februar – nur in festgelegten Gebieten/Fällen)',
      ),
    ],
    kormoran: [z('Kormoran', 'keine', 'kein Wild nach Jagdrecht – Regelung nach Naturschutzrecht (Kormoranverordnung)')],
  },
}

const NW: LandDef = {
  code: 'nw',
  name: 'Nordrhein-Westfalen',
  base: 'eigen',
  quelle: 'Landesjagdzeitenverordnung NRW (LJZeitVO)',
  url: 'https://recht.nrw.de/',
  stand: 'Fassung vom 29.03.2024',
  hinweise: [
    'Vollständige Landesliste: Arten ohne Jagdzeit in der LJZeitVO sind ganzjährig geschont.',
    'Schwarzwild ist befristet bis 31.01.2028 ganzjährig frei (§ 1 Abs. 3 LJZeitVO).',
    'Rebhuhn: Schonzeit bis 31.12.2027.',
    'Elterntierschutz: § 22 Abs. 4 BJagdG beachten.',
  ],
  arten: {
    rotwild: [...same(['Hirsche', 'Alttiere', 'Kälber'], '0801-0131'), ...same(['Schmalspießer', 'Schmaltiere'], '0501-0531,0801-0131')],
    damwild: [...same(['Hirsche', 'Alttiere', 'Kälber'], '0801-0131'), ...same(['Schmalspießer', 'Schmaltiere'], '0501-0531,0801-0131')],
    sikawild: [...same(['Hirsche', 'Alttiere', 'Kälber'], '0801-0131'), ...same(['Schmalspießer', 'Schmaltiere'], '0501-0531,0801-0131')],
    rehwild: [z('Böcke', '0501-0131'), z('Schmalrehe', '0501-0531,0901-0131'), z('Ricken', '0901-0131'), z('Kitze', '0901-0131')],
    muffelwild: [z('Muffelwild', '0801-0131')],
    schwarzwild: [
      ...same(['Keiler', 'Bachen', 'Überläufer'], 'ganz', 'befristet bis 31.01.2028 ganzjährig (§ 1 Abs. 3 LJZeitVO), danach 01.08.–31.01.; Elterntierschutz beachten'),
      z('Frischlinge', 'ganz'),
    ],
    hase: [z('Feldhase', '1016-1231')],
    wildkaninchen: aj('1016-0228', 'ganz'),
    fuchs: aj('0716-0228', 'ganz'),
    dachs: aj('0901-1231', 'ganz'),
    steinmarder: [z('Steinmarder', '1016-0228')],
    iltis: [z('Iltis', '1016-0228')],
    hermelin: [z('Hermelin', '0901-0228')],
    mink: [z('Mink', '1016-0228')],
    waschbaer: aj('0801-0228', 'ganz'),
    marderhund: aj('0901-0228', 'ganz'),
    rebhuhn: [z('Rebhuhn', 'keine', 'Jagdzeit 01.09.–15.12. ruht: Schonzeit bis 31.12.2027 (LJZeitVO)')],
    fasan: [z('Fasan', '1016-0115')],
    wildtruthuhn: [z('Truthahn', '0316-0430')],
    wildtauben: [z('Ringeltaube', '1101-0220')],
    hoeckerschwan: [z('Höckerschwan', '1101-0220')],
    wildgaense: [
      z('Graugans', '0716-0131', 'in den Vogelschutzgebieten „Unterer Niederrhein“ und „Weseraue“ Schonzeit 15.10.–31.01.'),
      z('Kanadagans', '0716-0131', 'in den Vogelschutzgebieten „Unterer Niederrhein“ und „Weseraue“ Schonzeit 15.10.–31.01.'),
      z('Nilgans (alt)', '0716-0131', 'in den Vogelschutzgebieten „Unterer Niederrhein“ und „Weseraue“ Schonzeit 15.10.–31.01.'),
      z('Nilgans (jung)', 'ganz'),
    ],
    wildenten: [z('Stockente', '0916-0115')],
    waldschnepfe: [z('Waldschnepfe', '1016-0115')],
    rabenkraehe: [z('Rabenkrähe', '0801-0310')],
    elster: [z('Elster', '0801-0228')],
  },
}

const BY: LandDef = {
  code: 'by',
  name: 'Bayern',
  base: 'eigen',
  quelle: 'AVBayJG § 19',
  url: 'https://www.gesetze-bayern.de/',
  stand: 'Fassung gültig ab 31.10.2026',
  hinweise: [
    'Vollständige Landesliste: Arten ohne Jagdzeit sind ganzjährig geschont.',
    'Fischotter und Wolf nur mit Ausnahme nach Naturschutzrecht.',
    'Elterntierschutz: § 22 Abs. 4 BJagdG beachten.',
  ],
  arten: {
    rotwild: [z('Hirsche', '0801-0115'), z('Alttiere', '0716-0115'), z('Schmalspießer', '0501-0115'), z('Schmaltiere', '0501-0115'), z('Kälber', '0716-0115')],
    damwild: [z('Hirsche', '0901-0131'), z('Alttiere', '0901-0131'), z('Schmalspießer', '0701-0131'), z('Schmaltiere', '0701-0131'), z('Kälber', '0901-0131')],
    sikawild: [z('Hirsche', '0901-0131'), z('Alttiere', '0901-0131'), z('Schmalspießer', '0701-0131'), z('Schmaltiere', '0701-0131'), z('Kälber', '0901-0131')],
    rehwild: [z('Böcke', '0416-1015'), z('Schmalrehe', '0416-0115'), z('Ricken (Geißen)', '0901-0115'), z('Kitze', '0901-0115')],
    gamswild: [z('Gamswild', '0801-1215')],
    muffelwild: [z('Muffelwild', '0801-0131')],
    schwarzwild: SAUEN.map((l) => z(l, 'ganz', l === 'Bachen' ? ELTERN : undefined)),
    hase: [z('Feldhase', '1016-1231')],
    wildkaninchen: [z('Wildkaninchen', 'ganz')],
    fuchs: [z('Fuchs', 'ganz')],
    steinmarder: aj('0801-0228', '0601-0228'),
    baummarder: [z('Baummarder', '1016-0228')],
    iltis: [z('Iltis', '0801-0228')],
    hermelin: [z('Hermelin', '0801-0228')],
    mauswiesel: [z('Mauswiesel', '0801-0228')],
    dachs: aj('0801-0131', '0416-0131'),
    waschbaer: [z('Waschbär', 'ganz')],
    marderhund: [z('Marderhund', 'ganz')],
    nutria: [z('Nutria (Sumpfbiber)', 'ganz')],
    mink: [z('Mink', 'ganz')],
    goldschakal: [z('Goldschakal', 'keine', 'jagdbar, aber keine Jagdzeit')],
    fischotter: [z('Fischotter', 'keine', 'nur mit Ausnahme nach Naturschutzrecht')],
    wolf: [z('Wolf', 'keine', 'nur mit Ausnahme nach Naturschutzrecht bzw. § 22d BJagdG')],
    rebhuhn: [z('Rebhuhn', '0901-1031')],
    fasan: [z('Fasan', '1001-1231')],
    wildtruthuhn: [z('Truthahn', '0315-0515,1001-0115'), z('Truthenne', '1001-0115')],
    wildtauben: [
      z('Ringeltaube', '1101-0220'),
      z('Ringeltaube (Alttauben, nur Schadensabwehr)', '0221-0331,0820-1031', 'nur zur Schadensabwehr, Trupps ab 3 Tauben'),
      z('Ringeltaube (Jungtauben, nur Schadensabwehr)', '0221-1031', 'nur zur Schadensabwehr, Trupps ab 3 Tauben'),
      z('Türkentaube', '1101-0220'),
    ],
    hoeckerschwan: [z('Höckerschwan', '1101-0220')],
    wildgaense: [
      z('Graugans', '0801-0228'),
      z('Graugans (sitzende Jungvögel)', '0701-0731'),
      z('Kanadagans', '0801-0228'),
      z('Kanadagans (sitzende Jungvögel)', '0701-0731'),
      z('Nilgans', 'ganz'),
      z('Rostgans (alt)', '0901-0228'),
      z('Rostgans (jung)', 'ganz'),
      ...same(['Blässgans', 'Saatgans', 'Ringelgans'], '1101-0115'),
    ],
    wildenten: [z('Stockente', '0901-0115'), ...same(ENTEN8, '1001-0115')],
    waldschnepfe: [z('Waldschnepfe', '1016-0115')],
    blaesshuhn: [z('Blässhuhn', '0911-0220')],
    moewen: same(MOEWEN5, '1001-0210'),
    graureiher: [z('Graureiher', '0916-1031', 'nur im Umkreis von 200 m um Fischereigewässer')],
    eichelhaeher: [z('Eichelhäher', '0716-0314')],
    elster: [z('Elster', '0716-0314')],
    rabenkraehe: [z('Rabenkrähe', '0716-0314')],
    nebelkraehe: [z('Nebelkrähe', '0716-0314')],
  },
}

const BW_GANZ = 'ganzjährig, aber allgemeine Schonzeit 16.02.–15.04. (§ 41 Abs. 2 JWMG)'
const BW_SCHUTZ = 'Schutzmanagement (Anlage JWMG) – keine Jagdzeit'
const BW: LandDef = {
  code: 'bw',
  name: 'Baden-Württemberg',
  base: 'eigen',
  quelle: 'DVO JWMG § 10 und JWMG § 41',
  url: 'https://www.landesrecht-bw.de/',
  stand: 'DVO JWMG gültig ab 22.01.2026; JWMG-Anlage Fassung 24.10.2024',
  hinweise: [
    'Allgemeine Schonzeit 16.02.–15.04. für alle Wildtiere (§ 41 Abs. 2 JWMG). „Ganzjährig“ heißt deshalb 16.04.–15.02. Ausnahme Schwarzwild: im Feld und im 200-m-Waldrandstreifen auch in der allgemeinen Schonzeit, im März bei Schnee im ganzen Wald.',
    'Arten ohne Jagdzeit sind ganzjährig geschont (§ 41 Abs. 1 JWMG).',
    'Elterntierschutz gilt auch bei Arten ohne Schonzeit.',
  ],
  arten: {
    rotwild: [...same(['Hirsche', 'Alttiere', 'Kälber'], '0801-0131'), ...same(['Schmalspießer', 'Schmaltiere'], '0501-0615,0801-0131')],
    damwild: [...same(['Hirsche', 'Alttiere'], '0901-0131'), z('Kälber', '0901-0131'), ...same(['Schmalspießer', 'Schmaltiere'], '0501-0531,0801-0131')],
    sikawild: [z('Hirsche', '0501-0131'), z('Alttiere', '0801-0131'), ...same(['Schmalspießer', 'Schmaltiere'], '0501-0131'), z('Kälber', '0801-0131')],
    rehwild: [z('Böcke', '0501-0131'), z('Schmalrehe', '0501-0131'), z('Ricken', '0901-0131'), z('Kitze', '0901-0131')],
    gamswild: [z('Böcke', '0901-0131'), z('Geißen', '0901-0131'), z('Jahrlinge', '0701-0131'), z('Kitze', '0901-0131')],
    muffelwild: [z('Widder', '0501-0531,0901-0131'), z('Schafe', '0901-0131'), z('Lämmer', '0901-0131')],
    schwarzwild: [
      z('Schwarzwild – Feld und 200-m-Waldrandstreifen', 'ganz', 'Elterntierschutz beachten'),
      z('Schwarzwild – im Wald', '0416-0215', 'im März bei geschlossener Schneedecke auch im ganzen Wald; Elterntierschutz beachten'),
    ],
    hase: [z('Feldhase', '1001-1231')],
    wildkaninchen: aj('1001-0215', '0416-0215'),
    fuchs: [
      z(
        'Fuchs',
        '0701-0215',
        'in Gebieten mit besonderem Fachkonzept (Niederwild-Hegegemeinschaft) zusätzlich Jungfüchse 16.04.–30.06. und Füchse bis Ende Februar',
      ),
    ],
    steinmarder: [z('Steinmarder', '1001-0215')],
    baummarder: [z('Baummarder', '1001-0215')],
    iltis: [z('Iltis', '1001-0215')],
    hermelin: [z('Hermelin', '1001-0215')],
    dachs: aj('0801-1231', '0601-1231'),
    marderhund: [z('Marderhund', '0416-0215', BW_GANZ)],
    waschbaer: [z('Waschbär', '0416-0215', BW_GANZ)],
    nutria: [z('Nutria (Sumpfbiber)', '0416-0215', BW_GANZ)],
    mink: [z('Mink', '0416-0215', BW_GANZ)],
    luchs: [z('Luchs', 'keine', BW_SCHUTZ)],
    wildkatze: [z('Wildkatze', 'keine', BW_SCHUTZ)],
    auerwild: [z('Auerwild', 'keine', BW_SCHUTZ)],
    haselwild: [z('Haselwild', 'keine', BW_SCHUTZ)],
    rebhuhn: [z('Rebhuhn', 'keine', BW_SCHUTZ)],
    greife: [z('Greifvögel (Habicht, Bussard, Adler …)', 'keine', `${BW_SCHUTZ} (Habicht)`)],
    falken: [z('Falken', 'keine', `${BW_SCHUTZ} (Wanderfalke)`)],
    kormoran: [z('Kormoran', 'keine', BW_SCHUTZ)],
    fasan: [z('Fasan', '1001-1231')],
    wildtauben: [z('Ringeltaube', '1101-0210'), z('Türkentaube', '1101-0210'), z('Hohltaube', 'keine', BW_SCHUTZ)],
    hoeckerschwan: [z('Höckerschwan', '1101-0115')],
    wildgaense: [
      z('Graugans (alt)', '0801-0131'),
      z('Graugans (jung)', '0416-0215', BW_GANZ),
      z('Kanadagans (alt)', '0801-0215'),
      z('Kanadagans (jung)', '0416-0215', BW_GANZ),
      z('Nilgans', '0416-0215', BW_GANZ),
      z('Rostgans', '0416-0215', BW_GANZ),
      ...keineAll(['Nonnengans', 'Blässgans', 'Saatgans', 'Ringelgans', 'Streifengans'], BW_SCHUTZ),
    ],
    wildenten: [
      z('Stockente', '0901-0115'),
      z('Schnatterente', '0901-0115'),
      ...same(['Pfeifente', 'Krickente', 'Reiherente', 'Tafelente'], '1001-0115'),
      ...keineAll(['Spießente', 'Knäkente', 'Bergente', 'Samtente', 'Trauerente', 'Übrige Wildenten'], BW_SCHUTZ),
    ],
    blaesshuhn: [z('Blässhuhn', '1001-0115')],
    waldschnepfe: [z('Waldschnepfe', '1001-1231')],
    rabenkraehe: [z('Rabenkrähe', '0801-0215', 'nicht in Naturschutzgebieten und bei Naturdenkmalen')],
    elster: [z('Elster', '0801-0215', 'nicht in Naturschutzgebieten und bei Naturdenkmalen')],
  },
}

const HE: LandDef = {
  code: 'he',
  name: 'Hessen',
  base: 'bund',
  quelle: 'Hessische Jagdverordnung (Änderung vom 03.03.2026, GVBl. 2026 Nr. 14)',
  url: 'https://www.rv.hessenrecht.hessen.de/',
  stand: 'in Kraft seit 01.04.2026',
  hinweise: [
    'Nicht abweichend geregelte Arten (z. B. Fuchs, Baummarder, Iltis, Hermelin, Mauswiesel, Waldschnepfe) folgen der JagdzeitV des Bundes.',
    'Rebhuhn und Blässhuhn: Jagd entfällt bei zu geringem Besatz (§ 2 Abs. 5 HJagdV).',
    'Elterntierschutz: § 22 Abs. 4 BJagdG beachten.',
  ],
  arten: {
    rotwild: [z('Kälber', '0801-0131'), z('Schmalspießer', '0401-0531,0801-0131'), z('Schmaltiere', '0401-0531,0801-0131')],
    damwild: [z('Kälber', '0901-0131'), z('Schmalspießer', '0401-0531,0801-0131'), z('Schmaltiere', '0401-0531,0801-0131')],
    sikawild: [z('Kälber', '0901-0131'), z('Schmalspießer', '0401-0531,0801-0131'), z('Schmaltiere', '0401-0531,0801-0131')],
    muffelwild: nur(
      z('Widder', '0801-0131'),
      z('Schafe', '0801-0131'),
      z('Lämmer', '0801-0131'),
      z('Jährlingswidder', '0401-0531,0801-0131'),
      z('Schmalschafe', '0401-0531,0801-0131'),
    ),
    rehwild: [z('Böcke', '0401-0131'), z('Schmalrehe', '0401-0131'), z('Kitze', '0901-0131')],
    hase: [z('Feldhase', '1001-1231')],
    dachs: aj('0801-1231', '0601-1231'),
    muntjak: [z('Chinesischer Muntjak', 'ganz')],
    marderhund: [z('Marderhund', 'ganz')],
    mink: [z('Mink', 'ganz')],
    nutria: [z('Nutria (Sumpfbiber)', 'ganz')],
    nasenbaer: [z('Roter Nasenbär', 'ganz')],
    waschbaer: [z('Waschbär', 'ganz')],
    wolfshybrid: [z('Wolf-Hund-Hybride', 'ganz')],
    goldschakal: [z('Goldschakal', 'keine')],
    wolf: [z('Wolf', 'keine', WOLF_BUND)],
    fasan: nur(z('Fasanenhähne', '1001-0115'), z('Fasanenhennen', 'keine')),
    rebhuhn: [z('Rebhuhn', '1001-1031', 'nur, wenn nicht wegen zu geringen Besatzes geschont (§ 2 Abs. 5)')],
    wildtruthuhn: keineAll(['Truthahn', 'Truthenne']),
    wildtauben: [z('Ringeltaube (alt)', '1101-0210'), z('Ringeltaube (jung)', '0701-0210'), z('Türkentaube', 'keine')],
    hoeckerschwan: [z('Höckerschwan', '1101-1231')],
    wildgaense: [
      z('Graugans', '0801-0115', 'Ausnahmen nach § 2 Abs. 3 beachten'),
      z('Kanadagans', '0801-0115'),
      z('Nilgans', 'ganz'),
      z('Rostgans (alt)', '0901-0115'),
      z('Rostgans (jung)', 'ganz'),
      ...keineAll(['Blässgans', 'Saatgans', 'Ringelgans']),
    ],
    wildenten: [z('Stockente', '0901-0115'), ...keineAll(ENTEN8), z('Schwarzkopf-Ruderente', 'ganz')],
    blaesshuhn: [z('Blässhuhn', '1001-0115', 'nicht bei unzureichendem Besatz')],
    moewen: keineAll(MOEWEN5),
    elster: [z('Elster', '0801-0131')],
    rabenkraehe: [z('Rabenkrähe', '0801-0215')],
    pharaonenibis: [z('Pharaonenibis', 'ganz')],
  },
}

const HB: LandDef = {
  code: 'hb',
  name: 'Bremen',
  base: 'bund',
  quelle: 'Bremische Jagdzeitenverordnung',
  url: 'https://www.transparenz.bremen.de/',
  stand: 'Fassung vom 03.06.2019 (spätere Änderung nicht gefunden)',
  hinweise: ['Nicht abweichend geregelte Arten folgen der JagdzeitV des Bundes.', 'Elterntierschutz: § 22 Abs. 4 BJagdG beachten.'],
  arten: {
    rehwild: [z('Schmalrehe', '0901-0131'), z('Kitze', '0901-0131')],
    dachs: [z('Dachs', 'keine')],
    steinmarder: [z('Steinmarder', '1101-0131')],
    baummarder: [z('Baummarder', '1101-0131')],
    iltis: [z('Iltis', '0901-0131')],
    hermelin: [z('Hermelin', '0901-0131')],
    nutria: [z('Nutria (Sumpfbiber)', 'ganz', 'auch Elterntiere dürfen bejagt werden')],
    waschbaer: aj('0716-0331', 'ganz'),
    marderhund: aj('0901-0228', 'ganz'),
    rebhuhn: [z('Rebhuhn', 'keine')],
    birkwild: [z('Birkwild', 'keine')],
    wildgaense: [z('Nilgans', '0801-0115')],
    wildenten: keineAll(['Reiherente', 'Tafelente', 'Knäkente']),
  },
}

const SN: LandDef = {
  code: 'sn',
  name: 'Sachsen',
  base: 'bund',
  quelle: 'Sächsische Jagdverordnung (SächsJagdVO) § 4',
  url: 'https://www.revosax.sachsen.de/vorschrift/12563',
  stand: 'Fassung gültig ab 01.10.2021 (geprüft: unverändert); SächsJagdG-Änderung vom 16.09.2026 ohne Änderung der Jagdzeiten',
  hinweise: [
    'Nicht abweichend geregelte Arten folgen der JagdzeitV des Bundes.',
    'Die obere Jagdbehörde kann die Jagd im Sächsischen Amtsblatt beschränken (§ 4 Abs. 3) – Bekanntmachungen beachten.',
    'Elterntierschutz: § 22 Abs. 4 BJagdG beachten.',
  ],
  arten: {
    rotwild: same(['Schmalspießer', 'Schmaltiere', 'Kälber'], '0801-0131'),
    damwild: [...same(HIRSCHE, '0801-0131'), z('Damwild (Nationalpark Sächsische Schweiz)', 'ganz')],
    sikawild: same(HIRSCHE, '0801-0131'),
    rehwild: [z('Böcke', '0416-0131'), z('Schmalrehe', '0416-0131'), z('Ricken', '0801-0131'), z('Kitze', '0801-0131')],
    gamswild: [z('Gamswild', '0801-0131')],
    muffelwild: [z('Muffelwild', '0801-0131'), z('Muffelwild (Nationalpark Sächsische Schweiz)', 'ganz')],
    mauswiesel: [z('Mauswiesel', 'keine')],
    dachs: [z('Dachs', 'ganz')],
    marderhund: [z('Marderhund', 'ganz')],
    mink: [z('Mink', 'ganz')],
    nutria: [z('Nutria (Sumpfbiber)', 'ganz')],
    waschbaer: [z('Waschbär', 'ganz')],
    rebhuhn: [z('Rebhuhn', 'keine')],
    wildgaense: [z('Graugans', '0801-0131'), z('Nilgans', '0801-0131')],
    wildenten: [z('Krickente', 'keine')],
    graureiher: [
      z(
        'Graureiher',
        '0816-0131',
        'nur im Umkreis von 200 m um bewirtschaftete Fischereianlagen; regulär 01.08.–31.01., im Jagdjahr 2026/27 laut Bekanntmachung vom 22.06.2026 nur 16.08.2026–31.01.2027 und höchstens 250 Stück landesweit',
      ),
    ],
    elster: [z('Elster', '0801-0315')],
    nebelkraehe: [z('Nebelkrähe', '0801-0315')],
    rabenkraehe: [z('Rabenkrähe', '0801-0315')],
    eichelhaeher: [z('Eichelhäher', 'keine', 'jagdbar (§ 3 SächsJagdVO), aber keine Jagdzeit')],
  },
}

const BB: LandDef = {
  code: 'bb',
  name: 'Brandenburg',
  base: 'bund',
  quelle: 'Brandenburgische Jagddurchführungsverordnung (BbgJagdDV) § 5',
  url: 'https://bravors.brandenburg.de/',
  stand: 'zuletzt geändert durch Gesetz vom 24.03.2026',
  hinweise: [
    'Nicht abweichend geregelte Arten folgen der JagdzeitV des Bundes.',
    'Ausgesetzte Fasanen, Rebhühner und Wildenten dürfen im selben Jagdjahr nicht bejagt werden.',
    'Elterntierschutz: § 22 Abs. 4 BJagdG beachten.',
  ],
  arten: {
    rotwild: [...same(['Hirsche', 'Alttiere', 'Kälber'], '0801-0115'), ...same(['Schmalspießer', 'Schmaltiere'], '0416-0115')],
    damwild: [...same(['Hirsche', 'Alttiere', 'Kälber'], '0801-0115'), ...same(['Schmalspießer', 'Schmaltiere'], '0416-0115')],
    rehwild: [z('Böcke', '0416-0115'), z('Schmalrehe', '0416-0115'), z('Ricken', '0901-0115'), z('Kitze', '0901-0115')],
    muffelwild: [z('Muffelwild', 'keine', 'ganzjährig geschont')],
    dachs: [z('Dachs', '0801-0131')],
    steinmarder: [z('Steinmarder', '0901-0228')],
    baummarder: [z('Baummarder', '0901-0228')],
    iltis: [z('Iltis', 'keine', 'ganzjährig geschont')],
    hermelin: [z('Hermelin', 'keine', 'ganzjährig geschont')],
    mauswiesel: [z('Mauswiesel', 'keine', 'ganzjährig geschont')],
    mink: [z('Mink', 'ganz')],
    marderhund: [z('Marderhund', 'ganz')],
    waschbaer: [z('Waschbär', 'ganz')],
    wolfshybrid: [z('Wolf-Hund-Hybride', 'ganz')],
    wolf: [z('Wolf', 'keine', `ganzjährig geschont (BbgJagdDV); ${WOLF_BUND}`)],
    rebhuhn: [z('Rebhuhn', 'keine', 'ganzjährig geschont')],
    wildtauben: [z('Ringeltaube', '0901-0131')],
    wildgaense: [
      z('Graugans', '0801-0131', '01.09.–31.10. und 16.01.–31.01. nur zur Schadensabwehr auf Ackerkulturen'),
      z('Kanadagans', '0801-0131', '01.09.–31.10. und 16.01.–31.01. nur zur Schadensabwehr auf Ackerkulturen'),
      z('Nilgans', 'ganz'),
      ...keineAll(['Saatgans', 'Ringelgans', 'Blässgans'], 'ganzjährig geschont (Saatgans einschließlich Waldsaatgans)'),
    ],
    wildenten: [z('Stockente', '0901-0131'), ...keineAll(ENTEN8, 'ganzjährig geschont (alle Enten außer Stockente)')],
    moewen: same(MOEWEN5, '0901-0131'),
    rabenkraehe: [z('Rabenkrähe', '0901-0131')],
    nebelkraehe: [z('Nebelkrähe', '0901-0131')],
    elster: [z('Elster', '0901-0131')],
  },
}

const MV: LandDef = {
  code: 'mv',
  name: 'Mecklenburg-Vorpommern',
  base: 'bund',
  quelle: 'Jagdzeitenverordnung M-V (JagdZVO M-V)',
  url: 'https://www.landesrecht-mv.de/',
  stand: '§ 1 in der Fassung vom 04.03.2025 (gültig 01.04.2025–31.03.2030), § 2 Fassung 31.03.2020',
  hinweise: [
    'Nicht abweichend geregelte Arten folgen der JagdzeitV des Bundes.',
    'Elterntiere beim Schwarzwild = Bachen, deren Frischlinge noch gestreift sind (§ 1 Abs. 2).',
    'Keine Gänsejagd an den Gewässern der Anlage 27 einschließlich 400 m; keine Bolzen/Pfeile; künstliches Licht bei Schwarzwild erlaubt (§ 3).',
    'Ausnahmen in Küstenvogelbrutgebieten (§ 1 Abs. 3).',
  ],
  arten: {
    rotwild: [z('Kälber', '0801-0131'), z('Schmalspießer', '0416-0131'), z('Schmaltiere', '0416-0131')],
    damwild: [z('Kälber', '0901-0131'), z('Schmalspießer', '0416-0131'), z('Schmaltiere', '0416-0131')],
    rehwild: [z('Böcke', '0416-0131'), z('Schmalrehe', '0416-0131'), z('Kitze', '0901-0131')],
    muffelwild: nur(
      z('Widder', '0801-0131'),
      z('Schafe', '0801-0131'),
      z('Lämmer', '0801-0131'),
      z('Jährlingswidder', '0416-0131'),
      z('Schmalschafe', '0416-0131'),
    ),
    marderhund: [z('Marderhund', 'ganz')],
    waschbaer: [z('Waschbär', 'ganz')],
    mink: [z('Mink', 'ganz')],
    dachs: [z('Dachs', 'ganz')],
    steinmarder: [z('Steinmarder', 'ganz')],
    hermelin: [z('Hermelin', '1016-0228')],
    mauswiesel: [z('Mauswiesel', 'keine')],
    nutria: [z('Nutria (Sumpfbiber)', 'ganz')],
    rebhuhn: [z('Rebhuhn', 'keine')],
    waldschnepfe: [z('Waldschnepfe', '1016-1231')],
    wildgaense: [
      z('Nilgans', '0801-0115'),
      ...keineAll(['Ringelgans', 'Saatgans']),
      z(
        'Gänse – nur Schadensabwehr',
        '0915-1031',
        'Grau-, Bläss-, Saat- und Kanadagänse auf frisch bestellten Raps-, Wintergetreide- und Gartenbauflächen einschließlich 100 m Umkreis (§ 1 Abs. 4)',
      ),
    ],
    wildenten: keineAll(['Bergente', 'Reiherente', 'Samtente', 'Trauerente']),
    rabenkraehe: [z('Rabenkrähe', '0801-0220')],
    nebelkraehe: [z('Nebelkrähe', '0801-0220')],
    elster: [z('Elster', '0801-0220')],
    nandu: [
      z('Küken und Jährlinge', 'ganz'),
      z('Hähne und Hennen (ab 2 Jahren)', '1101-0331', 'Mindestkaliber 6,5 mm, E100 mindestens 2000 J'),
    ],
  },
}

const SH: LandDef = {
  code: 'sh',
  name: 'Schleswig-Holstein',
  base: 'bund',
  quelle: 'Jagdzeitenverordnung Schleswig-Holstein (JagdZVO)',
  url: 'https://www.gesetze-rechtsprechung.sh.juris.de/',
  stand: 'Fassung gültig ab 02.08.2024 (am 10.12.2026 aktuellste)',
  hinweise: [
    'Nicht abweichend geregelte Arten (z. B. Schwarzwild, Fasanenhähne, Stock-, Krick-, Reiherente, Waldschnepfe, Silbermöwe, Marder, Hirsche/Alttiere, Ricken) folgen der JagdzeitV des Bundes.',
    'Auf Deichen, Warften und Ähnlichem außerhalb der Seedeiche: Kaninchen, Fuchs, Dachs und Nutria ganzjährig (§ 1 Abs. 3).',
    'Elterntierschutz: § 22 Abs. 4 BJagdG beachten.',
  ],
  arten: {
    rotwild: [z('Kälber', '0801-0131'), z('Schmalspießer', '0501-0131'), z('Schmaltiere', '0501-0531,0801-0131')],
    damwild: [z('Kälber', '0901-0131'), z('Schmalspießer', '0501-0131'), z('Schmaltiere', '0501-0531,0901-0131')],
    sikawild: [z('Kälber', '0901-0131'), z('Schmalspießer', '0501-0131'), z('Schmaltiere', '0501-0531,0901-0131')],
    rehwild: [z('Böcke', '0501-0131'), z('Schmalrehe', '0501-0531,0901-0131'), z('Kitze', '0901-0131')],
    hase: [z('Feldhase', '1001-1231')],
    wildkaninchen: [z('Wildkaninchen', '1001-1231', 'auf Deichen, Warften u. Ä. ganzjährig')],
    nutria: [z('Nutria (Sumpfbiber)', 'ganz')],
    wolfshybrid: [z('Wolf-Hund-Hybride', 'ganz')],
    fuchs: aj('0701-0228', 'ganz', 'auf Deichen, Warften u. Ä. ganzjährig'),
    marderhund: [z('Marderhund', 'ganz')],
    waschbaer: [z('Waschbär', 'ganz')],
    mink: [z('Mink', 'ganz')],
    iltis: [z('Iltis', '1016-0228')],
    hermelin: [z('Hermelin', '1016-0228')],
    mauswiesel: [z('Mauswiesel', '1016-0228')],
    dachs: [z('Dachs', '0801-0131', 'auf Deichen, Warften u. Ä. ganzjährig')],
    rebhuhn: [z('Rebhuhn', 'keine')],
    fasan: nur(z('Fasanenhähne', '1001-0115'), z('Fasanenhennen', 'keine')),
    wildtauben: [z('Ringeltaube', '1101-0131'), z('Türkentaube', 'keine')],
    hoeckerschwan: [z('Höckerschwan', 'keine')],
    wildgaense: [
      z('Graugans', '0716-0131'),
      z('Kanadagans', '0716-0131'),
      z('Nilgans', '0716-0131'),
      z(
        'Nonnengans',
        '1001-0228',
        'nur zur Vergrämung außerhalb von Vogelschutzgebieten und zur Schadensabwehr auf gefährdeten Acker-/Grünlandflächen ohne Duldungsvertrag; außerhalb der Rastplatzkulisse nach Feststellung durch Sachverständige',
      ),
      ...keineAll(['Ringelgans', 'Blässgans', 'Saatgans']),
    ],
    wildenten: [
      z('Pfeifente', '1001-0115', 'in Nordfriesland, Dithmarschen, Steinburg, Pinneberg und auf Fehmarn zur Schadensabwehr auch nachts'),
      ...keineAll(['Spießente', 'Bergente', 'Tafelente', 'Samtente', 'Trauerente']),
    ],
    blaesshuhn: [z('Blässhuhn', 'keine')],
    moewen: keineAll(['Lachmöwe', 'Sturmmöwe', 'Mantelmöwe', 'Heringsmöwe']),
    rabenkraehe: [z('Rabenkrähe', '0801-0228')],
    nebelkraehe: [z('Nebelkrähe', 'keine')],
    elster: [z('Elster', 'keine')],
    wolf: [z('Wolf', 'keine', WOLF_BUND)],
  },
}

const TH: LandDef = {
  code: 'th',
  name: 'Thüringen',
  base: 'bund',
  quelle: 'Thüringer Jagdzeitenverordnung (ThürJZVO) und ThürVSRVO',
  url: 'https://landesrecht.thueringen.de/',
  stand: 'ThürJZVO zuletzt geändert 16.10.2019; ThürVSRVO gültig 31.03.2022–31.03.2027',
  hinweise: [
    'Nicht abweichend geregelte Arten folgen der JagdzeitV des Bundes.',
    'Rehböcke und Schmalrehe ab 01.04. nur bis 31.03.2027 (ThürVSRVO) – danach wieder ab 01.05.',
    'Elterntierschutz: § 22 Abs. 4 BJagdG beachten.',
  ],
  arten: {
    rotwild: [
      z('Hirsche', '0801-0115', 'Hirsche ab 2 Jahren'),
      z('Alttiere', '0801-0115'),
      z('Schmalspießer', '0616-0115', 'einjährige Hirsche'),
      z('Schmaltiere', '0616-0115'),
      z('Kälber', '0801-0115'),
    ],
    damwild: same(HIRSCHE, '0901-0115'),
    rehwild: [
      z('Böcke', '0401-1015', 'Beginn 01.04. statt 01.05. nur bis 31.03.2027 (ThürVSRVO)'),
      z('Böcke (nur Gesellschaftsjagd)', '1016-0115'),
      z('Schmalrehe', '0401-0115', 'Beginn 01.04. statt 01.05. nur bis 31.03.2027 (ThürVSRVO)'),
      z('Ricken', '0901-0115'),
      z('Kitze', '0901-0115'),
    ],
    muffelwild: nur(z('Widder', '0801-0331'), z('Schafe', '0801-0115'), z('Schmalschafe', '0801-0115'), z('Lämmer', '0801-0115')),
    schwarzwild: [z('Keiler', 'ganz', 'Keiler ab 2 Jahren'), z('Bachen', '0701-0131', 'Bachen ab 2 Jahren; Elterntierschutz beachten')],
    hase: [z('Feldhase', '1001-1231')],
    iltis: [z('Iltis', '0901-0228')],
    hermelin: [z('Hermelin', '0901-0228')],
    baummarder: [z('Baummarder', 'keine')],
    mauswiesel: [z('Mauswiesel', 'keine')],
    dachs: [z('Dachs', '0801-0115')],
    marderhund: [z('Marderhund', 'ganz')],
    mink: [z('Mink', 'ganz')],
    nutria: [z('Nutria (Sumpfbiber)', 'ganz')],
    waschbaer: [z('Waschbär', 'ganz')],
    fasan: nur(z('Fasanenhähne', '1001-1231'), z('Fasanenhennen', 'keine')),
    rebhuhn: [z('Rebhuhn', '1001-1130')],
    wildtruthuhn: keineAll(['Truthahn', 'Truthenne']),
    hoeckerschwan: [z('Höckerschwan', 'keine')],
    wildgaense: [
      z('Nilgans', 'ganz'),
      z('Blässgans', '1101-0115'),
      z('Saatgans', '1101-0115'),
      ...keineAll(['Ringelgans', 'Kanadagans', 'Graugans']),
    ],
    wildenten: keineAll(ENTEN8),
    kolkrabe: [z('Kolkrabe', 'keine')],
    moewen: keineAll(['Sturmmöwe', 'Silbermöwe', 'Mantelmöwe', 'Heringsmöwe']),
    rabenkraehe: [z('Rabenkrähe', '0801-0215')],
    elster: [z('Elster', '0801-0215')],
  },
}

const ST: LandDef = {
  code: 'st',
  name: 'Sachsen-Anhalt',
  base: 'bund',
  quelle: 'Verordnung zum Landesjagdgesetz (LJagdG-DVO) § 19',
  url: 'https://www.landesrecht.sachsen-anhalt.de/',
  stand: 'Fassung vom 20.11.2026, gültig ab 01.12.2026',
  hinweise: [
    'Nicht abweichend geregelte Arten folgen der JagdzeitV des Bundes.',
    'Unbeabsichtigter Beifang ist in die Streckenliste einzutragen.',
    'Elterntierschutz: § 22 Abs. 4 BJagdG beachten.',
  ],
  arten: {
    rotwild: [z('Kälber', '0801-0131'), z('Schmalspießer', '0415-0615,0801-0131'), z('Schmaltiere', '0415-0615,0801-0131')],
    damwild: [z('Kälber', '0901-0131'), z('Schmalspießer', '0415-0615,0901-0131'), z('Schmaltiere', '0415-0615,0901-0131')],
    sikawild: nur(z('Sikawild', 'ganz')),
    rehwild: [z('Kitze', '0901-0131')],
    iltis: [
      z(
        'Iltis',
        'keine',
        'Widerspruch im amtlichen Text: § 19 nennt 16.10.–28.02., Abs. 3 hebt die Jagdzeit für Iltis aber auf – deshalb als „keine Jagdzeit“ eingetragen; im Zweifel bei der Jagdbehörde nachfragen',
      ),
    ],
    mauswiesel: [z('Mauswiesel', 'keine', 'Jagdzeit aufgehoben (§ 19 Abs. 3)')],
    hermelin: [z('Hermelin', '1016-0228')],
    dachs: [z('Dachs', '0801-0228')],
    fuchs: aj('0801-0228', 'ganz'),
    waschbaer: [z('Waschbär', 'ganz')],
    marderhund: [z('Marderhund', 'ganz')],
    mink: [z('Mink', 'ganz')],
    nutria: [z('Nutria (Sumpfbiber)', 'ganz')],
    wildtauben: [z('Ringeltaube (alt)', '0820-0331'), z('Ringeltaube (jung)', 'ganz'), z('Türkentaube', 'keine', 'Jagdzeit aufgehoben (§ 19 Abs. 3)')],
    wildgaense: [
      z('Graugans', '0801-0115'),
      z('Kanadagans', '0801-0115'),
      z('Nilgans', 'ganz'),
      ...same(['Blässgans', 'Saatgans', 'Ringelgans'], '0901-0115', '01.09.–31.10. nur zur Schadensabwehr in der Landwirtschaft'),
    ],
    rabenkraehe: [z('Rabenkrähe', '0716-0228')],
    nebelkraehe: [z('Nebelkrähe', '0716-0228')],
    elster: [z('Elster', '0716-0228')],
  },
}

const RP: LandDef = {
  code: 'rp',
  name: 'Rheinland-Pfalz',
  base: 'eigen',
  quelle: 'Landesjagdverordnung (LJVO) § 42',
  url: 'https://landesrecht.rlp.de/',
  stand: 'gilt bis 31.03.2027 – danach gilt das neue Landesjagdgesetz vom 09.07.2025 mit neuer Verordnung',
  hinweise: [
    'Vollständige Landesliste: Arten ohne Jagdzeit sind ganzjährig geschont.',
    'Ab 01.04.2027 neues Landesjagdgesetz – Jagdzeiten dann neu prüfen.',
    'Elterntierschutz: § 22 Abs. 4 BJagdG beachten.',
  ],
  arten: {
    rotwild: [...same(['Hirsche', 'Alttiere', 'Kälber'], '0801-0131'), ...same(['Schmalspießer', 'Schmaltiere'], '0501-0131')],
    damwild: [...same(['Hirsche', 'Alttiere', 'Kälber'], '0801-0131'), ...same(['Schmalspießer', 'Schmaltiere'], '0501-0131')],
    sikawild: [z('Sikawild', 'ganz')],
    muffelwild: [z('Widder', '0801-0131'), z('Schafe', '0801-0131'), z('Lämmer', '0801-0131'), z('Jährlingswidder', '0501-0131'), z('Schmalschafe', '0501-0131')],
    rehwild: [z('Böcke', '0501-0131'), z('Schmalrehe', '0501-0131'), z('Ricken', '0901-0131'), z('Kitze', '0901-0131')],
    schwarzwild: SAUEN.map((l) => z(l, 'ganz', l === 'Bachen' ? ELTERN : undefined)),
    hase: [z('Feldhase', '1001-1231')],
    wildkaninchen: [z('Wildkaninchen', 'ganz')],
    fuchs: aj('0801-0228', 'ganz', undefined, 'nach Bedarf'),
    steinmarder: [z('Steinmarder', '0801-0228')],
    baummarder: [z('Baummarder', '0801-0228')],
    hermelin: [z('Hermelin', '0801-0228')],
    dachs: aj('0801-1231', 'ganz', undefined, 'nach Bedarf'),
    waschbaer: aj('0801-0228', 'ganz'),
    marderhund: aj('0801-0228', 'ganz'),
    rebhuhn: [z('Rebhuhn', '0901-1031', 'nur bei mehr als 3 Revierpaaren je 100 ha (Frühjahrszählung, Meldung an die untere Jagdbehörde)')],
    fasan: [z('Fasan', '1001-0115')],
    wildtruthuhn: [z('Truthahn', '1001-0115'), z('Truthenne', '1001-0115')],
    wildtauben: [z('Ringeltaube', '1101-0220'), z('Ringeltaube (Jungtauben, nur Schadensabwehr)', 'ganz')],
    wildgaense: [
      z('Graugans', '0801-0831,1101-0115'),
      z('Kanadagans', '1101-0115'),
      z('Nilgans (alt)', '1101-0115'),
      z('Nilgans (jung)', 'ganz', 'außerhalb von Vogelschutzgebieten'),
      z('Gänse – nur Schadensabwehr', '0901-1031', 'Grau-, Kanada- und Nilgänse 01.09.–31.10. nur zur Schadensabwehr'),
    ],
    wildenten: [z('Stockente', '0901-0115')],
    waldschnepfe: [z('Waldschnepfe', '1016-0115')],
    blaesshuhn: [z('Blässhuhn', '0911-0115')],
    rabenkraehe: [z('Rabenkrähe', '0801-0220')],
    elster: [z('Elster', '0801-0220')],
  },
}

const SL: LandDef = {
  code: 'sl',
  name: 'Saarland',
  base: 'eigen',
  quelle: 'Verordnung zur Durchführung des Saarländischen Jagdgesetzes (DV-SJG) § 63 mit Anlage 3',
  url: 'https://recht.saarland.de/',
  stand: 'Fassung vom 13.01.2022',
  hinweise: [
    'Vollständige Landesliste (Anlage 3): nicht genannte Arten sind ganzjährig geschont bzw. nicht jagdbar.',
    'Bei ganzjähriger Jagdzeit gilt § 22 Abs. 4 BJagdG (Elterntierschutz).',
  ],
  arten: {
    rotwild: [...same(['Hirsche', 'Alttiere', 'Kälber'], '0801-0131'), ...same(['Schmalspießer', 'Schmaltiere'], '0601-0131')],
    damwild: [...same(['Hirsche', 'Alttiere', 'Kälber'], '0801-0131'), ...same(['Schmalspießer', 'Schmaltiere'], '0701-0131')],
    rehwild: [z('Böcke', '0401-0131'), z('Schmalrehe', '0401-0515,0901-0131'), z('Ricken', '0901-0131'), z('Kitze', '0901-0131')],
    muffelwild: [z('Muffelwild', '0801-0131')],
    schwarzwild: SAUEN.map((l) => z(l, 'ganz', l === 'Bachen' ? ELTERN : undefined)),
    hase: [z('Feldhase', '1001-1231')],
    wildkaninchen: [z('Wildkaninchen', 'ganz')],
    fuchs: [z('Fuchs', '0701-0228')],
    steinmarder: [z('Steinmarder', '1016-0228')],
    baummarder: [z('Baummarder', '1016-0228')],
    mink: [z('Mink', '0701-0228')],
    marderhund: [z('Marderhund', '0701-0228')],
    waschbaer: [z('Waschbär', 'ganz')],
    iltis: [z('Iltis', 'keine', 'geschont')],
    mauswiesel: [z('Mauswiesel', 'keine', 'geschont')],
    hermelin: [z('Hermelin', '1016-0228')],
    dachs: [z('Dachs', '0801-0131')],
    nutria: [z('Nutria (Sumpfbiber)', 'ganz')],
    rebhuhn: [z('Rebhuhn', '0901-1215')],
    fasan: [z('Fasan', '1001-0115')],
    wildtauben: [z('Ringeltaube', '0901-0220'), z('Türkentaube', 'keine', 'geschont')],
    wildgaense: [
      z('Saatgans', '1101-0115'),
      z('Nilgans', '0801-0115'),
      z('Kanadagans', '0801-0115'),
      z('Streifengans', '0801-0115'),
      z('Graugans', '0801-0831,1101-0115'),
    ],
    wildenten: [z('Stockente', '0901-0115'), ...keineAll(ENTEN8, 'übrige Enten geschont')],
    graureiher: [z('Graureiher', 'keine', 'geschont')],
    waldschnepfe: [z('Waldschnepfe', '1016-0115')],
    blaesshuhn: [z('Blässhuhn', 'keine', 'geschont')],
    wachtel: [z('Wachtel', 'keine', 'geschont')],
    greife: [z('Greifvögel (Habicht, Bussard, Adler …)', 'keine', 'Habicht geschont')],
    rabenkraehe: [z('Rabenkrähe', 'keine', 'nicht in Anlage 3 genannt – keine Jagdzeit')],
    elster: [z('Elster', 'keine', 'nicht in Anlage 3 genannt – keine Jagdzeit')],
  },
}

const BE_ZU = 'ganzjährig Schonzeit (§ 2 der Berliner Verordnung)'
const BE: LandDef = {
  code: 'be',
  name: 'Berlin',
  base: 'bund',
  quelle: 'Verordnung über jagdbare Tierarten und Jagdzeiten in Berlin (vom 21.02.2007)',
  url: 'https://gesetze.berlin.de/',
  stand: 'zuletzt geändert 22.08.2025, § 2 gültig ab 06.09.2025',
  hinweise: [
    'Nicht abweichend geregelte Arten folgen der JagdzeitV des Bundes.',
    'Gegen die Änderung von 2025 läuft eine Normenkontrolle beim OVG Berlin-Brandenburg (OVG 11 A 2/26); der Eilantrag wurde am 17.03.2026 abgelehnt – die Zeiten gelten.',
    'Ausgesetztes Wild darf im selben Jagdjahr nicht bejagt werden.',
    'Elterntierschutz: § 22 Abs. 4 BJagdG beachten.',
  ],
  arten: {
    rehwild: [z('Böcke', '0401-0531,0801-0131'), z('Schmalrehe', '0401-0531,0801-0131'), z('Ricken', '0901-0131'), z('Kitze', '0901-0131')],
    mink: [z('Mink', '1001-0131')],
    marderhund: [z('Marderhund', '1001-0131')],
    nutria: [z('Nutria (Sumpfbiber)', 'ganz')],
    waschbaer: [z('Waschbär', 'ganz')],
    fuchs: aj('1101-0131', '0501-0131'),
    wildkaninchen: [z('Wildkaninchen', '0901-0215')],
    baummarder: [z('Baummarder', 'keine', BE_ZU)],
    iltis: [z('Iltis', 'keine', BE_ZU)],
    hermelin: [z('Hermelin', 'keine', BE_ZU)],
    mauswiesel: [z('Mauswiesel', 'keine', BE_ZU)],
    dachs: [z('Dachs', 'keine', BE_ZU)],
    hase: [z('Feldhase', 'keine', BE_ZU)],
    wildtruthuhn: keineAll(['Truthahn', 'Truthenne'], BE_ZU),
    waldschnepfe: [z('Waldschnepfe', 'keine', BE_ZU)],
    rebhuhn: [z('Rebhuhn', 'keine', BE_ZU)],
    wildtauben: [z('Türkentaube', 'keine', BE_ZU)],
    wildenten: keineAll(ENTEN8, BE_ZU),
    wildgaense: keineAll(['Graugans', 'Kanadagans', 'Blässgans', 'Saatgans', 'Ringelgans', 'Nilgans', 'Nonnengans', 'Rostgans', 'Streifengans'], BE_ZU),
    hoeckerschwan: [z('Höckerschwan', 'keine', BE_ZU)],
    moewen: keineAll(MOEWEN5, BE_ZU),
  },
}

const HH: LandDef = {
  code: 'hh',
  name: 'Hamburg',
  base: 'bund',
  quelle: 'Verordnung über jagdrechtliche Regelungen (vom 01.04.2014)',
  url: 'https://www.landesrecht-hamburg.de/',
  stand: 'unverändert, am 10.12.2026 aktuellste Fassung',
  hinweise: ['Nicht abweichend geregelte Arten folgen der JagdzeitV des Bundes.', 'Elterntierschutz: § 22 Abs. 4 BJagdG beachten.'],
  arten: {
    rotwild: [z('Schmalspießer', '0601-0131')],
    damwild: [z('Schmalspießer', '0701-0131')],
    sikawild: [z('Schmalspießer', '0701-0131')],
    rehwild: [z('Schmalrehe', '0501-0615,0901-0131'), z('Kitze', '0901-0131')],
    hase: [z('Feldhase', '1001-1231')],
    dachs: [z('Dachs', '0916-1031')],
    baummarder: [z('Baummarder', 'keine', 'Jagdzeit aufgehoben')],
    iltis: [z('Iltis', 'keine', 'Jagdzeit aufgehoben')],
    hermelin: [z('Hermelin', 'keine', 'Jagdzeit aufgehoben')],
    mauswiesel: [z('Mauswiesel', 'keine', 'Jagdzeit aufgehoben')],
    waschbaer: [z('Waschbär', 'ganz')],
    marderhund: [z('Marderhund', 'ganz')],
    rebhuhn: [z('Rebhuhn', '0901-1130')],
    fasan: nur(z('Fasanenhähne', '1016-0115'), z('Fasanenhennen', 'keine', 'Jagdzeit aufgehoben')),
    wildtauben: [z('Türkentaube', 'keine', 'Jagdzeit aufgehoben')],
    hoeckerschwan: [z('Höckerschwan', '1101-1231', 'nur zur Schadensabwehr auf Acker- und Gemüsekulturen in den Bezirken Bergedorf und Harburg')],
    wildgaense: [
      z('Graugans', '0801-0831,1101-0115'),
      z('Graugans (nur Schadensabwehr in Bergedorf)', '0901-1031'),
      z('Kanadagans', '1101-0115'),
      z('Kanadagans (nur Schadensabwehr in Bergedorf)', '0801-1031'),
      ...keineAll(['Blässgans', 'Saatgans', 'Ringelgans', 'Nilgans'], 'Jagdzeit aufgehoben'),
    ],
    wildenten: keineAll(['Pfeifente', 'Krickente', 'Spießente', 'Bergente', 'Tafelente', 'Samtente', 'Trauerente'], 'Jagdzeit aufgehoben'),
    blaesshuhn: [z('Blässhuhn', 'keine', 'Jagdzeit aufgehoben')],
    moewen: keineAll(MOEWEN5, 'Jagdzeit aufgehoben'),
    rabenkraehe: [z('Rabenkrähe', '0801-0220')],
    elster: [z('Elster', 'keine', 'Jagdzeit aufgehoben')],
  },
}

/** Alle Länder, alphabetisch */
export const LAENDER: LandDef[] = [BW, BY, BE, BB, HB, HH, HE, MV, NI, NW, RP, SL, SN, ST, SH, TH]
export const LAND_BY_CODE = new Map(LAENDER.map((l) => [l.code, l]))
