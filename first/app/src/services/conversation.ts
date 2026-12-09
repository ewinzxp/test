import { mockConversationService } from './mock/conversation';

// 会话模块后端未实现 /conversations/* 接口（404），
// 固定使用 mock 数据，避免真实模式下请求失败导致页面空白。
export const conversationService = mockConversationService;
