"""RBAC 内置权限与角色的幂等播种。

可被以下入口复用：

- `init_data.py`：全新数据库初始化；
- `seed_rbac.py`：启动时补齐（由 `bootstrap_db.py` 调用）；
- Alembic 数据迁移：存量库一次性补齐。

幂等语义：
- 权限：按 code 只增不减；
- 角色：按 code 只增不减；
- admin：每次执行都确保拥有全部 65 条（仅补齐，不移除）；
- operator / viewer：仅在首次创建时绑定预设，已存在则不做任何修改。
"""
from __future__ import annotations

import asyncio

from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.permission.model import Permission
from src.modules.permission.repository import PermissionRepository
from src.modules.rbac.constants import (
    BUILTIN_PERMISSIONS,
    BUILTIN_ROLE_DEFS,
    BUILTIN_ROLE_PERMISSIONS,
)
from src.modules.role.model import Role
from src.modules.role.repository import RoleRepository


async def seed_all(db: AsyncSession) -> tuple[int, int]:
    """幂等播种内置权限与角色。

    返回 `(本次新增权限数, 本次新增角色数)`。
    """
    perm_repo = PermissionRepository(db)
    role_repo = RoleRepository(db)

    # 1. 权限：按 code 补齐
    existing_perms = {p.code: p for p in await perm_repo.get_all(limit=10_000)}
    new_permission_count = 0
    for code, name in BUILTIN_PERMISSIONS:
        if code in existing_perms:
            continue
        perm = Permission(code=code, name=name, description=name)
        await perm_repo.create(perm)
        existing_perms[code] = perm
        new_permission_count += 1

    # 2. 角色：按 code 补齐；新建时按预设绑定权限
    existing_roles = {r.code: r for r in await role_repo.get_all(limit=1_000)}
    new_role_count = 0
    builtin_perms = [existing_perms[code] for code, _ in BUILTIN_PERMISSIONS]

    for code, (name, description) in BUILTIN_ROLE_DEFS.items():
        if code in existing_roles:
            continue
        role = Role(code=code, name=name, description=description)
        role.permissions = [
            existing_perms[pcode]
            for pcode in BUILTIN_ROLE_PERMISSIONS[code]
            if pcode in existing_perms
        ]
        await role_repo.create(role)
        existing_roles[code] = role
        new_role_count += 1

    # 3. admin 每次补齐全量（仅添加缺失项，不移除管理员手工调整的权限）
    admin_role = existing_roles["admin"]
    admin_codes = {perm.code for perm in admin_role.permissions}
    for perm in builtin_perms:
        if perm.code not in admin_codes:
            admin_role.permissions.append(perm)
    await db.flush()

    return new_permission_count, new_role_count


async def main() -> int:
    """命令行入口：``python seed_rbac.py``。

    返回值：0 表示成功，1 表示失败。
    """
    from src.infra.database import AsyncSessionLocal, engine

    try:
        async with AsyncSessionLocal() as db:
            new_perms, new_roles = await seed_all(db)
            await db.commit()
        print(f"[rbac] 播种完成：新增权限 {new_perms} 条，新增角色 {new_roles} 个")
        return 0
    except Exception as exc:  # noqa: BLE001
        print(f"[rbac] 播种失败：{exc}")
        return 1
    finally:
        await engine.dispose()


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
