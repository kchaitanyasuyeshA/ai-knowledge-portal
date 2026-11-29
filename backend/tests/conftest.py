
import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from app.models.audit import AuditLog
from sqlalchemy import select

TEST_DATABASE_URL = (
    "postgresql+psycopg://portal_user:portal_dev_password"
    "@127.0.0.1:5433/knowledge_portal_test"
)

os.environ["DATABASE_URL"] = TEST_DATABASE_URL

from main import app
from app.core.database import get_db
from app.core.security import create_access_token
from app.models.user import User
from app.models.ticket import Ticket, TicketDraft
import app.services.ticket_service as ticket_service


@pytest.fixture(scope="session")
def test_engine():
    engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True)

    with engine.connect() as connection:
        database_name = connection.execute(
            text("SELECT current_database()")
        ).scalar_one()

    if database_name != "knowledge_portal_test":
        engine.dispose()
        raise RuntimeError(
            f"Unsafe test database: {database_name}"
        )

    yield engine
    engine.dispose()


@pytest.fixture(scope="session")
def test_session_factory(test_engine):
    return sessionmaker(
        bind=test_engine,
        autoflush=False,
        autocommit=False,
    )


@pytest.fixture(autouse=True)
def isolate_ticket_services(monkeypatch, test_session_factory):
    monkeypatch.setattr(
        ticket_service,
        "SessionLocal",
        test_session_factory,
    )


@pytest.fixture(autouse=True)
def clean_ticket_data(test_session_factory):
    db = test_session_factory()

    try:
        # Delete audit logs belonging to test users first.
        test_user_ids = select(User.id).where(
            User.email.like("pytest_%@example.com")
)

        db.query(AuditLog).filter(
            AuditLog.user_id.in_(test_user_ids)
        ).delete(synchronize_session=False)

        # Delete ticket-related test data.
        db.query(TicketDraft).delete()
        db.query(Ticket).delete()

        # Delete test users.
        db.query(User).filter(
            User.email.like("pytest_%@example.com")
        ).delete(synchronize_session=False)

        db.commit()

    finally:
        db.close()

    yield


@pytest.fixture
def client(test_session_factory):
    def override_get_db():
        db = test_session_factory()

        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    db = test_session_factory()

    try:
        test_user = User(
            email="pytest_employee@example.com",
            password_hash="test-only-password-hash",
            role="employee",
            is_active=True,
        )

        db.add(test_user)
        db.commit()
        db.refresh(test_user)

        token = create_access_token(
            subject=str(test_user.id)
        )

    finally:
        db.close()

    try:
        with TestClient(app) as test_client:
            test_client.headers.update({
                "Authorization": f"Bearer {token}"
            })

            yield test_client

    finally:
        app.dependency_overrides.clear()

@pytest.fixture
def raw_client(client):
    client.headers.pop("Authorization", None)
    return client