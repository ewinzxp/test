"""权限模块 RBAC 行为测试（PRD 6.4.3、6.4.7、AC-10/13）。"""
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from src.core.deps import get_current_user
from src.core.exceptions import BizException, register_exception_handlers
from src.infra.database import get_db
from src.modules.permission.api import get_permission_service, router as permission_router
from src.modules.permission.model import Permission
from src.modules.permission.schema import PermissionCreate
from src.modules.permission.service import PermissionService
from src.modules.rbac.permissions import get_current_permission_codes
from src.modules.rbac.seed import seed_all
from src.modules.role.model import Role, role_permissions
from test.conftest import make_user, memory_db


@pytest.mark.asyncio
async def test_create_permission_rejects_invalid_format():
    async with memory_db() as db:
        svc = PermissionService(db)
        for code in ("User:Read", "user-list", "user:", "foo:list", "", "*"):
            with pytest.raises(BizException) as exc:
                await svc.create_permission(
                    PermissionCreate(code=code, name="非法权限")
                )
            assert exc.value.code == 4034, code


@pytest.mark.asyncio
async def test_create_permission_allows_custom_action():
    async with memory_db() as db:
        perm = await PermissionService(db).create_permission(
            PermissionCreate(code="user:export", name="导出用户")
        )
        assert perm.code == "user:export"


@pytest.mark.asyncio
async def test_create_permission_rejects_duplicate():
    async with memory_db() as db:
        svc = PermissionService(db)
        await svc.create_permission(PermissionCreate(code="user:export", name="导出用户"))
        with pytest.raises(BizException) as exc:
            await svc.create_permission(PermissionCreate(code="user:export", name="重复"))
        assert exc.value.code == 4034


@pytest.mark.asyncio
async def test_delete_builtin_permission_denied():
    async with memory_db() as db:
        await seed_all(db)
        svc = PermissionService(db)
        for code in ("user:list", "agent:*"):
            perm = await svc.repo.get_by_code(code)
            with pytest.raises(BizException) as exc:
                await svc.delete_permission(perm.id)
            assert exc.value.code == 4031
            assert await svc.repo.get_by_code(code) is not None


@pytest.mark.asyncio
async def test_delete_referenced_custom_permission_denied():
    async with memory_db() as db:
        svc = PermissionService(db)
        perm = await svc.create_permission(
            PermissionCreate(code="user:export", name="导出用户")
        )
        role = Role(code="auditor", name="审计员")
        db.add(role)
        await db.flush()
        await db.execute(role_permissions.insert().values(
            role_id=role.id, permission_id=perm.id
        ))
        await db.flush()

        with pytest.raises(BizException) as exc:
            await svc.delete_permission(perm.id)
        assert exc.value.code == 4031
        assert await svc.repo.get_by_id(perm.id) is not None


@pytest.mark.asyncio
async def test_delete_unreferenced_custom_permission_allowed():
    async with memory_db() as db:
        svc = PermissionService(db)
        perm = await svc.create_permission(
            PermissionCreate(code="user:export", name="导出用户")
        )
        await svc.delete_permission(perm.id)
        assert await svc.repo.get_by_id(perm.id) is None


@pytest.mark.asyncio
async def test_delete_missing_permission_raises_404():
    async with memory_db() as db:
        with pytest.raises(BizException) as exc:
            await PermissionService(db).delete_permission(99999)
        # 沿用现有权限模块的「资源不存在」业务码
        assert exc.value.code == 40003


@pytest.mark.asyncio
async def test_update_permission_has_no_code_path():
    async with memory_db() as db:
        svc = PermissionService(db)
        perm = await svc.create_permission(
            PermissionCreate(code="user:export", name="导出用户")
        )
        from src.modules.permission.schema import PermissionUpdate

        updated = await svc.update_permission(perm.id, PermissionUpdate(name="导出"))
        assert updated.code == "user:export"


# ==================== API 层 ====================

class _FakePermissionService:
    async def search_page(self, offset, limit, keyword):
        return [], 0

    async def list_permissions(self):
        return []


async def _empty_db():
    yield None


def _permission_app(codes: set[str]) -> FastAPI:
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(permission_router, prefix="/api/v1")
    app.dependency_overrides[get_current_user] = lambda: make_user()
    app.dependency_overrides[get_current_permission_codes] = lambda: codes
    app.dependency_overrides[get_db] = _empty_db
    app.dependency_overrides[get_permission_service] = lambda: _FakePermissionService()
    return app


def test_permissions_list_requires_permission_list():
    response = TestClient(_permission_app({"user:list"})).get("/api/v1/permissions/")
    assert response.status_code == 200
    assert response.json()["code"] == 403


def test_permissions_list_allowed():
    response = TestClient(_permission_app({"permission:list"})).get("/api/v1/permissions/")
    assert response.json()["code"] == 200
