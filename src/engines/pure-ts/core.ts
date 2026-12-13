export const runOperation = async (operation: string, params: Record<string, unknown>, input: string): Promise<string> => {
  if (operation === 'unit') {
    const value = Number(input.trim())
    if (!Number.isFinite(value)) throw new Error('Enter a numeric value.')
    const group = String(params.group)
    const from = String(params.from)
    const to = String(params.to)
    if (group === 'temperature') {
      const c = from === 'c' ? value : from === 'f' ? (value - 32) * 5 / 9 : from === 'k' ? value - 273.15 : from === 'r' ? (value - 491.67) * 5 / 9 : value * 1.25
      const out = to === 'c' ? c : to === 'f' ? c * 9 / 5 + 32 : to === 'k' ? c + 273.15 : to === 'r' ? (c + 273.15) * 9 / 5 : c * 0.8
      return `${Number(out.toFixed(6))} ${to.toUpperCase()}`
    }
    const out = value * Number(params.factor || 1)
    return `${Number(out.toPrecision(12))} ${to.toUpperCase()}`
  }
  throw new Error(`Unknown pure-TS operation: ${operation}`)
}
