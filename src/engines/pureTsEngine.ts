import type { ToolDefinition } from '../registry/types'

export const runPureTsTool = async (tool: ToolDefinition, values: Record<string, unknown>, input: string): Promise<string> => {
  const module = tool.category === 'data' || tool.category === 'utilities'
    ? await import('./pure-ts/utilities')
    : await import('./pure-ts/utilities')
  return module.runOperation(tool.operation, { ...(tool.presetParams || {}), ...values }, input)
}
