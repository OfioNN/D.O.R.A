// Kontrakt frontend ↔ backend (pkt 6 docs/zalozenia-projektu.md). Mock (1.5) i WebSocket (2.3) spełniają ten sam.
// Odpowiednik w backendzie: backend/dora/contract.py – zmieniać razem.

export type Source = { project: string; file: string }

export type Stage = 'recognizing' | 'searching' | 'generating'

export type AssistantEvent =
  | { type: 'status'; stage: Stage }
  | { type: 'transcript'; text: string; confidence: number }
  | { type: 'answer_delta'; text: string }
  | { type: 'answer_done'; text: string; sources: Source[] }
  | { type: 'error'; kind: string; message: string }

export interface AssistantClient {
  /** Zadaje pytanie; zdarzenia odpowiedzi przychodzą do `onEvent` aż do `answer_done` lub `error`. */
  ask(question: string, onEvent: (event: AssistantEvent) => void): void
  /** Przerywa bieżącą odpowiedź; po nim `onEvent` nie jest już wywoływane. */
  cancel(): void
  /** Śledzi dostępność backendu (tylko klient sieciowy); zwraca funkcję kończącą śledzenie. */
  watch?(onAvailable: (up: boolean) => void): () => void
}
