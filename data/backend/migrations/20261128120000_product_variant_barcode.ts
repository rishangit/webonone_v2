import type { Knex } from 'knex'

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('data_product_variants', (table) => {
    table.string('barcode', 32).nullable()
    table.unique(['barcode'], { indexName: 'data_product_variants_barcode_unique' })
    table.index(['barcode'], 'data_product_variants_barcode_idx')
  })
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('data_product_variants', (table) => {
    table.dropIndex(['barcode'], 'data_product_variants_barcode_idx')
    table.dropUnique(['barcode'], 'data_product_variants_barcode_unique')
    table.dropColumn('barcode')
  })
}