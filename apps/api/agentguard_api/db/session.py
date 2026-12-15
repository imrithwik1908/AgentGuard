from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from agentguard_api.core.config import get_settings

# The engine is created on first use from the settings in effect at that moment,
# not at import time. Tests (and tools) that change AGENTGUARD_DATABASE_URL call
# reset_engine() so the next request connects to the database they configured.
_engine: AsyncEngine | None = None
_session_factory: async_sessionmaker[AsyncSession] | None = None


def get_engine() -> AsyncEngine:
    global _engine, _session_factory
    if _engine is None:
        _engine = create_async_engine(get_settings().database_url, pool_pre_ping=True)
        _session_factory = async_sessionmaker(
            _engine, expire_on_commit=False, class_=AsyncSession
        )
    return _engine


def AsyncSessionLocal() -> AsyncSession:  # noqa: N802 - kept for existing call sites
    get_engine()
    assert _session_factory is not None
    return _session_factory()


async def reset_engine() -> None:
    """Close pooled connections and rebuild the engine from current settings on next use."""
    global _engine, _session_factory
    engine, _engine, _session_factory = _engine, None, None
    if engine is not None:
        await engine.dispose()


def __getattr__(name: str):
    if name == "engine":
        return get_engine()
    raise AttributeError(name)


async def get_session() -> AsyncIterator[AsyncSession]:
    async with AsyncSessionLocal() as session:
        yield session
