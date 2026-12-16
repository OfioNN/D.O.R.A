# D.O.R.A. – Developer's Own Repository Assistant

Lokalny asystent AI z awatarem 2D, który zna portfolio projektów programistycznych autora. Odpowiada na pytania o budowę i działanie projektów oraz wskazuje, czy i w którym projekcie użyto danej technologii lub rozwiązania.

DORA działa w całości na laptopie, bez usług chmurowych. Sama zauważa użytkownika przed kamerą, wita się i zaczyna rozmowę głosową – nie trzeba niczego naciskać.

Projekt na zajęcia **Interfejsy człowiek–maszyna** (semestr VII).

## Status

| Etap | Zakres | Stan |
|---|---|---|
| 0 | Struktura repozytorium, założenia, schematy interakcji | ✅ |
| 1 | Interfejs: awatar, automat stanów, głos, detekcja twarzy (usługi podstawione) | ✅ |
| 2 | Backend: FastAPI + WebSocket | ✅ |
| 3 | Lokalny model językowy (Ollama) | – |
| 4 | Baza wiedzy o projektach (RAG) | – |
| 5 | Lokalny głos: Whisper (STT) + Piper (TTS) | – |
| 6 | Tryb kiosku, testy z użytkownikami, dokumentacja końcowa | – |

## Struktura

```
frontend/   aplikacja w przeglądarce: interfejs, awatar, mikrofon, kamera
backend/    serwer: wyszukiwanie w projektach, model językowy, mowa
docs/       założenia projektu i schematy interakcji
```

## Technologie

- **Frontend:** React + TypeScript + Vite, XState (automat stanów), awatar SVG, MediaPipe Face Detector
- **Backend:** Python + FastAPI + WebSocket
- **AI lokalnie:** Ollama (model ok. 4B), bge-m3 (embeddingi), LanceDB, faster-whisper, Piper

## Wymagania

- Node.js 22.12 lub nowszy
- [uv](https://docs.astral.sh/uv/) (instaluje Pythona 3.12 dla backendu)
- Ollama
- Kamera i mikrofon (bez nich DORA działa w trybie tekstowym)

## Uruchomienie

Z głównego folderu repozytorium (PowerShell):

```powershell
.\start.ps1
```

Skrypt uruchamia backend (http://127.0.0.1:8000) i frontend (http://localhost:5173), za pierwszym razem instaluje
zależności. Ctrl+C zatrzymuje oba. Jeśli Windows blokuje skrypty: `powershell -ExecutionPolicy Bypass -File start.ps1`.
Osobne uruchamianie i lista skryptów: [frontend/README.md](frontend/README.md), [backend/README.md](backend/README.md).

> **Uwaga – tymczasowe rozpoznawanie mowy.** Do Etapu 5 rozmowa głosowa korzysta z rozpoznawania mowy wbudowanego
> w Chrome/Edge (Web Speech API), które **wysyła nagranie na serwery Google**. Jest domyślnie wyłączone; włącza się je
> w **Ustawieniach** (ikona w prawym górnym rogu) opcją „Rozpoznawanie mowy przez przeglądarkę”. Bez niej pytania
> wpisuje się w pole tekstowe. Odpowiedzi czyta lokalny głos systemu (`speechSynthesis`, np. Microsoft Paulina).

## Dokumentacja

- [Założenia projektu](docs/zalozenia-projektu.md) – cele, zachowanie awatara, architektura, plan etapów
- [Schematy interakcji](docs/schematy-interakcji/opis-interakcji.md) – schemat ogólny i cztery warianty przebiegu
