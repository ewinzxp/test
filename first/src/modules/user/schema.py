from pydantic import BaseModel, EmailStr

from src.modules.role.schema import RoleRead


class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str
    # 可选：创建时直接绑定角色；不传或空列表表示不绑定任何角色
    role_ids: list[int] | None = None


class UserRead(BaseModel):
    id: int
    username: str
    email: str
    is_active: bool

    # 从 orm 模型中读取数据时，需要设置 from_attributes=True
    # java 以前的 beanutils.copyProperties 方法
    model_config = {"from_attributes": True}

class UserWithRolesRead(BaseModel):
    id: int
    username: str
    email: str
    is_active: bool
    roles: list[RoleRead] = []     # 从 role 模块导入 RoleRead
    model_config = {"from_attributes": True}

class UserMeRead(BaseModel):
    """当前登录用户信息，附带有效权限码（超管为 ["*"]）"""
    id: int
    username: str
    email: str
    is_active: bool
    is_superuser: bool = False
    permissions: list[str] = []
    model_config = {"from_attributes": True}

class UserAssignRoles(BaseModel):
    role_ids: list[int]