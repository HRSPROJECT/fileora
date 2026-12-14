import type { ControlField } from '../types'
import { legacyAdapter, workerTool } from '../helpers'

const imageMimes = ['image/']
const quality: ControlField[] = [{ type: 'range', id: 'quality', label: 'Quality', min: 10, max: 95, defaultValue: 80 }]
const compressControls: ControlField[] = [
  ...quality,
  { type: 'select', id: 'format', label: 'Output format', defaultValue: 'webp', options: [{ label: 'WebP · smaller', value: 'webp' }, { label: 'JPG', value: 'jpg' }, { label: 'PNG · lossless', value: 'png' }] },
]
const maxWidth: ControlField[] = [{ type: 'number', id: 'maxWidth', label: 'Max width', min: 1, defaultValue: 1920, unit: 'px' }]
const cropControls: ControlField[] = [
  { type: 'number', id: 'width', label: 'Crop width', min: 1, defaultValue: 800, unit: 'px' },
  { type: 'number', id: 'height', label: 'Crop height', min: 1, defaultValue: 800, unit: 'px' },
]
const format: ControlField[] = [{ type: 'select', id: 'format', label: 'Output format', defaultValue: 'webp', options: [
  { label: 'WebP', value: 'webp' }, { label: 'JPG', value: 'jpg' }, { label: 'PNG', value: 'png' }, { label: 'AVIF', value: 'avif' },
] }]

export const imageTools = [
  workerTool('compress', 'Image Compressor', 'image', 'image-worker', 'compress', imageMimes, compressControls, ['resize', 'convert', 'image-to-pdf']),
  workerTool('resize', 'Image Resizer', 'image', 'image-worker', 'resize', imageMimes, maxWidth, ['compress', 'convert', 'passport-photo']),
  workerTool('convert', 'Image Converter', 'image', 'image-worker', 'convert', imageMimes, format, ['compress', 'resize', 'image-to-pdf']),
  legacyAdapter('heic-to-jpg', 'HEIC to JPG', 'image', '/heic-to-jpg', ['image/heic', 'image/heif'], ['compress', 'convert']),
  legacyAdapter('jpg-to-pdf', 'JPG to PDF', 'image', '/jpg-to-pdf', ['image/jpeg'], ['image-to-pdf', 'compress']),
  legacyAdapter('png-to-pdf', 'PNG to PDF', 'image', '/png-to-pdf', ['image/png'], ['image-to-pdf', 'compress']),
  legacyAdapter('image-to-pdf', 'Image to PDF', 'image', '/image-to-pdf', imageMimes, ['compress', 'merge-pdf']),
  legacyAdapter('passport-photo', 'Passport Photo', 'image', '/passport-photo', imageMimes, ['resize', 'compress']),
]


const formats = ['jpg','png','webp','avif','bmp','ico']
const formatTools = formats.flatMap((from) => formats.filter((to) => to !== from).map((to) => workerTool(`image-${from}-to-${to}`, `Convert ${from.toUpperCase()} to ${to.toUpperCase()}`, 'image', 'image-worker', 'convert', ['image/'], [], ['compress','resize'], { format: to, from })))
const social = [
  ['instagram-post','Instagram Post Resizer',1080,1080], ['instagram-story','Instagram Story Resizer',1080,1920],
  ['instagram-reel','Instagram Reel Cover Resizer',1080,1920], ['youtube-thumbnail','YouTube Thumbnail Resizer',1280,720],
  ['youtube-banner','YouTube Banner Resizer',2560,1440], ['linkedin-banner','LinkedIn Banner Resizer',1584,396],
  ['linkedin-post','LinkedIn Post Resizer',1200,627], ['twitter-header','Twitter/X Header Resizer',1500,500],
  ['facebook-cover','Facebook Cover Resizer',820,312], ['pinterest-pin','Pinterest Pin Resizer',1000,1500],
  ['tiktok-cover','TikTok Cover Resizer',1080,1920], ['app-icon','App Icon Generator',1024,1024],
  ['favicon-16','Favicon 16px',16,16], ['favicon-32','Favicon 32px',32,32], ['favicon-48','Favicon 48px',48,48],
  ['favicon-180','Favicon 180px',180,180], ['favicon-512','Favicon 512px',512,512],
  ['whatsapp-dp','WhatsApp Profile Photo Resizer',500,500], ['telegram-dp','Telegram Profile Photo Resizer',512,512],
  ['discord-avatar','Discord Avatar Resizer',128,128], ['github-avatar','GitHub Avatar Resizer',460,460],
  ['zoom-background','Zoom Background Resizer',1920,1080], ['teams-background','Teams Background Resizer',1920,1080],
  ['shopify-product','Shopify Product Image Resizer',2048,2048], ['etsy-listing','Etsy Listing Image Resizer',2000,2000],
] as const
const resizeTools = social.map(([slug,title,width,height]) => workerTool(slug, title, 'image', 'image-worker', 'resize', ['image/'], [], ['compress','convert'], { width, height, fit: 'contain' }))
const edits = [
  ['bulk-image-compressor','Bulk Image Compressor','compress',{}], ['crop-image','Crop Image','crop',{width:800,height:800}],
  ['rotate-90','Rotate Image 90°','transform',{rotate:90}], ['rotate-180','Rotate Image 180°','transform',{rotate:180}],
  ['rotate-270','Rotate Image 270°','transform',{rotate:270}], ['flip-horizontal','Flip Image Horizontal','transform',{flipH:true}],
  ['flip-vertical','Flip Image Vertical','transform',{flipV:true}], ['grayscale-image','Grayscale Image','filter',{grayscale:true}],
  ['sepia-image','Sepia Image','filter',{sepia:true}], ['invert-image','Invert Image Colors','filter',{invert:true}],
  ['blur-image','Blur Image','filter',{blur:4}], ['sharpen-image','Sharpen Image','filter',{sharpen:true}],
  ['brightness-contrast','Brightness/Contrast Adjuster','filter',{brightness:1.1,contrast:1.1}], ['strip-exif','Strip EXIF Metadata','strip-exif',{}],
  ['image-metadata','Image Metadata Viewer','inspect-metadata',{}], ['rotate-image','Rotate Image','transform',{rotate:90}],
  ['flip-image','Flip Image','transform',{flipH:true}], ['image-filter','Image Filter','filter',{grayscale:true}],
  ['image-compress-bulk','Bulk Compress Images','compress',{}], ['image-inspector','Image Dimensions Viewer','inspect-metadata',{}],
] as const
const editTools = edits.map(([slug,title,operation,params]) => workerTool(slug, title, 'image', 'image-worker', operation, ['image/'], operation === 'crop' ? cropControls : [], ['compress'], params))
imageTools.push(...formatTools, ...resizeTools, ...editTools)
