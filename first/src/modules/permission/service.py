from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.permission.schema import PermissionUpdate
from src.core.exceptions import (
    BizException,
    ERR_PERM_NOT_FOUND,
    ERR_PERM_NOT_FOUND_MSG,
    ERROR_CODE_BUILTIN_PROTECTED,
    ERROR_CODE_INVALID_PERMISSION,
)
from src.modules.permission.model import Permission
from src.modules.permission.repository import PermissionRepository
from src.modules.permission.schema import PermissionCreate
from src.modules.rbac.constants import BUILTIN_PERMISSION_CODES
from src.modules.rbac.permissions import is_valid_permission_code


class PermissionService:
    def __init__(self,db: AsyncSession) -> None:
        self.repo = PermissionRepository(db)

    async def create_permission(self, data: PermissionCreate) -> Permission:
        # 1. 权限码格式与模块白名单校验
        if not is_valid_permission_code(data.code):
            raise BizException(
                code=ERROR_CODE_INVALID_PERMISSION,
                message="权限码格式不合法",
            )

        # 2. 权限码重复校验（先于数据库唯一约束，避免 500）
        if await self.repo.get_by_code(data.code):
            raise BizException(
                code=ERROR_CODE_INVALID_PERMISSION,
                message="权限码已存在",
            )

        # 3. 创建 Permission 对象
        perm = Permission(code=data.code, name=data.name, description=data.description)
        await self.repo.create(perm)
        return perm

    async def get_permission(self, permission_id: int) -> Permission:
        # 查不到抛 BizException(code=404)
        perm = await self.repo.get_by_id(permission_id)
        if not perm:
            raise BizException(code=ERR_PERM_NOT_FOUND, message=ERR_PERM_NOT_FOUND_MSG)

        return perm

    async def list_permissions(self) -> list[Permission]:
        # 调用 repo.get_all()
        perms = await self.repo.get_all()
        return perms

    async def update_permission(self, permission_id: int, data: PermissionUpdate) -> Permission:
        # 1. 查找权限，不存在抛异常
        perm = await self.get_permission(permission_id)

        # 2. 只更新 data 中非 None 的字段（code 不允许修改）
        if data.name:
            perm.name = data.name
        if data.description:
            perm.description = data.description

        # 3. 调用 repo.update()
        return await self.repo.update(perm)

    async def delete_permission(self, permission_id: int) -> None:
        perm = await self.get_permission(permission_id)

        # 1. 65 条内置权限码一律不可删除
        if perm.code in BUILTIN_PERMISSION_CODES:
            raise BizException(
                code=ERROR_CODE_BUILTIN_PROTECTED,
                message=f"内置权限 {perm.code} 不允许删除",
            )

        # 2. 被任意角色引用时不可删除
        if await self.repo.is_referenced(permission_id):
            raise BizException(
                code=ERROR_CODE_BUILTIN_PROTECTED,
                message="该权限正被角色引用，请先解除引用",
            )

        # 3. 删除
        await self.repo.delete(perm)

    async def search_page(self, offset: int,
                          limit: int,
                          keyword: str | None) -> tuple[list[Permission], int]:
        return await self.repo.search_page(offset, limit, keyword)
