import { expect, it } from 'vitest'
import { FACE_MIN_WIDTH } from '../config/interaction.ts'
import { createFacePresence } from './facePresence.ts'

const BIG = FACE_MIN_WIDTH + 0.05
const SMALL = FACE_MIN_WIDTH / 2

// Klatki co 100 ms z tą samą szerokością twarzy; zwraca obecność po ostatniej.
function feed(
  presence: ReturnType<typeof createFacePresence>,
  clock: { now: number },
  width: number,
  ms: number,
) {
  let present = false
  for (const end = clock.now + ms; clock.now <= end; clock.now += 100)
    present = presence(width, clock.now)
  clock.now -= 100
  return present
}

it('twarz dość duża nieprzerwanie ≥ 1 s → obecny', () => {
  const presence = createFacePresence()
  const clock = { now: 0 }
  expect(feed(presence, clock, BIG, 900)).toBe(false)
  expect(feed(presence, clock, BIG, 100)).toBe(true)
})

it('przerwa przed upływem 1 s liczy czas od nowa', () => {
  const presence = createFacePresence()
  const clock = { now: 0 }
  feed(presence, clock, BIG, 800)
  feed(presence, clock, 0, 100)
  expect(feed(presence, clock, BIG, 900)).toBe(false)
  expect(feed(presence, clock, BIG, 100)).toBe(true)
})

it('za mała twarz (przechodzień w tle) nie wykrywa użytkownika', () => {
  const presence = createFacePresence()
  expect(feed(presence, { now: 0 }, SMALL, 5_000)).toBe(false)
})

it('odejście dopiero po > 5 s bez twarzy; krótka przerwa i odsunięcie się nie przerywają', () => {
  const presence = createFacePresence()
  const clock = { now: 0 }
  feed(presence, clock, BIG, 1_000)
  expect(feed(presence, clock, 0, 4_000)).toBe(true)
  expect(feed(presence, clock, SMALL, 3_000)).toBe(true) // wciąż jest, tylko dalej
  expect(feed(presence, clock, 0, 5_000)).toBe(true)
  expect(feed(presence, clock, 0, 200)).toBe(false)
})
