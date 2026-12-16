"""Kontrakt frontend ↔ backend (pkt 6 docs/zalozenia-projektu.md).

Odpowiednik typów z frontend/src/assistant/AssistantClient.ts – zmiany wprowadzać w obu miejscach.
"""

from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, TypeAdapter

# ── frontend → backend ──


class Question(BaseModel):
    type: Literal["question"]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


class Cancel(BaseModel):
    type: Literal["cancel"]


ClientMessage = TypeAdapter(Annotated[Question | Cancel, Field(discriminator="type")])

# ── backend → frontend ──


class Status(BaseModel):
    type: Literal["status"] = "status"
    stage: Literal["recognizing", "searching", "generating"]


class Transcript(BaseModel):
    type: Literal["transcript"] = "transcript"
    text: str
    confidence: float


class AnswerDelta(BaseModel):
    type: Literal["answer_delta"] = "answer_delta"
    text: str


class Source(BaseModel):
    project: str
    file: str


class AnswerDone(BaseModel):
    type: Literal["answer_done"] = "answer_done"
    text: str
    sources: list[Source]


class Error(BaseModel):
    type: Literal["error"] = "error"
    kind: str
    message: str


ServerMessage = Status | Transcript | AnswerDelta | AnswerDone | Error
