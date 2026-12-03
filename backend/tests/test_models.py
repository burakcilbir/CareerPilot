from alembic import command
from app.models import Application, ApplicationEvent, ApplicationStatus


def test_migrations_match_models(alembic_config, test_engine):
    # test_engine: DB is migrated and reachable (clean message if Postgres is down).
    command.check(alembic_config)  # raises if autogenerate would emit operations


def test_application_defaults(db_session):
    app = Application(company="Acme", position="Backend Intern")
    db_session.add(app)
    db_session.flush()
    db_session.refresh(app)
    assert app.status == ApplicationStatus.DRAFT
    assert app.created_at is not None


def test_deleting_application_deletes_events(db_session):
    app = Application(company="Acme", position="QA", events=[ApplicationEvent(type="email")])
    db_session.add(app)
    db_session.flush()
    db_session.delete(app)
    db_session.flush()
    assert db_session.query(ApplicationEvent).count() == 0
