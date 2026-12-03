from src.core.deps import PageParams
from src.core.exceptions import BizException, ERROR_CODE_SELF_DELETE
from src.modules.rbac.permissions import (
    get_current_permission_codes,
    require_permission,
)
from src.modules.role.schema import RoleRead
from src.modules.user.model import User
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from src.infra.database import get_db
from src.core.base_schema import ResponseSchema, PageResult
from src.modules.user.schema import (
    UserCreate,
    UserRead,
    UserAssignRoles,
    UserMeRead,
    UserWithRolesRead,
)
from src.modules.user.service import UserService
from src.core.deps import get_current_user

router = APIRouter(prefix="/users", tags=["User"])

# 依赖注入 UserService
def get_user_service(db: AsyncSession = Depends(get_db)) -> UserService:
    return UserService(db)


# POST /users
@router.post("", response_model=ResponseSchema[UserRead], summary="创建用户")
async def create_user(
    data: UserCreate,
    actor: User = Depends(require_permission("user:create")),
    actor_codes: set[str] = Depends(get_current_permission_codes),
    svc: UserService = Depends(get_user_service),
):
    user = await svc.create_user(data, actor, actor_codes)
    return ResponseSchema(data=UserRead.model_validate(user))


@router.get("/search", response_model=ResponseSchema[PageResult[UserRead]], summary="分页搜索用户")
async def list_search_results(
    actor: User = Depends(require_permission("user:list")),
    params: PageParams = Depends(),
    svc: UserService = Depends(get_user_service),
):
    """分页搜索用户"""
    users, total_count = await svc.search_page(params.offset, params.page_size, params.keyword)

    users = [UserRead.model_validate(p) for p in users]
    page_result = PageResult(
        items=users,
        total=total_count,
        page=params.page,
        page_size=params.page_size,
    )
    return ResponseSchema(data=page_result)


@router.get("/me", response_model=ResponseSchema[UserMeRead], summary="获取当前登录用户信息")
async def get_me(
    current_user: User = Depends(get_current_user),
    codes: set[str] = Depends(get_current_permission_codes),
):
    """返回本人信息与有效权限码；超管为 ["*"]。"""
    me = UserMeRead.model_validate(current_user)
    me.permissions = sorted(codes)
    return ResponseSchema(data=me)


@router.get("/{user_id}", response_model=ResponseSchema[UserWithRolesRead])
async def get_user(
    user_id: int,
    actor: User = Depends(require_permission("user:read")),
    svc: UserService = Depends(get_user_service),
):
    user = await svc.get_user(user_id)
    return ResponseSchema(data=UserWithRolesRead.model_validate(user))


@router.get("", response_model=ResponseSchema[list[UserRead]])
async def list_users(
    actor: User = Depends(require_permission("user:list")),
    offset: int = 0,
    limit: int = 100,
    svc: UserService = Depends(get_user_service),
):
    users = await svc.list_users(offset, limit)
    return ResponseSchema(data=[UserRead.model_validate(u) for u in users])


# PUT	/api/v1/users/{user_id}/roles	给用户分配角色
@router.put("/{user_id}/roles", response_model=ResponseSchema[UserWithRolesRead])
async def user_assign_roles(
    user_id: int,
    roles: UserAssignRoles,
    actor: User = Depends(require_permission("user:assign")),
    svc: UserService = Depends(get_user_service),
):
    user = await svc.assign_roles(user_id, roles.role_ids, actor)
    return ResponseSchema(data=UserWithRolesRead.model_validate(user))


# GET	/api/v1/users/{user_id}/roles	查看用户的角色列表
@router.get("/{user_id}/roles", response_model=ResponseSchema[list[RoleRead]])
async def get_user_roles_list(
    user_id: int,
    actor: User = Depends(require_permission("user:read")),
    svc: UserService = Depends(get_user_service),
):
    user = await svc.get_user_with_roles(user_id)
    if user.roles:
        return ResponseSchema(data=[RoleRead.model_validate(r) for r in user.roles])
    return ResponseSchema(data=[])


@router.delete("/{user_id}", response_model=ResponseSchema[bool])
async def delete_user(
    user_id: int,
    actor: User = Depends(require_permission("user:delete")),
    svc: UserService = Depends(get_user_service),
):
    if user_id == actor.id:
        raise BizException(code=ERROR_CODE_SELF_DELETE, message="不能删除当前登录账号")
    await svc.delete_user(user_id)
    return ResponseSchema()
