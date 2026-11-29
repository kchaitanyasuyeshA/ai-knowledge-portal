
from fastapi import APIRouter, Depends, HTTPException

from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.answer_service import generate_rag_answer


router = APIRouter(
    prefix="/api/v1",
    tags=["Chat"],
)


@router.post("/chat", response_model=ChatResponse)
def chat(
    request: ChatRequest,
    current_user: User = Depends(get_current_user),
):
    try:
        result = generate_rag_answer(
            question=request.question,
            user_role=current_user.role,
            top_k=request.top_k,
            history=[
                message.model_dump()
                for message in request.history
            ],
        )

        return result

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    except Exception:
        raise HTTPException(
            status_code=502,
            detail=(
                "The knowledge assistant is temporarily unavailable. "
                "Please try again."
            ),
        )
