import pytest
from fastapi import HTTPException

from app.core.dependencies import require_admin
from app.models.user import User


def create_test_user(role):
    return User(
        email=f"{role}_test@example.com",
        password_hash="test-password-hash",
        role=role,
        is_active=True,
    )


def test_employee_cannot_access_admin_operation():
    employee = create_test_user("employee")

    with pytest.raises(HTTPException) as exc:
        require_admin(employee)

    assert exc.value.status_code == 403
    assert exc.value.detail == "Administrator access required."


def test_admin_can_access_admin_operation():
    admin = create_test_user("admin")

    result = require_admin(admin)

    assert result is admin
    assert result.role == "admin"