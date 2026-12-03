"""RBAC 权限码与内置角色常量。

数据来源：`docs/prd/PROJECT_PRD_V3.md` 6.4.3（65 条权限码）与 6.4.4（内置角色预设）。
"""
from __future__ import annotations

# 9 个受控模块；权限码冒号前的模块名必须在白名单内
PERMISSION_MODULES: frozenset[str] = frozenset(
    {
        "user",
        "role",
        "permission",
        "provider",
        "model",
        "prompt",
        "knowledge",
        "tool",
        "agent",
    }
)

# 65 条内置权限码 = 56 条动作码 + 9 条模块通配码
# (code, name)
BUILTIN_PERMISSIONS: list[tuple[str, str]] = [
    # 用户
    ("user:list", "查看用户列表"),
    ("user:read", "查看用户详情"),
    ("user:create", "创建用户"),
    ("user:update", "修改用户"),
    ("user:delete", "删除用户"),
    ("user:assign", "分配用户角色"),
    ("user:*", "用户模块全部权限"),
    # 角色
    ("role:list", "查看角色列表"),
    ("role:read", "查看角色详情"),
    ("role:create", "创建角色"),
    ("role:update", "修改角色"),
    ("role:delete", "删除角色"),
    ("role:assign", "分配角色权限"),
    ("role:*", "角色模块全部权限"),
    # 权限
    ("permission:list", "查看权限列表"),
    ("permission:read", "查看权限详情"),
    ("permission:create", "创建权限"),
    ("permission:update", "修改权限"),
    ("permission:delete", "删除权限"),
    ("permission:*", "权限模块全部权限"),
    # 供应商
    ("provider:list", "查看供应商列表"),
    ("provider:read", "查看供应商详情"),
    ("provider:create", "创建供应商"),
    ("provider:update", "修改供应商"),
    ("provider:delete", "删除供应商"),
    ("provider:test", "测试供应商连接"),
    ("provider:*", "供应商模块全部权限"),
    # 模型
    ("model:list", "查看模型列表"),
    ("model:read", "查看模型详情"),
    ("model:create", "创建模型"),
    ("model:update", "修改模型"),
    ("model:delete", "删除模型"),
    ("model:*", "模型模块全部权限"),
    # Prompt
    ("prompt:list", "查看Prompt列表"),
    ("prompt:read", "查看Prompt详情"),
    ("prompt:create", "创建Prompt"),
    ("prompt:update", "修改Prompt"),
    ("prompt:delete", "删除Prompt"),
    ("prompt:publish", "发布或回滚Prompt版本"),
    ("prompt:*", "Prompt模块全部权限"),
    # 知识库
    ("knowledge:list", "查看知识库列表"),
    ("knowledge:read", "查看知识库详情"),
    ("knowledge:create", "创建知识库"),
    ("knowledge:update", "修改知识库"),
    ("knowledge:delete", "删除知识库"),
    ("knowledge:upload", "上传/删除/重试文档"),
    ("knowledge:segment", "编辑/删除分段"),
    ("knowledge:retrieval", "检索测试"),
    ("knowledge:*", "知识库模块全部权限"),
    # 工具
    ("tool:list", "查看工具列表"),
    ("tool:read", "查看工具详情"),
    ("tool:create", "创建工具"),
    ("tool:update", "修改工具"),
    ("tool:delete", "删除工具"),
    ("tool:test", "测试工具"),
    ("tool:enable", "启用/禁用工具"),
    ("tool:*", "工具模块全部权限"),
    # Agent
    ("agent:list", "查看Agent列表"),
    ("agent:read", "查看Agent详情"),
    ("agent:create", "创建Agent"),
    ("agent:update", "修改Agent"),
    ("agent:delete", "删除Agent"),
    ("agent:publish", "发布或回滚Agent版本"),
    ("agent:run", "启动/停止Agent"),
    ("agent:*", "Agent模块全部权限"),
]

BUILTIN_PERMISSION_CODES: frozenset[str] = frozenset(code for code, _ in BUILTIN_PERMISSIONS)

# 内置角色定义：code -> (name, description)
BUILTIN_ROLE_DEFS: dict[str, tuple[str, str]] = {
    "admin": ("管理员", "系统管理员，拥有全部权限"),
    "operator": ("运营人员", "业务模块可读写，系统管理只读"),
    "viewer": ("只读用户", "全部模块只读"),
}

# operator：23 条
_OPERATOR_CODES = [
    "user:list", "role:list", "permission:list",
    "agent:list", "agent:read", "agent:run", "agent:publish",
    "model:list", "model:read",
    "prompt:list", "prompt:read", "prompt:create", "prompt:update",
    "knowledge:list", "knowledge:read", "knowledge:create", "knowledge:update",
    "knowledge:upload", "knowledge:segment", "knowledge:retrieval",
    "tool:list", "tool:read", "tool:test",
]

# viewer：9 个模块各 list + read，共 18 条
_VIEWER_CODES = [
    f"{module}:{action}"
    for module in sorted(PERMISSION_MODULES)
    for action in ("list", "read")
]

BUILTIN_ROLE_PERMISSIONS: dict[str, list[str]] = {
    "admin": [code for code, _ in BUILTIN_PERMISSIONS],
    "operator": _OPERATOR_CODES,
    "viewer": _VIEWER_CODES,
}

# 内置权限码集合，用于删除保护与播种判重
BUILTIN_ROLE_CODES: frozenset[str] = frozenset(BUILTIN_ROLE_DEFS)
