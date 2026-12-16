import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')
const source = read('Source_BE/database/FreshMeat_full.sql')
const admin = read('Source_BE/database/migrations/20261215_admin_catalog.sql')
const stock = read('Source_BE/database/migrations/20261215_stock_requests.sql')
const stockItems = read('Source_BE/database/migrations/20261215_stock_requests_multi.sql')
const vietqrPath = 'Source_BE/database/migrations/20261216_vietqr_sessions.sql'

const tablePattern = /CREATE TABLE dbo\.(\w+)\s*\(([\s\S]*?)^\s*\);/gm
const columnPattern = /^\s{4,}(\w+)\s+(BIGINT|SMALLINT|TINYINT|INT|BIT|DECIMAL\([^)]*\)|NVARCHAR\([^)]*\)|VARCHAR\([^)]*\)|CHAR\([^)]*\)|VARBINARY\([^)]*\)|DATETIME2\([^)]*\)|DATE\b|TIME\([^)]*\)|ROWVERSION\b|AS\s*\()/gm
const tables = new Map()

for (const sql of [source, admin, stock, stockItems]) {
  for (const match of sql.matchAll(tablePattern)) {
    const [, name, body] = match
    if (tables.has(name)) throw new Error(`Duplicate table: ${name}`)
    const columns = []
    const spans = [...body.matchAll(columnPattern)]
    for (let i = 0; i < spans.length; i++) {
      const current = spans[i]
      const start = current.index
      const end = spans[i + 1]?.index ?? body.length
      let segment = body.slice(start, end)
      // Table-level constraints may follow the last column.
      segment = segment.split(/^\s*CONSTRAINT\s+\w+\s+(?:FOREIGN KEY|PRIMARY KEY|UNIQUE|CHECK)/m)[0]
      columns.push({ name: current[1], type: current[2], segment })
    }
    tables.set(name, { body, columns })
  }
}

if (tables.size !== 27 || tables.has('Feedbacks')) {
  throw new Error(`Expected 27 current tables without Feedbacks, found ${tables.size}`)
}

const requests = tables.get('StockRequests')
requests.columns = requests.columns.filter((column) => !['ProductId', 'Qty', 'ExpiryDate', 'BatchId'].includes(column.name))
requests.columns.push(
  { name: 'RequestType', type: 'VARCHAR(10)', segment: 'NOT NULL' },
  { name: 'SupplierName', type: 'NVARCHAR(120)', segment: 'NULL' },
)
const requestItems = tables.get('StockRequestItems')
requestItems.columns.find((column) => column.name === 'ExpiryDate').segment = 'NULL'
requestItems.columns.push(
  { name: 'CurrentQtySnapshot', type: 'INT', segment: 'NULL' },
  { name: 'Reason', type: 'NVARCHAR(100)', segment: 'NULL' },
)
if (existsSync(resolve(root, vietqrPath))) {
  const vietqr = read(vietqrPath)
  for (const [, name, type] of vietqr.matchAll(/ALTER TABLE dbo\.Payments ADD (\w+) (DATETIME2\(0\)|NVARCHAR\(MAX\)) NULL/gi)) {
    tables.get('Payments').columns.push({ name, type, segment: 'NULL' })
  }
}

function mysqlType(table, column) {
  const type = column.type.toUpperCase()
  if (type === 'AS (' || type === 'AS  (') {
    if (['Total', 'LineTotal'].includes(column.name)) return 'DECIMAL(12,0)'
    if (column.name === 'DueAt') return 'DATETIME'
    return 'VARCHAR(30)'
  }
  if (type === 'ROWVERSION') return 'BINARY(8)'
  if (type.startsWith('NVARCHAR(MAX)')) return 'TEXT'
  if (type.startsWith('NVARCHAR')) return type.replace('NVARCHAR', 'VARCHAR')
  if (type.startsWith('DATETIME2')) return 'DATETIME'
  if (type.startsWith('TIME')) return 'TIME'
  if (type === 'BIT') return 'TINYINT(1)'
  return type
}

const fks = []
for (const [table, { body, columns }] of tables) {
  for (const column of columns) {
    const match = column.segment.match(/REFERENCES\s+dbo\.(\w+)\s*\((\w+)\)/i)
    if (match) fks.push([table, column.name, match[1], match[2]])
  }
  for (const match of body.matchAll(/FOREIGN KEY\s*\((\w+)(?:\s*,[^)]*)?\)\s*REFERENCES\s+dbo\.(\w+)\s*\((\w+)/gi)) {
    fks.push([table, match[1], match[2], match[3]])
  }
}
fks.push(['Orders', 'CodHandoverId', 'CodHandovers', 'HandoverId'])

const uniqueFks = [...new Map(fks.map((fk) => [fk.join('.'), fk])).values()]
for (const [table, column, target] of uniqueFks) {
  if (!tables.has(target)) throw new Error(`Missing target table: ${target}`)
  if (!tables.get(table).columns.some((item) => item.name === column)) throw new Error(`Missing FK column: ${table}.${column}`)
}

function render(allowed) {
  const lines = [
    '-- DrawSQL visualization schema (MySQL dialect). Do not run against SQL Server.',
    '-- Based on FreshMeat_full.sql plus PriceChangeLogs and final stock-request migrations.',
    '-- Computed columns are shown as ordinary columns; CHECK constraints and partial indexes are omitted.',
    '-- Composite foreign keys are represented by their primary ID relationship for ERD display.',
    '',
  ]
  for (const [table, { body, columns }] of tables) {
    if (!allowed.has(table)) continue
    const primaryKey = table === 'ComboComponents' ? ['ComboId', 'ComponentId'] : [columns[0].name]
    lines.push(`CREATE TABLE \`${table}\` (`)
    const definitions = columns.map((column) => {
      const type = mysqlType(table, column)
      const notNull = /\bNOT NULL\b/i.test(column.segment) || primaryKey.includes(column.name)
      const autoIncrement = /\bIDENTITY\s*\(/i.test(column.segment)
      return `  \`${column.name}\` ${type}${notNull ? ' NOT NULL' : ''}${autoIncrement ? ' AUTO_INCREMENT' : ''}`
    })
    definitions.push(`  PRIMARY KEY (${primaryKey.map((name) => `\`${name}\``).join(', ')})`)
    for (const column of columns) {
      if (/\bCONSTRAINT\s+UQ_\w+\s+UNIQUE\b/i.test(column.segment)) {
        definitions.push(`  UNIQUE (\`${column.name}\`)`)
      }
    }
    for (const match of body.matchAll(/CONSTRAINT\s+UQ_\w+\s+UNIQUE\s*\(([^)]+)\)/gi)) {
      const names = match[1].split(',').map((name) => `\`${name.trim()}\``).join(', ')
      definitions.push(`  UNIQUE (${names})`)
    }
    lines.push(definitions.join(',\n'))
    lines.push(');', '')
  }

  const relationships = uniqueFks.filter(([table, , target]) => allowed.has(table) && allowed.has(target))
  for (const [table, column, target, targetColumn] of relationships) {
    lines.push(`ALTER TABLE \`${table}\` ADD FOREIGN KEY (\`${column}\`) REFERENCES \`${target}\` (\`${targetColumn}\`);`)
  }
  lines.push('')
  return { sql: lines.join('\n'), relationships: relationships.length }
}

const full = render(new Set(tables.keys()))
writeFileSync(resolve(root, 'drawsql_erd.sql'), full.sql, 'utf8')

const coreTables = new Set([
  'Roles', 'Stores', 'DeliveryZones', 'StaffAccounts', 'OtpCodes', 'Notifications',
  'Categories', 'StorageTypes', 'Products', 'ProductOptions', 'ComboComponents',
  'StockBatches', 'StockMovements', 'StockRequests', 'StockRequestItems',
  'Customers', 'CustomerAddresses', 'Orders', 'OrderItems', 'Payments',
])
if (coreTables.size !== 20 || [...coreTables].some((table) => !tables.has(table))) {
  throw new Error('Core diagram must contain 20 existing tables')
}
const core = render(coreTables)
writeFileSync(resolve(root, 'drawsql_erd_20_tables.sql'), core.sql, 'utf8')
console.log(`Full ERD: ${tables.size} tables, ${full.relationships} relationships`)
console.log(`Free canvas ERD: ${coreTables.size} tables, ${core.relationships} relationships`)
