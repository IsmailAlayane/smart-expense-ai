from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.users import User
from app.services.llm_assistant import ask_groq_assistant

router = APIRouter()


class ChatMessageItem(BaseModel):
    sender: str
    text: str


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1500)
    history: list[ChatMessageItem] = []


class ChatResponse(BaseModel):
    reply: str
    source: str
    model: str
    note: str | None = None


@router.post("/chat", response_model=ChatResponse)
def chat_with_assistant(
    data: ChatRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Dialogue avec l'assistant LLM (Groq LLaMA 3.3 70B) ou moteur de synthèse financière."""
    result = ask_groq_assistant(
        db=db,
        user=user,
        user_message=data.message,
        history=[h.model_dump() for h in data.history],
    )
    return result

