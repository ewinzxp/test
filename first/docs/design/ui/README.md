# 辰光 Agent · RBAC 用户模块 · 深色 UI 原型

> **状态：待用户审阅**（AI 复核已完成，见第 8 节）
>
> 需求依据：`docs/prd/PROJECT_PRD_V3.md` §6.4 / §7.2 / §8，`docs/design/plans/user-plan.md`
> 产物：纯静态 HTML + CSS + JavaScript 页面、模拟数据、页面截图（`shots/`）

---

## 1. 设计方向

### 1.1 概念：拂晓控制台

「辰光」是黎明时分的天光。整套界面因此建立在**深靛蓝的夜空底**上，只用一种暖曦色作为强调——像天亮前从地平线渗出的一线光。这不是「深色模式」的通用做法（纯黑底 + 荧光绿），而是把仓库既有品牌色（深蓝灰 `#2C3E50`、暖金 `#EFA47F`、薄荷 `#1ABC9C`）转译到深色语境后的结果。

视觉签名只花在三个地方：

1. 品牌下方那道**地平线**（全文唯一的渐变装饰）；
2. 角色详情页的**权限矩阵**——9 个模块 × 14 列动作，一眼看清「谁能做什么」；
3. 角色卡片底部的 **65 格权限刻度**——把权限集合画成条形码，管理员全亮、只读断续。

其余部分保持安静：细描边面板、几乎不可见的面板阴影、无卡片化阴影堆叠。

### 1.2 色板

| 名称 | 值 | 用途 |
|---|---|---|
| ink-950 | `#070A12` | 输入框、代码块底 |
| ink-900 | `#0B1020` | 页面地面 |
| ink-850 | `#101728` | 面板底色 |
| line | `#232E47` | 分割线 / 描边 |
| text | `#E8EDF7` | 主文字 |
| muted | `#7C89A2` | 次要文字 |
| **dawn** | `#E9A87A` | 唯一强调色：主按钮、选中态、已授权 |
| mint | `#63C9A6` | 允许 / 启用 |
| ember | `#E06C60` | 拒绝 / 危险操作 |
| steel | `#7FA6D8` | 通配权限（`模块:*`） |

### 1.3 字体与排版

| 角色 | 字体 | 说明 |
|---|---|---|
| 标题 / 大数字 | Noto Serif SC（宋体） | 仪表盘里少见的衬线中文，给管理界面一点编辑感 |
| 正文 / 控件 | Noto Sans SC | 13–14px 主体字号，行高 1.6 |
| 权限码 / 时间 / ID | Consolas | 只在真正的数据处使用等宽 |

正文宽度限制在约 68 字符以内；表头使用正常大小写的 11.5px 灰字，不使用全大写字母；不使用「01 / 02 / 03」式的装饰编号（仅在权限判定顺序这类真实序列中使用）。

### 1.4 动效（少量、有目的）

- 页面加载：地平线从左展开（1.1s），主内容块依次上浮 9px（每块间隔 50ms），只播放一次；
- 弹窗 / 抽屉：缩放或侧滑 160–260ms，用于说明「发生了什么变化」；
- 权限矩阵勾选、Toast、条形图宽度：150ms 级过渡；
- 所有动效遵循 `prefers-reduced-motion: reduce`。

---

## 2. 页面与截图

| # | 页面 | 文件 | 内容 | 截图 |
|---|---|---|---|---|
| 1 | 登录 | `login.html` | 品牌叙事、验证码（可刷新）、演示账号 | `shots/login.png` |
| 2 | 工作台 | `dashboard.html` | 账号 / 角色 / 权限码 / 拒绝统计、角色分布、最近事件 | `shots/dashboard.png` |
| 3 | 用户管理 | `users.html` | 搜索、筛选、分页、角色徽章、行内操作 | `shots/users.png` |
| 4 | 新建用户 | `users.html?dialog=create` | 角色多选、`4035` 提示 | `shots/users-create.png` |
| 5 | 分配角色 | `users.html?drawer=assign&user=2` | 抽屉、admin 角色仅超管可分的锁标记 | `shots/users-assign.png` |
| 6 | 删除自己 | `users.html?dialog=delete&user=1` | `4032` 拒绝态，删除按钮不出现 | `shots/users-delete-self.png` |
| 7 | 无权限列表 | `users.html?as=none` | `user:list` 缺失时的页内 403 | `shots/users-denied.png` |
| 8 | 角色管理 | `roles.html` | 4 个角色卡片 + 65 格权限刻度、内置角色可变范围 | `shots/roles.png` |
| 9 | 角色权限（运营） | `role-detail.html?id=2` | 权限矩阵，23 条已授权 | `shots/role-detail-operator.png` |
| 10 | 角色权限（管理员） | `role-detail.html?id=1` | 集合锁定态，65 条全部命中 | `shots/role-detail-admin.png` |
| 11 | 权限管理 | `permissions.html` | 65 条权限码按 9 个模块分组、判定顺序、创建规则 | `shots/permissions.png` |
| 12 | 权限码校验 | `permissions.html?dialog=create&code=User:Read` | `4034` 格式错误提示 | `shots/permissions-invalid.png` |
| 13 | 个人资料（运营） | `profile.html?as=operator` | 有效权限 23/65、按模块分组、权限来源 | `shots/profile-operator.png` |
| 14 | 个人资料（超管） | `profile.html?as=super` | `permissions: ["*"]` 与 9 条通配码 | `shots/profile-super.png` |
| 15 | 403 | `403.html?perm=user:create&from=users.html` | 拒绝语义、响应体、切换超管重试 | `shots/forbidden-403.png` |

### 登录

![登录](shots/login.png)

### 工作台

![工作台](shots/dashboard.png)

### 用户管理

![用户管理](shots/users.png)

### 新建用户（角色多选）

![新建用户](shots/users-create.png)

### 分配角色

![分配角色](shots/users-assign.png)

### 删除自己（4032）

![删除自己](shots/users-delete-self.png)

### 无 user:list 时的页内 403

![无权限列表](shots/users-denied.png)

### 角色管理

![角色管理](shots/roles.png)

### 权限矩阵 · 运营

![角色权限](shots/role-detail-operator.png)

### 权限矩阵 · 管理员（集合锁定）

![管理员权限](shots/role-detail-admin.png)

### 权限管理

![权限管理](shots/permissions.png)

### 权限码校验（4034）

![权限码校验](shots/permissions-invalid.png)

### 个人资料 · 有效权限

![个人资料](shots/profile-operator.png)

### 403 拒绝页

![403](shots/forbidden-403.png)

---

## 3. 可交互点

| 位置 | 交互 | 对齐需求 |
|---|---|---|
| 登录页 | 任意账号密码 + 图形验证码登录；`admin` 映射为超管身份 | F-1.1–F-1.4 |
| 顶栏 | 「以身份查看」切换超管 / 运营 / 只读 / 未授权，页面即时重算 | G5 即时生效 |
| 用户列表 | 搜索、角色/状态筛选、分页、点击整行打开分配角色 | F-2.1 / F-2.4 |
| 新建用户 | 用户名/邮箱/密码校验；角色多选；缺少 `user:assign` 且勾选角色 → 页内 `4035`，不静默忽略；缺少 `user:create` → 跳 403 页 | `POST /users` 契约、4035 |
| 分配角色 | 整组替换；非超管勾选或撤销 `admin` → `4035` | PRD 6.4.5 |
| 删除 | 删除他人成功并移除行；删除自己 → `4032`，确认按钮隐藏 | AC-11 |
| 角色卡片 | 65 格权限刻度；点击进入矩阵 | 权限码总表 |
| 权限矩阵 | 逐格勾选，计数实时更新；保存后写入会话状态；管理员角色只读并提示 `4031` | AC-8 / AC-12 |
| 权限管理 | 搜索 / 模块筛选；删除内置权限码 → `4031`；新建权限校验格式、白名单、唯一性 | AC-10 / AC-13 |
| 个人资料 | 展示 `/users/me` 的有效权限；一键模拟受限请求；切换只读身份 | AC-2 / AC-3 |
| 403 页 | 展示所需权限、当前身份、`code=403` 响应体；可直接切换为超管重试 | PRD 6.4.6 |

> 说明：按 PRD 6.4.2，菜单/按钮级权限显隐不在本期范围，因此无权限时按钮仍然可见，点击后由 403 页解释拒绝原因——这正是「服务端强制判定」的演示方式。

---

## 4. 模拟数据

- 7 个账号：`admin`（超管）、`lisi` / `chenxi`（运营）、`wangwu` / `zhaoliu`（只读，赵六禁用）、`sunqing`（知识库运营）、`zhangsan`（未绑定角色）。
- 4 个角色：`admin` 65 条、`operator` 23 条、`viewer` 18 条、`knowledge_ops` 10 条；权限码总数 65 = 56 动作码 + 9 通配码（已用脚本核对）。
- 4 个演示身份与 PRD 验收项一一对应：超管（AC-7）、运营、只读（AC-5 等）、无角色（AC-2–AC-4）。

角色权限的编辑结果保存在 `sessionStorage`（键 `cg_role_codes_<id>`），当前身份保存在 `localStorage`（键 `cg_identity`），刷新后仍可继续演示「权限变更即时生效」。

---

## 5. 深链参数（用于截图 / 演示指定状态）

| 参数 | 作用 | 示例 |
|---|---|---|
| `as` | 强制当前身份：`super` / `operator` / `viewer` / `none` | `users.html?as=none` |
| `dialog` | 打开弹窗：`create` / `delete` | `users.html?dialog=create` |
| `drawer` | 打开抽屉：`assign`（可配 `user`） | `users.html?drawer=assign&user=2` |
| `user` | 指定操作对象 ID | `users.html?dialog=delete&user=1` |
| `id` | 角色 ID | `role-detail.html?id=2` |
| `code` | 预填权限码（配合 `dialog=create`） | `permissions.html?dialog=create&code=User:Read` |
| `perm`、`from` | 403 页的所需权限与返回地址 | `403.html?perm=user%3Acreate&from=users.html` |

`as` 在加载后会写入 `localStorage` 并从 URL 移除，避免之后用顶栏切换身份时被参数覆盖。

---

## 6. 运行

无需构建、无第三方依赖、无网络请求：

```bash
# 方式一：直接双击
index.html

# 方式二：本地静态服务（推荐，避免个别浏览器对 file:// 的限制）
python -m http.server 5500 -d docs/design/ui
# 打开 http://localhost:5500/login.html
```

演示账号：`admin / 123456`，验证码为图形所示 4 位字符。

重新生成截图（Windows + Edge）：

```bash
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" \
  --headless=new --disable-gpu --hide-scrollbars --virtual-time-budget=3200 \
  --window-size=1440,1080 \
  --screenshot="docs/design/ui/shots/users.png" \
  "file:///d:/study/first/docs/design/ui/users.html?as=super"
```

---

## 7. 文件结构

```
docs/design/ui/
├── index.html              # 入口重定向
├── login.html
├── dashboard.html
├── users.html
├── roles.html
├── role-detail.html
├── permissions.html
├── profile.html
├── 403.html
├── assets/
│   ├── style.css           # 设计令牌 + 全部样式
│   ├── data.js             # 权限码、角色、账号、身份、事件
│   └── shell.js            # 侧栏 / 顶栏 / 身份切换 / Toast / 弹窗工具
├── shots/                  # 15 张 1440px 截图
├── README.md               # 本文
└── ChenguangAgentDesign.md # 早期浅色设计稿（已被本文替代）
```

---

## 8. 复核记录与已知边界

### AI 复核（已完成）

- **事实核验**：权限码 65 = 56 + 9，运营 23、只读 18、知识库运营 10，与 PRD 6.4.3 / 6.4.4 一致（脚本核对）；接口、业务码（4031–4035）、公开接口清单取自 PRD §7.2 / §8。
- **结构核验**：9 个页面均可从登录 / 工作台 / 侧栏到达；无死链；业务模块与未实现的后端模块以置灰项呈现，不伪装成可点击链接。
- **可执行性核验**：用无头 Edge 逐页渲染并截图；另以脚本驱动验证了创建用户成功路径、运营身份点击「新建用户」跳转 403、矩阵勾选后计数 23→24 并保存、`4034` 格式错误提示、删除自己时确认按钮隐藏。
- **复核中修正**：运营/只读身份显示名改为中文；抽屉保存按钮不再拉满整行；角色卡片由 3+1 排列改为 2×2 + 65 格刻度；移动端顶栏只保留当前面包屑与身份切换；权限总数在新建后同步递增；403 页按权限推断请求方法；`as` 参数写入身份后从 URL 移除。

### 已知边界

1. **静态原型，无后端**：所有判定在前端模拟，仅用于表达交互与信息结构；真实实现必须按 PRD 在服务端完成。
2. **数据不持久**：账号/角色新建仅存在于当前页面会话；角色权限集合写入 `sessionStorage`；清空存储后恢复初始数据。
3. **覆盖范围**：工作台、用户、角色、权限、个人资料、403；Agent / 模型 / Prompt / 知识库 / 工具 / 对话 / 统计与 API Key、审计、告警、系统配置不在本次原型内，侧栏已明确标注。
4. **菜单级权限显隐**未实现（PRD 明确列入非目标），无权限时按钮仍显示，点击进入 403 页。
5. **移动端**做了响应式收拢（隐藏侧栏、表格横向滚动、单列布局），未做独立移动端设计。
