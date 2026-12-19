import assert            from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test }          from 'node:test'

const require = createRequire(import.meta.url)
const { ToColumn } = require('../cjs/to-column.js')

test('generated empty TEXT defaults match model defaults', () => {
	const reader = new ToColumn({})
	const row = {
		COLUMN_NAME: 'description', COLUMN_TYPE: 'mediumtext', IS_NULLABLE: 'NO',
		EXTRA: 'DEFAULT_GENERATED', COLUMN_DEFAULT: "_utf8mb4\\'\\'"
	}
	assert.equal(reader.rowToColumn(row).default, '')
	assert.equal(reader.rowToColumn({ ...row, COLUMN_DEFAULT: "_utf8mb4''" }).default, '')
	assert.equal(reader.rowToColumn({ ...row, EXTRA: '' }).default, row.COLUMN_DEFAULT)
	assert.equal(reader.rowToColumn({ ...row, COLUMN_DEFAULT: 'uuid()' }).default, 'uuid()')
	assert.equal(reader.rowToColumn({ ...row, COLUMN_DEFAULT: null, IS_NULLABLE: 'YES' }).default, null)
})
