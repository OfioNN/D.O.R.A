# Backend DORY

Lokalny serwer w Pythonie (FastAPI), z którym frontend rozmawia przez WebSocket.

Odpowiada za:

- indeksowanie wskazanych folderów z repozytoriami i indeks „technologia → projekty”;
- wyszukiwanie fragmentów pasujących do pytania (RAG);
- generowanie odpowiedzi ze źródłami przez lokalny model w Ollamie;
- zamianę mowy na tekst (faster-whisper) i tekstu na mowę (Piper).

Wymaga Pythona 3.12 (instalowanego przez `uv`), bo systemowy Python 3.15 jest za nowy dla części bibliotek ML.

## Uruchomienie

Potrzebny [uv](https://docs.astral.sh/uv/) (np. `scoop install uv` albo `winget install astral-sh.uv`). Polecenia
z folderu `backend/`:

```powershell
uv sync                                  # Python 3.12 + zależności z uv.lock
uv run uvicorn dora.main:app --reload    # serwer na http://127.0.0.1:8000
```

Stan serwera: `GET http://127.0.0.1:8000/health`. Rozmowa: WebSocket `ws://127.0.0.1:8000/ws` – komunikaty
wg kontraktu z pkt 6 `docs/zalozenia-projektu.md` (modele w `dora/contract.py`). Na razie odpowiada podstawiony
asystent (`dora/mock.py`, te same odpowiedzi co mock frontendu), np.:

```json
{"type": "question", "text": "Gdzie użyłem Dockera?"}
```

## Sprawdzanie

```powershell
uv run ruff check        # lint
uv run ruff format       # formatowanie
uv run pytest            # testy
```
