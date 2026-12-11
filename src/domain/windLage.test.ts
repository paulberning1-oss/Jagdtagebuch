import { describe, expect, it } from 'vitest'
import { judgeWindLage, windTurn } from './windLage'

const sum = (p: { points: number }[]) => p.reduce((a, b) => a + b.points, 0)

describe('Windlage: Böen, drehender Wind, gleichmäßiger Wind', () => {
  it('Drehen aus Stundenwerten, Windstille-Stunden zählen nicht', () => {
    expect(windTurn([270, 275, 280], [12, 12, 12])!.change).toBeLessThan(10)
    const t = windTurn([270, 315, 0], [12, 12, 12])!
    expect(t.change).toBeGreaterThanOrEqual(45)
    expect(t.from).toBe(270)
    expect(t.to).toBe(0)
    // über die Nordrichtung hinweg kein Sprung
    expect(windTurn([350, 10], [10, 10])!.change).toBe(10)
    // nur eine Stunde mit Wind → unbekannt
    expect(windTurn([90, 200, 300], [10, 2, 1])).toBeNull()
  })

  it('gleichmäßig und mäßig aus einer Richtung = Pluspunkte', () => {
    const p = judgeWindLage({ speed: 12, gusts: 20, change: 10 })
    expect(sum(p)).toBeGreaterThan(0)
    expect(p[0].text).toMatch(/Perfekt/)
  })

  it('drehender Wind = klarer Minuspunkt, auch bei sonst gutem Wind', () => {
    const p = judgeWindLage({ speed: 12, gusts: 20, change: 60, from: 270, to: 0 })
    expect(sum(p)).toBe(-12)
    expect(p[0].text).toContain('von W auf N')
    expect(sum(judgeWindLage({ speed: 12, gusts: 20, change: 30 }))).toBe(-5)
  })

  it('böig, stark böig, zu stark', () => {
    expect(sum(judgeWindLage({ speed: 10, gusts: 30, change: 5 }))).toBe(-6) // Böen weit über Mittelwind
    expect(sum(judgeWindLage({ speed: 18, gusts: 45, change: 5 }))).toBe(-12)
    expect(sum(judgeWindLage({ speed: 32, gusts: 38, change: 5 }))).toBe(-8)
    // zusammen höchstens −20
    expect(sum(judgeWindLage({ speed: 25, gusts: 55, change: 90 }))).toBeGreaterThanOrEqual(-20)
  })

  it('zu wenig Wind oder unbekannte Stärke gibt hier keine Pluspunkte', () => {
    expect(sum(judgeWindLage({ speed: 3, gusts: 5, change: null }))).toBe(0)
    expect(sum(judgeWindLage({ speed: null, gusts: null, change: null }))).toBe(0)
  })
})
