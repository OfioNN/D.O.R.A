import {
  FACE_LOST_MS,
  FACE_MIN_WIDTH,
  FACE_PRESENT_MS,
} from '../config/interaction.ts'

/**
 * Obecność użytkownika z kolejnych klatek: szerokość największej twarzy (część kadru, 0 = brak).
 * Obecny po ≥ 1 s twarzy nieprzerwanie i dość dużej; nieobecny po > 5 s bez żadnej twarzy
 * (w czasie obecności liczy się każda twarz, także gdy ktoś się odsunie).
 */
export function createFacePresence() {
  let present = false
  let since: number | null = null // od kiedy duża twarz (przed wykryciem)
  let lastSeen = 0
  return (width: number, now: number) => {
    if (present) {
      if (width > 0) lastSeen = now
      else if (now - lastSeen > FACE_LOST_MS) present = false
    } else if (width >= FACE_MIN_WIDTH) {
      since ??= now
      if (now - since >= FACE_PRESENT_MS) {
        present = true
        since = null
        lastSeen = now
      }
    } else since = null
    return present
  }
}
