"""seed rbac permissions

纯数据迁移：为存量数据库补齐 RBAC 内置权限与内置角色。

- 只增不减：不删除、不重置任何已有权限或角色配置；
- 幂等：重复执行 `upgrade head` 不产生重复行；
- admin 角色每次补齐全部 65 条权限；operator / viewer 仅首次创建时绑定预设。

Revision ID: 6934e8a7cb49
Revises: d858feccac09
Create Date: 2026-12-03 09:36:25.599353

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from src.modules.rbac.constants import (
    BUILTIN_PERMISSIONS,
    BUILTIN_ROLE_DEFS,
    BUILTIN_ROLE_PERMISSIONS,
)


# revision identifiers, used by Alembic.
revision: str = '6934e8a7cb49'
down_revision: Union[str, Sequence[str], None] = 'd858feccac09'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


permissions_t = sa.table(
    "permissions",
    sa.column("id", sa.Integer),
    sa.column("code", sa.String),
    sa.column("name", sa.String),
    sa.column("description", sa.String),
)
roles_t = sa.table(
    "roles",
    sa.column("id", sa.Integer),
    sa.column("code", sa.String),
    sa.column("name", sa.String),
    sa.column("description", sa.String),
)
role_permissions_t = sa.table(
    "role_permissions",
    sa.column("role_id", sa.Integer),
    sa.column("permission_id", sa.Integer),
)


def upgrade() -> None:
    """Upgrade schema."""
    bind = op.get_bind()

    # 1. 权限：按 code 只增不减
    perm_id_map: dict[str, int] = dict(
        bind.execute(sa.select(permissions_t.c.code, permissions_t.c.id)).all()
    )
    for code, name in BUILTIN_PERMISSIONS:
        if code in perm_id_map:
            continue
        bind.execute(
            permissions_t.insert().values(code=code, name=name, description=name)
        )
        perm_id_map[code] = bind.execute(
            sa.select(permissions_t.c.id).where(permissions_t.c.code == code)
        ).scalar_one()

    # 2. 角色：按 code 只增不减
    role_id_map: dict[str, int] = dict(
        bind.execute(sa.select(roles_t.c.code, roles_t.c.id)).all()
    )
    created_roles: set[str] = set()
    for code, (name, description) in BUILTIN_ROLE_DEFS.items():
        if code in role_id_map:
            continue
        bind.execute(
            roles_t.insert().values(code=code, name=name, description=description)
        )
        role_id_map[code] = bind.execute(
            sa.select(roles_t.c.id).where(roles_t.c.code == code)
        ).scalar_one()
        created_roles.add(code)

    # 3. 绑定角色权限：admin 每次补齐全量；operator/viewer 仅新建时绑定
    existing_pairs: set[tuple[int, int]] = set(
        bind.execute(
            sa.select(role_permissions_t.c.role_id, role_permissions_t.c.permission_id)
        ).all()
    )

    def bind_permissions(role_code: str, codes: list[str]) -> None:
        role_id = role_id_map[role_code]
        for pcode in codes:
            perm_id = perm_id_map.get(pcode)
            if perm_id is None or (role_id, perm_id) in existing_pairs:
                continue
            bind.execute(
                role_permissions_t.insert().values(
                    role_id=role_id, permission_id=perm_id
                )
            )
            existing_pairs.add((role_id, perm_id))

    bind_permissions("admin", [code for code, _ in BUILTIN_PERMISSIONS])
    for code in ("operator", "viewer"):
        if code in created_roles:
            bind_permissions(code, BUILTIN_ROLE_PERMISSIONS[code])


def downgrade() -> None:
    """Downgrade schema.

    仅回收内置数据：先解除 3 个内置角色的全部权限关联并删除角色，
    再删除「没有被任何角色引用」的内置权限；自定义数据一律保留。
    """
    bind = op.get_bind()

    builtin_role_ids = [
        row[0]
        for row in bind.execute(
            sa.select(roles_t.c.id).where(roles_t.c.code.in_(list(BUILTIN_ROLE_DEFS)))
        ).all()
    ]
    if builtin_role_ids:
        bind.execute(
            sa.delete(role_permissions_t).where(
                role_permissions_t.c.role_id.in_(builtin_role_ids)
            )
        )
        bind.execute(sa.delete(roles_t).where(roles_t.c.id.in_(builtin_role_ids)))

    builtin_codes = [code for code, _ in BUILTIN_PERMISSIONS]
    referenced_ids = {
        row[0]
        for row in bind.execute(
            sa.select(role_permissions_t.c.permission_id)
            .where(role_permissions_t.c.permission_id.is_not(None))
            .distinct()
        ).all()
    }
    for code in builtin_codes:
        perm_id = bind.execute(
            sa.select(permissions_t.c.id).where(permissions_t.c.code == code)
        ).scalar_one_or_none()
        if perm_id is not None and perm_id not in referenced_ids:
            bind.execute(
                sa.delete(permissions_t).where(permissions_t.c.id == perm_id)
            )
