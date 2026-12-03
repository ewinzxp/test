import { apiClient } from './client';

/** 页面使用的扁平配置字段；api 层负责与后端嵌套 AgentConfig 互转。 */
export interface AgentFlatConfig {
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  system_prompt?: string;
  rag_enabled?: boolean;
  retrieval_strategy?: string;
  top_k?: number;
  similarity_threshold?: number;
  tools_enabled?: boolean;
  welcome_message?: string;
  max_turns?: number;
  timeout?: number;
}


export interface AgentRead {
  id: number;
  name: string;
  description: string | null;
  type: string;
  status: string;
  model_id: number | null;
  /** 扁平配置：页面使用；api 层负责与后端嵌套 AgentConfig 互转。 */
  config: AgentFlatConfig | null;
  success_rate: number;
  call_count_7d: number;
  version: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AgentVersionRead {
  id: number;
  agent_id: number;
  version: string;
  config: AgentFlatConfig | null;
  changelog: string | null;
  is_current: boolean;
  published_by: string | null;
  published_at: string | null;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

/**
 * 后端 AgentConfig 为嵌套结构（见 docs/api/agent-api.md §2.1），
 * 而页面使用扁平字段。此处在 API 边界做双向映射，页面无需感知。
 */
function flatToNested(flat: AgentFlatConfig | null | undefined): Record<string, unknown> | null {
  if (!flat) return null;
  return {
    model: {
      temperature: flat.temperature,
      maxTokens: flat.max_tokens,
      topP: flat.top_p,
    },
    prompt: { systemPrompt: flat.system_prompt },
    rag: {
      enabled: flat.rag_enabled,
      retrievalStrategy: flat.retrieval_strategy,
      topK: flat.top_k,
      similarityThreshold: flat.similarity_threshold,
    },
    tools: { enabled: flat.tools_enabled },
    advanced: {
      welcomeMessage: flat.welcome_message,
      maxTurns: flat.max_turns,
      timeout: flat.timeout,
    },
  };
}

interface NestedModel { temperature?: number; maxTokens?: number; topP?: number }
interface NestedPrompt { systemPrompt?: string }
interface NestedRag {
  enabled?: boolean;
  retrievalStrategy?: string;
  topK?: number;
  similarityThreshold?: number;
}
interface NestedTools { enabled?: boolean }
interface NestedAdvanced { welcomeMessage?: string; maxTurns?: number; timeout?: number }

function nestedToFlat(nested: Record<string, unknown> | null | undefined): AgentFlatConfig | null {
  if (!nested) return null;
  const model = (nested.model ?? {}) as NestedModel;
  const prompt = (nested.prompt ?? {}) as NestedPrompt;
  const rag = (nested.rag ?? {}) as NestedRag;
  const tools = (nested.tools ?? {}) as NestedTools;
  const advanced = (nested.advanced ?? {}) as NestedAdvanced;
  return {
    temperature: model.temperature,
    max_tokens: model.maxTokens,
    top_p: model.topP,
    system_prompt: prompt.systemPrompt,
    rag_enabled: rag.enabled,
    retrieval_strategy: rag.retrievalStrategy,
    top_k: rag.topK,
    similarity_threshold: rag.similarityThreshold,
    tools_enabled: tools.enabled,
    welcome_message: advanced.welcomeMessage,
    max_turns: advanced.maxTurns,
    timeout: advanced.timeout,
  };
}

function adaptAgent(agent: AgentRead): AgentRead {
  return { ...agent, config: nestedToFlat(agent.config as Record<string, unknown> | null) };
}

function toApiPayload(data: Record<string, unknown>): Record<string, unknown> {
  const payload = { ...data };
  if ('config' in payload) {
    payload.config = flatToNested(payload.config as AgentFlatConfig);
  }
  return payload;
}

export const apiAgentService = {
  async getAgents(params?: { page?: number; page_size?: number; keyword?: string }): Promise<PageResult<AgentRead>> {
    const result = await apiClient.get<PageResult<AgentRead>>('/agents', { params });
    return { ...result, items: result.items.map(adaptAgent) };
  },

  async getAgent(id: number): Promise<AgentRead> {
    return adaptAgent(await apiClient.get<AgentRead>(`/agents/${id}`));
  },

  async createAgent(data: { name: string; type: string; description?: string; model_id?: number; config?: AgentFlatConfig }): Promise<AgentRead> {
    return adaptAgent(await apiClient.post<AgentRead>('/agents', toApiPayload(data)));
  },

  async updateAgent(id: number, data: Partial<{ name: string; description: string; type: string; model_id: number; config: AgentFlatConfig }>): Promise<AgentRead> {
    return adaptAgent(await apiClient.put<AgentRead>(`/agents/${id}`, toApiPayload(data)));
  },

  async deleteAgent(id: number): Promise<void> {
    return apiClient.delete(`/agents/${id}`);
  },

  async startAgent(id: number): Promise<AgentRead> {
    return adaptAgent(await apiClient.post<AgentRead>(`/agents/${id}/start`));
  },

  async stopAgent(id: number): Promise<AgentRead> {
    return adaptAgent(await apiClient.post<AgentRead>(`/agents/${id}/stop`));
  },

  async publishAgent(id: number, changelog?: string): Promise<AgentRead> {
    return adaptAgent(await apiClient.post<AgentRead>(`/agents/${id}/publish`, { changelog: changelog ?? '' }));
  },

  async getAgentVersions(id: number): Promise<AgentVersionRead[]> {
    return apiClient.get(`/agents/${id}/versions`);
  },

  /** 回滚请求体为 { version_id }（PRD / docs/api/agent-api.md §2.6）。 */
  async rollbackAgent(id: number, versionId: number): Promise<AgentRead> {
    return adaptAgent(await apiClient.post<AgentRead>(`/agents/${id}/rollback`, { version_id: versionId }));
  },
};
