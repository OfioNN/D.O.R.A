from fastapi import FastAPI

app = FastAPI(title="DORA")


@app.get("/health")
def health() -> dict:
    # Kolejne usługi (Ollama, STT, TTS) dochodzą w następnych etapach.
    return {"status": "ok", "services": {"backend": "ok"}}
