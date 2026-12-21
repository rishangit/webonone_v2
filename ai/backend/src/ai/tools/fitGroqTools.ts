import type { ToolDefinition } from './registry.js'

/** Groq's free plan rejects a request above 8,000 tokens. Tool schemas are the bulk of that. */
const TOOL_CHAR_BUDGET = 12_000
const SMALL_CATALOG = 4

const GENERIC_TOKENS = new Set([
  'add',
  'and',
  'can',
  'company',
  'create',
  'data',
  'delete',
  'design',
  'for',
  'get',
  'item',
  'items',
  'list',
  'make',
  'manage',
  'new',
  'please',
  'record',
  'records',
  'search',
  'show',
  'the',
  'update',
  'with',
  'you',
])

function distinctiveTokens(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2 && !GENERIC_TOKENS.has(token))
}

function compactSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const next: Record<string, unknown> = {}
  if (typeof schema.type === 'string') next.type = schema.type
  if (Array.isArray(schema.required)) next.required = schema.required
  if (Array.isArray(schema.enum) && schema.enum.length <= 16) next.enum = schema.enum
  if (schema.properties && typeof schema.properties === 'object' && !Array.isArray(schema.properties)) {
    const properties: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(schema.properties)) {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        properties[key] = compactSchema(value as Record<string, unknown>)
      }
    }
    next.properties = properties
  }
  if (schema.items && typeof schema.items === 'object' && !Array.isArray(schema.items)) {
    next.items = compactSchema(schema.items as Record<string, unknown>)
  }
  return next
}

function compactTool(tool: ToolDefinition): ToolDefinition {
  const description = tool.description.replace(/\s+/g, ' ').trim()
  return {
    ...tool,
    description: description.length > 160 ? `${description.slice(0, 157)}...` : description,
    jsonSchema: compactSchema(tool.jsonSchema),
  }
}

function tokenMatches(token: string, messageTokens: Set<string>): boolean {
  if (messageTokens.has(token)) return true
  if (token.endsWith('s') && messageTokens.has(token.slice(0, -1))) return true
  return messageTokens.has(`${token}s`)
}

function toolScore(tool: ToolDefinition, messageTokens: Set<string>): number {
  let score = 0
  for (const token of distinctiveTokens(tool.name)) {
    if (tokenMatches(token, messageTokens)) score += 3
  }
  return score
}

export function fitGroqTools(tools: ToolDefinition[], userMessage: string): ToolDefinition[] {
  const compact = tools.map(compactTool)
  if (compact.length <= SMALL_CATALOG) return compact

  const messageTokens = new Set(distinctiveTokens(userMessage))
  const ranked = compact
    .map((tool) => ({ tool, score: toolScore(tool, messageTokens) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name))

  const selected: ToolDefinition[] = []
  let used = 0
  for (const entry of ranked) {
    const size = JSON.stringify(entry.tool.jsonSchema).length + entry.tool.description.length
    if (selected.length > 0 && used + size > TOOL_CHAR_BUDGET) break
    selected.push(entry.tool)
    used += size
  }
  return selected
}
