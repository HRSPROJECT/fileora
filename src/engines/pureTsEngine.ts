import type { ToolDefinition } from '../registry/types'

export const runPureTsTool = async (tool: ToolDefinition, values: Record<string, unknown>, input: string): Promise<string> => {
  const loaders: Record<string, () => Promise<typeof import('./pure-ts/utilities')>> = {
    dev: () => import('./pure-ts/dev'), data: () => import('./pure-ts/data'), text: () => import('./pure-ts/text'),
    security: () => import('./pure-ts/security'), design: () => import('./pure-ts/design'), utilities: () => import('./pure-ts/utilities'),
  }
  const module = await (loaders[tool.category] || loaders.utilities)()
  return module.runOperation(tool.operation, { ...(tool.presetParams || {}), ...values }, input)
}
