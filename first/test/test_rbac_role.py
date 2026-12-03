"""角色模块 RBAC 行为测试（PRD 6.4.4、6.4.7、AC-9/12）。"""
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from src.core.base_schema import PageResult
from src.core.deps import get_current_user
from src.core.exceptions import BizException, register_exception_handlers
from src.infra.database import get_db
from src.modules.permission.model import Permission
from src.modules.rbac.permissions import get_current_permission_codes
from src.modules.rbac.seed import seed_all
from src.modules.role.api import get_role_service, router as role_router
from src.modules.role.model import Role, role_permissions, user_roles
from src.modules.role.schema import RoleCreate, RoleUpdate
from src.modules.role.service import RoleService
from src.modules.user.model import User
from test.conftest import make_user, memory_db


async def _count(db, stmt) -> int:
    return (await db.execute(stmt)).scalar_one()


@pytest.mark.asyncio
async def test_delete_builtin_role_denied():
    async with memory_db() as db:
        await seed_all(db)
        svc = RoleService(db)
        for code in ("admin", "operator", "viewer"):
            role = await svc.repo.get_by_code(code)
            with pytest.raises(BizException) as exc:
                await svc.delete_role(role.id)
            assert exc.value.code == 4031
            assert await svc.repo.get_by_code(code) is not None


@pytest.mark.asyncio
async def test_delete_custom_role_cleans_relations():
    async with memory_db() as db:
        svc = RoleService(db)
        role = await svc.create_role(RoleCreate(code="auditor", name="审计员"))

        perm = Permission(code="user:export", name="导出用户")
        db.add(perm)
        user = User(username="rel", email="rel@example.com", hashed_password="x")
        db.add(user)
        await db.flush()

        await db.execute(role_permissions.insert().values(
            role_id=role.id, permission_id=perm.id
        ))
        await db.execute(user_roles.insert().values(
            user_id=user.id, role_id=role.id
        ))
        await db.flush()

        await svc.delete_role(role.id)

        rp_count = await _count(
            db,
            select(func.count()).select_from(role_permissions).where(
                role_permissions.c.role_id == role.id
            ),
        )
        ur_count = await _count(
            db,
            select(func.count()).select_from(user_roles).where(
                user_roles.c.role_id == role.id
            ),
        )
        assert rp_count == 0
        assert ur_count == 0
        assert await svc.repo.get_by_code("auditor") is None


@pytest.mark.asyncio
async def test_delete_missing_role_raises():
    async with memory_db() as db:
        with pytest.raises(BizException):
            await RoleService(db).delete_role(99999)


@pytest.mark.asyncio
async def test_assign_permissions_to_admin_denied():
    async with memory_db() as db:
        await seed_all(db)
        svc = RoleService(db)
        admin = await svc.repo.get_by_code("admin")
        all_ids = [p.id for p in admin.permissions]

        for submitted in ([], all_ids[:1], all_ids):
            with pytest.raises(BizException) as exc:
                await svc.assign_permissions(admin.id, submitted)
            assert exc.value.code == 4031

        refreshed = await svc.get_role(admin.id)
        assert len(refreshed.permissions) == 65


@pytest.mark.asyncio
async def test_assign_permissions_to_operator_allowed():
    async with memory_db() as db:
        await seed_all(db)
        svc = RoleService(db)
        operator = await svc.repo.get_by_code("operator")
        perms = (await db.execute(select(Permission).limit(2))).scalars().all()

        updated = await svc.assign_permissions(operator.id, [p.id for p in perms])
        assert len(updated.permissions) == 2


@pytest.mark.asyncio
async def test_create_role_with_reserved_code_denied():
    async with memory_db() as db:
        svc = RoleService(db)
        with pytest.raises(BizException) as exc:
            await svc.create_role(RoleCreate(code="admin", name="假管理员"))
        assert exc.value.code == 4031


@pytest.mark.asyncio
async def test_update_role_cannot_change_code():
    async with memory_db() as db:
        svc = RoleService(db)
        role = await svc.create_role(RoleCreate(code="auditor", name="审计员"))
        updated = await svc.update_role(role.id, RoleUpdate(name="审计员2"))
        assert updated.code == "auditor"
        assert updated.name == "审计员2"


# ==================== API 层 ====================

class _FakeRoleService:
    async def search_page(self, offset, limit, keyword):
        return [], 0

    async def list_roles(self):
        return []


async def _empty_db():
    yield None


def _role_app(codes: set[str]) -> FastAPI:
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(role_router, prefix="/api/v1")
    app.dependency_overrides[get_current_user] = lambda: make_user()
    app.dependency_overrides[get_current_permission_codes] = lambda: codes
    app.dependency_overrides[get_db] = _empty_db
    app.dependency_overrides[get_role_service] = lambda: _FakeRoleService()
    return app


def test_roles_list_requires_role_list():
    response = TestClient(_role_app({"role:read"})).get("/api/v1/roles/")
    assert response.status_code == 200
    assert response.json()["code"] == 403
    assert "role:list" in response.json()["message"]


def test_roles_list_allowed():
    response = TestClient(_role_app({"role:list"})).get("/api/v1/roles/")
    assert response.json()["code"] == 200
