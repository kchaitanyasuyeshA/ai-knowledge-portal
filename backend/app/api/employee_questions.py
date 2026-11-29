
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.dependencies import get_current_user, require_admin
from app.core.request_context import get_request_id
from app.models.user import User
from app.schemas.employee_question import (
    EmployeeQuestionCreateRequest,
    EmployeeQuestionCreatedResponse,
    EmployeeQuestionListItem,
    EmployeeQuestionDetailResponse,
    AdminEmployeeQuestionListResponse,
    AdminEmployeeQuestionDetailResponse,
    AdminQuestionResponseRequest,
    AdminQuestionStatusUpdateRequest,
)
from app.services.employee_question_service import (
    create_employee_question,
    get_employee_questions,
    get_employee_question,
    get_all_employee_questions,
    get_admin_employee_question,
    respond_to_employee_question,
    update_employee_question_status,
)


# ---------------------------------------------------------
# EMPLOYEE EMPLOYEE-QUESTIONS ROUTER
# ---------------------------------------------------------

router = APIRouter(
    prefix="/api/v1/employee-questions",
    tags=["Employee Questions"],
)


@router.post(
    "",
    response_model=EmployeeQuestionCreatedResponse,
    status_code=status.HTTP_201_CREATED,
)
def submit_employee_question(
    payload: EmployeeQuestionCreateRequest,
    current_user: User = Depends(get_current_user),
):
    return create_employee_question(
        employee_id=current_user.id,
        subject=payload.subject,
        message=payload.message,
        category=payload.category,
        trace_id=get_request_id(),
    )


@router.get(
    "",
    response_model=list[EmployeeQuestionListItem],
)
def list_my_employee_questions(
    current_user: User = Depends(get_current_user),
):
    return get_employee_questions(
        employee_id=current_user.id,
    )


@router.get(
    "/{question_id}",
    response_model=EmployeeQuestionDetailResponse,
)
def get_my_employee_question(
    question_id: UUID,
    current_user: User = Depends(get_current_user),
):
    try:
        return get_employee_question(
            employee_id=current_user.id,
            question_id=question_id,
        )
    except PermissionError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not found.",
        )


# ---------------------------------------------------------
# ADMIN EMPLOYEE-QUESTIONS ROUTER
# ---------------------------------------------------------

admin_router = APIRouter(
    prefix="/api/v1/admin/employee-questions",
    tags=["Admin Employee Questions"],
)


@admin_router.get(
    "",
    response_model=AdminEmployeeQuestionListResponse,
)
def list_all_employee_questions(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(require_admin),
):
    return get_all_employee_questions(
        limit=limit,
        offset=offset,
    )


@admin_router.get(
    "/{question_id}",
    response_model=AdminEmployeeQuestionDetailResponse,
)
def get_employee_question_for_admin(
    question_id: UUID,
    current_user: User = Depends(require_admin),
):
    try:
        return get_admin_employee_question(
            question_id=question_id,
        )
    except PermissionError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not found.",
        )


@admin_router.post(
    "/{question_id}/response",
    response_model=AdminEmployeeQuestionDetailResponse,
)
def respond_to_question(
    question_id: UUID,
    payload: AdminQuestionResponseRequest,
    current_user: User = Depends(require_admin),
):
    try:
        respond_to_employee_question(
            question_id=question_id,
            admin_id=current_user.id,
            response=payload.response,
            trace_id=get_request_id(),
        )

        return get_admin_employee_question(
            question_id=question_id,
        )

    except PermissionError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not found.",
        )


@admin_router.patch(
    "/{question_id}/status",
    response_model=AdminEmployeeQuestionDetailResponse,
)
def update_question_status(
    question_id: UUID,
    payload: AdminQuestionStatusUpdateRequest,
    current_user: User = Depends(require_admin),
):
    try:
        update_employee_question_status(
            question_id=question_id,
            admin_id=current_user.id,
            new_status=payload.status,
            trace_id=get_request_id(),
        )

        return get_admin_employee_question(
            question_id=question_id,
        )

    except PermissionError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not found.",
        )
