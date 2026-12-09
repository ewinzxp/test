import { mockAnalyticsService } from './mock/analytics';

// 分析统计为静态展示页，后端未实现 /analytics/* 接口（404），
// 固定使用 mock 数据，避免真实模式下请求失败导致页面空白。
export const analyticsService = mockAnalyticsService;
