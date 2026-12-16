export type SpeechOutputHandlers = {
  onLevel: (level: number) => void // 0–1, otwarcie ust
  onEnd: (spoken: boolean) => void // false = brak dźwięku (brak syntezy lub błąd)
}

/** Głos DORY. W 5.2 Piper z backendu, usta z AnalyserNode na jego dźwięku. */
export interface SpeechOutput {
  setVolume(volume: number): void // 0–1, od następnej wypowiedzi
  speak(text: string, handlers: SpeechOutputHandlers): void
  /** Przerywa mowę bez wywołania onEnd. */
  cancel(): void
}

// shortcut: dźwięku speechSynthesis nie da się analizować – usta tylko w rytm słów (onboundary); w 5.2 Piper.
export class BrowserSpeechOutput implements SpeechOutput {
  #volume = 1
  #utterance?: SpeechSynthesisUtterance // referencja: bez niej Chrome potrafi zgubić onend
  #timer?: number

  constructor() {
    // Chrome wczytuje listę głosów leniwie – zaczynamy od razu, żeby była przed powitaniem.
    if ('speechSynthesis' in window) speechSynthesis.getVoices()
  }

  speak(text: string, { onLevel, onEnd }: SpeechOutputHandlers) {
    this.cancel()
    if (!('speechSynthesis' in window) || !text.trim()) {
      const spoken = !text.trim() // brak syntezy: tylko tekst
      this.#timer = window.setTimeout(() => onEnd(spoken))
      return
    }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'pl-PL'
    utterance.volume = this.#volume
    const voices = speechSynthesis
      .getVoices()
      .filter((v) => v.lang.startsWith('pl'))
    // Głos lokalny ma onboundary (usta) i działa offline; DORA mówi w formie żeńskiej.
    // shortcut: kobiecy głos rozpoznawany po nazwie (Windows: Paulina); w 5.2 i tak zastąpi go Piper.
    const local = voices.filter((v) => v.localService)
    utterance.voice =
      local.find((v) => v.name.includes('Paulina')) ??
      local[0] ??
      voices[0] ??
      null
    utterance.onboundary = () => {
      onLevel(0.9)
      window.clearTimeout(this.#timer)
      this.#timer = window.setTimeout(() => onLevel(0.2), 150)
    }
    // Błąd (np. brak gestu użytkownika przed pierwszą mową) nie może zatrzymać rozmowy.
    const finish = (spoken: boolean) => {
      window.clearTimeout(this.#timer)
      this.#utterance = undefined
      onLevel(0)
      onEnd(spoken)
    }
    utterance.onend = () => finish(true)
    utterance.onerror = () => finish(false)
    this.#utterance = utterance
    speechSynthesis.speak(utterance)
  }

  setVolume(volume: number) {
    this.#volume = volume
  }

  cancel() {
    window.clearTimeout(this.#timer)
    const utterance = this.#utterance
    if (!utterance) return
    utterance.onend = utterance.onerror = utterance.onboundary = null
    this.#utterance = undefined
    speechSynthesis.cancel()
  }
}
