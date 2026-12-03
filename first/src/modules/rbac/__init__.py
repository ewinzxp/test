"""RBAC（基于角色的访问控制）模块。

对外暴露权限常量、权限判定算法、FastAPI 依赖与幂等播种入口。
"""
from src.modules.rbac.constants import (
    BUILTIN_PERMISSIONS,
    BUILTIN_PERMISSION_CODES,
    BUILTIN_ROLE_DEFS,
    BUILTIN_ROLE_PERMISSIONS,
    PERMISSION_MODULES,
)
from src.modules.rbac.permissions import (
    fetch_user_permission_codes,
    get_current_permission_codes,
    has_permission,
    is_valid_permission_code,
    require_permission,
)

__all__ = [
    "BUILTIN_PERMISSIONS",
    "BUILTIN_PERMISSION_CODES",
    "BUILTIN_ROLE_DEFS",
    "BUILTIN_ROLE_PERMISSIONS",
    "PERMISSION_MODULES",
    "fetch_user_permission_codes",
    "get_current_permission_codes",
    "has_permission",
    "is_valid_permission_code",
    "require_permission",
]
