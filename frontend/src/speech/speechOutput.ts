export type SpeechOutputHandlers = {
  onLevel: (level: number) => void // 0–1, otwarcie ust
  onEnd: () => void
}

/** Głos DORY. W 5.2 Piper z backendu, usta z AnalyserNode na jego dźwięku. */
export interface SpeechOutput {
  speak(text: string, handlers: SpeechOutputHandlers): void
  /** Przerywa mowę bez wywołania onEnd. */
  cancel(): void
}

// shortcut: dźwięku speechSynthesis nie da się analizować – usta tylko w rytm słów (onboundary); w 5.2 Piper.
export class BrowserSpeechOutput implements SpeechOutput {
  #utterance?: SpeechSynthesisUtterance // referencja: bez niej Chrome potrafi zgubić onend
  #timer?: number

  constructor() {
    // Chrome wczytuje listę głosów leniwie – zaczynamy od razu, żeby była przed powitaniem.
    if ('speechSynthesis' in window) speechSynthesis.getVoices()
  }

  speak(text: string, { onLevel, onEnd }: SpeechOutputHandlers) {
    this.cancel()
    if (!('speechSynthesis' in window) || !text.trim()) {
      // Brak syntezy: tylko tekst (komunikat „Brak dźwięku” w 1.8).
      this.#timer = window.setTimeout(onEnd)
      return
    }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'pl-PL'
    const voices = speechSynthesis
      .getVoices()
      .filter((v) => v.lang.startsWith('pl'))
    // Głos lokalny ma onboundary (usta) i działa offline; DORA mówi w formie żeńskiej.
    // shortcut: kobiecy głos rozpoznawany po nazwie (Windows: Paulina); wybór głosu w ustawieniach w 1.8.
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
    utterance.onend = utterance.onerror = () => {
      window.clearTimeout(this.#timer)
      this.#utterance = undefined
      onLevel(0)
      onEnd()
    }
    this.#utterance = utterance
    speechSynthesis.speak(utterance)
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
