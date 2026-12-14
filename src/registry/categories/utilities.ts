import { defineTool } from '../helpers'
import type { ControlField, ToolDefinition } from '../types'

type Unit = { id: string; label: string; factor: number }
const groups: { id: string; label: string; units: Unit[]; temp?: boolean }[] = [
  { id: 'length', label: 'Length', units: [
    { id: 'mm', label: 'Millimeter', factor: 0.001 }, { id: 'cm', label: 'Centimeter', factor: 0.01 },
    { id: 'm', label: 'Meter', factor: 1 }, { id: 'km', label: 'Kilometer', factor: 1000 },
    { id: 'in', label: 'Inch', factor: 0.0254 }, { id: 'ft', label: 'Foot', factor: 0.3048 },
    { id: 'yd', label: 'Yard', factor: 0.9144 }, { id: 'mi', label: 'Mile', factor: 1609.344 },
    { id: 'nmi', label: 'Nautical mile', factor: 1852 }, { id: 'ly', label: 'Light year', factor: 9.4607e15 },
  ]},
  { id: 'weight', label: 'Weight', units: [
    { id: 'mg', label: 'Milligram', factor: 0.000001 }, { id: 'g', label: 'Gram', factor: 0.001 },
    { id: 'kg', label: 'Kilogram', factor: 1 }, { id: 't', label: 'Metric ton', factor: 1000 },
    { id: 'oz', label: 'Ounce', factor: 0.0283495 }, { id: 'lb', label: 'Pound', factor: 0.453592 },
    { id: 'st', label: 'Stone', factor: 6.35029 }, { id: 'ct', label: 'Carat', factor: 0.0002 },
  ]},
  { id: 'data', label: 'Data storage', units: [
    { id: 'b', label: 'Byte', factor: 1 }, { id: 'kb', label: 'Kilobyte', factor: 1000 },
    { id: 'kib', label: 'Kibibyte', factor: 1024 }, { id: 'mb', label: 'Megabyte', factor: 1e6 },
    { id: 'mib', label: 'Mebibyte', factor: 1048576 }, { id: 'gb', label: 'Gigabyte', factor: 1e9 },
    { id: 'gib', label: 'Gibibyte', factor: 1073741824 }, { id: 'tb', label: 'Terabyte', factor: 1e12 },
  ]},
  { id: 'speed', label: 'Speed', units: [
    { id: 'mps', label: 'Meter/second', factor: 1 }, { id: 'kph', label: 'Kilometer/hour', factor: 0.277778 },
    { id: 'mph', label: 'Mile/hour', factor: 0.44704 }, { id: 'knot', label: 'Knot', factor: 0.514444 },
    { id: 'fps', label: 'Foot/second', factor: 0.3048 }, { id: 'mach', label: 'Mach', factor: 343 },
  ]},
  { id: 'area', label: 'Area', units: [
    { id: 'mm2', label: 'Square millimeter', factor: 0.000001 }, { id: 'cm2', label: 'Square centimeter', factor: 0.0001 },
    { id: 'm2', label: 'Square meter', factor: 1 }, { id: 'km2', label: 'Square kilometer', factor: 1e6 },
    { id: 'in2', label: 'Square inch', factor: 0.00064516 }, { id: 'ft2', label: 'Square foot', factor: 0.092903 },
    { id: 'yd2', label: 'Square yard', factor: 0.836127 }, { id: 'acre', label: 'Acre', factor: 4046.86 },
  ]},
  { id: 'time', label: 'Time', units: [
    { id: 'ms', label: 'Millisecond', factor: 0.001 }, { id: 's', label: 'Second', factor: 1 },
    { id: 'min', label: 'Minute', factor: 60 }, { id: 'h', label: 'Hour', factor: 3600 },
    { id: 'day', label: 'Day', factor: 86400 }, { id: 'week', label: 'Week', factor: 604800 },
  ]},
  { id: 'temperature', label: 'Temperature', temp: true, units: [
    { id: 'c', label: 'Celsius' , factor: 1 }, { id: 'f', label: 'Fahrenheit', factor: 1 },
    { id: 'k', label: 'Kelvin', factor: 1 }, { id: 'r', label: 'Rankine', factor: 1 },
    { id: 're', label: 'Réaumur', factor: 1 },
  ]},
]

const convertTool = (group: typeof groups[number], from: Unit, to: Unit): ToolDefinition => {
  const slug = `unit-${group.id}-${from.id}-to-${to.id}`
  return defineTool({
    id: slug,
    slug,
    title: `${from.label} to ${to.label} Converter`,
    shortDesc: `Convert ${from.label} to ${to.label} instantly.`,
    category: group.id === 'data' ? 'data' : 'utilities',
    engine: 'pure-ts',
    operation: 'unit',
    inputMode: 'text',
    sampleInput: group.temp ? (from.id === 'c' ? '0' : from.id === 'f' ? '32' : '273.15') : '1',
    presetParams: { group: group.id, from: from.id, to: to.id, factor: from.factor / to.factor },
    hideFromDrawer: true,
    controlsSchema: [],
    acceptedMimes: ['text/plain'],
    relatedSlugs: [],
    seo: {
      metaTitle: `${from.label} to ${to.label} Converter — Fileora`,
      metaDescription: `Convert ${from.label} to ${to.label} instantly in your browser.`,
      howToSteps: ['Enter a value', 'Choose the units', 'Copy the result'],
      faqs: [{ q: `How many ${to.label} in one ${from.label}?`, a: `${from.factor / to.factor} ${to.id}.` }],
      specs: { group: group.label, from: from.id, to: to.id },
    },
  })
}

export const utilityTools: ToolDefinition[] = groups.flatMap((group) =>
  group.temp
    ? group.units.flatMap((from) => group.units.filter((to) => to.id !== from.id).map((to) => convertTool(group, from, to)))
    : group.units.flatMap((from) => group.units.filter((to) => to.id !== from.id).map((to) => convertTool(group, from, to)))
)


const flagship = (id: string, title: string, operation: string, presetParams: Record<string, unknown>, sampleInput = '1', controlsSchema: ControlField[] = []): ToolDefinition => defineTool({
  id, slug: id, title,
  shortDesc: operation === 'unit' ? `${title} with editable units and live results.` : operation === 'age' ? 'Calculate your age and see how many days remain until your next birthday.' : operation === 'percent' ? 'Calculate a percentage of any value.' : operation === 'aspect' ? 'Calculate and compare width-to-height ratios.' : operation === 'timestamp' ? 'Convert a Unix timestamp into a UTC date and time.' : operation === 'bitrate' ? 'Convert megabits per second into megabytes per second.' : `${title} with a result based on your inputs.`,
  category: id === 'data-storage-converter' ? 'data' : 'utilities',
  engine: 'pure-ts', operation, inputMode: 'text', ...(operation === 'unit' ? { uiVariant: 'unit-converter' as const } : operation === 'age' ? { uiVariant: 'date-input' as const } : ['percent','aspect','timestamp','bitrate'].includes(operation) ? { uiVariant: 'number-input' as const } : {}), sampleInput, presetParams,
  controlsSchema, acceptedMimes: ['text/plain'], relatedSlugs: [],
  seo: { metaTitle: `${title} — Fileora`, metaDescription: operation === 'unit' ? `${title} with instant, editable unit conversions in your browser.` : `${title} calculates a result from your inputs in your browser.`, howToSteps: operation === 'unit' ? ['Enter a value', 'Choose the units', 'Copy the result'] : ['Enter your values', 'Review the calculated result', 'Copy the result'], faqs: [{ q: 'Is it instant?', a: 'Yes. Results update as you change the input.' }], specs: { processing: 'In your browser' } },
})
export const flagshipUtilityTools: ToolDefinition[] = [
  flagship('length-converter', 'Length & Distance Converter', 'unit', { group: 'length', from: 'm', to: 'cm', factor: 100 }),
  flagship('weight-converter', 'Weight & Mass Converter', 'unit', { group: 'weight', from: 'kg', to: 'g', factor: 1000 }),
  flagship('data-storage-converter', 'Data Storage Converter', 'unit', { group: 'data', from: 'mb', to: 'mib', factor: 1e6 / 1048576 }),
  flagship('temperature-converter', 'Temperature Converter', 'unit', { group: 'temperature', from: 'c', to: 'f' }, '0'),
  flagship('speed-converter', 'Speed Converter', 'unit', { group: 'speed', from: 'mps', to: 'kph', factor: 3.6 }),
  flagship('time-converter', 'Time & Duration Converter', 'unit', { group: 'time', from: 'min', to: 's', factor: 60 }),
  flagship('area-converter', 'Area Converter', 'unit', { group: 'area', from: 'm2', to: 'ft2', factor: 1 / 0.092903 }),
  flagship('percentage-calculator', 'Percentage Calculator', 'percent', {}, '20 80'),
  flagship('aspect-ratio-calculator', 'Aspect Ratio & Screen Resolution Calculator', 'aspect', {}, '16:9'),
  flagship('unix-timestamp-converter', 'Unix Timestamp & Timezone Converter', 'timestamp', {}, '1700000000'),
  flagship('age-calculator', 'Age Calculator', 'age', {}, '2000-01-01'),
  flagship('bitrate-calculator', 'Bitrate & Bandwidth Calculator', 'bitrate', {}, '100'),
]
utilityTools.push(...flagshipUtilityTools)
