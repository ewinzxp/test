"""用户模块 RBAC 行为测试（PRD 6.4.5、7.2、7.4、AC-3/4/11/15/16）。"""
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from src.core.deps import get_current_user
from src.core.exceptions import BizException, register_exception_handlers
from src.infra.database import get_db
from src.modules.rbac.seed import seed_all
from src.modules.rbac.permissions import get_current_permission_codes
from src.modules.role.model import Role
from src.modules.role.repository import RoleRepository
from src.modules.user.api import get_user_service, router as user_router
from src.modules.user.model import User
from src.modules.user.schema import UserCreate
from src.modules.user.service import UserService
from test.conftest import make_user, memory_db


async def _role_id_by_code(db, code: str) -> int:
    role = await RoleRepository(db).get_by_code(code)
    assert role is not None
    return role.id


# ==================== Service 层 ====================

@pytest.mark.asyncio
async def test_create_user_with_role_ids_binds_roles():
    async with memory_db() as db:
        await seed_all(db)
        operator_id = await _role_id_by_code(db, "operator")
        svc = UserService(db)

        user = await svc.create_user(
            UserCreate(
                username="zhangsan",
                email="zhangsan@example.com",
                password="123456",
                role_ids=[operator_id],
            ),
            actor=make_user(is_superuser=True),
            actor_codes=set(),
        )
        assert {r.code for r in user.roles} == {"operator"}


@pytest.mark.asyncio
async def test_create_user_with_role_ids_requires_user_assign():
    async with memory_db() as db:
        await seed_all(db)
        operator_id = await _role_id_by_code(db, "operator")
        svc = UserService(db)

        with pytest.raises(BizException) as exc:
            await svc.create_user(
                UserCreate(
                    username="lisi",
                    email="lisi@example.com",
                    password="123456",
                    role_ids=[operator_id],
                ),
                actor=make_user(is_superuser=False),
                actor_codes={"user:create"},
            )
        assert exc.value.code == 4035
        assert await UserService(db).repo.get_by_username("lisi") is None


@pytest.mark.asyncio
async def test_create_user_with_empty_role_ids_skips_check():
    async with memory_db() as db:
        await seed_all(db)
        svc = UserService(db)

        user = await svc.create_user(
            UserCreate(
                username="wangwu",
                email="wangwu@example.com",
                password="123456",
                role_ids=[],
            ),
            actor=make_user(is_superuser=False),
            actor_codes={"user:create"},
        )
        assert user.id is not None
        assert list(user.roles) == []


@pytest.mark.asyncio
async def test_assign_admin_role_requires_superuser():
    async with memory_db() as db:
        await seed_all(db)
        admin_id = await _role_id_by_code(db, "admin")
        target = User(username="target", email="target@example.com", hashed_password="x")
        db.add(target)
        await db.flush()

        svc = UserService(db)
        with pytest.raises(BizException) as exc:
            await svc.assign_roles(
                target.id, [admin_id], actor=make_user(is_superuser=False)
            )
        assert exc.value.code == 4035

        refreshed = (
            await db.execute(
                select(User)
                .options(selectinload(User.roles))
                .where(User.id == target.id)
            )
        ).scalar_one()
        assert list(refreshed.roles) == []


@pytest.mark.asyncio
async def test_assign_admin_role_by_superuser_allowed():
    async with memory_db() as db:
        await seed_all(db)
        admin_id = await _role_id_by_code(db, "admin")
        target = User(username="target2", email="target2@example.com", hashed_password="x")
        db.add(target)
        await db.flush()

        svc = UserService(db)
        user = await svc.assign_roles(
            target.id, [admin_id], actor=make_user(is_superuser=True)
        )
        assert {r.code for r in user.roles} == {"admin"}


@pytest.mark.asyncio
async def test_revoke_admin_role_requires_superuser():
    async with memory_db() as db:
        await seed_all(db)
        admin_id = await _role_id_by_code(db, "admin")
        target = User(username="target3", email="target3@example.com", hashed_password="x")
        target.roles = [(await db.execute(select(Role).where(Role.id == admin_id))).scalar_one()]
        db.add(target)
        await db.flush()

        svc = UserService(db)
        with pytest.raises(BizException) as exc:
            await svc.assign_roles(target.id, [], actor=make_user(is_superuser=False))
        assert exc.value.code == 4035


# ==================== API 层 ====================

class _FakeUserService:
    async def search_page(self, offset, limit, keyword):
        return [], 0


async def _empty_db():
    yield None


def _user_app(codes: set[str], user=None, service=None) -> FastAPI:
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(user_router, prefix="/api/v1")
    app.dependency_overrides[get_current_user] = lambda: (user or make_user())
    app.dependency_overrides[get_current_permission_codes] = lambda: codes
    app.dependency_overrides[get_db] = _empty_db
    if service is not None:
        app.dependency_overrides[get_user_service] = lambda: service
    return app


def test_list_users_requires_user_list():
    client = TestClient(_user_app({"user:read"}))
    response = client.get("/api/v1/users/search")
    assert response.status_code == 200
    body = response.json()
    assert body["code"] == 403
    assert "user:list" in body["message"]


def test_list_users_allowed_with_permission():
    client = TestClient(_user_app({"user:list"}, service=_FakeUserService()))
    response = client.get("/api/v1/users/search")
    assert response.status_code == 200
    assert response.json()["code"] == 200


def test_create_user_requires_user_create():
    client = TestClient(_user_app({"user:read"}))
    response = client.post(
        "/api/v1/users",
        json={"username": "new", "email": "new@example.com", "password": "123456"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["code"] == 403
    assert "user:create" in body["message"]


def test_me_returns_permission_codes():
    client = TestClient(_user_app({"user:list", "agent:*"}))
    response = client.get("/api/v1/users/me")
    assert response.status_code == 200
    body = response.json()
    assert body["code"] == 200
    assert body["data"]["permissions"] == ["agent:*", "user:list"]


def test_me_superuser_returns_star():
    client = TestClient(_user_app({"*"}, user=make_user(is_superuser=True)))
    response = client.get("/api/v1/users/me")
    assert response.json()["data"]["permissions"] == ["*"]


def test_delete_self_denied():
    client = TestClient(_user_app({"user:delete"}, user=make_user(user_id=1)))
    response = client.delete("/api/v1/users/1")
    assert response.status_code == 200
    assert response.json()["code"] == 4032
