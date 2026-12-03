"""内置权限 / 角色幂等播种测试（PRD R2、12.1）。"""
import pytest
from sqlalchemy import func, select

from src.modules.permission.model import Permission
from src.modules.rbac.constants import BUILTIN_ROLE_PERMISSIONS
from src.modules.rbac.seed import seed_all
from src.modules.role.model import Role
from test.conftest import memory_db


async def _count(db, model) -> int:
    return (await db.execute(select(func.count()).select_from(model))).scalar_one()


@pytest.mark.asyncio
async def test_seed_is_idempotent():
    async with memory_db() as db:
        assert await seed_all(db) == (65, 3)
        assert await seed_all(db) == (0, 0)
        assert await _count(db, Permission) == 65
        assert await _count(db, Role) == 3


@pytest.mark.asyncio
async def test_admin_gets_all_permissions():
    async with memory_db() as db:
        await seed_all(db)
        admin = (
            await db.execute(select(Role).where(Role.code == "admin"))
        ).scalar_one()
        assert len(admin.permissions) == 65


@pytest.mark.asyncio
async def test_operator_and_viewer_initial_presets():
    async with memory_db() as db:
        await seed_all(db)
        operator = (
            await db.execute(select(Role).where(Role.code == "operator"))
        ).scalar_one()
        viewer = (
            await db.execute(select(Role).where(Role.code == "viewer"))
        ).scalar_one()
        assert {p.code for p in operator.permissions} == set(
            BUILTIN_ROLE_PERMISSIONS["operator"]
        )
        assert {p.code for p in viewer.permissions} == set(
            BUILTIN_ROLE_PERMISSIONS["viewer"]
        )


@pytest.mark.asyncio
async def test_seed_preserves_existing_role_permissions():
    async with memory_db() as db:
        await seed_all(db)
        operator = (
            await db.execute(select(Role).where(Role.code == "operator"))
        ).scalar_one()
        first_perm = operator.permissions[0]
        operator.permissions = [first_perm]
        await db.flush()

        # 再次播种：operator 已存在，权限集合不得被重置
        assert await seed_all(db) == (0, 0)
        await db.refresh(operator)
        assert len(operator.permissions) == 1


@pytest.mark.asyncio
async def test_admin_missing_permission_is_refilled():
    async with memory_db() as db:
        await seed_all(db)
        admin = (
            await db.execute(select(Role).where(Role.code == "admin"))
        ).scalar_one()
        admin.permissions = []
        await db.flush()

        await seed_all(db)
        await db.refresh(admin)
        assert len(admin.permissions) == 65
