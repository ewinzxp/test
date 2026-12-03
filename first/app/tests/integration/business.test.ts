/* eslint-disable @typescript-eslint/no-explicit-any -- 集成测试断言直接消费后端 JSON */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { tokenStorage } from '@/services/api/client'
import { apiModelService } from '@/services/api/model'
import { apiPromptService } from '@/services/api/prompt'
import { apiToolService } from '@/services/api/tool'
import { apiKnowledgeService } from '@/services/api/knowledge'
import { apiAgentService } from '@/services/api/agent'
import { ADMIN_TOKEN, ensureBackend, unique } from './helpers'

beforeAll(async () => {
  await ensureBackend()
})

// setup.ts 在每个用例后清空 localStorage，因此每个用例前重新注入令牌。
beforeEach(() => {
  tokenStorage.set(ADMIN_TOKEN)
})

afterAll(() => {
  tokenStorage.remove()
})

describe('供应商 + 模型（真实后端）', () => {
  it('供应商 CRUD、连接测试与模型关联', async () => {
    const provider = await apiModelService.createProvider({
      name: unique('联调供应商'),
      type: 'openai',
      endpoint: 'https://api.example.com/v1',
      api_key: 'sk-integration',
    })
    try {
      expect(provider.id).toBeGreaterThan(0)
      expect(provider.model_count).toBe(0)
      // 响应不回显 api_key（docs/api/provider-api.md）
      expect((provider as any).api_key).toBeUndefined()

      const list = await apiModelService.getProviders({ page: 1, page_size: 100, keyword: provider.name })
      expect(list.items.some((p) => p.id === provider.id)).toBe(true)

      const tested = await apiModelService.testProviderConnection(provider.id)
      expect(tested).toBeTruthy()

      const updated = await apiModelService.updateProvider(provider.id, { description: '已更新' })
      expect(updated.description).toBe('已更新')

      const model = await apiModelService.createModel({
        name: unique('联调模型'),
        model_id: `model-${Date.now()}`,
        provider_id: provider.id,
        capabilities: ['chat'],
        context_length: 8192,
      })
      try {
        expect(model.provider_id).toBe(provider.id)
        expect(model.capabilities).toContain('chat')

        const detail = await apiModelService.getModel(model.id)
        expect(detail.model_id).toBe(model.model_id)

        const models = await apiModelService.getModels({ provider_id: provider.id })
        expect(models.items.map((m) => m.id)).toContain(model.id)
      } finally {
        await apiModelService.deleteModel(model.id)
      }
    } finally {
      await apiModelService.deleteProvider(provider.id)
    }
  })
})

describe('Prompt（真实后端）', () => {
  it('创建 → 发布 → 版本列表 → 按 version_id 回滚 → 删除', async () => {
    const prompt = await apiPromptService.createPrompt({
      name: unique('联调Prompt'),
      content: '你好 {name}',
      category: 'test',
      variables: [{ name: 'name', type: 'string', description: '名字', required: true }],
    })
    try {
      expect(prompt.version).toBeTruthy()

      await apiPromptService.publishPrompt(prompt.id, '首次发布')
      const versions = await apiPromptService.getPromptVersions(prompt.id)
      expect(versions.length).toBeGreaterThan(0)
      const current = versions.find((v) => v.is_current) ?? versions[0]

      const rolled = await apiPromptService.rollbackPrompt(prompt.id, current.id)
      expect(rolled.id).toBe(prompt.id)
    } finally {
      await apiPromptService.deletePrompt(prompt.id)
    }
  })

  it('不存在的版本 ID 回滚返回业务错误', async () => {
    const prompt = await apiPromptService.createPrompt({ name: unique('联调Prompt'), content: 'x' })
    try {
      await expect(apiPromptService.rollbackPrompt(prompt.id, 999999)).rejects.toMatchObject({
        code: 42002,
      })
    } finally {
      await apiPromptService.deletePrompt(prompt.id)
    }
  })
})

describe('工具（真实后端）', () => {
  it('创建 http_api 工具、启停、测试与删除', async () => {
    const tool = await apiToolService.createTool({
      name: unique('联调工具'),
      description: '集成测试',
      type: 'http_api',
      config: { method: 'GET', url: 'https://example.com', timeout: 1000 },
      function_definition: {
        name: 'integration_tool',
        description: '集成测试工具',
        parameters: { type: 'object', properties: {}, required: [] },
      },
    })
    try {
      expect(tool.type).toBe('http_api')
      expect(tool.function_definition?.name).toBe('integration_tool')

      const disabled = await apiToolService.disableTool(tool.id)
      expect(disabled.status).toBe('disabled')
      const enabled = await apiToolService.enableTool(tool.id)
      expect(enabled.status).toBe('enabled')

      const tested = await apiToolService.testTool(tool.id, { city: '北京' })
      expect(tested).toHaveProperty('success')
    } finally {
      await apiToolService.deleteTool(tool.id)
    }
  })
})

describe('知识库（真实后端）', () => {
  it('创建知识库、更新配置、文档列表与检索测试', async () => {
    const kb = await apiKnowledgeService.createKnowledgeBase({
      name: unique('联调知识库'),
      description: '集成测试',
    })
    try {
      expect(kb.id).toBeGreaterThan(0)
      expect(kb.chunk_size).toBeGreaterThan(0)

      const updated = await apiKnowledgeService.updateKnowledgeBaseConfig(kb.id, {
        chunk_size: 800,
        retrieval_strategy: 'vector',
        top_k: 8,
      })
      expect(updated.chunk_size).toBe(800)
      expect(updated.retrieval_strategy).toBe('vector')

      const docs = await apiKnowledgeService.getDocuments(kb.id)
      expect(Array.isArray(docs.items)).toBe(true)

      const retrieval = await apiKnowledgeService.testRetrieval(kb.id, { query: '联调' })
      expect(retrieval === null || Array.isArray(retrieval)).toBe(true)
    } finally {
      await apiKnowledgeService.deleteKnowledgeBase(kb.id)
    }
  })
})

describe('Agent（真实后端）', () => {
  it('扁平配置与后端嵌套 AgentConfig 双向映射，并完成发布/回滚', async () => {
    const agent = await apiAgentService.createAgent({
      name: unique('联调Agent'),
      type: 'conversation',
      description: '集成测试',
      config: {
        temperature: 0.5,
        max_tokens: 2048,
        top_p: 0.9,
        system_prompt: '你是联调助手',
        rag_enabled: true,
        retrieval_strategy: 'vector',
        top_k: 6,
        similarity_threshold: 0.6,
        tools_enabled: true,
        welcome_message: '你好',
        max_turns: 12,
        timeout: 45,
      },
    })
    try {
      // 返回给页面的仍是扁平结构
      expect(agent.config?.temperature).toBe(0.5)
      expect(agent.config?.max_tokens).toBe(2048)
      expect(agent.config?.system_prompt).toBe('你是联调助手')
      expect(agent.config?.rag_enabled).toBe(true)
      expect(agent.config?.welcome_message).toBe('你好')

      // 详情读取同样还原为扁平结构
      const detail = await apiAgentService.getAgent(agent.id)
      expect(detail.config?.top_k).toBe(6)
      expect(detail.type).toBe('conversation')

      const started = await apiAgentService.startAgent(agent.id)
      expect(started.status).toBeTruthy()
      await apiAgentService.stopAgent(agent.id)

      await apiAgentService.publishAgent(agent.id, '首次发布')
      const versions = await apiAgentService.getAgentVersions(agent.id)
      expect(versions.length).toBeGreaterThan(0)
      const current = versions.find((v) => v.is_current) ?? versions[0]

      const rolled = await apiAgentService.rollbackAgent(agent.id, current.id)
      expect(rolled.id).toBe(agent.id)
    } finally {
      await apiAgentService.deleteAgent(agent.id)
    }
  })
})
