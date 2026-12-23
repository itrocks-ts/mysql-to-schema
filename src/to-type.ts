import { Type }     from '@itrocks/schema'
import { jsonType } from './json'

export class ToType
{

	convert(mysqlType: string): Type
	{
		const rawType = mysqlType.substring(0, Math.min((mysqlType + '(').indexOf('('), (mysqlType + ' ').indexOf(' ')))
		const json    = jsonType(rawType)
		if (json) return json
		switch (rawType) {
			case 'binary': case 'blob': case 'longblob': case 'mediumblob': case 'tinyblob': case 'varbinary':
				return new Type('blob', {
					length:         this.length(rawType, mysqlType),
					variableLength: rawType.startsWith('var')
				})
			case 'bit':
				return new Type('bit')
			case 'boolean':
				return new Type('boolean')
			case 'date':
				return new Type('date', { length: 10 })
			case 'datetime':
				return new Type('datetime', { length: 19 })
			case 'decimal': case 'double': case 'float': case 'numeric': case 'real':
				return new Type((rawType === 'decimal') ? 'decimal' : 'float', {
					length:    this.length(rawType, mysqlType),
					precision: this.precision(rawType, mysqlType),
					signed:    !mysqlType.includes('unsigned'),
					zeroFill:  mysqlType.includes('zerofill')
				})
			case 'bigint': case 'int': case 'integer': case 'mediumint': case 'smallint': case 'tinyint':
				return new Type('integer', {
					length:   this.length(rawType, mysqlType),
					maxValue: this.lengthMaxValue(mysqlType, !mysqlType.includes('unsigned')),
					signed:   !mysqlType.includes('unsigned'),
					zeroFill: mysqlType.includes('zerofill')
				})
			case 'enum': case 'set':
				return new Type(rawType, {
					values: this.values(mysqlType)
				})
			case 'time':
				return new Type('time')
			case 'timestamp':
				return new Type('timestamp')
			case 'year':
				return new Type('year')
		}
		// char, longtext, mediumtext, text, tinytext, varchar
		return new Type('string', {
			length:         this.length(rawType, mysqlType),
			variableLength: rawType.startsWith('var')
		})
	}

	defaultLength(rawType: string): number | undefined
	{
		switch (rawType) {
			case 'bigint':
				return 20
			case 'binary': case 'char': case 'tinyblob': case 'tinytext':
				return 255
			case 'bit':
				return 64
			case 'blob': case 'text': case 'varbinary': case 'varchar':
				return 65_535
			case 'date':
				return 10
			case 'datetime':
				return 19 // missing fractional seconds
			case 'decimal': case 'numeric':
				return 65
			case 'double': case 'float':
				return 53
			case 'enum': case 'set':
				return 1_048_575
			case 'int': case 'integer':
				return 10
			case 'longblob': case 'longtext':
				return 4_294_967_295
			case 'mediumblob': case 'mediumtext':
				return 16_777_215
			case 'mediumint':
				return 8
			case 'smallint':
				return 5
			case 'time':
				return 8 // missing fractional seconds
			case 'tinyint':
				return 3
			case 'year':
				return 4
		}
	}

	defaultPrecision(rawType: string): number | undefined
	{
		switch (rawType) {
			case 'decimal': case 'numeric':
				return 30
			case 'double': case 'float': case 'real':
				return 53
		}
	}

	length(rawType: string, mysqlType: string): number | undefined
	{
		const position = mysqlType.indexOf('(') + 1
		return position
			? +mysqlType.substring(
				position,
				Math.min(mysqlType.indexOf(')', position), (mysqlType + ',').indexOf(',', position))
			)
			: this.defaultLength(rawType)
	}

	lengthMaxValue(mysqlType: string, signed: boolean): bigint | number | undefined
	{
		switch (mysqlType) {
			case 'tinyint':             return signed ? 127              : 255
			case 'smallint':            return signed ? 32_767           : 65_535
			case 'mediumint':           return signed ? 8_388_607        : 16_777_215
			case 'int': case 'integer': return signed ? 2_147_483_647    : 4_294_967_295
			case 'bigint':              return signed ? (2n ** 63n - 1n) : (2n ** 64n - 1n)
		}
		return undefined
	}

	normalize(type: Type)
	{
		switch (type.name) {
			case 'bit':
				type.length = 64
				break
			case 'blob':
				if (type.variableLength && (type.length !== undefined)) {
					if (type.length <= 65_535) break
					type.variableLength = false
				}
			// noinspection FallThroughInSwitchStatementJS blob continues here
			case 'string':
				if (type.length === undefined)     Object.assign(type, { length: 255, variableLength: true })
				else if (type.length > 16_777_215) type.length = 4_294_967_295
				else if (type.length > 65_535)     type.length = 16_777_215
				else if (type.length > 255)        type.length = 65_535
				else if (type.length > 3)          Object.assign(type, { length: 255, variableLength: true })
				break
			case 'boolean':
				type.length = 1
				break
			case 'date':
				type.length = 10
				break
			case 'datetime':
				type.length = 19 // missing fractional seconds
				break
			case 'float':
				type.length = 53
				break
			case 'integer':
				if (type.length === undefined) {
					type.length = (type.maxValue === undefined) ? 20 : type.maxValue.toString().length
				}
				if      (type.length > 10) type.length = 20
				else if (type.length > 8)  type.length = 10
				else if (type.length > 5)  type.length = 8
				else if (type.length > 3)  type.length = 5
				else                       type.length = 3
				break
			case 'enum': case 'set':
				type.length = 1_048_575
				break
			case 'time':
				type.length = 8 // missing fractional seconds
				break
			case 'year':
				type.length = 4
				break
		}
	}

	precision(rawType: string, mysqlType: string): number | undefined
	{
		const position = mysqlType.indexOf(',', mysqlType.indexOf('(')) + 1
		return position
			? +mysqlType.substring(
				position,
				mysqlType.indexOf(')', position)
			)
			: this.defaultPrecision(rawType)
	}

	values(mysqlType: string): string[]
	{
		const values = new Array<string>()
		let   start  = mysqlType.indexOf("'", mysqlType.indexOf('(') + 1)
		while (start > -1) {
			start ++
			let end = mysqlType.indexOf("'", start)
			while (mysqlType[end + 1] === "'") {
				end = mysqlType.indexOf("'", end + 2)
			}
			values.push(mysqlType.slice(start, end).replaceAll("''", "'"))
			start = mysqlType.indexOf("'", end + 1)
		}
		return values
	}

}
