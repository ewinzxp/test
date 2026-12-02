/* 辰光 Agent · RBAC 原型 · 公共外壳与工具 */

(function () {
  const I = {
    logo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 16a8 8 0 0 1 16 0"/><path d="M2 19.5h20"/><path d="M12 8V4"/><path d="m8.6 9.6-1.4-2.4M15.4 9.6l1.4-2.4"/></svg>',
    gauge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.4"/><rect x="14" y="3" width="7" height="5" rx="1.4"/><rect x="14" y="12" width="7" height="9" rx="1.4"/><rect x="3" y="16" width="7" height="5" rx="1.4"/></svg>',
    bot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 14h.01M15 14h.01M9.5 17.5h5"/></svg>',
    brain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-1 5.8V16a3 3 0 0 0 4 2.8V4Z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 1 5.8V16a3 3 0 0 1-4 2.8V4Z"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    database: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v6c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-6"/><path d="M4.5 11.5v6c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-6"/></svg>',
    wrench: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 7.5a3.5 3.5 0 1 0 4.4 4.4L13 18.8a3 3 0 1 1-4.2-4.2l6.7-7Z"/><path d="M6.5 5.5 3 2"/></svg>',
    message: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 15a2 2 0 0 1-2 2H8l-4 4V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2Z"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 4.6a3.2 3.2 0 0 1 0 6.3M18 14.8c2.4.5 4 2.3 4 4.7"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 20 6v6c0 4.4-3.2 7.7-8 9-4.8-1.3-8-4.6-8-9V6Z"/><path d="m9 12 2.2 2.2L15.5 10"/></svg>',
    key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 3l3 3M14.5 5.5l2 2"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5L19 7"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 2.8 20h18.4Z"/><path d="M12 10v4M12 17h.01"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
    logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M16 17l5-5-5-5M21 12H9"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11A8 8 0 0 0 6.3 6.3L4 8.5"/><path d="M4 4v4.5h4.5"/><path d="M4 13a8 8 0 0 0 13.7 4.7L20 15.5"/><path d="M20 20v-4.5h-4.5"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c0-3.6 3.3-6 7.5-6s7.5 2.4 7.5 6"/></svg>',
  };

  const NAV = [
    { label: '工作台', href: 'dashboard.html', icon: 'gauge', page: 'dashboard' },
    { label: 'Agent 管理', icon: 'bot', muted: '业务流程页不在本次原型范围' },
    { label: '模型管理', icon: 'brain', muted: '业务流程页不在本次原型范围' },
    { label: 'Prompt 管理', icon: 'file', muted: '业务流程页不在本次原型范围' },
    { label: '知识库', icon: 'database', muted: '业务流程页不在本次原型范围' },
    { label: '工具管理', icon: 'wrench', muted: '业务流程页不在本次原型范围' },
    { label: '对话日志', icon: 'message', muted: '业务流程页不在本次原型范围' },
    { label: '数据统计', icon: 'chart', muted: '业务流程页不在本次原型范围' },
  ];

  const SYSTEM_NAV = [
    { label: '用户管理', href: 'users.html', page: 'users', count: '7' },
    { label: '角色管理', href: 'roles.html', page: 'roles', count: '4', also: ['role-detail'] },
    { label: '权限管理', href: 'permissions.html', page: 'permissions', count: '65' },
    { label: 'API 密钥', muted: '后端未实现' },
    { label: '审计日志', muted: '后端未实现' },
    { label: '告警规则', muted: '后端未实现' },
    { label: '系统配置', muted: '后端未实现' },
  ];

  const SESSION_KEY = 'cg_identity';

  function currentIdentityKey() {
    const k = localStorage.getItem(SESSION_KEY);
    return window.CG.IDENTITIES[k] ? k : 'super';
  }

  function identity() {
    return window.CG.IDENTITIES[currentIdentityKey()];
  }

  function setIdentity(key) {
    if (window.CG.IDENTITIES[key]) localStorage.setItem(SESSION_KEY, key);
  }

  function hasPermission(code) {
    const id = identity();
    if (id.superuser) return true;
    if (!code) return true;
    const set = id.codes;
    if (set.includes(code)) return true;
    const mod = code.split(':')[0];
    return set.includes(`${mod}:*`);
  }

  function icon(name) { return I[name] || ''; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function currentPage() { return document.body.dataset.page || ''; }

  function renderRail() {
    const el = document.getElementById('rail');
    if (!el) return;
    const page = currentPage();
    const navHtml = NAV.map((n) => {
      if (n.muted) {
        return `<div class="nav-item is-muted" title="${esc(n.muted)}">${icon(n.icon)}<span>${n.label}</span></div>`;
      }
      const active = n.page === page;
      return `<a class="nav-item" href="${n.href}" ${active ? 'aria-current="page"' : ''}>${icon(n.icon)}<span>${n.label}</span></a>`;
    }).join('');

    const sysHtml = SYSTEM_NAV.map((n) => {
      if (n.muted) {
        return `<div class="nav-item is-muted" title="${esc(n.muted)}">${icon('sliders')}<span>${n.label}</span><span class="nav-count">—</span></div>`;
      }
      const active = n.page === page || (n.also || []).includes(page);
      return `<a class="nav-item" href="${n.href}" ${active ? 'aria-current="page"' : ''}>${icon(n.page === 'users' ? 'users' : n.page === 'roles' ? 'shield' : 'key')}<span>${n.label}</span><span class="nav-count">${n.count}</span></a>`;
    }).join('');

    el.innerHTML = `
      <a class="brand" href="dashboard.html">
        <span class="brand-mark">${I.logo}</span>
        <span class="brand-text"><strong>辰光</strong><em>AGENT PLATFORM</em></span>
      </a>
      <div class="rail-horizon"></div>
      <nav class="rail-nav" aria-label="主导航">
        ${navHtml}
        <div class="rail-label">系统管理</div>
        ${sysHtml}
      </nav>
      <div class="rail-foot">
        <strong>当前环境</strong>
        <span class="env-line"><i class="env-dot"></i>local · SQLite · JWT</span>
        <span>权限判定服务端执行，下一个请求即生效。</span>
      </div>`;
  }

  function renderTopbar() {
    const el = document.getElementById('topbar');
    if (!el) return;
    const id = identity();
    const crumbs = (document.body.dataset.crumbs || '').split(',').map((s) => s.trim()).filter(Boolean);
    const crumbHtml = ['工作台'].concat(crumbs).map((c, i, arr) => {
      if (i === arr.length - 1) return `<span class="crumb-now">${esc(c)}</span>`;
      if (i === 0) return `<a href="dashboard.html">${esc(c)}</a><span class="crumb-sep">/</span>`;
      return `<span>${esc(c)}</span><span class="crumb-sep">/</span>`;
    }).join('');

    const options = Object.values(window.CG.IDENTITIES).map((x) =>
      `<option value="${x.key}" ${x.key === id.key ? 'selected' : ''}>${esc(x.name)} · ${esc(x.roleLabel)}</option>`
    ).join('');

    el.innerHTML = `
      <nav class="crumbs" aria-label="面包屑">${crumbHtml}</nav>
      <div class="topbar-right">
        <label class="identity" title="切换演示身份，页面按新权限即时判定">
          <span class="identity-label">以身份查看</span>
          <select id="identity-select" aria-label="切换演示身份">${options}</select>
        </label>
        <div class="user-chip">
          <span class="avatar ${id.superuser ? 'is-dawn' : ''}">${esc(id.initial)}</span>
          <span class="user-chip-name">${esc(id.name)}<small>${esc(id.roleLabel)}${id.superuser ? ' · 绕过判定' : ''}</small></span>
        </div>
        <a class="icon-btn" href="login.html" title="退出登录" aria-label="退出登录">${I.logout}</a>
      </div>`;

    const sel = document.getElementById('identity-select');
    sel.addEventListener('change', (e) => {
      setIdentity(e.target.value);
      sessionStorage.setItem('cg_flash', e.target.options[e.target.selectedIndex].text);
      location.reload();
    });
  }

  function staggger() {
    const pageEl = document.querySelector('.page');
    if (!pageEl) return;
    Array.from(pageEl.children).slice(0, 6).forEach((child, i) => {
      if (child.classList.contains('rise')) return;
      child.classList.add('rise');
      child.style.animationDelay = `${0.03 + i * 0.05}s`;
    });
  }

  function toast(type, title, message) {
    let host = document.querySelector('.toasts');
    if (!host) {
      host = document.createElement('div');
      host.className = 'toasts';
      document.body.appendChild(host);
    }
    const iconName = type === 'success' ? 'check' : type === 'error' ? 'alert' : 'info';
    const t = document.createElement('div');
    t.className = `toast is-${type === 'success' ? 'success' : type === 'error' ? 'error' : 'info'}`;
    t.innerHTML = `${I[iconName]}<div><strong>${esc(title)}</strong>${message ? esc(message) : ''}</div>`;
    host.appendChild(t);
    setTimeout(() => {
      t.classList.add('is-out');
      setTimeout(() => t.remove(), 220);
    }, 3600);
  }

  function flashFromPreviousPage() {
    const msg = sessionStorage.getItem('cg_flash');
    if (!msg) return;
    sessionStorage.removeItem('cg_flash');
    setTimeout(() => toast('info', '已切换身份', msg), 260);
  }

  function goDenied(perm, from) {
    const fromPage = from || location.pathname.split('/').pop() || 'dashboard.html';
    location.href = `403.html?perm=${encodeURIComponent(perm)}&from=${encodeURIComponent(fromPage)}`;
  }

  function openOverlay(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
    document.body.style.overflow = 'hidden';
    const first = el.querySelector('input, select, button:not(.icon-btn)');
    if (first) setTimeout(() => first.focus(), 60);
  }

  function closeOverlay(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = true;
    document.body.style.overflow = '';
  }

  function bindOverlayDismiss() {
    document.querySelectorAll('.scrim, .drawer-scrim').forEach((scrim) => {
      scrim.addEventListener('click', (e) => {
        if (e.target === scrim) closeOverlay(scrim.id);
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      document.querySelectorAll('.scrim:not([hidden]), .drawer-scrim:not([hidden])').forEach((s) => closeOverlay(s.id));
    });
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => closeOverlay(btn.dataset.close));
    });
  }

  function query(name) {
    return new URLSearchParams(location.search).get(name);
  }

  function roleByCode(code) {
    return window.CG.ROLES.find((r) => r.code === code);
  }

  function roleNames(codes) {
    if (!codes || !codes.length) return [];
    return codes.map((c) => (roleByCode(c) || {}).name || c);
  }

  function denialsFor(perm) {
    const map = {
      'user:create': '仅持 user:create 还不够——带角色创建需同时具备 user:assign。',
      'user:assign': 'user:assign 控制「把角色给谁」，属于委派类权限。',
      'role:assign': 'role:assign 控制角色权限集合的修改。',
      'user:list': '列表类接口需要模块的 list 动作。',
      'user:delete': '删除账号是高危动作，单独授予。',
    };
    return map[perm] || '该动作未包含在你的有效权限集合中。';
  }

  function init() {
    renderRail();
    renderTopbar();
    // 用户管理 / 角色 / 权限 / 资料 等页面支持把演示身份带入链接
    const idParam = query('as');
    if (idParam && window.CG.IDENTITIES[idParam] && idParam !== currentIdentityKey()) {
      setIdentity(idParam);
      // 身份已固化到 localStorage，移除 URL 参数，避免后续切换被覆盖
      const url = new URL(location.href);
      url.searchParams.delete('as');
      history.replaceState(null, '', url);
      renderTopbar();
    }
    bindOverlayDismiss();
    staggger();
    flashFromPreviousPage();
  }

  window.CG = window.CG || {};
  Object.assign(window.CG, {
    icon, esc, identity, setIdentity, hasPermission, toast, goDenied,
    openOverlay, closeOverlay, query, roleByCode, roleNames, denialsFor,
    currentPage,
  });

  document.addEventListener('DOMContentLoaded', init);
})();
