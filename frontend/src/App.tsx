import { useMachine } from '@xstate/react'
import { useEffect, useState } from 'react'
import { AvatarStage } from './components/AvatarStage.tsx'
import { ConversationPanel } from './components/ConversationPanel.tsx'
import { DebugPanel } from './components/DebugPanel.tsx'
import { InputBar } from './components/InputBar.tsx'
import { StatusBar } from './components/StatusBar.tsx'
import { SuggestionChips } from './components/SuggestionChips.tsx'
import { interactionMachine, statusOf } from './machine/interactionMachine.ts'

const debug =
  import.meta.env.DEV && new URLSearchParams(location.search).has('debug')

// Przykładowe dane do czasu podstawionego asystenta (1.5).
const noop = () => {}
const suggestions = [
  'Z czego zbudowana jest DORA?',
  'Gdzie używałem PostgreSQL?',
  'Pokaż projekty w Pythonie',
]

export default function App() {
  const [snapshot, send] = useMachine(interactionMachine)
  const { state, label, tone, pose } = statusOf(snapshot.value)
  // Do 1.6 usta ustawia tylko suwak w panelu ?debug.
  const [mouth, setMouth] = useState(0)
  const ask = (text: string) => send({ type: 'QUESTION', text })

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
        micOn={snapshot.matches({ conversation: 'listening' })}
        inConversation={snapshot.matches('conversation')}
        onStart={() => send({ type: 'START' })}
        onEnd={() => send({ type: 'END' })}
        onSettings={noop}
      />
      <AvatarStage pose={pose} mouth={mouth} />
      <section className="talk" aria-label="Rozmowa">
        <ConversationPanel
          question="W którym projekcie używałem WebSocketów?"
          answer="WebSocketów użyto w dwóch projektach. W kino-rezerwacje serwer na żywo odświeża zajęte miejsca na sali, a w smart-garden moduł ESP32 wysyła odczyty czujników do panelu."
          sources={[
            { project: 'kino-rezerwacje', file: 'server/src/realtime.ts' },
            { project: 'smart-garden', file: 'firmware/src/ws_client.cpp' },
          ]}
        />
        <div className="talk-controls">
          <SuggestionChips suggestions={suggestions} onPick={ask} />
          <InputBar micActive={false} onMic={noop} onSubmit={ask} />
        </div>
      </section>
      {debug && (
        <DebugPanel
          state={state}
          failedTranscripts={snapshot.context.failedTranscripts}
          onEvent={send}
          mouth={mouth}
          onMouth={setMouth}
        />
      )}
    </main>
  )
}
