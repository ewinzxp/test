from fastapi import APIRouter
from fastapi.params import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.base_schema import PageResult
from src.core.deps import PageParams
from src.modules.permission.schema import PermissionCreate, PermissionUpdate
from src.infra.database import get_db
from src.core.base_schema import ResponseSchema
from src.modules.permission.service import PermissionService
from src.modules.permission.schema import PermissionRead
from src.modules.rbac.permissions import require_permission
from src.modules.user.model import User

router = APIRouter(prefix="/permissions", tags=["权限"])


def get_permission_service(db: AsyncSession = Depends(get_db)) -> PermissionService:
    return PermissionService(db)


@router.get("/search", response_model=ResponseSchema[PageResult[PermissionRead]], summary="分页搜索权限")
async def list_search_results(
    actor: User = Depends(require_permission("permission:list")),
    params: PageParams = Depends(),
    svc: PermissionService = Depends(get_permission_service),
):
    """分页搜索权限"""
    perms, total_count = await svc.search_page(params.offset, params.page_size, params.keyword)

    perms = [PermissionRead.model_validate(p) for p in perms]

    return ResponseSchema(data=PageResult(
        items=perms,
        total=total_count,
        page=params.page,
        page_size=params.page_size,
    ))


# GET	/api/v1/permissions/{permission_id}	权限详情
@router.get("/{permission_id}", response_model=ResponseSchema[PermissionRead], summary="获取权限详情")
async def get_permission(
    permission_id: int,
    actor: User = Depends(require_permission("permission:read")),
    svc: PermissionService = Depends(get_permission_service),
):
    perm = await svc.get_permission(permission_id)
    return ResponseSchema(data=PermissionRead.model_validate(perm))


@router.get("/", response_model=ResponseSchema[list[PermissionRead]], summary="获取所有权限列表")
async def list_permissions(
    actor: User = Depends(require_permission("permission:list")),
    service: PermissionService = Depends(get_permission_service),
):
    """获取所有权限"""
    permissions = await service.list_permissions()
    perms = [PermissionRead.model_validate(p) for p in permissions]
    return ResponseSchema(data=perms)


# POST	/api/v1/permissions	创建权限
@router.post("", response_model=ResponseSchema[PermissionRead], summary="创建权限")
async def create_permission(
    data: PermissionCreate,
    actor: User = Depends(require_permission("permission:create")),
    svc: PermissionService = Depends(get_permission_service),
):
    perm = await svc.create_permission(data)
    return ResponseSchema(data=PermissionRead.model_validate(perm))


# PUT	/api/v1/permissions/{permission_id}	更新权限
@router.put("/{permission_id}", response_model=ResponseSchema[PermissionRead], summary="更新权限")
async def update_permission(
    permission_id: int,
    data: PermissionUpdate,
    actor: User = Depends(require_permission("permission:update")),
    svc: PermissionService = Depends(get_permission_service),
):
    perm = await svc.update_permission(permission_id, data)
    return ResponseSchema(data=PermissionRead.model_validate(perm))


# DELETE	/api/v1/permissions/{permission_id}	删除权限
@router.delete("/{permission_id}", response_model=ResponseSchema, summary="删除权限")
async def delete_permission(
    permission_id: int,
    actor: User = Depends(require_permission("permission:delete")),
    svc: PermissionService = Depends(get_permission_service),
):
    await svc.delete_permission(permission_id)
    return ResponseSchema(message="permission 删除成功")
