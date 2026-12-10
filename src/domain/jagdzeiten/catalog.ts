// Alle Wildarten, die in Deutschland dem Jagdrecht unterliegen: Bundesjagdgesetz § 2 Abs. 1
// plus die von den Ländern zusätzlich bestimmten Arten (§ 2 Abs. 2 BJagdG), z. B. Waschbär oder Nilgans.
// Gruppiert nach Oberbegriffen – Grundlage der Umfrage „Meine Wildarten“ und der Jagdzeiten je Bundesland.
// Kennungen der bisherigen Start-Wildarten (rehwild, hase, wildgaense …) bleiben gleich.

export type WildGroup = 'schalen' | 'raub' | 'nieder' | 'huehner' | 'wasser' | 'weitere'

export const GROUP_LABEL: Record<WildGroup, string> = {
  schalen: 'Schalenwild',
  raub: 'Raubwild',
  nieder: 'Hasen, Kaninchen und weiteres Haarwild',
  huehner: 'Hühner- und Laufvögel',
  wasser: 'Wasserwild',
  weitere: 'Tauben, Schnepfe, Rabenvögel und weiteres Federwild',
}

export const GROUP_ORDER: WildGroup[] = ['schalen', 'raub', 'nieder', 'huehner', 'wasser', 'weitere']

export interface WildArt {
  id: string
  name: string
  group: WildGroup
  /** Steht im Bundesjagdgesetz § 2 Abs. 1 (sonst nur Landesrecht) */
  bund: boolean
  /** Kurzzeichen für Listen/Karte */
  short: string
  /** Sammel-Wildart (Gänse, Enten …): einzelne Arten, die in jeder Länder-Tabelle vorkommen */
  members?: string[]
  /** Startklassen für Sichtungen/Erlegungen */
  sexAge?: string[]
}

const a = (id: string, name: string, group: WildGroup, bund: boolean, short: string, extra: Partial<WildArt> = {}): WildArt => ({
  id,
  name,
  group,
  bund,
  short,
  ...extra,
})

export const WILD_CATALOG: WildArt[] = [
  // Schalenwild
  a('rehwild', 'Rehwild', 'schalen', true, 'Re', { sexAge: ['Bock', 'Ricke', 'Schmalreh', 'Kitz'] }),
  a('rotwild', 'Rotwild', 'schalen', true, 'Rt', { sexAge: ['Hirsch', 'Spießer', 'Alttier', 'Schmaltier', 'Kalb'] }),
  a('damwild', 'Damwild', 'schalen', true, 'Dw', { sexAge: ['Hirsch', 'Spießer', 'Alttier', 'Schmaltier', 'Kalb'] }),
  a('sikawild', 'Sikawild', 'schalen', true, 'Si', { sexAge: ['Hirsch', 'Spießer', 'Alttier', 'Schmaltier', 'Kalb'] }),
  a('schwarzwild', 'Schwarzwild', 'schalen', true, 'Sw', { sexAge: ['Keiler', 'Bache', 'Überläufer', 'Frischling'] }),
  a('muffelwild', 'Muffelwild', 'schalen', true, 'Mu', { sexAge: ['Widder', 'Schaf', 'Schmalschaf', 'Lamm'] }),
  a('gamswild', 'Gamswild', 'schalen', true, 'Gw', { sexAge: ['Bock', 'Geiß', 'Jährling', 'Kitz'] }),
  a('steinwild', 'Steinwild', 'schalen', true, 'Stw'),
  a('elchwild', 'Elchwild', 'schalen', true, 'El'),
  a('wisent', 'Wisent', 'schalen', true, 'Wi'),
  a('muntjak', 'Chinesischer Muntjak', 'schalen', false, 'Mj'),
  // Raubwild
  a('fuchs', 'Fuchs', 'raub', true, 'Fu', { sexAge: ['Rüde', 'Fähe', 'Jungfuchs'] }),
  a('dachs', 'Dachs', 'raub', true, 'Da', { sexAge: ['Altdachs', 'Jungdachs'] }),
  a('waschbaer', 'Waschbär', 'raub', false, 'Wb', { sexAge: ['Alt', 'Jung'] }),
  a('marderhund', 'Marderhund', 'raub', false, 'Mh', { sexAge: ['Alt', 'Jung'] }),
  a('steinmarder', 'Steinmarder', 'raub', true, 'SM'),
  a('baummarder', 'Baummarder', 'raub', true, 'BM'),
  a('iltis', 'Iltis', 'raub', true, 'Il'),
  a('hermelin', 'Hermelin', 'raub', true, 'Hm'),
  a('mauswiesel', 'Mauswiesel', 'raub', true, 'MW'),
  a('mink', 'Mink', 'raub', false, 'Mi'),
  a('goldschakal', 'Goldschakal', 'raub', false, 'GS'),
  a('nasenbaer', 'Roter Nasenbär', 'raub', false, 'NB'),
  a('wolf', 'Wolf', 'raub', true, 'Wo'),
  a('wolfshybrid', 'Wolf-Hund-Hybride', 'raub', false, 'WH'),
  a('luchs', 'Luchs', 'raub', true, 'Lu'),
  a('wildkatze', 'Wildkatze', 'raub', true, 'WK'),
  a('fischotter', 'Fischotter', 'raub', true, 'FO'),
  // Hasen, Kaninchen und weiteres Haarwild
  a('hase', 'Feldhase', 'nieder', true, 'Ha', { sexAge: ['Alt', 'Jung'] }),
  a('wildkaninchen', 'Wildkaninchen', 'nieder', true, 'Ka', { sexAge: ['Alt', 'Jung'] }),
  a('schneehase', 'Schneehase', 'nieder', true, 'SH'),
  a('murmeltier', 'Murmeltier', 'nieder', true, 'Mt'),
  a('nutria', 'Nutria (Sumpfbiber)', 'nieder', false, 'Nu'),
  a('seehund', 'Seehund', 'nieder', true, 'Se'),
  // Hühner- und Laufvögel
  a('fasan', 'Fasan', 'huehner', true, 'Fa', { sexAge: ['Hahn', 'Henne'] }),
  a('rebhuhn', 'Rebhuhn', 'huehner', true, 'Rb'),
  a('wachtel', 'Wachtel', 'huehner', true, 'Wa'),
  a('wildtruthuhn', 'Wildtruthuhn', 'huehner', true, 'Tr', { members: ['Truthahn', 'Truthenne'], sexAge: ['Truthahn', 'Truthenne'] }),
  a('auerwild', 'Auerwild', 'huehner', true, 'Au'),
  a('birkwild', 'Birkwild', 'huehner', true, 'Bi'),
  a('rackelwild', 'Rackelwild', 'huehner', true, 'Ra'),
  a('haselwild', 'Haselwild', 'huehner', true, 'Hs'),
  a('alpenschneehuhn', 'Alpenschneehuhn', 'huehner', true, 'AS'),
  a('nandu', 'Nandu', 'huehner', false, 'Nd'),
  // Wasserwild
  a('wildgaense', 'Wildgänse', 'wasser', true, 'Gä', {
    members: ['Graugans', 'Kanadagans', 'Nilgans', 'Rostgans', 'Nonnengans', 'Blässgans', 'Saatgans', 'Ringelgans', 'Streifengans'],
  }),
  a('wildenten', 'Wildenten', 'wasser', true, 'En', {
    members: [
      'Stockente',
      'Pfeifente',
      'Krickente',
      'Spießente',
      'Schnatterente',
      'Knäkente',
      'Bergente',
      'Reiherente',
      'Tafelente',
      'Samtente',
      'Trauerente',
      'Übrige Wildenten',
    ],
    sexAge: ['Erpel', 'Ente'],
  }),
  a('saeger', 'Säger', 'wasser', true, 'Sä'),
  a('hoeckerschwan', 'Höckerschwan', 'wasser', true, 'Hö'),
  a('blaesshuhn', 'Blässhuhn', 'wasser', true, 'Bh'),
  a('haubentaucher', 'Haubentaucher', 'wasser', true, 'HT'),
  a('moewen', 'Möwen', 'wasser', true, 'Mö', { members: ['Lachmöwe', 'Sturmmöwe', 'Silbermöwe', 'Mantelmöwe', 'Heringsmöwe', 'Übrige Möwen'] }),
  a('graureiher', 'Graureiher', 'wasser', true, 'GR'),
  a('kormoran', 'Kormoran', 'wasser', false, 'Ko'),
  // Tauben, Schnepfe, Rabenvögel und weiteres Federwild
  a('wildtauben', 'Wildtauben', 'weitere', true, 'Tb', { members: ['Ringeltaube', 'Türkentaube', 'Hohltaube', 'Turteltaube'] }),
  a('waldschnepfe', 'Waldschnepfe', 'weitere', true, 'Wsn'),
  a('rabenkraehe', 'Rabenkrähe', 'weitere', false, 'RK'),
  a('nebelkraehe', 'Nebelkrähe', 'weitere', false, 'NK'),
  a('elster', 'Elster', 'weitere', false, 'Es'),
  a('eichelhaeher', 'Eichelhäher', 'weitere', false, 'EH'),
  a('kolkrabe', 'Kolkrabe', 'weitere', true, 'KR'),
  a('greife', 'Greifvögel (Habicht, Bussard, Adler …)', 'weitere', true, 'Gr'),
  a('falken', 'Falken', 'weitere', true, 'Fk'),
  a('grosstrappe', 'Großtrappe', 'weitere', true, 'GT'),
  a('pharaonenibis', 'Pharaonenibis', 'weitere', false, 'Ib'),
]

export const CATALOG_BY_ID = new Map(WILD_CATALOG.map((x) => [x.id, x]))
