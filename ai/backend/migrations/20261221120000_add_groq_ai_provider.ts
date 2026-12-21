import type { Knex } from 'knex'

const PROVIDERS = "'ollama','openai','groq','gemini','anthropic'"

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE ai_provider_settings
    MODIFY provider ENUM(${PROVIDERS}) NOT NULL DEFAULT 'ollama'
  `)
}

export async function down(knex: Knex): Promise<void> {
  await knex('ai_provider_settings').where({ provider: 'groq' }).update({ provider: 'ollama' })
  await knex.raw(`
    ALTER TABLE ai_provider_settings
    MODIFY provider ENUM('ollama','openai','gemini','anthropic') NOT NULL DEFAULT 'ollama'
  `)
}
