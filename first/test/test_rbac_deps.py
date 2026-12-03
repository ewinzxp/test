"""当前用户权限集合与 require_permission 依赖测试（PRD 6.4.3 / G5 / AC-6）。"""
import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import delete

from src.core.base_schema import ResponseSchema
from src.core.exceptions import register_exception_handlers
from src.core.deps import get_current_user
from src.infra.database import get_db
from src.modules.permission.model import Permission
from src.modules.rbac.permissions import (
    fetch_user_permission_codes,
    get_current_permission_codes,
    require_permission,
)
from src.modules.role.model import Role, role_permissions, user_roles
from src.modules.user.model import User
from test.conftest import make_user, memory_db


async def _seed_user_role_permissions(db) -> tuple[int, int]:
    user = User(
        username="codes-user",
        email="codes@example.com",
        hashed_password="x",
    )
    db.add(user)

    role_a = Role(code="role-a", name="角色A")
    role_b = Role(code="role-b", name="角色B")
    db.add_all([role_a, role_b])
    await db.flush()

    perm_a = Permission(code="user:list", name="用户列表")
    perm_b = Permission(code="user:read", name="用户详情")
    perm_c = Permission(code="agent:read", name="Agent详情")
    db.add_all([perm_a, perm_b, perm_c])
    await db.flush()

    # 两个角色共有一条 user:list，用于验证去重
    await db.execute(user_roles.insert().values(user_id=user.id, role_id=role_a.id))
    await db.execute(user_roles.insert().values(user_id=user.id, role_id=role_b.id))
    await db.execute(role_permissions.insert().values(role_id=role_a.id, permission_id=perm_a.id))
    await db.execute(role_permissions.insert().values(role_id=role_a.id, permission_id=perm_b.id))
    await db.execute(role_permissions.insert().values(role_id=role_b.id, permission_id=perm_a.id))
    await db.execute(role_permissions.insert().values(role_id=role_b.id, permission_id=perm_c.id))
    await db.flush()
    return user.id, role_a.id


@pytest.mark.asyncio
async def test_fetch_codes_joins_roles_and_permissions():
    async with memory_db() as db:
        user_id, _ = await _seed_user_role_permissions(db)
        codes = await fetch_user_permission_codes(db, user_id)
        assert codes == {"user:list", "user:read", "agent:read"}


@pytest.mark.asyncio
async def test_permission_changes_take_effect_immediately():
    async with memory_db() as db:
        user_id, role_a_id = await _seed_user_role_permissions(db)

        first = await fetch_user_permission_codes(db, user_id)
        assert "user:read" in first

        # 直接删除角色的权限关联：下一次查询必须立即反映
        await db.execute(
            delete(role_permissions).where(role_permissions.c.role_id == role_a_id)
        )
        await db.flush()

        second = await fetch_user_permission_codes(db, user_id)
        assert second == {"user:list", "agent:read"}


def _app_with_probe():
    app = FastAPI()
    register_exception_handlers(app)

    @app.get("/probe", response_model=ResponseSchema[dict])
    async def probe(_user: User = Depends(require_permission("user:list"))):
        return ResponseSchema(data={"ok": True})

    return app


def test_require_permission_allows():
    app = _app_with_probe()
    app.dependency_overrides[get_current_user] = lambda: make_user()
    app.dependency_overrides[get_current_permission_codes] = lambda: {"user:list"}

    response = TestClient(app).get("/probe")
    assert response.status_code == 200
    assert response.json()["code"] == 200


def test_require_permission_denies_with_code_403():
    app = _app_with_probe()
    app.dependency_overrides[get_current_user] = lambda: make_user()
    app.dependency_overrides[get_current_permission_codes] = lambda: {"user:read"}

    response = TestClient(app).get("/probe")
    assert response.status_code == 200
    body = response.json()
    assert body["code"] == 403
    assert "user:list" in body["message"]


def test_require_permission_superuser_bypass():
    app = _app_with_probe()
    app.dependency_overrides[get_current_user] = lambda: make_user(is_superuser=True)
    app.dependency_overrides[get_current_permission_codes] = lambda: set()

    response = TestClient(app).get("/probe")
    assert response.status_code == 200
    assert response.json()["code"] == 200


def test_require_permission_without_token_returns_http_401():
    # 不覆盖 get_current_user：未携带令牌时 oauth2_scheme 直接返回 HTTP 401（AC-1）
    app = _app_with_probe()
    response = TestClient(app).get("/probe")
    assert response.status_code == 401


def test_get_current_permission_codes_superuser_returns_star():
    app = FastAPI()
    register_exception_handlers(app)

    @app.get("/codes")
    async def codes(dep: set[str] = Depends(get_current_permission_codes)):
        return {"codes": sorted(dep)}

    app.dependency_overrides[get_current_user] = lambda: make_user(is_superuser=True)

    async def _empty_db():
        yield None

    app.dependency_overrides[get_db] = _empty_db
    response = TestClient(app).get("/codes")
    assert response.json()["codes"] == ["*"]
