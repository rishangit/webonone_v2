import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fitGroqTools } from './fitGroqTools.js'
import type { ToolDefinition } from './registry.js'

function tool(name: string, description: string, properties: Record<string, unknown> = {}): ToolDefinition {
  return {
    name,
    description,
    jsonSchema: {
      type: 'object',
      additionalProperties: false,
      properties,
    },
    riskLevel: 'read',
    requiredRoles: ['super_admin'],
    requiredPermissions: [],
    service: 'data',
    auth: 'user_jwt',
    invoke: { method: 'GET', path: '/api/v1/tags' },
    capabilityVersion: '1',
  }
}

describe('fitGroqTools', () => {
  const catalog = [
    tool('create_data_tag', 'Create a library tag. '.repeat(40), {
      name: { type: 'string', title: 'Name', description: 'Display name of the tag.' },
      color: { type: 'string', description: 'A long color explanation that should not be sent.' },
    }),
    tool('list_data_tags', 'List tags'),
    tool('apply_design_canvas', 'Apply a large website canvas schema', {
      operations: { type: 'array', description: 'Every canvas operation in the designer document.' },
    }),
    tool('list_design_pages', 'List website pages'),
    tool('list_my_companies', 'List companies for the signed-in user'),
    tool('create_data_product', 'Create a product'),
  ]

  it('drops property descriptions so schemas stay small', () => {
    const [create] = fitGroqTools(catalog, 'create a tag named clinic')
    const properties = (create?.jsonSchema.properties ?? {}) as Record<string, { description?: string }>
    assert.equal(properties.name?.description, undefined)
    assert.equal(create?.description.includes('Create a library tag'), true)
    assert.ok((create?.description.length ?? 0) <= 160)
  })

  it('keeps tools that match the message and leaves the rest out', () => {
    const names = fitGroqTools(catalog, 'create a tag named clinic').map((item) => item.name)
    assert.deepEqual(names.sort(), ['create_data_tag', 'list_data_tags'])
  })

  it('sends no tools for a greeting so the request stays under the free-plan limit', () => {
    assert.deepEqual(fitGroqTools(catalog, 'hello'), [])
  })

  it('keeps a small designer set even when the message does not name the tool', () => {
    const canvas = [
      tool('apply_design_canvas', 'Apply canvas'),
      tool('apply_design_library_canvas', 'Apply library canvas'),
    ]
    assert.deepEqual(
      fitGroqTools(canvas, 'make the header two equal columns').map((item) => item.name),
      ['apply_design_canvas', 'apply_design_library_canvas'],
    )
  })
})
