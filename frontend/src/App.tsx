import { useMachine } from '@xstate/react'
import { useEffect, useRef, useState } from 'react'
import { createFacePresence } from './camera/facePresence.ts'
import { BrowserFaceInput, type FaceInput } from './camera/faceInput.ts'
import type { AssistantClient } from './assistant/AssistantClient.ts'
import { MockAssistantClient } from './assistant/MockAssistantClient.ts'
import { WebSocketAssistantClient } from './assistant/WebSocketAssistantClient.ts'
import { AvatarStage } from './components/AvatarStage.tsx'
import { ConversationPanel } from './components/ConversationPanel.tsx'
import { DebugPanel } from './components/DebugPanel.tsx'
import { InputBar } from './components/InputBar.tsx'
import { SettingsDialog } from './components/SettingsDialog.tsx'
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
import { loadSettings, saveSettings, type Settings } from './settings.ts'

const debug =
  import.meta.env.DEV && new URLSearchParams(location.search).has('debug')

// VITE_ASSISTANT=mock – podstawiony asystent (testy UI, praca bez backendu); domyślnie backend.
const assistant: AssistantClient =
  import.meta.env.VITE_ASSISTANT === 'mock'
    ? new MockAssistantClient()
    : new WebSocketAssistantClient(
        `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`,
      )
const browserInput = new BrowserSpeechInput()
const browserOutput = new BrowserSpeechOutput()
const browserFace = new BrowserFaceInput()
const suggestions = [
  'Z czego zbudowana jest DORA?',
  'Gdzie używałem PostgreSQL?',
  'Pokaż projekty w Pythonie',
]

type Props = {
  speechInput?: SpeechInput
  speechOutput?: SpeechOutput
  faceInput?: FaceInput
}

export default function App({
  speechInput = browserInput,
  speechOutput = browserOutput,
  faceInput = browserFace,
}: Props) {
  const [snapshot, send] = useMachine(interactionMachine, {
    input: { assistant },
  })
  const status = statusOf(snapshot.value)
  const { state, tone, pose } = status
  const inConversation = snapshot.matches('conversation')
  const unavailable = state === 'unavailable'
  const [settings, setSettings] = useState(loadSettings)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const changeSettings = (patch: Partial<Settings>) =>
    setSettings((s) => ({ ...s, ...patch }))
  // Tryb zapasowy (wariant 4): undefined = jeszcze nie wiadomo.
  const [mic, setMic] = useState<boolean>()
  const [sound, setSound] = useState(true)
  // undefined = kamera się uruchamia
  const [camera, setCamera] = useState<boolean>()
  const [facePresent, setFacePresent] = useState(false)
  const [faceWidth, setFaceWidth] = useState(0) // tylko podgląd w ?debug
  // Tryb zapasowy: bez kamery rozmowę zaczyna przycisk.
  const label =
    camera === false && state === 'idle'
      ? 'Brak kamery – kliknij „Rozpocznij rozmowę”'
      : status.label
  // Ta osoba już rozmawiała – po blokadzie 30 s nie witamy jej ponownie, dopóki nie odejdzie.
  const greeted = useRef(false)
  const [mouth, setMouth] = useState(0)
  const [level, setLevel] = useState(0)
  const ask = (text: string) => send({ type: 'QUESTION', text })
  // Mikrofon tylko w czasie słuchania – wyciszony, gdy DORA mówi lub myśli.
  const micOn =
    settings.browserStt && snapshot.matches({ conversation: 'listening' })
  const say =
    state === 'answering' ? snapshot.context.turns.at(-1)?.answer : SAY[state]

  useEffect(() => saveSettings(settings), [settings])

  useEffect(
    () =>
      assistant.watch?.((up) =>
        send({ type: up ? 'SERVICE_UP' : 'SERVICE_DOWN' }),
      ),
    [send],
  )

  useEffect(() => {
    if (!micOn) return
    speechInput
      .start(
        {
          onLevel: setLevel,
          onSpeechStart: () => send({ type: 'SPEECH_START' }),
          onSpeechEnd: () => send({ type: 'SPEECH_END' }),
          onTranscript: (text, confidence) =>
            send({ type: 'TRANSCRIPT', text, confidence }),
        },
        settings.micId,
      )
      .then(
        () => setMic(true),
        (e: unknown) => {
          console.warn('DORA: brak mikrofonu', e)
          setMic(false) // zostaje pole tekstowe
        },
      )
    return () => {
      speechInput.stop()
      setLevel(0)
    }
  }, [micOn, settings.micId, speechInput, send])

  useEffect(() => {
    let live = true
    const presence = createFacePresence()
    faceInput
      .start((width, time) => {
        setFacePresent(presence(width, time))
        if (debug) setFaceWidth(width)
      }, settings.cameraId)
      .then(
        () => live && setCamera(true),
        (e: unknown) => {
          console.warn('DORA: brak kamery', e)
          if (live) setCamera(false)
        },
      )
    return () => {
      live = false
      faceInput.stop()
    }
  }, [faceInput, settings.cameraId])

  useEffect(() => {
    if (inConversation) greeted.current = true
    else if (
      settings.autoGreeting &&
      state === 'idle' &&
      facePresent &&
      !greeted.current
    )
      send({ type: 'FACE_DETECTED' })
  }, [inConversation, state, facePresent, settings.autoGreeting, send])

  useEffect(() => {
    if (facePresent) return
    greeted.current = false
    send({ type: 'FACE_LOST' })
  }, [facePresent, send])

  useEffect(() => {
    if (say === undefined) return
    speechOutput.speak(say, {
      onLevel: setMouth,
      onEnd: (spoken) => {
        setSound(spoken)
        send({ type: 'SPEAKING_DONE' })
      },
    })
    return () => {
      speechOutput.cancel()
      setMouth(0)
    }
  }, [state, say, speechOutput, send])

  useEffect(() => {
    speechOutput.setVolume(settings.volume)
  }, [speechOutput, settings.volume])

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
        cameraOn={camera === true}
        micOn={micOn && mic !== false}
        inConversation={inConversation}
        canStart={!unavailable}
        onStart={() => send({ type: 'START' })}
        onEnd={() => send({ type: 'END' })}
        onSettings={() => setSettingsOpen(true)}
      />
      <AvatarStage pose={pose} mouth={mouth} />
      <section className="talk" aria-label="Rozmowa">
        <ConversationPanel
          turns={snapshot.context.turns}
          captions={settings.captions || !sound} // bez dźwięku tekst jest jedynym kanałem
          hint={
            unavailable
              ? 'DORA jest chwilowo niedostępna. Sprawdzam połączenie – spróbuj za chwilę.'
              : undefined
          }
        />
        <div className="talk-controls" inert={unavailable}>
          <div className="notices" aria-live="polite">
            {mic === false && micOn && (
              <p>Brak mikrofonu – wpisz pytanie w pole poniżej.</p>
            )}
            {!sound && <p>Brak dźwięku – odpowiedzi tylko jako tekst.</p>}
          </div>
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
          faceWidth={faceWidth}
          onEvent={send}
          mouth={mouth}
          onMouth={setMouth}
          onAssistantMode={
            assistant instanceof MockAssistantClient
              ? (mode) => (assistant.mode = mode)
              : undefined
          }
        />
      )}
      <SettingsDialog
        open={settingsOpen}
        settings={settings}
        sttSupported={browserSttSupported}
        onChange={changeSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </main>
  )
}
