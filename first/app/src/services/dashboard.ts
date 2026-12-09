import { mockDashboardService } from './mock/dashboard'

// 工作台是静态展示页，数据固定来自 mock，不连接后端。
// 之前随 USE_MOCK 切换：真实模式下请求后端从未实现的 /dashboard/* 接口（404），
// 请求失败被静默吞掉，导致页面数据全空。此处固定使用 mock 恢复展示。
export const dashboardService = mockDashboardService;
