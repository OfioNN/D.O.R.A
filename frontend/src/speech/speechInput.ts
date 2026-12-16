import { VAD_FRAME_MS } from '../config/interaction.ts'
import { createVad, levelOf } from './vad.ts'

export type SpeechInputHandlers = {
  onLevel: (level: number) => void // 0–1, wskaźnik poziomu głosu
  onSpeechStart: () => void
  onSpeechEnd: () => void
  onTranscript: (text: string, confidence: number) => void // zawsze po onSpeechEnd
}

/** Nasłuch: mikrofon, VAD i rozpoznawanie mowy. W 5.1 rozpoznawanie przejdzie na Whisper. */
export interface SpeechInput {
  /** Włącza mikrofon (deviceId '' = domyślny); odrzuca, gdy brak mikrofonu lub zgody. */
  start(handlers: SpeechInputHandlers, deviceId: string): Promise<void>
  /** Wycisza mikrofon. Wypowiedź już zakończona (po onSpeechEnd) i tak dostanie transkrypcję. */
  stop(): void
}

// Minimalny typ Web Speech API (w Chrome z prefiksem webkit).
type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult:
    | ((e: {
        resultIndex: number
        results: ArrayLike<
          ArrayLike<{ transcript: string; confidence: number }> & {
            isFinal: boolean
          }
        >
      }) => void)
    | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
const RecognitionImpl = (
  window as unknown as Record<string, (new () => Recognition) | undefined>
)[
  'SpeechRecognition' in window
    ? 'SpeechRecognition'
    : 'webkitSpeechRecognition'
]

/** Czy przeglądarka ma rozpoznawanie mowy (Chrome, Edge). */
export const browserSttSupported = Boolean(RecognitionImpl)

// shortcut: Web Speech API wysyła dźwięk do Google – tylko do testów za flagą; w 5.1 Whisper w backendzie.
function transcribe(onTranscript: SpeechInputHandlers['onTranscript']) {
  const rec = new RecognitionImpl!()
  rec.lang = 'pl-PL'
  rec.continuous = true
  rec.interimResults = false
  let parts: { transcript: string; confidence: number }[] = []
  let phase: 'listening' | 'finishing' | 'aborted' = 'listening'
  let broken = false

  const deliver = () => {
    const text = parts.map((p) => p.transcript.trim()).join(' ')
    const confidence = parts.length
      ? parts.reduce((sum, p) => sum + p.confidence, 0) / parts.length
      : 0
    if (import.meta.env.DEV) console.debug('DORA STT:', text, confidence)
    onTranscript(text, confidence)
  }
  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++)
      if (e.results[i]!.isFinal) parts.push(e.results[i]![0]!)
  }
  rec.onerror = (e) => {
    if (e.error === 'no-speech' || e.error === 'aborted') return
    broken = true
    console.warn('DORA: błąd rozpoznawania mowy', e.error)
  }
  rec.onend = () => {
    if (phase === 'finishing') deliver()
    // Chrome sam kończy nasłuch po chwili ciszy – wznawiamy, dopóki trwa słuchanie.
    else if (phase === 'listening' && !broken) rec.start()
  }
  rec.start()

  return {
    reset: () => (parts = []),
    finish: () => {
      if (broken) return deliver() // nasłuch już padł: pusta transkrypcja = nieudana próba
      phase = 'finishing'
      rec.stop()
    },
    abort: () => {
      if (phase !== 'listening') return
      phase = 'aborted'
      rec.abort()
    },
  }
}

export class BrowserSpeechInput implements SpeechInput {
  #stream?: MediaStream
  #deviceId?: string
  #context?: AudioContext
  #analyser?: AnalyserNode
  #timer?: number
  #recognition?: ReturnType<typeof transcribe>
  #session = 0

  async start(handlers: SpeechInputHandlers, deviceId: string) {
    this.stop()
    const session = this.#session
    if (deviceId !== this.#deviceId) {
      // Zmiana mikrofonu w ustawieniach – zwalniamy poprzedni.
      for (const track of this.#stream?.getTracks() ?? []) track.stop()
      void this.#context?.close()
      this.#stream = undefined
      this.#deviceId = deviceId
    }
    if (!this.#stream) {
      this.#stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId || undefined,
          echoCancellation: true,
          noiseSuppression: true,
        },
      })
      this.#context = new AudioContext()
      this.#analyser = this.#context.createAnalyser()
      this.#context
        .createMediaStreamSource(this.#stream)
        .connect(this.#analyser)
    }
    if (session !== this.#session) return // stop() w trakcie czekania na mikrofon
    await this.#context!.resume()
    for (const track of this.#stream.getAudioTracks()) track.enabled = true

    const analyser = this.#analyser!
    const samples = new Float32Array(analyser.fftSize)
    const vad = createVad()
    const recognition = transcribe(handlers.onTranscript)
    this.#recognition = recognition
    this.#timer = window.setInterval(() => {
      analyser.getFloatTimeDomainData(samples)
      const level = levelOf(samples)
      handlers.onLevel(level)
      const edge = vad(level, performance.now())
      if (edge === 'start') {
        recognition.reset() // to, co rozpoznano przed wypowiedzią, to szum
        handlers.onSpeechStart()
      } else if (edge === 'end') {
        recognition.finish()
        this.stop()
        handlers.onSpeechEnd()
      }
    }, VAD_FRAME_MS)
  }

  stop() {
    this.#session++
    window.clearInterval(this.#timer)
    this.#recognition?.abort()
    this.#recognition = undefined
    for (const track of this.#stream?.getAudioTracks() ?? [])
      track.enabled = false
  }
}
