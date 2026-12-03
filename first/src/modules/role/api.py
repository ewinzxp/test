from src.core.deps import PageParams
from src.modules.rbac.permissions import require_permission
from src.modules.user.model import User
from src.modules.role.schema import RoleAssignPermissions
from src.modules.permission.schema import PermissionRead
from src.core.base_schema import ResponseSchema, PageResult
from src.modules.role.schema import RoleRead
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from src.modules.role.schema import RoleCreate, RoleUpdate
from src.modules.role.service import RoleService
from src.infra.database import get_db

router = APIRouter(prefix="/roles", tags=["角色"])


def get_role_service(db: AsyncSession = Depends(get_db)) -> RoleService:
    return RoleService(db)


@router.get("/search", response_model=ResponseSchema[PageResult[RoleRead]], summary="分页搜索角色")
async def list_search_results(
    actor: User = Depends(require_permission("role:list")),
    params: PageParams = Depends(),
    svc: RoleService = Depends(get_role_service),
):
    """分页搜索角色"""
    roles, total_count = await svc.search_page(params.offset, params.page_size, params.keyword)

    roles = [RoleRead.model_validate(p) for p in roles]

    return ResponseSchema(data=PageResult(
        items=roles,
        total=total_count,
        page=params.page,
        page_size=params.page_size,
    ))


# POST  /api/v1/roles   创建角色
@router.post("", response_model=ResponseSchema[RoleRead])
async def create_role(
    role: RoleCreate,
    actor: User = Depends(require_permission("role:create")),
    service: RoleService = Depends(get_role_service),
):
    data = await service.create_role(role)
    return ResponseSchema[RoleRead](data=RoleRead.model_validate(data))


# GET   /api/v1/roles/{role_id} 角色详情（含权限列表）
@router.get("/{role_id}", response_model=ResponseSchema[RoleRead])
async def get_role(
    role_id: int,
    actor: User = Depends(require_permission("role:read")),
    service: RoleService = Depends(get_role_service),
):
    data = await service.get_role(role_id)
    permissions = [PermissionRead.model_validate(p) for p in data.permissions]

    rd = RoleRead.model_validate(data)
    rd.permissions = permissions
    return ResponseSchema[RoleRead](data=rd)


# GET   /api/v1/roles   角色列表
@router.get("/", response_model=ResponseSchema[list[RoleRead]])
async def get_roles(
    actor: User = Depends(require_permission("role:list")),
    service: RoleService = Depends(get_role_service),
):
    data = await service.list_roles()
    return ResponseSchema[list[RoleRead]](data=[RoleRead.model_validate(r) for r in data])


# PUT   /api/v1/roles/{role_id} 更新角色
@router.put("/{role_id}", response_model=ResponseSchema[RoleRead])
async def update_role(
    role_id: int,
    role: RoleUpdate,
    actor: User = Depends(require_permission("role:update")),
    service: RoleService = Depends(get_role_service),
):
    data = await service.update_role(role_id, role)
    return ResponseSchema[RoleRead](data=RoleRead.model_validate(data))


# DELETE    /api/v1/roles/{role_id} 删除角色
@router.delete("/{role_id}", response_model=ResponseSchema[None])
async def delete_role(
    role_id: int,
    actor: User = Depends(require_permission("role:delete")),
    service: RoleService = Depends(get_role_service),
):
    await service.delete_role(role_id)
    return ResponseSchema[None](data=None)


# PUT   /api/v1/roles/{role_id}/permissions 给角色分配权限
@router.put("/{role_id}/permissions", response_model=ResponseSchema[RoleRead])
async def update_role_permissions(
    role_id: int,
    role_permissions: RoleAssignPermissions,
    actor: User = Depends(require_permission("role:assign")),
    service: RoleService = Depends(get_role_service),
):
    data = await service.assign_permissions(role_id, role_permissions.permission_ids)
    return ResponseSchema[RoleRead](data=RoleRead.model_validate(data))
