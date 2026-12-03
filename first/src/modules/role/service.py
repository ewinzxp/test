from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.exceptions import BizException, ERROR_CODE_BUILTIN_PROTECTED
from src.modules.permission.repository import PermissionRepository
from src.modules.rbac.constants import BUILTIN_ROLE_CODES, BUILTIN_ROLE_DEFS
from src.modules.role.model import Role, role_permissions, user_roles
from src.modules.role.repository import RoleRepository
from src.modules.role.schema import RoleCreate, RoleUpdate


class RoleService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = RoleRepository(db)
        self.permission_repo = PermissionRepository(db)

    async def create_role(self, data: RoleCreate) -> Role:
        # 内置角色编码为系统保留，禁止创建同义角色
        if data.code in BUILTIN_ROLE_CODES:
            raise BizException(
                code=ERROR_CODE_BUILTIN_PROTECTED,
                message="角色编码为系统保留，不可创建",
            )

        # 检查 code 是否已存在
        role = await self.repo.get_by_code(data.code)
        if role:
            raise BizException(message=f"角色 {data.code}-{data.name} 已经存在")

        role = Role(**data.model_dump())
        role = await self.repo.create(role)
        return role

    async def get_role(self, role_id: int) -> Role:
        # 查不到抛异常
        role = await self.repo.get_by_id(role_id)
        if not role:
            raise BizException(message=f"角色 {role_id} 不存在")
        return role

    async def list_roles(self) -> list[Role]:
        roles = await self.repo.get_all()
        return roles

    async def update_role(self, role_id: int, data: RoleUpdate) -> Role:
        # 查不到抛异常
        role = await self.get_role(role_id)
        # RoleUpdate 不含 code 字段，内置角色 code 天然不可改
        role.name = data.name or role.name
        role.description = data.description or role.description
        role = await self.repo.update(role)
        return role

    async def delete_role(self, role_id: int) -> None:
        role = await self.get_role(role_id)

        # 内置角色不可删除
        if role.code in BUILTIN_ROLE_CODES:
            raise BizException(
                code=ERROR_CODE_BUILTIN_PROTECTED,
                message=f"内置角色 {role.code} 不允许删除",
            )

        # SQLite 默认未启用外键，CASCADE 不生效，需显式清理两张关联表。
        # 关联行用 Core DELETE 清理后，用 Core DELETE 删除角色本体，避免 ORM
        # 级联再次删除同一批关联行（StaleDataError）。先从会话驱逐该对象，
        # 防止后续 flush 把已删除的角色重新写回。
        await self.db.execute(
            delete(role_permissions).where(role_permissions.c.role_id == role_id)
        )
        await self.db.execute(
            delete(user_roles).where(user_roles.c.role_id == role_id)
        )
        self.db.expunge(role)
        await self.db.execute(delete(Role).where(Role.id == role_id))

    async def assign_permissions(self, role_id: int, permission_ids: list[int]) -> Role:
        role = await self.get_role(role_id)

        # 内置 admin 角色的权限集合锁定为全量，任何修改都拒绝
        if role.code == "admin":
            raise BizException(
                code=ERROR_CODE_BUILTIN_PROTECTED,
                message="内置角色 admin 的权限集合不允许修改",
            )

        # 根据 permission_ids 批量查询 Permission 对象
        permission_list = await self.permission_repo.get_by_ids(permission_ids)

        # 校验：查到的数量与去重后的传入数量不一致，说明有无效 ID
        if len(permission_list) != len(set(permission_ids)):
            raise BizException(message="权限 ID 列表中包含无效 ID")

        role.permissions = permission_list
        await self.repo.update(role)
        return role

    async def search_page(self, offset: int,
                          limit: int,
                          keyword: str | None) -> tuple[list[Role], int]:
        return await self.repo.search_page(offset, limit, keyword)
