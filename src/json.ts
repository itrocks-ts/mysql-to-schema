import { Table }           from '@itrocks/schema'
import { Type }            from '@itrocks/schema'
import { jsonExpression }  from '@itrocks/schema-to-mysql'
import type { Connection } from 'mariadb'

const unsupportedExpressions = new WeakSet<Connection>()

export async function jsonIndexRows<T>(connection: Connection, query: string): Promise<T[]>
{
	if (unsupportedExpressions.has(connection)) {
		return connection.query<T[]>(query.replace('EXPRESSION, ', ''))
	}
	try {
		return await connection.query<T[]>(query)
	}
	catch (error) {
		if ((error as { code?: string }).code !== 'ER_BAD_FIELD_ERROR') {
			throw error
		}
		if (!(error as Error).message.includes('EXPRESSION')) {
			throw error
		}
		unsupportedExpressions.add(connection)
		return connection.query<T[]>(query.replace('EXPRESSION, ', ''))
	}
}

export function jsonType(name: string)
{
	return (name === 'json')
		? new Type('json')
		: undefined
}

export function normalizeJsonIndexes(table: Table)
{
	const quote = String.fromCharCode(96)
	for (const index of table.indexes) {
		for (const key of index.keys) {
			if (!key.json) continue
			key.expression = jsonExpression(
				quote + key.columnName.replaceAll(quote, quote + quote) + quote,
				key.json.path,
				key.json.type,
				key.json.array
			)
		}
	}
}

export function readJsonExpression(expression?: string | null)
{
	return expression
		?.replaceAll("\\'", "'")
		.replace(/_utf8mb4(?=')/gi, '')
		.replace(/ charset utf8mb4(?=\))/gi, '')
}
