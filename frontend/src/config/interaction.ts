// Czasy i progi interakcji – jedyne miejsce w kodzie, dokładnie wg pkt 4 docs/zalozenia-projektu.md.

/** Twarz widoczna nieprzerwanie co najmniej tyle → użytkownik wykryty (detektor, krok 1.7). */
export const FACE_PRESENT_MS = 1_000
/** Twarz niewidoczna dłużej niż tyle → użytkownik odszedł (detektor, krok 1.7). */
export const FACE_LOST_MS = 5_000
/** Brak mowy po powitaniu lub odpowiedzi → pożegnanie (nie jest nieudaną próbą). */
export const SILENCE_MS = 15_000
/** Tyle kolejnych nieudanych transkrypcji → pożegnanie. */
export const MAX_FAILED_TRANSCRIPTS = 3
/** Po pożegnaniu brak automatycznego powitania; przycisk „Rozpocznij rozmowę” działa od razu. */
export const GREETING_COOLDOWN_MS = 30_000
/** Brak odpowiedzi w tym czasie → anulowanie, przeprosiny, powrót do słuchania. */
export const ANSWER_TIMEOUT_MS = 30_000
/** Transkrypcja poniżej tej pewności jest „niepewna” (nieudana próba). Do kalibracji w Etapie 5. */
export const MIN_TRANSCRIPT_CONFIDENCE = 0.5
/** Wypowiedzi kończące rozmowę (cała wypowiedź, bez interpunkcji i wielkości liter). */
export const END_PHRASES = ['koniec', 'dziękuję to wszystko']
