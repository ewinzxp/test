"""业务模块接口 × 权限映射测试（PRD 7.2、AC-1、AC-8）。

覆盖 6 个业务模块的全部受控接口：无权限一律 403，模块通配码可放行。
"""
from datetime import datetime
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from src.core.base_schema import PageResult
from src.core.deps import get_current_user
from src.core.exceptions import register_exception_handlers
from src.infra.database import get_db
from src.modules.agent.api import get_agent_service, router as agent_router
from src.modules.knowledge.api import (
    get_knowledge_service,
    router as knowledge_router,
)
from src.modules.model.api import get_model_service, router as model_router
from src.modules.prompt.api import get_prompt_service, router as prompt_router
from src.modules.provider.api import get_provider_service, router as provider_router
from src.modules.rbac.permissions import get_current_permission_codes
from src.modules.tool.api import get_tool_service, router as tool_router
from test.conftest import make_user


async def _empty_db():
    yield None


class _FakePageService:
    """任意方法都返回空分页结果，用于放行路径。"""

    def __getattr__(self, name):
        async def _call(*args, **kwargs):
            return PageResult(items=[], total=0, page=1, page_size=20)

        return _call


class _FakeAgentService(_FakePageService):
    async def update_agent(self, agent_id, data):
        now = datetime.now()
        return SimpleNamespace(
            id=agent_id,
            name="被更新的 Agent",
            description=None,
            type="conversation",
            status="draft",
            model_id=None,
            config=None,
            success_rate=0.0,
            call_count_7d=0,
            version="v0.1",
            created_by="tester",
            created_at=now,
            updated_at=now,
        )


MODULES = [
    (provider_router, get_provider_service, _FakePageService(), "/api/v1/providers"),
    (model_router, get_model_service, _FakePageService(), "/api/v1/models"),
    (prompt_router, get_prompt_service, _FakePageService(), "/api/v1/prompts"),
    (tool_router, get_tool_service, _FakePageService(), "/api/v1/tools"),
    (agent_router, get_agent_service, _FakeAgentService(), "/api/v1/agents"),
    (
        knowledge_router,
        get_knowledge_service,
        _FakePageService(),
        "/api/v1/knowledge-bases",
    ),
]


def _app(router, service_getter, service, codes: set[str]) -> FastAPI:
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(router, prefix="/api/v1")
    app.dependency_overrides[get_current_user] = lambda: make_user()
    app.dependency_overrides[get_current_permission_codes] = lambda: codes
    app.dependency_overrides[get_db] = _empty_db
    app.dependency_overrides[service_getter] = lambda: service
    return app


# (模块索引, 方法, 路径, 请求体/文件, 所需权限)
DENIAL_CASES = [
    # 供应商（6）
    (0, "POST", "/providers", {"json": {"name": "p", "type": "openai", "endpoint": "http://x"}}, "provider:create"),
    (0, "GET", "/providers", None, "provider:list"),
    (0, "GET", "/providers/1", None, "provider:read"),
    (0, "PUT", "/providers/1", {"json": {}}, "provider:update"),
    (0, "DELETE", "/providers/1", None, "provider:delete"),
    (0, "POST", "/providers/1/test", None, "provider:test"),
    # 模型（5）
    (1, "POST", "/models", {"json": {"name": "m", "model_id": "m", "provider_id": 1}}, "model:create"),
    (1, "GET", "/models", None, "model:list"),
    (1, "GET", "/models/1", None, "model:read"),
    (1, "PUT", "/models/1", {"json": {}}, "model:update"),
    (1, "DELETE", "/models/1", None, "model:delete"),
    # Prompt（8）
    (2, "POST", "/prompts", {"json": {"name": "p", "content": "hi"}}, "prompt:create"),
    (2, "GET", "/prompts", None, "prompt:list"),
    (2, "GET", "/prompts/1", None, "prompt:read"),
    (2, "PUT", "/prompts/1", {"json": {}}, "prompt:update"),
    (2, "DELETE", "/prompts/1", None, "prompt:delete"),
    (2, "POST", "/prompts/1/publish", {"json": {}}, "prompt:publish"),
    (2, "GET", "/prompts/1/versions", None, "prompt:read"),
    (2, "POST", "/prompts/1/rollback", {"json": {"version_id": 1}}, "prompt:publish"),
    # 工具（8）
    (3, "POST", "/tools", {"json": {"name": "t", "type": "builtin"}}, "tool:create"),
    (3, "GET", "/tools", None, "tool:list"),
    (3, "GET", "/tools/1", None, "tool:read"),
    (3, "PUT", "/tools/1", {"json": {}}, "tool:update"),
    (3, "DELETE", "/tools/1", None, "tool:delete"),
    (3, "POST", "/tools/1/enable", None, "tool:enable"),
    (3, "POST", "/tools/1/disable", None, "tool:enable"),
    (3, "POST", "/tools/1/test", {"json": {"input": {}}}, "tool:test"),
    # Agent（10）
    (4, "POST", "/agents", {"json": {"name": "a", "type": "conversation"}}, "agent:create"),
    (4, "GET", "/agents", None, "agent:list"),
    (4, "GET", "/agents/1", None, "agent:read"),
    (4, "PUT", "/agents/1", {"json": {}}, "agent:update"),
    (4, "DELETE", "/agents/1", None, "agent:delete"),
    (4, "POST", "/agents/1/publish", {"json": {}}, "agent:publish"),
    (4, "GET", "/agents/1/versions", None, "agent:read"),
    (4, "POST", "/agents/1/rollback", {"json": {"version_id": 1}}, "agent:publish"),
    (4, "POST", "/agents/1/start", None, "agent:run"),
    (4, "POST", "/agents/1/stop", None, "agent:run"),
    # 知识库（15）
    (5, "POST", "/knowledge-bases", {"json": {"name": "kb"}}, "knowledge:create"),
    (5, "GET", "/knowledge-bases", None, "knowledge:list"),
    (5, "GET", "/knowledge-bases/1", None, "knowledge:read"),
    (5, "PUT", "/knowledge-bases/1", {"json": {}}, "knowledge:update"),
    (5, "PUT", "/knowledge-bases/1/config", {"json": {}}, "knowledge:update"),
    (5, "DELETE", "/knowledge-bases/1", None, "knowledge:delete"),
    (5, "POST", "/knowledge-bases/1/documents", {"files": {"file": ("a.txt", b"x", "text/plain")}}, "knowledge:upload"),
    (5, "GET", "/knowledge-bases/1/documents", None, "knowledge:read"),
    (5, "DELETE", "/knowledge-bases/1/documents/1", None, "knowledge:upload"),
    (5, "POST", "/knowledge-bases/1/documents/1/retry", None, "knowledge:upload"),
    (5, "GET", "/knowledge-bases/1/documents/1/segments", None, "knowledge:read"),
    (5, "GET", "/knowledge-bases/1/segments", None, "knowledge:read"),
    (5, "PUT", "/knowledge-bases/1/segments/1", {"json": {"content": "x"}}, "knowledge:segment"),
    (5, "DELETE", "/knowledge-bases/1/segments/1", None, "knowledge:segment"),
    (5, "POST", "/knowledge-bases/1/retrieval-test", {"json": {"query": "x"}}, "knowledge:retrieval"),
]


@pytest.mark.parametrize("module_idx,method,path,kwargs,required", DENIAL_CASES)
def test_controlled_endpoint_denied_without_permission(module_idx, method, path, kwargs, required):
    router, getter, service, _ = MODULES[module_idx]
    client = TestClient(_app(router, getter, service, {"user:list"}))
    response = client.request(method, f"/api/v1{path}", **(kwargs or {}))
    assert response.status_code == 200
    body = response.json()
    assert body["code"] == 403
    assert required in body["message"]


@pytest.mark.parametrize("module_idx,method,path,kwargs,required", [
    (0, "GET", "/providers", None, "provider:*"),
    (1, "GET", "/models", None, "model:*"),
    (2, "GET", "/prompts", None, "prompt:*"),
    (3, "GET", "/tools", None, "tool:*"),
    (4, "GET", "/agents", None, "agent:*"),
    (5, "GET", "/knowledge-bases", None, "knowledge:*"),
])
def test_module_wildcard_allows_list(module_idx, method, path, kwargs, required):
    router, getter, service, _ = MODULES[module_idx]
    client = TestClient(_app(router, getter, service, {required}))
    response = client.request(method, f"/api/v1{path}", **(kwargs or {}))
    assert response.json()["code"] == 200


def test_agent_wildcard_allows_update_ac8():
    router, getter, service, _ = MODULES[4]
    client = TestClient(_app(router, getter, service, {"agent:*"}))
    response = client.put("/api/v1/agents/1", json={"name": "新的名字"})
    assert response.status_code == 200
    assert response.json()["code"] == 200
    assert response.json()["data"]["name"] == "被更新的 Agent"


class _SpyProviderService:
    def __init__(self):
        self.called = False

    async def create_provider(self, data):
        self.called = True
        raise AssertionError("被拒绝的请求不应调用业务方法")


def test_denied_request_does_not_call_business_logic():
    spy = _SpyProviderService()
    client = TestClient(_app(provider_router, get_provider_service, spy, {"user:list"}))
    response = client.post(
        "/api/v1/providers",
        json={"name": "p", "type": "openai", "endpoint": "http://x"},
    )
    assert response.json()["code"] == 403
    assert spy.called is False
