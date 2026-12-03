"""权限码校验、匹配与 FastAPI 依赖。

权限模型（PRD 6.4.3）：

    User --M:N--> Role --M:N--> Permission

- 有效权限 = 全部角色权限的并集；
- 超管（is_superuser=True）绕过全部判定；
- 匹配顺序：精确码 -> `模块:*` -> 拒绝；
- JWT 中不缓存权限，每次请求重新查库，保证权限变更即时生效。
"""
from __future__ import annotations

import re
from typing import Callable

from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from loguru import logger

from src.core.deps import get_current_user
from src.core.exceptions import BizException, ERROR_CODE_403
from src.infra.database import get_db
from src.modules.permission.model import Permission
from src.modules.rbac.constants import PERMISSION_MODULES
from src.modules.role.model import role_permissions, user_roles
from src.modules.user.model import User

# 权限码格式：<模块>:<动作> 或 <模块>:*
PERMISSION_CODE_PATTERN = re.compile(
    r"^[a-z][a-z0-9-]*:(?:[a-z][a-z0-9-]*|\*)$"
)

SUPERUSER_PERMISSION = "*"


def is_valid_permission_code(code: str) -> bool:
    """校验权限码格式与模块白名单。

    - 必须匹配 `^[a-z][a-z0-9-]*:(?:[a-z][a-z0-9-]*|\\*)$`
    - 冒号前的模块名必须在 9 个白名单模块中
    """
    if not code or not PERMISSION_CODE_PATTERN.fullmatch(code):
        return False
    module = code.split(":", 1)[0]
    return module in PERMISSION_MODULES


def has_permission(codes: set[str], required: str) -> bool:
    """判断权限集合是否满足所需权限。

    仅支持两种匹配：完全相同，或同模块通配 `模块:*`；
    不存在全局 `*` 匹配。
    """
    if required in codes:
        return True
    module = required.split(":", 1)[0]
    return f"{module}:*" in codes


async def fetch_user_permission_codes(db: AsyncSession, user_id: int) -> set[str]:
    """一次性 JOIN 查询用户全部角色权限码的并集。

    不依赖 ORM 惰性加载，每次调用都会重新查库，因此权限变更即时生效。
    """
    stmt = (
        select(Permission.code)
        .distinct()
        .select_from(Permission)
        .join(role_permissions, role_permissions.c.permission_id == Permission.id)
        .join(user_roles, user_roles.c.role_id == role_permissions.c.role_id)
        .where(user_roles.c.user_id == user_id)
    )
    result = await db.execute(stmt)
    return set(result.scalars().all())


async def get_current_permission_codes(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> set[str]:
    """FastAPI 依赖：返回当前登录用户的有效权限码集合。

    超管返回 `{"*"}`，业务侧无需再查权限表。
    """
    if user.is_superuser:
        return {SUPERUSER_PERMISSION}
    return await fetch_user_permission_codes(db, user.id)


def require_permission(code: str) -> Callable[..., User]:
    """权限校验依赖工厂。

    用法::

        @router.get("/users")
        async def list_users(user: User = Depends(require_permission("user:list"))):
            ...

    判定失败抛 `BizException(code=403)`，由全局处理器映射为 HTTP 200 + 业务码 403；
    判定发生在处理函数执行之前，被拒请求不会产生任何副作用。
    """

    async def dependency(
        request: Request,
        user: User = Depends(get_current_user),
        codes: set[str] = Depends(get_current_permission_codes),
    ) -> User:
        if user.is_superuser or has_permission(codes, code):
            return user

        logger.warning(
            "权限拒绝 | user_id={} username={} method={} path={} required={}",
            user.id,
            user.username,
            request.method,
            request.url.path,
            code,
        )
        raise BizException(
            code=ERROR_CODE_403,
            message=f"无权限执行此操作，需要权限：{code}",
        )

    # 供测试/启动自检遍历依赖树时识别权限依赖
    dependency.__rbac_permission__ = code  # type: ignore[attr-defined]
    return dependency
