from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from src.modules.role.repository import RoleRepository
from src.core.exceptions import (
    BizException,
    ERROR_CODE_DELEGATION_DENIED,
)
from src.modules.rbac.permissions import has_permission
from src.modules.user.model import User
from src.modules.user.schema import UserCreate
from src.modules.user.repository import UserRepository
from src.utils.password_utils import hash_password

class UserService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = UserRepository(db)
        self.role_repo = RoleRepository(db)

    async def create_user(
        self,
        data: UserCreate,
        actor: User,
        actor_codes: set[str],
    ) -> User:
        role_ids = data.role_ids or []

        # 携带角色创建用户：需要 user:assign（超管豁免）
        if (
            role_ids
            and not actor.is_superuser
            and not has_permission(actor_codes, "user:assign")
        ):
            raise BizException(
                code=ERROR_CODE_DELEGATION_DENIED,
                message="创建用户并分配角色需要 user:assign 权限",
            )

        # 用户名 / 邮箱重复校验必须在任何写入之前
        if await self.repo.get_by_username(data.username):
            raise BizException(code=400, message="用户名已存在")
        if await self.repo.get_by_email(data.email):
            raise BizException(code=400, message="邮箱已存在")

        # 校验角色存在性
        role_list = []
        if role_ids:
            role_list = await self.role_repo.get_by_ids(role_ids)
            if len(role_list) != len(set(role_ids)):
                raise BizException(code=30002, message="有部分角色不存在")

            # 内置 admin 角色仅超管可分配
            if not actor.is_superuser and any(r.code == "admin" for r in role_list):
                raise BizException(
                    code=ERROR_CODE_DELEGATION_DENIED,
                    message="只有超级管理员可以分配 admin 角色",
                )

        user = User(
            username=data.username,
            email=data.email,
            hashed_password=hash_password(data.password),  # 项目开发时用 bcrypt 等加密
        )
        if role_list:
            user.roles = role_list
        return await self.repo.create(user)

    async def get_user(self, user_id: int) -> User:
        user = await self.repo.get_by_id(user_id)
        if not user:
            raise BizException(code=404, message="用户不存在")
        return user

    async def list_users(self, offset: int = 0, limit: int = 100):
        return await self.repo.get_all(offset=offset, limit=limit)

    async def assign_roles(
        self,
        user_id: int,
        role_ids: list[int],
        actor: User,
    ) -> User:
        # 1. 查找用户，不存在抛异常；显式预加载角色，避免异步惰性加载
        stmt = (
            select(User)
            .options(selectinload(User.roles))
            .where(User.id == user_id)
        )
        user = (await self.db.execute(stmt)).scalar_one_or_none()
        if not user:
            raise BizException(code=30001, message="用户不存在")

        # 2. 通过 RoleRepository.get_by_ids(role_ids) 批量查询角色
        role_list = await self.role_repo.get_by_ids(role_ids)

        # 3. 校验数量是否匹配
        if len(role_list) != len(set(role_ids)):
            raise BizException(code=30002, message="有部分角色不存在")

        # 4. 分配 / 撤销内置 admin 角色仅限超管
        before_codes = {r.code for r in user.roles}
        after_codes = {r.code for r in role_list}
        if "admin" in (before_codes | after_codes) and not actor.is_superuser:
            raise BizException(
                code=ERROR_CODE_DELEGATION_DENIED,
                message="只有超级管理员可以分配 admin 角色",
            )

        # 5. user.roles = role_list（整体替换）
        user.roles = role_list
        # 6. flush + refresh
        await self.repo.update(user)
        # 7. 返回 user
        return user

    async def get_user_with_roles(self, user_id: int) -> User:
        # 和 get_user 一样，但返回的 User 对象会自动带上 roles
        user = await self.repo.get_by_id(user_id)

        # 因为 User.roles 设置了 lazy="selectin"，所以不需要额外操作
        # user.roles  # 如果懒加载模式， . 一下，触发数据库查询即可
        # 直接复用 get_user 即可
        return user

    async def search_page(self, offset: int,
                          limit: int,
                          keyword: str | None) -> tuple[list[User], int]:
        return await self.repo.search_page(offset, limit, keyword)

    async def delete_user(self, user_id: int) -> None:
        await self.repo.delete_by_id(user_id)