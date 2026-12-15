import os
import subprocess
import sys
from pathlib import Path

import pytest

API_ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="session", autouse=True)
def migrated_test_database():
    """Bring the Postgres test database up to the latest schema before integration tests."""
    url = os.getenv("AGENTGUARD_TEST_DATABASE_URL")
    if not url:
        yield
        return
    subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=API_ROOT,
        env={**os.environ, "AGENTGUARD_DATABASE_URL": url, "PYTHONPATH": str(API_ROOT)},
        check=True,
        capture_output=True,
    )
    yield


@pytest.fixture(autouse=True)
def fresh_settings_and_engine():
    """Each test reads settings and opens database connections from its own environment.

    Without this, whichever test imports the app first decides which database every
    later test talks to, and engines bound to a finished event loop leak between tests.
    """
    from agentguard_api.core.config import get_settings
    from agentguard_api.db import session as db_session

    get_settings.cache_clear()
    db_session._engine = None
    db_session._session_factory = None
    yield
    get_settings.cache_clear()
    db_session._engine = None
    db_session._session_factory = None
