import {
  RECONNECT_ATTEMPTS,
  RECONNECT_MS,
  SERVICE_CHECK_MS,
} from '../config/interaction.ts'
import type { AssistantClient, AssistantEvent } from './AssistantClient.ts'

const CONNECTION_LOST: AssistantEvent = {
  type: 'error',
  kind: 'connection',
  message: 'Brak połączenia z DORĄ.',
}

/** Prawdziwy asystent: WebSocket `/ws` backendu (kontrakt z pkt 6 założeń). */
export class WebSocketAssistantClient implements AssistantClient {
  private socket?: WebSocket
  private onEvent?: (event: AssistantEvent) => void
  private onAvailable?: (up: boolean) => void
  private failures = 0
  private timer?: ReturnType<typeof setTimeout>

  private readonly url: string

  constructor(url: string) {
    this.url = url
  }

  // shortcut: bez identyfikatora pytania – spóźnione zdarzenia anulowanej odpowiedzi mogłyby trafić
  // do kolejnego pytania, ale automat zawsze mówi coś między nimi (sekundy); dodać id, jeśli to się zmieni.
  ask(question: string, onEvent: (event: AssistantEvent) => void) {
    this.cancel()
    this.onEvent = onEvent
    if (this.socket?.readyState === WebSocket.OPEN)
      this.socket.send(JSON.stringify({ type: 'question', text: question }))
    else queueMicrotask(() => this.emit(CONNECTION_LOST))
  }

  cancel() {
    if (!this.onEvent) return
    this.onEvent = undefined
    if (this.socket?.readyState === WebSocket.OPEN)
      this.socket.send(JSON.stringify({ type: 'cancel' }))
  }

  watch(onAvailable: (up: boolean) => void) {
    this.onAvailable = onAvailable
    this.connect()
    return () => {
      this.onAvailable = undefined
      clearTimeout(this.timer)
      const socket = this.socket
      this.socket = undefined // onclose tego gniazda nie łączy już ponownie
      socket?.close()
    }
  }

  private emit(event: AssistantEvent) {
    const onEvent = this.onEvent
    if (event.type === 'answer_done' || event.type === 'error')
      this.onEvent = undefined
    onEvent?.(event)
  }

  private connect() {
    let opened = false
    const socket = new WebSocket(this.url)
    this.socket = socket
    socket.onopen = () => {
      opened = true
      this.failures = 0
      this.onAvailable?.(true)
    }
    socket.onmessage = (m: MessageEvent<string>) =>
      this.emit(JSON.parse(m.data) as AssistantEvent)
    socket.onclose = () => {
      if (this.socket !== socket) return
      this.socket = undefined
      this.emit(CONNECTION_LOST) // zerwanie w trakcie odpowiedzi → od razu przeprosiny
      if (!opened) this.failures++
      if (this.failures === RECONNECT_ATTEMPTS) this.onAvailable?.(false)
      this.timer = setTimeout(
        () => this.connect(),
        this.failures >= RECONNECT_ATTEMPTS ? SERVICE_CHECK_MS : RECONNECT_MS,
      )
    }
  }
}
