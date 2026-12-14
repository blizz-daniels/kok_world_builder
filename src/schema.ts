import Ajv from 'ajv'
import schema from '../blueprint.schema.json' with { type: 'json' }
import type { Blueprint } from './blueprint.ts'

const check = new Ajv({ strict: false, allErrors: true }).compile<Blueprint>(
  schema,
)
export function parseSchema(value: unknown): Blueprint {
  if (!check(value)) {
    const details = check.errors
      ?.map((error) => error.instancePath + ' ' + error.message)
      .join('; ')
    throw Error('Invalid KoK blueprint: ' + details)
  }
  return value
}
