"""RBAC 测试公共设施。"""
from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import StaticPool

from src.core.base_model import Base

# 导入全部 ORM 模型，确保 Base.metadata 包含所有表
import src.modules.user.model  # noqa: F401
import src.modules.role.model  # noqa: F401
import src.modules.permission.model  # noqa: F401
import src.modules.provider.model  # noqa: F401
import src.modules.model.model  # noqa: F401
import src.modules.prompt.model  # noqa: F401
import src.modules.knowledge.model  # noqa: F401
import src.modules.tool.model  # noqa: F401
import src.modules.agent.model  # noqa: F401


def run(coro):
    """在同步测试中执行协程。"""
    return asyncio.run(coro)


async def create_memory_engine():
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        poolclass=StaticPool,
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    return engine


@asynccontextmanager
async def memory_db():
    """每个测试独立的异步内存 SQLite 会话。"""
    engine = await create_memory_engine()
    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    try:
        async with session_factory() as session:
            yield session
    finally:
        await engine.dispose()


def make_user(
    user_id: int = 1,
    username: str = "tester",
    is_superuser: bool = False,
    is_active: bool = True,
):
    """构造一个不入库的 User 实例。"""
    from src.modules.user.model import User

    return User(
        id=user_id,
        username=username,
        email=f"{username}@example.com",
        hashed_password="x",
        is_active=is_active,
        is_superuser=is_superuser,
    )
