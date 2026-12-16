import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import App from './App.tsx'
import { loadSettings } from './settings.ts'
import type { SpeechInputHandlers } from './speech/speechInput.ts'
import type { SpeechOutputHandlers } from './speech/speechOutput.ts'

// Głos DORY, który kończy mówić dopiero na żądanie testu.
function fakeOutput() {
  let current: SpeechOutputHandlers | undefined
  return {
    setVolume: vi.fn(),
    speak: vi.fn((_: string, h: SpeechOutputHandlers) => (current = h)),
    cancel: vi.fn(),
    finish: (spoken = true) => act(() => current!.onEnd(spoken)),
  }
}

// Kamera, której klatki (szerokość twarzy, czas) podaje test.
function fakeFace() {
  let onFrame: ((width: number, time: number) => void) | undefined
  let time = 0
  return {
    start: vi.fn(async (f: typeof onFrame) => void (onFrame = f)),
    stop: vi.fn(),
    /** Klatki co 100 ms przez `ms`. */
    see: (width: number, ms: number) =>
      act(() => {
        for (const end = time + ms; time < end;) onFrame!(width, (time += 100))
      }),
  }
}

it('składa ekran główny i startuje w bezczynności', () => {
  render(<App speechOutput={fakeOutput()} faceInput={fakeFace()} />)
  expect(screen.getByRole('status')).toHaveTextContent('Czekam na rozmowę')
  expect(
    screen.getByRole('region', { name: 'Awatar DORY' }),
  ).toBeInTheDocument()
  expect(screen.getByText(/Zapytaj o dowolny projekt/)).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: /\?$|Pythonie/ })).toHaveLength(
    3,
  )
  expect(screen.getByRole('textbox', { name: 'Pytanie' })).toBeInTheDocument()
})

it('przycisk rozpoczyna rozmowę, pytanie z pola trafia do automatu, Esc kończy', () => {
  render(<App speechOutput={fakeOutput()} faceInput={fakeFace()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Rozpocznij rozmowę' }))
  expect(screen.getByRole('status')).toHaveTextContent('Zapraszam do rozmowy')

  const field = screen.getByRole('textbox', { name: 'Pytanie' })
  fireEvent.change(field, { target: { value: 'Co to DORA?' } })
  fireEvent.submit(field)
  expect(screen.getByRole('status')).toHaveTextContent('Szukam w projektach…')

  fireEvent.keyDown(window, { key: 'Escape' })
  expect(screen.getByRole('status')).toHaveTextContent('Do zobaczenia')
})

it('podpowiedź → odpowiedź mocka ze źródłami → historia czyszczona przy pożegnaniu', () => {
  vi.useFakeTimers()
  render(<App speechOutput={fakeOutput()} faceInput={fakeFace()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Rozpocznij rozmowę' }))
  fireEvent.click(
    screen.getByRole('button', { name: 'Gdzie używałem PostgreSQL?' }),
  )
  act(() => vi.advanceTimersByTime(1_500))
  expect(screen.getByRole('status')).toHaveTextContent('Myślę…')
  act(() => vi.runOnlyPendingTimers())
  act(() => vi.advanceTimersByTime(10_000))
  expect(screen.getByRole('status')).toHaveTextContent('Mówię…')
  expect(screen.getByRole('list', { name: 'Źródła' })).toHaveTextContent(
    'kino-rezerwacje',
  )

  fireEvent.keyDown(window, { key: 'Escape' })
  expect(
    screen.queryByText('Gdzie używałem PostgreSQL?', { selector: 'p' }),
  ).toBeNull()
  vi.useRealTimers()
})

it('mowa: mikrofon tylko w czasie słuchania, wyciszony gdy DORA mówi; „koniec” kończy rozmowę', async () => {
  vi.useFakeTimers()
  localStorage.setItem('dora.settings', '{"browserStt":true}')
  let mic: SpeechInputHandlers | undefined
  const input = {
    start: vi.fn(async (h: SpeechInputHandlers) => void (mic = h)),
    stop: vi.fn(),
  }
  const output = fakeOutput()
  render(
    <App speechInput={input} speechOutput={output} faceInput={fakeFace()} />,
  )
  const status = screen.getByRole('status')

  fireEvent.click(screen.getByRole('button', { name: 'Rozpocznij rozmowę' }))
  expect(output.speak).toHaveBeenLastCalledWith(
    expect.stringContaining('jestem DORA'),
    expect.anything(),
  )
  expect(input.start).not.toHaveBeenCalled() // DORA wita – mikrofon wyciszony
  output.finish()
  expect(status).toHaveTextContent('Słucham…')
  expect(input.start).toHaveBeenCalledTimes(1)

  act(() => {
    mic!.onSpeechStart()
    mic!.onSpeechEnd()
  })
  expect(input.stop).toHaveBeenCalledTimes(1) // po wypowiedzi mikrofon wyciszony
  act(() => mic!.onTranscript('Gdzie używałem PostgreSQL?', 0.9))
  await act(() => vi.advanceTimersByTimeAsync(15_000))
  expect(status).toHaveTextContent('Mówię…')
  expect(output.speak).toHaveBeenLastCalledWith(
    expect.stringContaining('PostgreSQL'),
    expect.anything(),
  )
  expect(input.start).toHaveBeenCalledTimes(1) // nadal wyciszony, gdy DORA mówi

  output.finish()
  expect(input.start).toHaveBeenCalledTimes(2)
  act(() => {
    mic!.onSpeechStart()
    mic!.onSpeechEnd()
    mic!.onTranscript('Koniec.', 0.9)
  })
  expect(status).toHaveTextContent('Do zobaczenia')
  expect(output.speak).toHaveBeenLastCalledWith(
    'Dzięki, do zobaczenia!',
    expect.anything(),
  )

  vi.useRealTimers()
})

it('kamera: twarz ≥ 1 s wita, odejście kończy; tej samej osoby po blokadzie nie wita ponownie', async () => {
  vi.useFakeTimers()
  const face = fakeFace()
  const output = fakeOutput()
  render(<App speechOutput={output} faceInput={face} />)
  await act(async () => {}) // kamera uruchomiona
  const status = screen.getByRole('status')
  expect(
    screen.getByText('Kamera', { selector: '.device' }),
  ).toBeInTheDocument()

  face.see(0.2, 1_000) // pierwsza klatka to początek: 0,9 s twarzy
  expect(status).toHaveTextContent('Czekam na rozmowę')
  face.see(0.2, 100)
  expect(status).toHaveTextContent('Zapraszam do rozmowy')

  fireEvent.keyDown(window, { key: 'Escape' })
  output.finish()
  act(() => vi.advanceTimersByTime(30_000))
  face.see(0.2, 1_000)
  expect(status).toHaveTextContent('Czekam na rozmowę') // wciąż ta sama osoba

  face.see(0, 5_100)
  face.see(0.2, 1_100)
  expect(status).toHaveTextContent('Zapraszam do rozmowy') // odeszła i wróciła
  face.see(0, 5_000)
  expect(status).toHaveTextContent('Zapraszam do rozmowy')
  face.see(0, 100)
  expect(status).toHaveTextContent('Rozmowa zakończona')
  vi.useRealTimers()
})

it('brak kamery → tryb zapasowy z przyciskiem', async () => {
  const face = { start: () => Promise.reject(new Error('brak')), stop() {} }
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  render(<App speechOutput={fakeOutput()} faceInput={face} />)
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Brak kamery – kliknij „Rozpocznij rozmowę”',
  )
  expect(screen.getByText('Kamera wyłączona')).toBeInTheDocument()
  vi.restoreAllMocks()
})

it('ustawienia: wyłączone powitanie, napisy i głośność zapamiętane; Esc zamyka tylko okno', async () => {
  vi.useFakeTimers()
  const face = fakeFace()
  const output = fakeOutput()
  render(<App speechOutput={output} faceInput={face} />)
  await act(async () => {})
  fireEvent.click(screen.getByRole('button', { name: 'Ustawienia' }))
  const dialog = screen.getByRole('dialog', { name: 'Ustawienia' })
  fireEvent.click(
    screen.getByRole('checkbox', { name: /Automatyczne powitanie/ }),
  )
  fireEvent.click(screen.getByRole('checkbox', { name: 'Napisy odpowiedzi' }))
  fireEvent.change(screen.getByRole('slider', { name: /Głośność/ }), {
    target: { value: '0.5' },
  })
  expect(loadSettings()).toMatchObject({
    autoGreeting: false,
    captions: false,
    volume: 0.5,
  })
  expect(output.setVolume).toHaveBeenLastCalledWith(0.5)

  face.see(0.2, 1_100)
  expect(screen.getByRole('status')).toHaveTextContent('Czekam na rozmowę')

  fireEvent.click(screen.getByRole('button', { name: 'Rozpocznij rozmowę' }))
  fireEvent.keyDown(dialog, { key: 'Escape' })
  expect(screen.getByRole('status')).toHaveTextContent('Zapraszam do rozmowy')
  fireEvent.click(screen.getByRole('button', { name: 'Zamknij' }))
  expect(dialog).not.toHaveAttribute('open')

  output.finish()
  fireEvent.click(
    screen.getByRole('button', { name: 'Gdzie używałem PostgreSQL?' }),
  )
  await act(() => vi.advanceTimersByTimeAsync(15_000))
  expect(screen.getByRole('list', { name: 'Źródła' })).toBeInTheDocument()
  expect(
    screen.queryByText(/kino-rezerwacje.*PostgreSQL|PostgreSQL.*kino/),
  ).toBeNull()
  vi.useRealTimers()
})

it('brak dźwięku → napisy mimo wyłączenia i komunikat; brak mikrofonu → komunikat', async () => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  localStorage.setItem('dora.settings', '{"browserStt":true,"captions":false}')
  const input = {
    start: vi.fn(() => Promise.reject(new Error('brak'))),
    stop() {},
  }
  const output = fakeOutput()
  render(
    <App speechInput={input} speechOutput={output} faceInput={fakeFace()} />,
  )

  fireEvent.click(screen.getByRole('button', { name: 'Rozpocznij rozmowę' }))
  output.finish(false)
  await act(async () => {})
  expect(screen.getByText(/Brak dźwięku/)).toBeInTheDocument()
  expect(screen.getByText(/Brak mikrofonu/)).toBeInTheDocument()
  expect(screen.getByText('Mikrofon wyciszony')).toBeInTheDocument()

  fireEvent.click(
    screen.getByRole('button', { name: 'Gdzie używałem PostgreSQL?' }),
  )
  await act(() => vi.advanceTimersByTimeAsync(15_000))
  expect(
    screen.getByRole('log').querySelector('.conversation__answer p'),
  ).toHaveTextContent('PostgreSQL')

  output.finish(true)
  expect(screen.queryByText(/Brak dźwięku/)).toBeNull()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('uszkodzone ustawienia w localStorage → domyślne', () => {
  localStorage.setItem('dora.settings', '{zepsute')
  expect(loadSettings().autoGreeting).toBe(true)
})
