"""接口覆盖自检：除公开接口外，全部业务接口都挂载了权限依赖（PRD G1/G2）。"""
from src.core.deps import get_current_user
from src.main import app

PUBLIC_ROUTES = {
    ("POST", "/api/v1/auth/login"),
    ("GET", "/api/v1/captcha"),
    ("POST", "/api/v1/captcha"),
    ("GET", "/health"),
}

# 仅需登录、不需要权限码的接口
LOGIN_ONLY_ROUTES = {
    ("GET", "/api/v1/users/me"),
}


def _iter_dependencies(dependant):
    yield dependant
    for sub in dependant.dependencies:
        yield from _iter_dependencies(sub)


def _permission_of(dependant) -> str | None:
    for dep in _iter_dependencies(dependant):
        code = getattr(dep.call, "__rbac_permission__", None)
        if code:
            return code
    return None


def _has_login_dependency(dependant) -> bool:
    return any(dep.call is get_current_user for dep in _iter_dependencies(dependant))


def _business_routes():
    for route in app.routes:
        path = getattr(route, "path", "")
        if not (path.startswith("/api/v1") or path == "/health"):
            continue
        if path in ("/openapi.json", "/docs", "/docs/oauth2-redirect", "/redoc"):
            continue
        for method in sorted((getattr(route, "methods", set()) or set()) - {"HEAD", "OPTIONS"}):
            yield method, path, route


def test_all_business_routes_have_permission_or_are_public():
    missing = []
    for method, path, route in _business_routes():
        if (method, path) in PUBLIC_ROUTES or (method, path) in LOGIN_ONLY_ROUTES:
            continue
        if _permission_of(route.dependant) is None:
            missing.append(f"{method} {path}")
    assert missing == [], f"以下接口缺少权限依赖：{missing}"


def test_login_only_route_requires_login():
    for method, path, route in _business_routes():
        if (method, path) in LOGIN_ONLY_ROUTES:
            assert _has_login_dependency(route.dependant), f"{method} {path} 缺少登录校验"


def test_protected_route_count_matches_prd():
    protected = [
        (method, path)
        for method, path, route in _business_routes()
        if (method, path) not in PUBLIC_ROUTES
        and (method, path) not in LOGIN_ONLY_ROUTES
    ]
    # PRD 7.2：76 个接口 = 3 公开 + 1 仅登录 + 72 需权限
    assert len(protected) == 72


def test_public_routes_have_no_permission_dependency():
    for method, path, route in _business_routes():
        if (method, path) in PUBLIC_ROUTES:
            assert _permission_of(route.dependant) is None, f"{method} {path} 不应要求权限"
