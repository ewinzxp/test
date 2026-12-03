from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from loguru import logger

# 定义常用的错误码，错误消息
ERROR_CODE_400 = 400
ERROR_MSG_400 = "请求参数错误"

ERROR_CODE_401 = 401
ERROR_MSG_401 = "未登录或 token 已过期"

ERROR_CODE_403 = 403
ERROR_MSG_403 = "无权限执行此操作"

ERROR_CODE_404 = 404
ERROR_MSG_404 = "资源不存在"

ERROR_CODE_500 = 500
ERROR_MSG_500 = "服务器内部错误"

# RBAC 细分业务码（PRD 6.4.7）
ERROR_CODE_BUILTIN_PROTECTED = 4031   # 内置数据保护
ERROR_CODE_SELF_DELETE = 4032         # 不能删除自己
ERROR_CODE_LAST_SUPERUSER = 4033      # 不能降级最后一个超管（本期预留）
ERROR_CODE_INVALID_PERMISSION = 4034  # 权限码非法/重复
ERROR_CODE_DELEGATION_DENIED = 4035   # 委派越界

ERR_PERM_NOT_FOUND = 40003
ERR_PERM_NOT_FOUND_MSG = "权限不存在"


class BizException(Exception):
    """业务异常"""
    def __init__(self, code: int = 400, message: str = "业务异常"):
        self.code = code
        self.message = message

def register_exception_handlers(app: FastAPI) -> None:
    
    @app.exception_handler(BizException)
    async def biz_exception_handler(request: Request, exc: BizException):
        # 认证失败统一返回真实 HTTP 401，复用前端「401 跳转登录」逻辑；
        # 授权失败（code=403）沿用项目 HTTP 200 + 业务码风格。
        status_code = 401 if exc.code == ERROR_CODE_401 else 200
        return JSONResponse(
            status_code=status_code,
            content={"code": exc.code, "message": exc.message, "data": None},
        )

    @app.exception_handler(Exception)
    async def global_exception_handler(request: Request, exc: Exception):
        logger.exception(f"Unhandled exception: {exc}")
        return JSONResponse(
            status_code=500,
            content={"code": 500, "message": "服务器内部错误", "data": None},
        )