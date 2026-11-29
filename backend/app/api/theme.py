from fastapi import APIRouter, Depends, HTTPException, status

from app.core.dependencies import get_current_user
from app.models.user import User

from app.schemas.theme import (
    ThemeGenerateRequest,
    ThemeGenerateResponse,
)

from app.services.colormind_service import generate_palette


router = APIRouter(
    prefix="/api/v1/theme",
    tags=["Theme"],
)


@router.post(
    "/generate",
    response_model=ThemeGenerateResponse,
)
def generate_theme(
    request: ThemeGenerateRequest,
    current_user: User = Depends(get_current_user),
):
    try:
        return generate_palette(
            model=request.model,
            locked_colors=request.locked_colors,
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    except RuntimeError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unable to generate a theme. The color service is currently unavailable.",
        )
