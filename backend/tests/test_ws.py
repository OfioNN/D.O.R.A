import time

import pytest
from fastapi.testclient import TestClient

from dora import mock
from dora.main import app


@pytest.fixture(autouse=True)
def fast_mock(monkeypatch):
    monkeypatch.setattr(mock, "DELAY_SCALE", 0.01)


def until_done(ws) -> list[dict]:
    messages = [ws.receive_json()]
    while messages[-1]["type"] not in ("answer_done", "error"):
        messages.append(ws.receive_json())
    return messages


def deltas(messages: list[dict]) -> str:
    return "".join(m["text"] for m in messages if m["type"] == "answer_delta")


def test_answer_events_come_in_contract_order():
    with TestClient(app).websocket_connect("/ws") as ws:
        ws.send_json({"type": "question", "text": "Jak zbudowana jest DORA?"})
        messages = until_done(ws)

    assert messages[0] == {"type": "status", "stage": "searching"}
    assert messages[1] == {"type": "status", "stage": "generating"}
    assert {m["type"] for m in messages[2:-1]} == {"answer_delta"}
    done = messages[-1]
    assert done["text"] == deltas(messages)
    assert done["text"].startswith("Jestem zbudowana")
    assert {"project": "dora", "file": "docs/zalozenia-projektu.md"} in done["sources"]


def test_unknown_question_gets_not_found_without_sources():
    with TestClient(app).websocket_connect("/ws") as ws:
        ws.send_json({"type": "question", "text": "Co jest na obiad?"})
        done = until_done(ws)[-1]

    assert done == {"type": "answer_done", "text": mock.NOT_FOUND, "sources": []}


@pytest.mark.parametrize("send_cancel", [True, False], ids=["cancel", "new_question"])
def test_cancel_stops_answer(send_cancel):
    with TestClient(app).websocket_connect("/ws") as ws:
        ws.send_json({"type": "question", "text": "Czym jest DORA?"})
        if send_cancel:
            ws.send_json({"type": "cancel"})
            time.sleep(0.3)  # bez anulowania odpowiedź o DORZE zdążyłaby przyjść cała
        ws.send_json({"type": "question", "text": "Gdzie użyłem Postgresa?"})
        messages = until_done(ws)

    # Przed anulowaniem mógł przyjść najwyżej status, żaden fragment odpowiedzi o DORZE.
    assert deltas(messages) == messages[-1]["text"]
    assert messages[-1]["text"].startswith("PostgreSQL")


@pytest.mark.parametrize(
    "raw",
    [
        "to nie JSON",
        '{"type": "hello"}',
        '{"type": "question"}',
        '{"type": "question", "text": "   "}',
        '{"type": "question", "text": "' + "a" * 1001 + '"}',
        b"\x00\x01",
    ],
    ids=["not_json", "unknown_type", "no_text", "blank_text", "too_long", "binary"],
)
def test_bad_message_gets_error_and_connection_stays_open(raw):
    with TestClient(app).websocket_connect("/ws") as ws:
        ws.send_bytes(raw) if isinstance(raw, bytes) else ws.send_text(raw)
        assert ws.receive_json()["type"] == "error"

        ws.send_json({"type": "question", "text": "docker"})
        assert until_done(ws)[-1]["type"] == "answer_done"
