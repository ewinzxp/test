/* 辰光 Agent · RBAC 原型 · 模拟数据
   数据口径对齐 docs/prd/PROJECT_PRD_V3.md 6.4 节 */

const ACTIONS = {
  list: '列表', read: '详情', create: '新建', update: '修改', delete: '删除',
  assign: '分配', test: '测试', publish: '发布', upload: '上传',
  segment: '分段', retrieval: '检索', run: '运行', enable: '启用',
};

const MODULES = [
  { key: 'user', label: '用户', desc: '账号、角色绑定与账号删除', actions: ['list', 'read', 'create', 'update', 'delete', 'assign'] },
  { key: 'role', label: '角色', desc: '角色与角色的权限集合', actions: ['list', 'read', 'create', 'update', 'delete', 'assign'] },
  { key: 'permission', label: '权限', desc: '权限码本身的维护', actions: ['list', 'read', 'create', 'update', 'delete'] },
  { key: 'provider', label: '供应商', desc: '模型供应商与连接测试', actions: ['list', 'read', 'create', 'update', 'delete', 'test'] },
  { key: 'model', label: '模型', desc: '模型条目与参数', actions: ['list', 'read', 'create', 'update', 'delete'] },
  { key: 'prompt', label: 'Prompt', desc: '提示词、版本发布与回滚', actions: ['list', 'read', 'create', 'update', 'delete', 'publish'] },
  { key: 'knowledge', label: '知识库', desc: '文档、分段与检索测试', actions: ['list', 'read', 'create', 'update', 'delete', 'upload', 'segment', 'retrieval'] },
  { key: 'tool', label: '工具', desc: '工具编排、测试与启停', actions: ['list', 'read', 'create', 'update', 'delete', 'test', 'enable'] },
  { key: 'agent', label: 'Agent', desc: 'Agent 生命周期与运行', actions: ['list', 'read', 'create', 'update', 'delete', 'publish', 'run'] },
];

const MATRIX_ACTIONS = ['list', 'read', 'create', 'update', 'delete', 'assign', 'test', 'publish', 'enable', 'upload', 'segment', 'retrieval', 'run'];

const ALL_CODES = MODULES.flatMap((m) => m.actions.map((a) => `${m.key}:${a}`));
const WILDCARDS = MODULES.map((m) => `${m.key}:*`);

function codesFor(moduleKey, actions) {
  return actions.map((a) => `${moduleKey}:${a}`);
}

const OPERATOR_CODES = [
  'user:list', 'role:list', 'permission:list',
  'agent:list', 'agent:read', 'agent:run', 'agent:publish',
  'model:list', 'model:read',
  'prompt:list', 'prompt:read', 'prompt:create', 'prompt:update',
  'knowledge:list', 'knowledge:read', 'knowledge:create', 'knowledge:update',
  'knowledge:upload', 'knowledge:segment', 'knowledge:retrieval',
  'tool:list', 'tool:read', 'tool:test',
];

const VIEWER_CODES = MODULES.flatMap((m) => [`${m.key}:list`, `${m.key}:read`]);

const KNOWLEDGE_OPS_CODES = [
  'knowledge:list', 'knowledge:read', 'knowledge:create', 'knowledge:update',
  'knowledge:upload', 'knowledge:segment', 'knowledge:retrieval',
  'model:list', 'model:read', 'agent:list',
];

const ROLES = [
  {
    id: 1, code: 'admin', name: '管理员', builtin: true, locked: true, count: 65,
    desc: '持有全部 65 条权限码，超管之外的顶配角色。权限集合固定为全量，不可增删，仅可改显示名与描述。',
    users: 1, codes: [...ALL_CODES, ...WILDCARDS], scope: '全平台',
  },
  {
    id: 2, code: 'operator', name: '运营', builtin: true, locked: false, count: 23,
    desc: '业务可读写，系统管理只读。可上传知识库文档、发布 Prompt 与 Agent 版本。',
    users: 2, codes: OPERATOR_CODES, scope: '业务模块',
  },
  {
    id: 3, code: 'viewer', name: '只读', builtin: true, locked: false, count: 18,
    desc: '9 个模块的列表与详情。适合演示与验收查看，不产生任何写入。',
    users: 2, codes: VIEWER_CODES, scope: '只读',
  },
  {
    id: 4, code: 'knowledge_ops', name: '知识库运营', builtin: false, locked: false, count: 10,
    desc: '仅处理知识库文档与分段，可只读查看模型与 Agent 列表。',
    users: 1, codes: KNOWLEDGE_OPS_CODES, scope: '知识库',
  },
];

const USERS = [
  {
    id: 1, username: 'admin', name: '系统管理员', email: 'admin@chenguang.ai',
    dept: '技术部', roles: ['admin'], super: true, active: true,
    lastLogin: '2026-12-02 09:12', createdAt: '2026-01-01',
    initial: '管',
  },
  {
    id: 2, username: 'lisi', name: '李四', email: 'lisi@chenguang.ai',
    dept: '运营部', roles: ['operator'], super: false, active: true,
    lastLogin: '2026-12-02 08:47', createdAt: '2026-03-14',
    initial: '李',
  },
  {
    id: 3, username: 'wangwu', name: '王五', email: 'wangwu@chenguang.ai',
    dept: '产品部', roles: ['viewer'], super: false, active: true,
    lastLogin: '2026-12-01 17:32', createdAt: '2026-04-02',
    initial: '王',
  },
  {
    id: 4, username: 'zhangsan', name: '张三', email: 'zhangsan@chenguang.ai',
    dept: '研发部', roles: [], super: false, active: true,
    lastLogin: '2026-12-02 08:05', createdAt: '2026-12-02', isNew: true,
    initial: '张',
  },
  {
    id: 5, username: 'chenxi', name: '陈曦', email: 'chenxi@chenguang.ai',
    dept: '市场部', roles: ['operator'], super: false, active: true,
    lastLogin: '2026-12-01 15:20', createdAt: '2026-06-18',
    initial: '陈',
  },
  {
    id: 6, username: 'sunqing', name: '孙晴', email: 'sunqing@chenguang.ai',
    dept: '内容部', roles: ['knowledge_ops'], super: false, active: true,
    lastLogin: '2026-11-30 11:04', createdAt: '2026-11-28',
    initial: '孙',
  },
  {
    id: 7, username: 'zhaoliu', name: '赵六', email: 'zhaoliu@chenguang.ai',
    dept: '研发部', roles: ['viewer'], super: false, active: false,
    lastLogin: '2026-10-18 09:00', createdAt: '2026-05-09',
    initial: '赵',
  },
];

/* 当前身份 —— 顶部身份切换器会写入 localStorage */
const IDENTITIES = {
  super: {
    key: 'super', userId: 1, name: '系统管理员', handle: 'admin',
    roleLabel: '超级管理员', superuser: true, codes: ['*'], initial: '管',
  },
  operator: {
    key: 'operator', userId: 2, name: '李四', handle: 'lisi',
    roleLabel: '运营', superuser: false, codes: OPERATOR_CODES, initial: '李',
  },
  viewer: {
    key: 'viewer', userId: 3, name: '王五', handle: 'wangwu',
    roleLabel: '只读', superuser: false, codes: VIEWER_CODES, initial: '王',
  },
  none: {
    key: 'none', userId: 4, name: '张三', handle: 'zhangsan',
    roleLabel: '未绑定角色', superuser: false, codes: [], initial: '张',
  },
};

const ACTIVITY = [
  { time: '09:41', who: '张三', text: '调用', api: 'GET /api/v1/users', result: 'code=403 需 user:list', perm: 'user:list' },
  { time: '09:22', who: '李四', text: '更新了知识库', api: 'kb-007', result: '成功' },
  { time: '09:12', who: '系统管理员', text: '登录平台', api: 'POST /auth/login', result: '成功' },
  { time: '08:47', who: '李四', text: '登录平台', api: 'POST /auth/login', result: '成功' },
  { time: '08:05', who: '张三', text: '登录平台，当前无任何业务权限', api: 'POST /auth/login', result: '成功' },
  { time: '17:32', who: '王五', text: '尝试删除 Agent', api: 'DELETE /agents/12', result: 'code=403 需 agent:delete', perm: 'agent:delete' },
];

const PERMISSION_USAGE = {
  'user:list': 45, 'role:list': 45, 'permission:list': 45,
  'agent:list': 45, 'agent:read': 45, 'agent:run': 45, 'agent:publish': 45,
  'model:list': 45, 'model:read': 45,
  'prompt:list': 45, 'prompt:read': 45, 'prompt:create': 45, 'prompt:update': 45,
  'knowledge:list': 45, 'knowledge:read': 45, 'knowledge:create': 45, 'knowledge:update': 45,
  'knowledge:upload': 45, 'knowledge:segment': 45, 'knowledge:retrieval': 45,
  'tool:list': 45, 'tool:read': 45, 'tool:test': 45,
};

window.CG = {
  ACTIONS, MODULES, MATRIX_ACTIONS, ALL_CODES, WILDCARDS,
  OPERATOR_CODES, VIEWER_CODES, KNOWLEDGE_OPS_CODES,
  ROLES, USERS, IDENTITIES, ACTIVITY, PERMISSION_USAGE,
  codesFor,
};
