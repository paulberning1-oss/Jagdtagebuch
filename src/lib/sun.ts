import SunCalc from 'suncalc'
import { fromBerlinLocal, toBerlinDate } from './time'

/** Sonnenzeiten für den Berliner Kalendertag von `day` */
export function sunTimes(day: Date, lat: number, lng: number) {
  // Mittag (Berliner Zeit) als Bezug, damit SunCalc den richtigen Tag nimmt
  const noon = fromBerlinLocal(`${toBerlinDate(day)}T12:00`)
  return SunCalc.getTimes(noon, lat, lng)
}

const DAY = 86400000
/** Ein Ansitz gilt als „noch nicht vorbei“, bis 1 Stunde nach seinem Beginn */
const STILL_ON = 60 * 60000

/** Nächster Abendansitz: 1 Stunde vor Sonnenuntergang – heute, sonst (schon vorbei) morgen */
export function eveningStart(lat: number, lng: number, now = new Date()): Date {
  const at = (d: Date) => new Date(sunTimes(d, lat, lng).sunset.getTime() - 60 * 60000)
  const today = at(now)
  return today.getTime() + STILL_ON >= now.getTime() ? today : at(new Date(now.getTime() + DAY))
}

/** Nächster Morgenansitz: 45 Minuten vor Sonnenaufgang – heute (z. B. nachts um 3 Uhr), sonst morgen */
export function morningStart(lat: number, lng: number, now = new Date()): Date {
  const at = (d: Date) => new Date(sunTimes(d, lat, lng).sunrise.getTime() - 45 * 60000)
  const today = at(now)
  return today.getTime() + STILL_ON >= now.getTime() ? today : at(new Date(now.getTime() + DAY))
}

const WEEKDAY = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

/** Kurze Tagesangabe für Knöpfe: „heute“, „morgen (Sa)“, sonst „Sa, 13.12.“ (Berliner Kalendertag) */
export function dayLabel(d: Date, now = new Date()): string {
  const day = toBerlinDate(d)
  const wd = WEEKDAY[new Date(`${day}T12:00:00Z`).getUTCDay()]
  if (day === toBerlinDate(now)) return 'heute'
  if (day === toBerlinDate(new Date(now.getTime() + DAY))) return `morgen (${wd})`
  return `${wd}, ${day.slice(8, 10)}.${day.slice(5, 7)}.`
}
