# 辰光 Agent 平台 — 产品需求文档 V2（RBAC 权限控制）

| 项目 | 内容 |
|---|---|
| 文档版本 | V2.1 |
| 状态 | 已批准（2026-12-02） |
| 编写日期 | 2026-12-02 |
| 上一版本 | `docs/PROJECT_SPEC.md`（V1，功能基线） |
| 本期主题 | 补齐 RBAC 授权体系，使「权限控制」真正生效 |
| 范围约定 | **仅需求层**：本文档不含任何实现代码；实现另行走技术方案与任务拆解 |

---

## 0. 修订记录

| 日期 | 版本 | 说明 |
|---|---|---|
| 2026-12-02 | V2.0 | 首版。基于代码现状盘点，定义权限模型、权限码体系、接口鉴权映射与验收标准 |
| 2026-12-02 | V2.1 | 评审修订：修正接口计数、operator 权限条数、内置权限删除策略、角色删除的级联假设、401 传输约定；补充分配权限的委派边界；将依赖未实现接口的验收项移出本期 |

---

## 1. 背景与问题定义

### 1.1 现状盘点（已核对代码）

| 能力 | 现状 | 结论 |
|---|---|---|
| 用户 / 角色 / 权限三张表及两张关联表 | 已建（`users`、`roles`、`permissions`、`user_roles`、`role_permissions`） | ✅ 数据模型具备 |
| `User.is_superuser` 超管标识 | 已有字段 | ✅ 具备 |
| 角色 ↔ 权限分配接口 | `PUT /api/v1/roles/{id}/permissions` 已可用 | ✅ 具备 |
| 用户 ↔ 角色分配接口 | `PUT /api/v1/users/{id}/roles` 已可用 | ✅ 具备 |
| 前端系统管理页 | 用户 / 角色 / 权限三页 CRUD 已对接后端 | ✅ 具备 |
| **登录校验覆盖面** | 73 个业务接口中，仅 2 个挂了 `get_current_user`：`GET /users/me`、`POST /knowledge-bases/{id}/documents` | ❌ 缺口 |
| **权限校验** | 全项目 0 处权限判定；`get_current_user` 注释里写着「未来包含角色、权限等」 | ❌ 核心缺口 |
| **新建用户角色** | `POST /users` 的入参只有 `username / email / password`，创建后无任何角色 | ❌ 缺口 |
| 权限码种子数据 | `init_data.py` 只种了 12 条粗粒度码，其中 5 条是 `模块:*` 通配 | ⚠️ 需扩展 |
| 前端菜单/按钮按权限显隐 | 未实现，只有登录守卫 `AuthGuard` | 本期不做（见第 11 节） |

### 1.2 问题本质

用户反馈「新建的某某用户并没有进行权限控制」。经代码核对，根因不是新用户特殊，而是**授权层整体缺失**，具体表现为三个缺口：

1. **认证缺口**：71 / 73 个业务接口未校验登录态，未登录即可调用（例如直接 `POST /api/v1/users` 就能创建用户）。
2. **授权缺口**：即使登录，也没有任何接口判断「这个用户有没有这个权限」；`roles → permissions` 的关联数据只被查询展示，从未参与判定。
3. **赋权缺口**：新建用户不分配角色，即便将来有了判定逻辑，新用户也只会得到「一无所有」的结果，且没有任何入口在创建时赋权。

### 1.3 影响

- 系统无法区分管理员与普通用户，任何登录用户（甚至未登录者）都能删库式操作。
- 权限管理页面变成「摆设」：配了角色权限也不生效，容易误导使用者。
- 无法通过课程验收中「权限控制」相关要求。

---

## 2. 目标与非目标

### 2.1 目标

| 编号 | 目标 | 可衡量的成功标准 |
|---|---|---|
| G1 | 全部业务接口纳入认证 | 全部 76 个接口中，除 3 个公开接口外，其余 73 个在未登录调用时一律返回 401 |
| G2 | 每个业务接口绑定一个权限码 | 第 6 节的映射表 100% 落地，无遗漏接口 |
| G3 | 权限判定在服务端强制生效 | 无权限用户调用受控接口返回 `code=403`，且该次请求不产生任何数据变更 |
| G4 | 新建用户可赋权、默认最小权限 | 创建用户时可指定角色；不指定则登录后仅能访问 `GET /users/me` 等无权限码接口 |
| G5 | 权限变更即时生效 | 管理员修改角色权限后，已登录用户的**下一个请求**即按新权限判定，无需重新登录或重启服务 |

### 2.2 非目标（本期明确不做）

- 前端菜单、路由、按钮级权限显隐（体验优化，排 V3）
- 数据级/行级权限（例如「只能看自己创建的数据」）
- API Key 认证、OAuth / SSO 登录
- 审计日志（谁改了谁的权限）
- 权限审批流、临时授权、权限到期回收

### 2.3 反目标（即使技术实现成功也算失败的情况）

- 把权限判断放在前端完成（前端隐藏按钮不算控制，接口仍可被直接调用）。
- 给所有新用户默认发 `admin` 角色来「让功能看起来正常」。
- 每次请求都全表扫描拼接权限字符串，导致接口 P95 延迟明显劣化（见第 9 节）。
- 为通过验收临时硬编码「admin 用户 ID 放行」之类绕开模型的写法。

---

## 3. 术语

| 术语 | 含义 |
|---|---|
| 认证（Authentication） | 确认「你是谁」，本期沿用 JWT + `get_current_user` |
| 授权（Authorization） | 确认「你能做什么」，本期新增，基于 RBAC |
| 权限码（Permission Code） | 形如 `模块:动作` 的字符串，如 `user:create`、`agent:*` |
| 内置角色 | 系统初始化时创建、不允许删除的角色：`admin`、`operator`、`viewer` |
| 超管 | `users.is_superuser = true` 的账号，绕过一切权限判定 |
| 通配权限 | `模块:*` 表示该模块下全部动作；不是 `*:*` |
| 公开接口 | 无需登录即可访问的接口（登录、验证码、健康检查） |

---

## 4. 角色与权限模型

### 4.1 概念模型

```
User ──M:N──> Role ──M:N──> Permission
  │                             │
  └─ is_superuser=true ──────── 绕过全部判定
```

- 一个用户可有多个角色；一个角色可有多个权限。
- 用户的有效权限集合 = 其全部角色所拥有权限的**并集**。
- 判定只看「编码」，不关心权限来自哪个角色。

### 4.2 权限码规范

**格式**：`<模块>:<动作>`

- 模块：小写字母、数字、连字符，正则 `^[a-z][a-z0-9-]*$`
- 动作：同上，另有 `*` 表示「该模块全部动作」
- 完整格式：`^[a-z][a-z0-9-]*:(?:[a-z][a-z0-9-]*|\*)$`
- 全局唯一（`permissions.code` 已有唯一约束，满足要求）

**匹配规则**（判定顺序）：

1. 若用户 `is_superuser = true` → 直接放行（不查权限表）。
2. 若权限集合包含与所需权限码**完全相同**的码 → 放行。
3. 若权限集合包含 `所需模块:*` → 放行（例：有了 `agent:*`，即可访问 `agent:read`）。
4. 否则拒绝，返回 `code=403`。
5. 全局通配 `*` 不授予任何角色，仅用于文档表述超管语义；**不允许通过接口创建 `*` 本身或畸形码**。

> 说明：创建权限时，模块名必须是本节白名单内的 9 个模块之一；动作部分允许自定义（须符合正则），但只有第 6 节映射表中出现的动作才会被接口实际校验——自定义动作相当于预留位，不影响判定结果。

### 4.3 权限码总表

共 **65 条** = 56 条动作码 + 9 条模块通配码。

| 模块 | 权限码 | 说明 |
|---|---|---|
| 用户 | `user:list` | 查看用户列表 / 搜索 |
| | `user:read` | 查看用户详情、用户角色列表 |
| | `user:create` | 创建用户 |
| | `user:update` | 修改用户资料（接口待补，见 8.3） |
| | `user:delete` | 删除用户 |
| | `user:assign` | 为用户分配角色 |
| | `user:*` | 用户模块全部动作 |
| 角色 | `role:list` | 角色列表 / 搜索 |
| | `role:read` | 角色详情（含权限列表） |
| | `role:create` | 创建角色 |
| | `role:update` | 修改角色 |
| | `role:delete` | 删除角色 |
| | `role:assign` | 为角色分配权限 |
| | `role:*` | 角色模块全部动作 |
| 权限 | `permission:list` | 权限列表 / 搜索 |
| | `permission:read` | 权限详情 |
| | `permission:create` | 创建权限 |
| | `permission:update` | 修改权限 |
| | `permission:delete` | 删除权限 |
| | `permission:*` | 权限模块全部动作 |
| 模型供应商 | `provider:list` | 供应商列表 |
| | `provider:read` | 供应商详情 |
| | `provider:create` | 创建供应商 |
| | `provider:update` | 修改供应商 |
| | `provider:delete` | 删除供应商 |
| | `provider:test` | 测试供应商连接 |
| | `provider:*` | 供应商模块全部动作 |
| 模型 | `model:list` | 模型列表 |
| | `model:read` | 模型详情 |
| | `model:create` | 添加模型 |
| | `model:update` | 修改模型 |
| | `model:delete` | 删除模型 |
| | `model:*` | 模型模块全部动作 |
| Prompt | `prompt:list` | Prompt 列表 |
| | `prompt:read` | Prompt 详情、版本列表 |
| | `prompt:create` | 创建 Prompt |
| | `prompt:update` | 修改 Prompt |
| | `prompt:delete` | 删除 Prompt |
| | `prompt:publish` | 发布新版本 / 回滚版本 |
| | `prompt:*` | Prompt 模块全部动作 |
| 知识库 | `knowledge:list` | 知识库列表 |
| | `knowledge:read` | 知识库详情、文档列表、分段列表 |
| | `knowledge:create` | 创建知识库 |
| | `knowledge:update` | 修改知识库、修改分段/检索配置 |
| | `knowledge:delete` | 删除知识库 |
| | `knowledge:upload` | 上传文档、删除文档、重试文档 |
| | `knowledge:segment` | 编辑 / 删除分段 |
| | `knowledge:retrieval` | 检索测试 |
| | `knowledge:*` | 知识库模块全部动作 |
| 工具 | `tool:list` | 工具列表 |
| | `tool:read` | 工具详情 |
| | `tool:create` | 注册工具 |
| | `tool:update` | 修改工具 |
| | `tool:delete` | 删除工具 |
| | `tool:test` | 测试工具 |
| | `tool:enable` | 启用 / 禁用工具 |
| | `tool:*` | 工具模块全部动作 |
| Agent | `agent:list` | Agent 列表 |
| | `agent:read` | Agent 详情、版本列表 |
| | `agent:create` | 创建 Agent |
| | `agent:update` | 修改 Agent |
| | `agent:delete` | 删除 Agent |
| | `agent:publish` | 发布版本 / 回滚版本 |
| | `agent:run` | 启动 / 停止 Agent |
| | `agent:*` | Agent 模块全部动作 |

### 4.4 内置角色预设

| 角色 | 类型 | 权限预设 | 说明 |
|---|---|---|---|
| 超管账号（`is_superuser=true`） | 账号属性 | 不适用（绕过判定） | 当前 `admin` 账号即为超管 |
| `admin` 内置角色 | 内置 | 65 条全部，且**集合锁定** | 不可删除、不可改编码；权限集合不可增删 |
| `operator` 内置角色 | 内置 | 23 条，见下 | 日常运营：业务模块可读写，系统管理只读 |
| `viewer` 内置角色 | 内置 | 18 条，见下 | 只读角色 |
| 自定义角色 | 用户创建 | 由管理员配置 | 数量不限 |

**`operator` 预设权限（23 条）**：

```
user:list, role:list, permission:list,                                   (3)
agent:list, agent:read, agent:run, agent:publish,                        (4)
model:list, model:read,                                                  (2)
prompt:list, prompt:read, prompt:create, prompt:update,                  (4)
knowledge:list, knowledge:read, knowledge:create, knowledge:update,     (4)
knowledge:upload, knowledge:segment, knowledge:retrieval,                (3)
tool:list, tool:read, tool:test                                          (3)
```

**`viewer` 预设权限（18 条）**：9 个模块各 `list` + `read`

```
user:list, user:read, role:list, role:read, permission:list, permission:read,
provider:list, provider:read, model:list, model:read,
prompt:list, prompt:read, knowledge:list, knowledge:read,
tool:list, tool:read, agent:list, agent:read
```

> 相比现状：`operator` 保留原有 3 条只读权限，新增业务模块的日常操作权限，不授予任何 `*:delete`、`user:create`、`role:assign` 等管理型权限。

**内置角色的可变性**（评审决定）：

| 能力 | `admin` | `operator` / `viewer` |
|---|---|---|
| 删除角色 | ❌ 禁止（`4031`） | ❌ 禁止（`4031`） |
| 修改 `code` | ❌ 禁止 | ❌ 禁止 |
| 修改 `name` / `description` | ✅ 允许 | ✅ 允许 |
| 修改权限集合 | ❌ 禁止（固定为全量） | ✅ 允许 |


### 4.5 新用户默认策略

- **默认无角色 = 无业务权限**（最小权限原则）。
- 创建用户时支持可选字段 `role_ids`（见 8.2）：填了就同时绑定角色；不填则创建纯账号。
- 无角色的用户登录后，只能访问无权限码的接口：`GET /users/me`、`GET /auth/*`、`GET /captcha`。
- 管理员可随时通过现有 `PUT /users/{id}/roles` 补授权限，不要求重新创建用户。

**赋权操作的委派边界**（评审决定）：

| 操作 | 要求 |
|---|---|
| 创建用户时携带 `role_ids` | 需同时具备 `user:create` 与 `user:assign`；缺少 `user:assign` 时拒绝创建并返回 `4035`（不做静默忽略，避免调用方误以为角色已绑定） |
| 为用户分配 / 撤销内置 `admin` 角色 | **仅超管**（业务码 `4035`） |
| 为角色分配任意权限（含全量） | 持有 `role:assign` 即可 |
| 把自己拥有的角色分配给自己 | 允许（需 `user:assign`），不属于提权 |

> **已知、本期接受的提权路径**：同时持有 `user:assign` 与 `role:assign` 的用户可以创建自定义角色并给自己授满权限。这属于「管理员就在管理权限」的范畴，本期不引入「操作者只能授出自己拥有的权限」的通用委派上限（见第 11、12 节）；如需收紧，作为 V3 议题。

---

## 5. 鉴权行为规范

### 5.1 公开接口白名单（3 个）

| 接口 | 原因 |
|---|---|
| `POST /api/v1/auth/login` | 登录本身 |
| `GET /api/v1/captcha` | 登录前取验证码 |
| `POST /api/v1/captcha` | 登录前校验验证码 |

另有 `GET /health`（不在 `/api/v1` 下）保持公开。

**除上述接口外，一律先验登录，再验权限。**

### 5.2 认证与令牌

- 沿用 JWT（HS256，30 分钟），令牌载荷只含 `sub`（用户 ID），**不写入权限信息**。
- 每次请求由服务端按用户 ID 重新解析其角色与权限 → 这是「权限变更即时生效」（G5）的前提。
- 用户不存在或被禁用 → HTTP 401 + `code=401`。

### 5.3 授权判定流程（需求描述，非实现）

对每个受控请求：

1. 解析令牌 → 得到用户。
2. 若 `is_superuser` 为真 → 放行。
3. 读取该用户全部角色的权限码集合（去重后的并集）。
4. 按 4.2 的匹配规则判断是否包含该接口所需的权限码。
5. 不满足 → `code=403`；满足 → 继续执行原业务逻辑。

**要求**：判定必须在业务逻辑执行之前完成；被拒绝的请求不允许产生任何副作用（不写库、不调用外部服务）。

### 5.4 拒绝语义

认证失败与授权失败在传输层分开表达（评审决定）：

| 场景 | HTTP 状态码 | 业务码 code | message 示例 |
|---|---|---|---|
| 未携带 / 无效 / 过期令牌 | **401** | 401 | `未登录或 token 已过期` |
| 账号被禁用 / 用户不存在 | **401** | 401 | `账号已被禁用` |
| 已登录但缺少所需权限 | **200** | **403** | `无权限执行此操作，需要权限：user:create` |

**为什么这样定**：

- 现状存在不一致：缺少令牌时 `oauth2_scheme` 抛真实 HTTP 401，而无效令牌走 `BizException(401)` 返回 HTTP 200，前端 `apiClient` 只在 HTTP 状态为 401 时跳转登录。必须统一，否则 token 过期时页面只报错不跳转。
- 选择让认证失败统一为 HTTP 401：符合 HTTP 语义，且复用前端**已有**的跳转逻辑，改动最小。
- 授权失败（403）沿用项目 `BizException` 的「HTTP 200 + 业务码」风格。

授权失败的返回体：

```json
{"code": 403, "message": "无权限执行此操作，需要权限：user:create", "data": null}
```

前端约定：HTTP 401 → 跳转登录（已有）；`code === 403` → 显示「无权限」提示，**不**跳转登录。

### 5.5 权限变更生效时效

- 角色权限调整、用户角色调整后，**下一次请求**即按新权限判定（G5）。
- 若引入缓存，缓存失效策略必须保证上述时效；缓存键失效优先于 TTL。
- 不要求用户重新登录，不要求服务重启。

### 5.6 边界与异常场景

| 场景 | 期望行为 |
|---|---|
| 用户没有任何角色 | 仅可访问无权限码接口，其余返回 403 |
| 用户角色全部被删除 | 同上，且不影响登录 |
| 角色被删除 | 关联的 `user_roles`、`role_permissions` 记录必须一并清理，相关用户即时失去该角色权限。**注意**：项目当前使用 SQLite，`sqlite+aiosqlite` 默认不启用外键约束，现有 `ondelete="CASCADE"` 实际不生效，删除角色会留下孤儿关联行——实现时必须显式清理或启用 `PRAGMA foreign_keys=ON` |
| 删除权限：内置 65 条 | **一律拒绝**（业务码 `4031`）。内置权限是接口校验的依据，不允许删除 |
| 删除权限：管理员自定义创建的码 | 若仍被任何角色引用，拒绝（`4031`）并提示先解除引用；未被引用则允许删除 |
| 内置角色 `admin` / `operator` / `viewer` | 不可删除、不可修改 `code`；`admin` 的权限集合固定为全量，禁止通过接口增删 |
| 删除自己 | `DELETE /users/{id}` 目标为当前登录用户时拒绝（业务码 `4032`） |
| 禁用自己 / 降级最后一个超管 | 当前没有接口能修改 `is_active` / `is_superuser`，本期无法触发；业务码 `4033` 预留，随用户更新接口一起实现（见 8.3） |
| 新建角色未分配任何权限 | 允许创建；该角色等同于无权限 |
| 权限码格式非法（如 `user-list`、`User:read`、空动作）或模块不在白名单 | 创建/修改权限时拒绝，业务码 `4034` |
| 权限码重复 | 创建时拒绝（依赖唯一约束），业务码 `4034` |

---

## 6. 接口 × 权限映射（全量）

共 76 个接口：3 个公开、1 个仅需登录、72 个需要「登录 + 权限」。

### 6.1 用户模块 `/api/v1/users`

| 方法 | 路径 | 所需权限 |
|---|---|---|
| POST | `/users` | `user:create` |
| GET | `/users` | `user:list` |
| GET | `/users/search` | `user:list` |
| GET | `/users/{id}` | `user:read` |
| GET | `/users/{id}/roles` | `user:read` |
| PUT | `/users/{id}/roles` | `user:assign` |
| DELETE | `/users/{id}` | `user:delete` |
| GET | `/users/me` | —（仅需登录） |

### 6.2 角色模块 `/api/v1/roles`

| 方法 | 路径 | 所需权限 |
|---|---|---|
| GET | `/roles` | `role:list` |
| GET | `/roles/search` | `role:list` |
| GET | `/roles/{id}` | `role:read` |
| POST | `/roles` | `role:create` |
| PUT | `/roles/{id}` | `role:update` |
| DELETE | `/roles/{id}` | `role:delete` |
| PUT | `/roles/{id}/permissions` | `role:assign` |

### 6.3 权限模块 `/api/v1/permissions`

| 方法 | 路径 | 所需权限 |
|---|---|---|
| GET | `/permissions` | `permission:list` |
| GET | `/permissions/search` | `permission:list` |
| GET | `/permissions/{id}` | `permission:read` |
| POST | `/permissions` | `permission:create` |
| PUT | `/permissions/{id}` | `permission:update` |
| DELETE | `/permissions/{id}` | `permission:delete` |

### 6.4 供应商模块 `/api/v1/providers`

| 方法 | 路径 | 所需权限 |
|---|---|---|
| GET | `/providers` | `provider:list` |
| GET | `/providers/{id}` | `provider:read` |
| POST | `/providers` | `provider:create` |
| PUT | `/providers/{id}` | `provider:update` |
| DELETE | `/providers/{id}` | `provider:delete` |
| POST | `/providers/{id}/test` | `provider:test` |

### 6.5 模型模块 `/api/v1/models`

| 方法 | 路径 | 所需权限 |
|---|---|---|
| GET | `/models` | `model:list` |
| GET | `/models/{id}` | `model:read` |
| POST | `/models` | `model:create` |
| PUT | `/models/{id}` | `model:update` |
| DELETE | `/models/{id}` | `model:delete` |

### 6.6 Prompt 模块 `/api/v1/prompts`

| 方法 | 路径 | 所需权限 |
|---|---|---|
| GET | `/prompts` | `prompt:list` |
| GET | `/prompts/{id}` | `prompt:read` |
| GET | `/prompts/{id}/versions` | `prompt:read` |
| POST | `/prompts` | `prompt:create` |
| PUT | `/prompts/{id}` | `prompt:update` |
| DELETE | `/prompts/{id}` | `prompt:delete` |
| POST | `/prompts/{id}/publish` | `prompt:publish` |
| POST | `/prompts/{id}/rollback` | `prompt:publish` |

### 6.7 知识库模块 `/api/v1/knowledge-bases`

| 方法 | 路径 | 所需权限 |
|---|---|---|
| GET | `/knowledge-bases` | `knowledge:list` |
| GET | `/knowledge-bases/{id}` | `knowledge:read` |
| GET | `/knowledge-bases/{id}/documents` | `knowledge:read` |
| GET | `/knowledge-bases/{id}/documents/{doc}/segments` | `knowledge:read` |
| GET | `/knowledge-bases/{id}/segments` | `knowledge:read` |
| POST | `/knowledge-bases` | `knowledge:create` |
| PUT | `/knowledge-bases/{id}` | `knowledge:update` |
| PUT | `/knowledge-bases/{id}/config` | `knowledge:update` |
| DELETE | `/knowledge-bases/{id}` | `knowledge:delete` |
| POST | `/knowledge-bases/{id}/documents` | `knowledge:upload` |
| DELETE | `/knowledge-bases/{id}/documents/{doc}` | `knowledge:upload` |
| POST | `/knowledge-bases/{id}/documents/{doc}/retry` | `knowledge:upload` |
| PUT | `/knowledge-bases/{id}/segments/{seg}` | `knowledge:segment` |
| DELETE | `/knowledge-bases/{id}/segments/{seg}` | `knowledge:segment` |
| POST | `/knowledge-bases/{id}/retrieval-test` | `knowledge:retrieval` |

### 6.8 工具模块 `/api/v1/tools`

| 方法 | 路径 | 所需权限 |
|---|---|---|
| GET | `/tools` | `tool:list` |
| GET | `/tools/{id}` | `tool:read` |
| POST | `/tools` | `tool:create` |
| PUT | `/tools/{id}` | `tool:update` |
| DELETE | `/tools/{id}` | `tool:delete` |
| POST | `/tools/{id}/test` | `tool:test` |
| POST | `/tools/{id}/enable` | `tool:enable` |
| POST | `/tools/{id}/disable` | `tool:enable` |

### 6.9 Agent 模块 `/api/v1/agents`

| 方法 | 路径 | 所需权限 |
|---|---|---|
| GET | `/agents` | `agent:list` |
| GET | `/agents/{id}` | `agent:read` |
| GET | `/agents/{id}/versions` | `agent:read` |
| POST | `/agents` | `agent:create` |
| PUT | `/agents/{id}` | `agent:update` |
| DELETE | `/agents/{id}` | `agent:delete` |
| POST | `/agents/{id}/publish` | `agent:publish` |
| POST | `/agents/{id}/rollback` | `agent:publish` |
| POST | `/agents/{id}/start` | `agent:run` |
| POST | `/agents/{id}/stop` | `agent:run` |

---

## 7. 用户故事与验收标准

### 7.1 用户故事

| 编号 | 角色 | 故事 |
|---|---|---|
| US-1 | 平台管理员 | 我希望创建一个新员工账号并只给他「运营人员」角色，这样他不会误删系统配置 |
| US-2 | 平台管理员 | 我希望随时收回某个用户的权限，而对方不用重新登录，这样应急处理能立刻生效 |
| US-3 | 运营人员 | 我只能看到和使用业务功能，不能进入用户/角色/权限管理，避免越权 |
| US-4 | 平台管理员 | 我希望删除权限前系统提醒我它正被角色使用，避免误操作导致大面积权限失效 |

### 7.2 验收标准（Given-When-Then）

| 编号 | Given | When | Then |
|---|---|---|---|
| AC-1 | 一个有效账号 | 未登录调用任意受控接口（如 `GET /api/v1/users`） | 返回 HTTP 401（`code=401`），无数据泄露 |
| AC-2 | 管理员新建用户「张三」，不分配角色 | 张三登录后调用 `GET /users/me` | 返回 200 与本人信息 |
| AC-3 | 同上 | 张三调用 `GET /users` | 返回 `code=403`，message 含所需权限 `user:list` |
| AC-4 | 同上 | 张三调用 `POST /users` 创建用户 | 返回 `code=403`，且用户未被创建 |
| AC-5 | 给张三分配 `viewer`（或 operator）角色 | 张三**不重新登录**直接调用 `GET /users` | 返回 200（若该角色含 `user:list`） |
| AC-6 | 张三的 token 仍有效 | 管理员收回该角色 | 张三的下一次请求立即返回 403 |
| AC-7 | 超管账号 `admin` | 调用任意接口 | 全部成功，不因权限码缺失被拒 |
| AC-8 | 角色授予 `agent:*` | 该角色用户调用 `PUT /agents/{id}` | 返回 200（通配符生效） |
| AC-9 | 内置角色 `admin` | 调用 `DELETE /roles/{admin_id}` | 返回 `code=4031`（内置角色保护） |
| AC-10 | 权限 `user:delete`（内置码） | 调用 `DELETE /permissions/{id}` | 返回 `code=4031`，权限未被删除 |
| AC-11 | 管理员本人账号 | 调用 `DELETE /users/{自己}` | 返回 `code=4032`，账号未被删除 |
| AC-12 | 内置角色 `admin` | 调用 `PUT /roles/{admin_id}/permissions` 提交非全量权限集合 | 返回 `code=4031`，权限集合保持全量 |
| AC-13 | 提交权限码 `User:Read` 或 `user-list` | 调用 `POST /permissions` | 返回 `code=4034`，格式不合法 |
| AC-14 | 任一受控接口被无权限用户调用 | 观察数据库与日志 | 无任何数据写入；日志记录「用户ID + 接口 + 所需权限 + 拒绝」 |
| AC-15 | 某用户只有 `user:create`，没有 `user:assign` | 调用 `POST /users` 并携带 `role_ids` | 返回 `code=4035`，用户未被创建 |
| AC-16 | 非超管用户持有 `user:assign` | 尝试给某人分配内置 `admin` 角色 | 返回 `code=4035`，角色未被分配 |

---

## 8. 数据与接口契约变更

### 8.1 数据模型

| 项目 | 变更 |
|---|---|
| 表结构 | **不新增表、不新增列**；`users.is_superuser`、`roles.code`、`permissions.code` 均已有 |
| 权限数据 | `permissions` 从 12 条扩展到 65 条（见 4.3），按 `code` 幂等判重 |
| 角色数据 | `admin` 拥有全部 65 条；`operator` 按 4.4 预设（23 条）；`viewer` 为新增内置角色（18 条） |
| 存量数据 | 已有数据库必须能增量补齐，不能重建库；管理员对自定义角色的调整不受影响 |

**初始化路径（评审决定）**——现状有两个坑，必须一并解决：

1. `bootstrap_db.py` 只在数据库文件不存在时才执行 `init_data.py`；已有库只跑 `alembic upgrade head`。
2. `init_data.py` 的 `seed_auth` 在 `users` 表非空时直接返回，什么都不补。

因此新权限码永远进不了存量库。本期约定：

| 场景 | 机制 |
|---|---|
| 存量库升级 | 通过一条**只含数据、不含表结构变更**的 Alembic 迁移（`upgrade head` 时自动执行）：补齐 65 条权限码，给内置角色绑定预设权限 |
| 应用每次启动 | `bootstrap_db.py` 增加幂等步骤：只补齐**缺失的权限码实体**，不改动任何角色-权限映射 |
| 全新库 | `init_data.py` 直接按新预设播种（65 条权限 + 3 个内置角色） |

**播种语义**：只增不改。任何播种步骤都不得删除、重置管理员已有的角色权限配置；唯一例外是 `admin` 内置角色——因其权限集合锁定为全量，启动时会补齐缺失项（但不会移除）。

> 强调：本期不改变表结构，只改变数据与行为，迁移风险低。

### 8.2 接口契约变更

| 接口 | 变更 | 兼容性 |
|---|---|---|
| `POST /api/v1/users` | 请求体新增**可选**字段 `role_ids: int[]`；携带该字段时额外要求 `user:assign` 权限；不传则行为同现状（创建无角色用户） | 向后兼容 |
| `GET /api/v1/users/me` | 响应体新增 `permissions: string[]`（当前用户的有效权限码，超管返回 `["*"]`） | 向后兼容（新增字段） |
| 全部受控接口 | 认证失败 → **HTTP 401**；授权失败 → **HTTP 200 + `code=403`** | 行为变更，需前端配合（见 8.4） |

> `GET /users/me` 返回 `permissions` 的目的：前端即使本期不做菜单显隐，也能用同一接口做提示与调试；不改变后端权威性。

### 8.3 接口缺口（需求登记，不属本期实现范围）

| 缺口 | 说明 |
|---|---|
| `PUT /api/v1/users/{id}` | 当前没有「修改用户资料 / 重置密码 / 启用禁用」接口，`user:update` 权限暂无承接接口；本期先保留权限码，接口随功能一起排期 |
| 启用 / 禁用用户、修改超管标识 | 没有接口能修改 `is_active` / `is_superuser`，因此「禁用自己」「降级最后一个超管」本期无法触发；业务码 `4033` 预留，接口补齐时一并实现 |
| 内置角色对 `viewer` 的适配 | `viewer` 为新增内置角色，存量库通过数据迁移写入 |

### 8.4 前端最小配合（不含菜单级权限）

| 变更 | 说明 |
|---|---|
| 认证失败跳转 | 后端修正后，token 无效/过期统一返回 HTTP 401，`apiClient` **现有**逻辑即可跳转登录，无需改动（但需回归验证） |
| 统一处理 `403` | `apiClient` 收到 `code === 403` 时提示「无权限」，**不**跳转登录页 |
| 创建用户对话框 | 增加「角色」多选（可选），提交 `role_ids` |
| 其他 | 菜单、按钮、路由级权限控制不在本期 |

### 8.5 权限码一致性对齐

前端 Mock 数据中出现了后端权限码表里**不存在**的码（如 `agent:use`、`conversation:read`）。本期统一**以 4.3 权限码总表为准**，Mock 数据同步修正，避免管理页面展示出不存在的权限。

---

## 9. 非功能性需求

| 类别 | 要求 |
|---|---|
| 性能 | 单次请求新增的权限判定开销：数据库查询 ≤ 2 次；在本项目开发机环境下，接口 P95 延迟增加 **≤ 20ms**。首次实现直接查库，压测不达标再引入 Redis 缓存 |
| 一致性 | 权限变更即时生效（G5）；缓存（若引入）必须支持主动失效 |
| 安全 | 判定在服务端；错误信息不泄露用户列表等业务数据；403 响应优先于任何业务校验（先拒后做） |
| 可观测 | 403 拒绝需落日志：`用户ID、接口、所需权限、时间`；401 维持现有日志 |
| 可维护 | 新增一个业务接口时，必须同步声明其权限码；接口与权限的映射关系应集中可查（映射表即本文件第 6 节） |
| 兼容 | 现有前端调用在管理员/超管身份下行为不变；未登录调用行为由「成功」变为「401」，属于预期收紧 |

---

## 10. 影响面与依赖

| 影响面 | 说明 |
|---|---|
| 后端接口 | 76 个接口中，73 个需登录校验、72 个需权限判定（`GET /users/me` 仅需登录）；`get_current_user` 的加载逻辑需要带上权限集合 |
| 初始化脚本 | `init_data.py` 的权限/角色种子需扩展为 65 条；`bootstrap_db.py` 增加每次启动的幂等补齐步骤 |
| 数据迁移 | 新增一条只含数据的 Alembic 迁移，负责存量库的一次性补齐 |
| 已有数据 | 存量库增量补权限码；不重建库、不重置角色配置 |
| 前端 | 仅 8.4 三项 |
| 测试 | 需覆盖：401 全覆盖、403 矩阵（按模块抽样）、超管旁路、通配符、即时生效、边界场景 AC-9~AC-16 |

---

## 11. 不在本期范围

1. 前端菜单 / 路由 / 按钮级权限显隐（V3）
2. 数据级权限（按创建人、部门等过滤数据）
3. API Key 认证与限流
4. 审计日志（权限变更历史）
5. 权限模板、批量授权、审批流
6. 多租户隔离
7. 委派上限（「操作者只能授出自己拥有的权限」的通用模型），见 4.5

---

## 12. 风险与未决问题

| 编号 | 类型 | 描述 | 应对 |
|---|---|---|---|
| R1 | 兼容风险 | 前端现有页面在非超管身份下会开始收到 403，可能出现空白页面 | 本期前端只做 403 提示；以超管/管理员账号演示主要流程 |
| R2 | 数据风险 | 存量库若只依赖 `init_data.py` 的「表为空才播种」逻辑，新权限码不会补上 | 已定方案：Alembic 数据迁移 + 启动幂等补齐（见 8.1） |
| R3 | 体验风险 | 65 条权限码对配置角色的人偏复杂 | 内置角色预设覆盖大多数场景；权限管理页按模块分组展示 |
| R4 | 安全风险 | 同时持有 `user:assign` 与 `role:assign` 的用户可给自己授满权限 | 本期接受（见 4.5）；收紧方案列入 V3 议题 |
| R5 | 数据风险 | SQLite 默认未启用外键约束，删除角色会留下孤儿关联行 | 实现时显式清理关联表，或开启 `PRAGMA foreign_keys=ON`（见 5.6） |
| Q1 | 已决 | 新增内置角色 `viewer` | 纳入本期，见 4.4 |
| Q2 | 未决 | `user:update` 对应的「修改用户」接口排期 | 本期只登记需求，不实现 |
| Q3 | 已决 | 权限删除策略与现状不一致 | 内置权限一律不可删；自定义权限被引用时不可删（见 5.6） |

---

## 13. 附录：现有 12 条权限码的兼容性

| 现有码 | 新体系 | 处理 |
|---|---|---|
| `user:list` / `user:create` / `user:update` / `user:delete` | 同名保留 | 无变化 |
| `role:list` / `role:assign` | 同名保留 | 无变化 |
| `permission:list` | 同名保留 | 无变化 |
| `agent:*` / `model:*` / `prompt:*` / `knowledge:*` / `tool:*` | 同名保留（通配语义） | 无变化，且自动覆盖该模块新增的细分码 |

**结论**：现有数据与角色配置零破坏，新体系是超集。

---

*本文档为需求基线，评审通过后作为实现与验收依据。*
