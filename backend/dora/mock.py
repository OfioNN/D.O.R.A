"""Podstawiony asystent – te same odpowiedzi co frontend/src/assistant/MockAssistantClient.ts.

shortcut: stałe odpowiedzi ze słów kluczowych, zastępowane modelem w Etapie 3 i RAG w Etapie 4.
"""

from .contract import AnswerDelta, AnswerDone, ServerMessage, Source, Status

# Opóźnienia zbliżone do lokalnego modelu ~4B (s); testy zmniejszają DELAY_SCALE.
SEARCH_S = 0.4
GENERATE_S = 0.8
FIRST_TOKEN_S = 0.7
WORD_S = 0.09
DELAY_SCALE = 1.0

NOT_FOUND = "Nie znalazłam tego w projektach. Zapytaj o inny projekt."

# Pierwsze pasujące słowo kluczowe wygrywa.
ANSWERS: list[tuple[list[str], str, list[Source]]] = [
    (
        ["dora"],
        "Jestem zbudowana z dwóch części. Interfejs to React z TypeScriptem, a rozmową steruje "
        "automat stanów w XState. Backend w Pythonie z FastAPI łączy się z lokalnym modelem "
        "językowym przez Ollamę.",
        [
            Source(project="dora", file="frontend/src/machine/interactionMachine.ts"),
            Source(project="dora", file="docs/zalozenia-projektu.md"),
        ],
    ),
    (
        ["postgres"],
        "PostgreSQL działa w projekcie kino-rezerwacje. Przechowuje seanse, sale i rezerwacje "
        "miejsc, a migracje schematu robi Prisma.",
        [
            Source(project="kino-rezerwacje", file="server/prisma/schema.prisma"),
            Source(project="kino-rezerwacje", file="docker-compose.yml"),
        ],
    ),
    (
        ["python"],
        "W Pythonie są dwa projekty. Analiza-pogody pobiera dane z czujników i rysuje wykresy "
        "w pandas, a w DORZE w Pythonie napisany jest backend.",
        [
            Source(project="analiza-pogody", file="pyproject.toml"),
            Source(project="dora", file="backend/pyproject.toml"),
        ],
    ),
    (
        ["docker"],
        "Dockera użyto w projekcie kino-rezerwacje. Docker Compose uruchamia tam serwer aplikacji "
        "i bazę PostgreSQL jednym poleceniem.",
        [Source(project="kino-rezerwacje", file="docker-compose.yml")],
    ),
    (
        ["websocket"],
        "WebSocketów użyto w dwóch projektach. W kino-rezerwacje serwer na żywo odświeża zajęte "
        "miejsca na sali, a w smart-garden moduł ESP32 wysyła odczyty czujników do panelu.",
        [
            Source(project="kino-rezerwacje", file="server/src/realtime.ts"),
            Source(project="smart-garden", file="firmware/src/ws_client.cpp"),
        ],
    ),
]


def script(question: str) -> list[tuple[float, ServerMessage]]:
    """Zdarzenia odpowiedzi z opóźnieniem (s) przed każdym."""
    q = question.lower()
    found = next((a for a in ANSWERS if any(k in q for k in a[0])), None)
    text, sources = (found[1], found[2]) if found else (NOT_FOUND, [])

    steps: list[tuple[float, ServerMessage]] = [
        (SEARCH_S, Status(stage="searching")),
        (GENERATE_S, Status(stage="generating")),
    ]
    for i, word in enumerate(text.split(" ")):
        steps.append(
            (FIRST_TOKEN_S, AnswerDelta(text=word))
            if i == 0
            else (WORD_S, AnswerDelta(text=f" {word}"))
        )
    steps.append((WORD_S, AnswerDone(text=text, sources=sources)))
    return [(delay * DELAY_SCALE, event) for delay, event in steps]
