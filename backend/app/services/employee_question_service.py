
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select, func
from sqlalchemy.orm import aliased

from app.core.database import SessionLocal
from app.models.employee_question import EmployeeQuestion
from app.models.user import User
from app.models.audit import AuditLog


def create_employee_question(
    employee_id: UUID,
    subject: str,
    message: str,
    category: str,
    trace_id: str | None = None,
):
    db = SessionLocal()

    try:
        question = EmployeeQuestion(
            employee_id=employee_id,
            subject=subject,
            message=message,
            category=category,
            status="submitted",
        )

        db.add(question)
        db.flush()

        db.add(
            AuditLog(
                user_id=employee_id,
                action="employee_question.created",
                trace_id=trace_id,
                details={
                    "question_id": str(question.id),
                    "category": category,
                    "status": question.status,
                },
            )
        )

        db.commit()
        db.refresh(question)

        return {
            "question_id": question.id,
            "subject": question.subject,
            "category": question.category,
            "status": question.status,
            "message": "Your submission has been received.",
        }

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


def get_employee_questions(employee_id: UUID):
    db = SessionLocal()

    try:
        questions = db.scalars(
            select(EmployeeQuestion)
            .where(EmployeeQuestion.employee_id == employee_id)
            .order_by(EmployeeQuestion.created_at.desc())
        ).all()

        return [
            {
                "question_id": question.id,
                "subject": question.subject,
                "category": question.category,
                "status": question.status,
                "created_at": question.created_at,
                "updated_at": question.updated_at,
            }
            for question in questions
        ]

    finally:
        db.close()


def get_employee_question(
    employee_id: UUID,
    question_id: UUID,
):
    db = SessionLocal()

    try:
        question = db.scalar(
            select(EmployeeQuestion).where(
                EmployeeQuestion.id == question_id,
                EmployeeQuestion.employee_id == employee_id,
            )
        )

        if question is None:
            raise PermissionError("Question unavailable.")

        return {
            "question_id": question.id,
            "subject": question.subject,
            "message": question.message,
            "category": question.category,
            "status": question.status,
            "admin_response": question.admin_response,
            "responded_at": question.responded_at,
            "created_at": question.created_at,
            "updated_at": question.updated_at,
        }

    finally:
        db.close()


def get_all_employee_questions(
    limit: int = 50,
    offset: int = 0,
):
    db = SessionLocal()

    try:
        total = db.scalar(
            select(func.count(EmployeeQuestion.id))
        ) or 0

        questions = db.execute(
            select(EmployeeQuestion, User.email)
            .join(
                User,
                User.id == EmployeeQuestion.employee_id,
            )
            .order_by(EmployeeQuestion.created_at.desc())
            .limit(limit)
            .offset(offset)
        ).all()

        return {
            "questions": [
                {
                    "question_id": question.id,
                    "employee_id": question.employee_id,
                    "employee_email": email,
                    "subject": question.subject,
                    "category": question.category,
                    "status": question.status,
                    "created_at": question.created_at,
                }
                for question, email in questions
            ],
            "total": total,
        }

    finally:
        db.close()


def get_admin_employee_question(question_id: UUID):
    db = SessionLocal()

    try:
        result = db.execute(
            select(EmployeeQuestion, User.email)
            .join(
                User,
                User.id == EmployeeQuestion.employee_id,
            )
            .where(EmployeeQuestion.id == question_id)
        ).first()

        if result is None:
            raise PermissionError("Question unavailable.")

        question, employee_email = result

        return {
            "question_id": question.id,
            "employee_id": question.employee_id,
            "employee_email": employee_email,
            "subject": question.subject,
            "message": question.message,
            "category": question.category,
            "status": question.status,
            "admin_response": question.admin_response,
            "responded_by": question.responded_by,
            "responded_at": question.responded_at,
            "created_at": question.created_at,
            "updated_at": question.updated_at,
        }

    finally:
        db.close()


def respond_to_employee_question(
    question_id: UUID,
    admin_id: UUID,
    response: str,
    trace_id: str | None = None,
):
    db = SessionLocal()

    try:
        question = db.scalar(
            select(EmployeeQuestion)
            .where(EmployeeQuestion.id == question_id)
            .with_for_update()
        )

        if question is None:
            raise PermissionError("Question unavailable.")

        question.admin_response = response
        question.responded_by = admin_id
        question.responded_at = datetime.now(timezone.utc)
        question.status = "responded"

        db.add(
            AuditLog(
                user_id=admin_id,
                action="employee_question.responded",
                trace_id=trace_id,
                details={
                    "question_id": str(question.id),
                    "employee_id": str(question.employee_id),
                    "status": question.status,
                },
            )
        )

        db.commit()
        db.refresh(question)

        return {
            "question_id": question.id,
            "status": question.status,
            "admin_response": question.admin_response,
            "responded_at": question.responded_at,
            "message": "Response submitted successfully.",
        }

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


def update_employee_question_status(
    question_id: UUID,
    admin_id: UUID,
    new_status: str,
    trace_id: str | None = None,
):
    db = SessionLocal()

    try:
        question = db.scalar(
            select(EmployeeQuestion)
            .where(EmployeeQuestion.id == question_id)
            .with_for_update()
        )

        if question is None:
            raise PermissionError("Question unavailable.")

        previous_status = question.status

        question.status = new_status

        if new_status != "responded":
            question.admin_response = (
                question.admin_response
                if question.admin_response
                else None
            )

        db.add(
            AuditLog(
                user_id=admin_id,
                action="employee_question.status_updated",
                trace_id=trace_id,
                details={
                    "question_id": str(question.id),
                    "previous_status": previous_status,
                    "new_status": new_status,
                },
            )
        )

        db.commit()
        db.refresh(question)

        return {
            "question_id": question.id,
            "status": question.status,
            "message": "Question status updated successfully.",
        }

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()
