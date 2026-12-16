import asyncio

from fastapi import FastAPI, WebSocket
from pydantic import ValidationError

from . import mock
from .contract import ClientMessage, Error, Question

app = FastAPI(title="DORA")


@app.get("/health")
def health() -> dict:
    # Kolejne usługi (Ollama, STT, TTS) dochodzą w następnych etapach.
    return {"status": "ok", "services": {"backend": "ok"}}


async def answer(websocket: WebSocket, question: str) -> None:
    for delay, event in mock.script(question):
        await asyncio.sleep(delay)
        await websocket.send_text(event.model_dump_json())


@app.websocket("/ws")
async def ws(websocket: WebSocket) -> None:
    await websocket.accept()
    task: asyncio.Task | None = None
    try:
        while True:
            frame = await websocket.receive()
            if frame["type"] == "websocket.disconnect":
                break
            try:
                message = ClientMessage.validate_json(frame.get("text") or frame.get("bytes") or "")
            except ValidationError:
                error = Error(kind="bad_request", message="Nie rozumiem tej wiadomości.")
                await websocket.send_text(error.model_dump_json())
                continue
            # Nowe pytanie też przerywa poprzednią odpowiedź – naraz trwa najwyżej jedna.
            if task:
                task.cancel()
            if isinstance(message, Question):
                task = asyncio.create_task(answer(websocket, message.text))
    finally:
        if task:
            task.cancel()
