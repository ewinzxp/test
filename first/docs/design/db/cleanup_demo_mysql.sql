-- =============================================================================
-- 辰光 Agent 平台 — 演示数据裁剪脚本（MySQL）
-- -----------------------------------------------------------------------------
-- 用途：生产上线前删除演示账号与演示业务数据，仅保留 RBAC 基础
-- 前置：已执行 script_mysql.sql + init_data_mysql.sql
-- 执行：mysql -u root -p chenguang < cleanup_demo_mysql.sql
-- 保留：65 条权限、3 个内置角色、106 条角色权限映射、admin 账号及其角色绑定
-- 删除：operator / viewer 账号、全部供应商/模型/Prompt/知识库/文档/分段/工具/Agent
-- 注意：执行后请立即为 admin 重置强密码（演示密码为 123456）
-- =============================================================================

SET NAMES utf8mb4;

START TRANSACTION;

-- 1. 业务数据：按子表 → 父表顺序删除
DELETE FROM agent_versions;
DELETE FROM agents;

DELETE FROM prompt_versions;
DELETE FROM prompts;

DELETE FROM segments;
DELETE FROM documents;
DELETE FROM knowledge_bases;

DELETE FROM tools;

DELETE FROM models;
DELETE FROM model_providers;

-- 2. 演示账号：先清关联，再删用户；admin 保留
DELETE FROM user_roles
 WHERE user_id IN (SELECT id FROM users WHERE username IN ('operator', 'viewer'));
DELETE FROM users
 WHERE username IN ('operator', 'viewer');

COMMIT;

-- 验证（应分别为 1 / 65 / 106 / 0）
-- SELECT COUNT(*) FROM users;
-- SELECT COUNT(*) FROM permissions;
-- SELECT COUNT(*) FROM role_permissions;
-- SELECT COUNT(*) FROM agents;
