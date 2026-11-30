import type { Knex } from 'knex'

export async function up(knex: Knex): Promise<void> {
  await knex.schema.raw(
    "ALTER TABLE company_event_session_runs MODIFY COLUMN status ENUM('pending', 'scheduled', 'started', 'ended') NOT NULL DEFAULT 'scheduled'",
  )
}

export async function down(knex: Knex): Promise<void> {
  await knex('company_event_session_runs').where({ status: 'pending' }).update({ status: 'scheduled' })
  await knex.schema.raw(
    "ALTER TABLE company_event_session_runs MODIFY COLUMN status ENUM('scheduled', 'started', 'ended') NOT NULL DEFAULT 'scheduled'",
  )
}