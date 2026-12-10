import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer';
import express from 'express';
import { bundledArticles } from '../src/content/articles/bundled.js';
import { filterPublished } from '../src/lib/publish.mjs';
import { getAllTags, slugifyTag } from '../src/lib/articleHelpers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 54321;
const DIST_DIR = path.join(__dirname, '../dist');
const PAGES_DIR = path.join(__dirname, '../src/pages');
const COMPONENTS_DIR = path.join(__dirname, '../src/components');

const routeFileMap = {
  '/': 'Home.jsx',
  '/compress': 'Compress.jsx',
  '/resize': 'Resize.jsx',
  '/convert': 'Convert.jsx',
  '/image-to-pdf': 'ImageToPdf.jsx',
  '/png-to-pdf': 'PngToPdf.jsx',
  '/merge-pdf': 'MergePdf.jsx',
  '/compress-pdf': 'CompressPdf.jsx',
  '/split-pdf': 'SplitPdf.jsx',
  '/unlock-pdf': 'UnlockPdf.jsx',
  '/resize-pdf': 'ResizePdf.jsx',
  '/crop-pdf': 'CropPdf.jsx',
  '/pdf-to-jpg': 'PdfToJpg.jsx',
  '/heic-to-jpg': 'HeicToJpg.jsx',
  '/jpg-to-pdf': 'JpgToPdf.jsx',
  '/rotate-pdf': 'RotatePdf.jsx',
  '/watermark-pdf': 'WatermarkPdf.jsx',
  '/number-pdf': 'NumberPdf.jsx',
  '/passport-photo': 'PassportPhoto.jsx',
  '/protect-pdf': 'ProtectPdf.jsx',
  '/sign-pdf': 'SignPdf.jsx',
  '/pdf-to-word': 'PdfToWord.jsx',
  '/word-to-pdf': 'WordToPdf.jsx',
  '/scanner': 'Scanner.jsx',
  '/share': 'Share.jsx',
  '/mov-to-mp4': 'MovToMp4.jsx',
  '/compress-video': 'CompressVideo.jsx',
  '/mp4-to-mp3': 'Mp4ToMp3.jsx',
  '/trim-video': 'TrimVideo.jsx',
  '/merge-video': 'MergeVideo.jsx',
  '/mov-to-mp3': 'MovToMp3.jsx',
  '/repeat-video': 'RepeatVideo.jsx',
  '/alternative/ilovepdf': 'IlovepdfAlternative.jsx',
  '/alternative/smallpdf': 'SmallpdfAlternative.jsx',
  '/alternative/camscanner': 'CamscannerAlternative.jsx',
  '/blog': 'Blog.jsx',
  '/privacy': 'Privacy.jsx',
  '/terms': 'Terms.jsx',
  '/404': 'NotFound.jsx'
};

const publishedArticles = filterPublished(bundledArticles);
for (const article of publishedArticles) {
  routeFileMap[`/blog/${article.slug}`] = 'BlogArticle.jsx';
}
for (const tag of getAllTags(publishedArticles)) {
  routeFileMap[`/blog/tag/${slugifyTag(tag)}`] = 'BlogTag.jsx';
}

const routes = Object.keys(routeFileMap);

function extractHeadTags(jsxContent) {
  const helmetMatch = jsxContent.match(/<Helmet>([\s\S]*?)<\/Helmet>/);
  if (!helmetMatch) return '';

  const inner = helmetMatch[1];
  const tags = [];

  // Title
  const titleM = inner.match(/<title>(.*?)<\/title>/s);
  if (titleM) {
    tags.push(`<title>${titleM[1].trim()}</title>`);
  }

  // Meta tags
  const metaRegex = /<meta\s+([^>]+?)\/>/gi;
  let match;
  while ((match = metaRegex.exec(inner)) !== null) {
    tags.push(`<meta ${match[1].trim()} />`);
  }

  // Canonical link
  const linkRegex = /<link\s+([^>]+?)\/>/gi;
  while ((match = linkRegex.exec(inner)) !== null) {
    tags.push(`<link ${match[1].trim()} />`);
  }

  // JSON-LD scripts
  if (jsxContent.includes('application/ld+json')) {
    const schemaMatches = jsxContent.matchAll(/const\s+(appSchema|faqSchema)\s*=\s*(\{[\s\S]*?\n\s*\})/g);
    for (const sm of schemaMatches) {
      try {
        const schemaObj = Function(`"use strict"; return (${sm[2]});`)();
        tags.push(`<script type="application/ld+json">${JSON.stringify(schemaObj)}</script>`);
      } catch {
        // Fallback
      }
    }
  }

  // Style tags
  const styleRegex = /<style>([\s\S]*?)<\/style>/gi;
  while ((match = styleRegex.exec(inner)) !== null) {
    tags.push(`<style>${match[1].trim()}</style>`);
  }

  return tags.join('\n    ');
}

function extractHeadingsOutline(jsxContent, route) {
  let combinedJsx = jsxContent;
  if (route === '/') {
    const heroPath = path.join(COMPONENTS_DIR, 'home/HeroSection.jsx');
    if (fs.existsSync(heroPath)) {
      combinedJsx = fs.readFileSync(heroPath, 'utf8') + '\n' + jsxContent;
    }
  }

  const headingMatches = combinedJsx.matchAll(/<(h[1-3])[^>]*>([\s\S]*?)<\/\1>/gi);
  const headings = [];
  for (const m of headingMatches) {
    const tag = m[1];
    const text = m[2].replace(/<[^>]*>/g, '').replace(/\{[^}]*\}/g, '').trim();
    if (text) {
      headings.push(`<${tag}>${text}</${tag}>`);
    }
  }
  return headings.join('\n        ');
}

function staticPrerender() {
  console.log('Running static meta & SEO pre-render generation...');
  const templateHtml = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');

  for (const route of routes) {
    const pageFile = routeFileMap[route];
    const pagePath = path.join(PAGES_DIR, pageFile);
    let pageJsx = '';
    if (fs.existsSync(pagePath)) {
      pageJsx = fs.readFileSync(pagePath, 'utf8');
    }

    const routeHeadTags = pageJsx ? extractHeadTags(pageJsx) : '';
    const headingsOutline = pageJsx ? extractHeadingsOutline(pageJsx, route) : '';

    let html = templateHtml;

    if (routeHeadTags) {
      // Strip default tags
      html = html.replace(/<title>[\s\S]*?<\/title>/gi, '');
      html = html.replace(/<meta\s+name=["']description["'][\s\S]*?\/>/gi, '');
      html = html.replace(/<link\s+rel=["']canonical["'][\s\S]*?\/>/gi, '');
      html = html.replace(/<meta\s+property=["']og:[\s\S]*?\/>/gi, '');
      html = html.replace(/<meta\s+name=["']twitter:[\s\S]*?\/>/gi, '');

      // Inject route-specific tags
      html = html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    ${routeHeadTags}`
      );
    }

    // Inject semantic outline into #root without inline styles
    if (headingsOutline) {
      const crawlableContent = `\n      <div class="sr-only" aria-hidden="true">\n        ${headingsOutline}\n      </div>\n    `;
      html = html.replace('<div id="root"></div>', `<div id="root">${crawlableContent}</div>`);
    }

    // Determine output target path in dist
    let outputPath;
    if (route === '/') {
      outputPath = path.join(DIST_DIR, 'index.html');
    } else {
      const parentDir = path.dirname(path.join(DIST_DIR, route));
      if (!fs.existsSync(parentDir)) {
        fs.mkdirSync(parentDir, { recursive: true });
      }
      outputPath = path.join(DIST_DIR, `${route}.html`);
    }

    fs.writeFileSync(outputPath, html, 'utf8');
    console.log(`✅ Successfully generated prerendered HTML for ${route} -> ${outputPath}`);
  }
}

async function prerenderWithPuppeteer() {
  console.log('Starting pre-rendering server and browser...');

  const TEMPLATE_PATH = path.join(DIST_DIR, 'index-template.html');
  fs.copyFileSync(path.join(DIST_DIR, 'index.html'), TEMPLATE_PATH);

  const app = express();
  app.use(express.static(DIST_DIR));
  
  app.use((req, res) => {
    res.sendFile(TEMPLATE_PATH);
  });

  return new Promise((resolve, reject) => {
    const server = app.listen(PORT, async () => {
      console.log(`Local server started at http://localhost:${PORT}`);

      try {
        const browser = await puppeteer.launch({
          headless: 'new',
          args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        const page = await browser.newPage();

        await page.evaluateOnNewDocument(() => {
          localStorage.setItem('fileora-theme', 'dark');
        });

        for (const route of routes) {
          console.log(`Prerendering route with browser: ${route}`);
          const url = `http://localhost:${PORT}${route}`;
          
          try {
            await page.goto(url, { waitUntil: 'networkidle0', timeout: 20000 });
            await page.waitForSelector('.loader-shell', { hidden: true, timeout: 10000 }).catch(() => {});
            await new Promise((r) => setTimeout(r, 800));

            const html = await page.content();

            let outputPath;
            if (route === '/') {
              outputPath = path.join(DIST_DIR, 'index.html');
            } else {
              const parentDir = path.dirname(path.join(DIST_DIR, route));
              if (!fs.existsSync(parentDir)) {
                fs.mkdirSync(parentDir, { recursive: true });
              }
              outputPath = path.join(DIST_DIR, `${route}.html`);
            }

            fs.writeFileSync(outputPath, html);
            console.log(`✅ Successfully saved browser prerendered HTML: ${outputPath}`);
          } catch (routeErr) {
            console.error(`❌ Failed route ${route}:`, routeErr);
          }
        }

        await browser.close();
        server.close();
        if (fs.existsSync(TEMPLATE_PATH)) {
          fs.unlinkSync(TEMPLATE_PATH);
        }
        resolve(true);
      } catch (browserErr) {
        server.close();
        if (fs.existsSync(TEMPLATE_PATH)) {
          fs.unlinkSync(TEMPLATE_PATH);
        }
        reject(browserErr);
      }
    });
  });
}

function generateServiceWorker() {
  console.log('Generating production Service Worker with dynamic pre-cache manifest...');
  
  const SW_TEMPLATE_PATH = path.join(__dirname, '../public/sw.js');
  const SW_DIST_PATH = path.join(DIST_DIR, 'sw.js');
  
  if (!fs.existsSync(SW_TEMPLATE_PATH)) {
    console.error('Service Worker template not found in public/sw.js!');
    return;
  }
  
  const getFilesRecursively = (dir) => {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach((file) => {
      const filePath = path.join(dir, file);
      const stat = fs.statSync(filePath);
      if (stat && stat.isDirectory()) {
        results = results.concat(getFilesRecursively(filePath));
      } else {
        results.push(filePath);
      }
    });
    return results;
  };
  
  const allFiles = getFilesRecursively(DIST_DIR);
  
  const assetsToCache = allFiles
    .map(file => {
      const relativePath = path.relative(DIST_DIR, file);
      return '/' + relativePath.replace(/\\/g, '/');
    })
    .filter(url => {
      const excludePatterns = [
        /^\/sw\.js$/,
        /^\/_headers$/,
        /^\/_redirects$/,
        /\.DS_Store$/,
        /^\/fileora\.code-workspace$/,
        /^\/4bc7f66f2d2d48e7b2fdb759fb2eb4f5\.txt$/,
        /^\/assets\/ffmpeg-core-[^/]+\.(js|wasm)$/
      ];
      return !excludePatterns.some(pattern => pattern.test(url));
    });
    
  if (!assetsToCache.includes('/')) {
    assetsToCache.unshift('/');
  }
  
  console.log(`Found ${assetsToCache.length} local production assets to pre-cache.`);
  
  let swContent = fs.readFileSync(SW_TEMPLATE_PATH, 'utf-8');
  
  const cdnAssets = [
    'https://unpkg.com/pdfjs-dist@5.7.284/build/pdf.worker.min.mjs',
    'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
    'https://unpkg.com/qrcode-generator@1.4.4/qrcode.js',
    'https://unpkg.com/jsqr@1.4.0/dist/jsQR.js'
  ];
  
  const fullAssetsList = [...assetsToCache, ...cdnAssets];
  const assetsArrayString = JSON.stringify(fullAssetsList, null, 2);
  const regex = /const ASSETS_TO_CACHE = \[\s*[\s\S]*?\];/;
  
  if (regex.test(swContent)) {
    swContent = swContent.replace(regex, `const ASSETS_TO_CACHE = ${assetsArrayString};`);
    fs.writeFileSync(SW_DIST_PATH, swContent);
    console.log('✅ Service Worker pre-cache manifest injected successfully in dist/sw.js!');
  } else {
    console.error('Could not find ASSETS_TO_CACHE placeholder in sw.js template!');
  }
}

async function main() {
  try {
    console.log('Attempting browser prerendering...');
    await prerenderWithPuppeteer();
  } catch (err) {
    console.warn('Browser prerendering unavailable or failed, falling back to static meta generation:', err.message);
    staticPrerender();
  }

  try {
    generateServiceWorker();
  } catch (swErr) {
    console.error('❌ Failed to generate production Service Worker pre-cache list:', swErr);
  }

  console.log('🎉 Prerendering sweep finished successfully!');
  process.exit(0);
}

main();
