import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer';
import express from 'express';
import { bundledArticles } from '../src/content/articles/bundled.js';
import { filterPublished } from '../src/lib/publish.mjs';
import { getAllTags, getArticlesByTag, slugifyTag } from '../src/lib/articleHelpers.js';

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
  '/video-converter': 'VideoConverter.jsx',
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
const htmlEscape = (value = '') => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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
    // This tag depends on how many published posts a topic has. Static
    // fallback adds it only for thin tag archives below.
    if (/data-thin-tag=["']true["']/.test(match[1])) continue;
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

function articleHeadTags(article) {
  const canonical = `https://fileora.tech/blog/${article.slug}`;
  const title = `${article.title} | Fileora`;
  const description = article.description || '';
  const keywords = [article.keyword, ...(article.tags || []), 'fileora', 'free', 'no upload', 'browser'].filter(Boolean).join(', ');
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description,
    datePublished: article.date,
    dateModified: article.publishAt || article.date,
    author: { '@type': 'Organization', name: 'Fileora' },
    publisher: { '@type': 'Organization', name: 'Fileora', logo: { '@type': 'ImageObject', url: 'https://fileora.tech/favicon.svg' } },
    mainEntityOfPage: canonical,
    keywords,
  };
  return [
    `<title>${htmlEscape(title)}</title>`,
    `<meta name="description" content="${htmlEscape(description)}" />`,
    `<meta name="keywords" content="${htmlEscape(keywords)}" />`,
    `<link rel="canonical" href="${canonical}" />`,
    `<meta property="og:title" content="${htmlEscape(article.title)}" />`,
    `<meta property="og:description" content="${htmlEscape(description)}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    '<meta property="og:type" content="article" />',
    '<meta property="og:image" content="https://fileora.tech/og-image.png" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${htmlEscape(title)}" />`,
    `<meta name="twitter:description" content="${htmlEscape(description)}" />`,
    `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`,
  ].join('\n    ');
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

    const articleMatch = route.match(/^\/blog\/([^/]+)$/);
    const routeArticle = articleMatch && publishedArticles.find((article) => article.slug === articleMatch[1]);
    const routeHeadTags = routeArticle ? articleHeadTags(routeArticle) : pageJsx ? extractHeadTags(pageJsx) : '';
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

    const tagMatch = route.match(/^\/blog\/tag\/([^/]+)$/);
    if (tagMatch && getArticlesByTag(publishedArticles, tagMatch[1]).length < 3) {
      html = html.replace('</head>', '<meta name="robots" content="noindex,follow" /></head>');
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
  
  // Keep first-load install tiny. Tool chunks are cached on demand by the
  // fetch handler when their route is actually visited.
  const coreAssets = [
    '/',
    '/index.html',
    '/favicon.svg',
    '/pwa-icon.svg',
    '/icon-192.png',
    '/icon-512.png',
    '/apple-touch-icon.png',
    '/manifest.json',
  ];

  const indexHtml = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf-8');
  const entryAssets = [...indexHtml.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)]
    .map((match) => match[1]);
  const assetsToCache = [...new Set([...coreAssets, ...entryAssets])];

  console.log(`Pre-caching ${assetsToCache.length} core app-shell assets (on-demand tool caching enabled).`);

  let swContent = fs.readFileSync(SW_TEMPLATE_PATH, 'utf-8');
  
  const assetsArrayString = JSON.stringify(assetsToCache, null, 2);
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
