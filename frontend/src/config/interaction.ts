// Czasy i progi interakcji – jedyne miejsce w kodzie, dokładnie wg pkt 4 docs/zalozenia-projektu.md.

/** Twarz widoczna nieprzerwanie co najmniej tyle → użytkownik wykryty (detektor, krok 1.7). */
export const FACE_PRESENT_MS = 1_000
/** Twarz niewidoczna dłużej niż tyle → użytkownik odszedł (detektor, krok 1.7). */
export const FACE_LOST_MS = 5_000
/**
 * Najmniejsza szerokość ramki twarzy (część szerokości kadru), żeby wykryć użytkownika – kogoś
 * ok. 0,5–1 m od kamery laptopa, a nie przechodnia w tle. Do kalibracji na prawdziwej kamerze.
 */
export const FACE_MIN_WIDTH = 0.09
/** Co tyle analizowana jest klatka z kamery (~7 klatek/s). */
export const FACE_FRAME_MS = 150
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

// VAD (krok 1.6): próg energii nad szumem tła. Do kalibracji na prawdziwym mikrofonie.
/** Co tyle mierzony jest poziom głosu. */
export const VAD_FRAME_MS = 50
/** Wzmocnienie RMS próbek → poziom 0–1 (wskaźnik i VAD). */
export const LEVEL_GAIN = 10
/** Poziom, poniżej którego nigdy nie ma mowy. */
export const VAD_MIN_LEVEL = 0.15
/** Mowa = poziom tyle razy wyższy od szumu tła. */
export const VAD_NOISE_RATIO = 3
/** Głośno przez tyle → początek wypowiedzi (krótkie stuknięcia się nie liczą). */
export const VAD_START_MS = 150
/** Cicho przez tyle → koniec wypowiedzi. */
export const VAD_END_MS = 800

// Połączenie z backendem (krok 2.3, wariant 4).
/** Po zerwaniu połączenia kolejna próba po tylu ms. */
export const RECONNECT_MS = 5_000
/** Tyle nieudanych prób z rzędu → „DORA jest chwilowo niedostępna”. */
export const RECONNECT_ATTEMPTS = 3
/** Gdy backend niedostępny, sprawdzany co tyle. */
export const SERVICE_CHECK_MS = 30_000
