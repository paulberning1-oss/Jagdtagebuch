import { useLiveQuery } from 'dexie-react-hooks'
import type { RuleSettings } from '../domain/rules'
import type { SightingFilter } from '../domain/sightings'
import { db } from './db'

/** Alle Einstellungen mit Standardwerten an einer Stelle */
export interface Settings {
  /** Länge des Witterungskegels in Metern */
  scentLength: number
  /** Öffnung des Witterungskegels in Grad */
  scentWidth: number
  /** Gewählte Kartenebene */
  baseLayer: string
  /** Letzter Kartenausschnitt */
  mapView: { lat: number; lng: number; zoom: number } | null
  /** Filter der Sichtungskarte */
  sightingFilter: SightingFilter
  /** Darstellung der Sichtungen */
  sightingView: 'punkte' | 'heatmap'
  /** Assistent: Zielwildart ('alle' = jede Wildart) */
  assistantSpecies: string
  /** Zielwildarten im Assistenten (Mehrfachauswahl, [] = alle). null = noch nicht gesetzt → aus `assistantSpecies` übernehmen */
  assistantSpeciesIds: string[] | null
  /** Assistent: eigene Stärke je Regel */
  ruleSettings: RuleSettings
  /** Kompass auf der Karte eingeblendet (nur dieses Gerät) */
  compassOpen: boolean
  /** Heatmap der Sichtungen auf der Revierkarte eingeblendet (nur dieses Gerät) */
  mapHeatmap: boolean
  /** Zustimmung zur Datenübertragung an die Claude-API (für das Konto, synchronisiert) */
  kiConsent: { at: number; version: number } | null
  /** Gewähltes KI-Modell ('' = Standard des Servers) */
  kiModel: string
  /** Modell für die Wilderkennung auf Wildkamera-Bildern ('' = Standard des Servers) */
  kiKameraModel: string
  /** KI bekommt auch ungeprüftes Jagdwissen (gekennzeichnet) */
  kiUnverified: boolean
  /** KI bekommt auch Testdaten (Beispielrevier) */
  kiDemo: boolean
  /** Bundesland des Reviers (Kürzel, z. B. 'ni') – für die Jagdzeiten-Vorlage (je Konto) */
  revierLand: string | null
  /** Auswahl „Meine Wildarten“ (je Konto); null = noch nicht gewählt. `ids` = gewählte Arten (Filter in Aktuell/Jagdzeiten) */
  meineWildarten: { at: number; ids?: string[] } | null
}

export const DEFAULT_SETTINGS: Settings = {
  scentLength: 300,
  scentWidth: 40,
  baseLayer: 'esri',
  mapView: null,
  sightingFilter: { speciesIds: [], range: 'alle', periods: [], months: [], sources: [] },
  sightingView: 'punkte',
  assistantSpecies: 'rehwild',
  assistantSpeciesIds: null,
  ruleSettings: {},
  compassOpen: false,
  mapHeatmap: false,
  kiConsent: null,
  kiModel: '',
  kiKameraModel: 'claude-sonnet-5-5',
  kiUnverified: false,
  kiDemo: false,
  revierLand: null,
  meineWildarten: null,
}

export async function getSetting<K extends keyof Settings>(key: K): Promise<Settings[K]> {
  const row = await db.settings.get(key)
  return (row?.value as Settings[K]) ?? DEFAULT_SETTINGS[key]
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  return db.settings.put({ key, value })
}

/** React-Hook: liefert den aktuellen Wert (live) – oder undefined, solange geladen wird */
export function useSetting<K extends keyof Settings>(key: K): Settings[K] | undefined {
  return useLiveQuery(async () => {
    const row = await db.settings.get(key)
    return (row?.value as Settings[K]) ?? DEFAULT_SETTINGS[key]
  }, [key])
}
