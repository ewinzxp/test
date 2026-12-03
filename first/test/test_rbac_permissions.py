"""RBAC 权限码常量与匹配算法单元测试（PRD 6.4.3 / 6.4.4）。"""
import pytest

from src.modules.rbac.constants import (
    BUILTIN_PERMISSIONS,
    BUILTIN_PERMISSION_CODES,
    BUILTIN_ROLE_DEFS,
    BUILTIN_ROLE_PERMISSIONS,
    PERMISSION_MODULES,
)
from src.modules.rbac.permissions import (
    has_permission,
    is_valid_permission_code,
)


@pytest.mark.parametrize(
    "code",
    ["user:list", "knowledge:retrieval", "agent:*", "user:export"],
)
def test_valid_permission_code_accepts(code):
    assert is_valid_permission_code(code) is True


@pytest.mark.parametrize(
    "code",
    ["User:Read", "user-list", "", "user:", "foo:list", "*", "user:*:x"],
)
def test_valid_permission_code_rejects(code):
    assert is_valid_permission_code(code) is False


def test_has_permission_exact_match():
    assert has_permission({"user:list"}, "user:list") is True


def test_has_permission_module_wildcard():
    assert has_permission({"agent:*"}, "agent:read") is True


def test_has_permission_wildcard_does_not_cross_modules():
    assert has_permission({"user:*"}, "agent:read") is False


def test_has_permission_empty_set():
    assert has_permission(set(), "user:list") is False


def test_has_permission_same_module_different_action():
    assert has_permission({"user:list"}, "user:delete") is False


def test_has_permission_global_star_is_not_a_match():
    assert has_permission({"*"}, "user:list") is False


def test_builtin_permission_sets():
    assert len(PERMISSION_MODULES) == 9
    assert len(BUILTIN_PERMISSIONS) == 65
    assert len(BUILTIN_PERMISSION_CODES) == 65

    codes = [code for code, _ in BUILTIN_PERMISSIONS]
    assert len(codes) == len(set(codes)), "权限码不得重复"
    assert all(is_valid_permission_code(code) for code in codes)

    assert len(BUILTIN_ROLE_PERMISSIONS["admin"]) == 65
    assert len(BUILTIN_ROLE_PERMISSIONS["operator"]) == 23
    assert len(BUILTIN_ROLE_PERMISSIONS["viewer"]) == 18

    assert set(BUILTIN_ROLE_PERMISSIONS["operator"]) <= BUILTIN_PERMISSION_CODES
    assert set(BUILTIN_ROLE_PERMISSIONS["viewer"]) <= BUILTIN_PERMISSION_CODES
    assert set(BUILTIN_ROLE_DEFS) == {"admin", "operator", "viewer"}


def test_viewer_covers_list_and_read_for_every_module():
    expected = {
        f"{module}:{action}"
        for module in PERMISSION_MODULES
        for action in ("list", "read")
    }
    assert set(BUILTIN_ROLE_PERMISSIONS["viewer"]) == expected
