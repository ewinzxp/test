"""认证/授权失败的传输层语义（PRD 6.4.6）。"""
from fastapi import FastAPI
from fastapi.testclient import TestClient

from src.core.exceptions import BizException, register_exception_handlers


def _make_app(code: int):
    app = FastAPI()
    register_exception_handlers(app)

    @app.get("/probe")
    async def probe():
        raise BizException(code=code, message="probe")

    return app


def test_biz_401_returns_http_401():
    client = TestClient(_make_app(401))
    response = client.get("/probe")
    assert response.status_code == 401
    assert response.json()["code"] == 401


def test_biz_403_returns_http_200():
    client = TestClient(_make_app(403))
    response = client.get("/probe")
    assert response.status_code == 200
    assert response.json()["code"] == 403


def test_biz_business_code_still_http_200():
    client = TestClient(_make_app(4031))
    response = client.get("/probe")
    assert response.status_code == 200
    assert response.json()["code"] == 4031
