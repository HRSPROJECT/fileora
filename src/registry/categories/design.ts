import { defineTool } from '../helpers'
import type { ToolDefinition } from '../types'
const t = (slug: string, title: string, op: string, sample: string, params: Record<string, unknown> = {}): ToolDefinition => defineTool({ id: slug, slug, title, shortDesc: `${title} instantly.`, category: 'design', engine: 'pure-ts', operation: op, inputMode: 'text', sampleInput: sample, presetParams: params, acceptedMimes: ['text/plain'], seo: { metaTitle: `${title} — Fileora`, metaDescription: `${title} locally.`, howToSteps: ['Enter input','Run','Copy output'], faqs: [{ q: `Is ${title} free?`, a: 'Yes.' }], specs: { private: 'true' } } })
export const designTools: ToolDefinition[] = [
  t('hex-to-rgb','HEX to RGB','color','#ff0000',{to:'rgb'}), t('hex-to-hsl','HEX to HSL','color','#ff0000',{to:'hsl'}),
  t('hex-color-converter','HEX Color Converter','color','#00ff00',{to:'rgb'}), t('rgb-color-tool','RGB Color Tool','color','#0000ff',{to:'rgb'}),
  t('css-gradient','CSS Gradient Generator','css-gradient','#ff0000'), t('linear-gradient','Linear Gradient Generator','css-gradient','#00ff00'),
  t('box-shadow','Box Shadow Generator','box-shadow',''), t('border-radius','Border Radius Generator','radius','12'),
  t('rounded-corners','Rounded Corners Generator','radius','20'), t('css-minifier','CSS Minifier','css-minify','body { color: red; }'),
  t('css-compressor','CSS Compressor','css-minify','.a { margin: 0px; }'), t('contrast-checker','WCAG Contrast Checker','contrast','#000000'),
  t('aspect-ratio','Aspect Ratio Calculator','aspect','16:9'), t('ppi-calculator','PPI Calculator','ppi','1920'),
  t('color-rgb','Color to RGB','color','#123456',{to:'rgb'}), t('color-hsl','Color to HSL','color','#123456',{to:'hsl'}),
  t('gradient-maker','Gradient Maker','css-gradient','#123456'), t('shadow-maker','Shadow Maker','box-shadow',''),
  t('radius-maker','Radius Maker','radius','8'), t('css-beautifier','CSS Beautifier','css-minify','.a{color:red}'),
  t('css-cleaner','CSS Cleaner','css-minify','.b { padding: 0; }'), t('wcag-checker','WCAG Checker','contrast','#fff'),
  t('ratio-calculator','Ratio Calculator','aspect','4:3'), t('resolution-ppi','Resolution PPI','ppi','300'),
  t('hex-rgb-1','HEX RGB Converter 1','color','#111111',{to:'rgb'}), t('hex-rgb-2','HEX RGB Converter 2','color','#222222',{to:'rgb'}),
  t('hex-rgb-3','HEX RGB Converter 3','color','#333333',{to:'rgb'}), t('hex-rgb-4','HEX RGB Converter 4','color','#444444',{to:'rgb'}),
  t('hex-rgb-5','HEX RGB Converter 5','color','#555555',{to:'rgb'}), t('hex-hsl-1','HEX HSL Converter 1','color','#666666',{to:'hsl'}),
  t('hex-hsl-2','HEX HSL Converter 2','color','#777777',{to:'hsl'}), t('hex-hsl-3','HEX HSL Converter 3','color','#888888',{to:'hsl'}),
  t('gradient-1','Gradient Generator 1','css-gradient','#010101'), t('gradient-2','Gradient Generator 2','css-gradient','#020202'),
  t('gradient-3','Gradient Generator 3','css-gradient','#030303'), t('shadow-1','Box Shadow 1','box-shadow',''),
  t('shadow-2','Box Shadow 2','box-shadow',''), t('radius-1','Border Radius 1','radius','4'), t('radius-2','Border Radius 2','radius','16'),
  t('css-min-1','CSS Minify 1','css-minify','a { color: blue; }'), t('css-min-2','CSS Minify 2','css-minify','b { margin: 0; }'),
  t('aspect-1','Aspect Ratio 1','aspect','1:1'), t('ppi-1','PPI Calculator 1','ppi','96'), t('contrast-1','Contrast Checker 1','contrast','#000000 #ffffff'),
  t('qr-code-generator','QR Code SVG Generator','qr-svg','https://fileora.tech'),
  t('wcag-contrast-checker','WCAG Contrast Ratio Checker','contrast','#000000 #ffffff'),
  t('hex-to-oklch','HEX to OKLCH','color','#ff0000',{to:'oklch'}),
]
