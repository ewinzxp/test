"""RBAC 内置权限与角色幂等播种入口。

由 `bootstrap_db.py` 在每次数据库初始化/升级后调用，也可手工执行：

    python seed_rbac.py

特性：只增不减、可重复执行；不会重置管理员对角色权限的手工调整。
"""
import asyncio

from src.modules.rbac.seed import main

if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
