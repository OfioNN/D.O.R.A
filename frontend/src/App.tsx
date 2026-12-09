import { useMachine } from '@xstate/react'
import { useEffect, useState } from 'react'
import { MockAssistantClient } from './assistant/MockAssistantClient.ts'
import { AvatarStage } from './components/AvatarStage.tsx'
import { ConversationPanel } from './components/ConversationPanel.tsx'
import { DebugPanel } from './components/DebugPanel.tsx'
import { InputBar } from './components/InputBar.tsx'
import { StatusBar } from './components/StatusBar.tsx'
import { SuggestionChips } from './components/SuggestionChips.tsx'
import {
  interactionMachine,
  SAY,
  statusOf,
} from './machine/interactionMachine.ts'
import {
  BrowserSpeechInput,
  browserSttSupported,
  type SpeechInput,
} from './speech/speechInput.ts'
import {
  BrowserSpeechOutput,
  type SpeechOutput,
} from './speech/speechOutput.ts'

const debug =
  import.meta.env.DEV && new URLSearchParams(location.search).has('debug')

// shortcut: zawsze mock, w 2.3 wybór mock/WebSocket przez VITE_ASSISTANT.
const assistant = new MockAssistantClient()
const browserInput = new BrowserSpeechInput()
const browserOutput = new BrowserSpeechOutput()
const noop = () => {}
// shortcut: flaga tylko w panelu ?debug, w 1.8 przejdzie do ustawień.
const STT_KEY = 'dora.browserStt'
const suggestions = [
  'Z czego zbudowana jest DORA?',
  'Gdzie używałem PostgreSQL?',
  'Pokaż projekty w Pythonie',
]

type Props = { speechInput?: SpeechInput; speechOutput?: SpeechOutput }

export default function App({
  speechInput = browserInput,
  speechOutput = browserOutput,
}: Props) {
  const [snapshot, send] = useMachine(interactionMachine, {
    input: { assistant },
  })
  const { state, label, tone, pose } = statusOf(snapshot.value)
  const [mouth, setMouth] = useState(0)
  const [level, setLevel] = useState(0)
  // Włączana tylko z przełącznika, który jest widoczny, gdy przeglądarka ma STT.
  const [browserStt, setBrowserStt] = useState(
    () => localStorage.getItem(STT_KEY) === '1',
  )
  const ask = (text: string) => send({ type: 'QUESTION', text })
  // Mikrofon tylko w czasie słuchania – wyciszony, gdy DORA mówi lub myśli.
  const micOn = browserStt && snapshot.matches({ conversation: 'listening' })
  const say =
    state === 'answering' ? snapshot.context.turns.at(-1)?.answer : SAY[state]

  useEffect(() => {
    if (!micOn) return
    speechInput
      .start({
        onLevel: setLevel,
        onSpeechStart: () => send({ type: 'SPEECH_START' }),
        onSpeechEnd: () => send({ type: 'SPEECH_END' }),
        onTranscript: (text, confidence) =>
          send({ type: 'TRANSCRIPT', text, confidence }),
      })
      // Tryb zapasowy z komunikatem w 1.8; do tego czasu zostaje pole tekstowe.
      .catch((e: unknown) => console.warn('DORA: brak mikrofonu', e))
    return () => {
      speechInput.stop()
      setLevel(0)
    }
  }, [micOn, speechInput, send])

  useEffect(() => {
    if (say === undefined) return
    speechOutput.speak(say, {
      onLevel: setMouth,
      onEnd: () => send({ type: 'SPEAKING_DONE' }),
    })
    return () => {
      speechOutput.cancel()
      setMouth(0)
    }
  }, [state, say, speechOutput, send])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') send({ type: 'END' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [send])

  return (
    <main className="app" data-tone={tone}>
      <StatusBar
        label={label}
        cameraOn
        micOn={micOn}
        inConversation={snapshot.matches('conversation')}
        onStart={() => send({ type: 'START' })}
        onEnd={() => send({ type: 'END' })}
        onSettings={noop}
      />
      <AvatarStage pose={pose} mouth={mouth} />
      <section className="talk" aria-label="Rozmowa">
        <ConversationPanel turns={snapshot.context.turns} />
        <div className="talk-controls">
          <SuggestionChips suggestions={suggestions} onPick={ask} />
          <InputBar
            micActive={micOn}
            level={level}
            onMic={() => send({ type: 'START' })}
            onSubmit={ask}
          />
        </div>
      </section>
      {debug && (
        <DebugPanel
          state={state}
          failedTranscripts={snapshot.context.failedTranscripts}
          onEvent={send}
          mouth={mouth}
          onMouth={setMouth}
          onAssistantMode={(mode) => (assistant.mode = mode)}
          browserStt={browserSttSupported ? browserStt : undefined}
          onBrowserStt={(on) => {
            localStorage.setItem(STT_KEY, on ? '1' : '0')
            setBrowserStt(on)
          }}
        />
      )}
    </main>
  )
}
