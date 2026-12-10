import { Helmet } from 'react-helmet-async'
import Navbar from '../components/shared/Navbar'
import Footer from '../components/shared/Footer'
import FaqSection from '../components/home/FaqSection'
import FindToolCard from '../components/home/v2/FindToolCard'
import DropCard from '../components/home/v2/DropCard'
import QuickActions from '../components/home/v2/QuickActions'
import RecentPanel from '../components/home/v2/RecentPanel'
import FavoritesPanel from '../components/home/v2/FavoritesPanel'
import ToolDeck from '../components/home/v2/ToolDeck'

const faqs = [
  { q: 'Are my files safe on Fileora?', a: 'Yes. All processing happens in your browser. Files never leave your device.' },
  { q: 'Is Fileora completely free?', a: 'Yes. No signup, no subscription, no hidden limits. All tools are free forever.' },
  { q: 'Does Fileora work on mobile?', a: 'Yes. Fileora is fully optimised for mobile browsers on Android and iOS.' },
  { q: 'Do I need to install anything?', a: 'No. Everything runs in your browser. No software to install.' },
  { q: 'What file formats does Fileora support?', a: 'Images: JPEG, PNG, WebP, AVIF and HEIC. Documents: PDF and DOCX (Word to PDF). Video: MP4, MOV and WebM. More formats are added regularly.' },
  { q: 'How does local processing work?', a: "Fileora uses modern web technologies like WebAssembly, HTML5 APIs, and client-side JavaScript. Instead of sending your PDF or image files to a cloud server where they could be logged or stored, your browser processes them locally using your computer's own CPU. Once processing is complete, the file is saved directly to your Downloads folder without ever crossing the internet." },
  { q: 'Is there a limit on file size or the number of conversions?', a: 'No, there are absolutely no file size limits or daily conversion thresholds on Fileora. Because we do not upload files to remote servers, we do not incur heavy bandwidth or cloud compute costs. This allows us to offer completely unlimited document compression, resizing, conversion, scanning, and editing tools to our users free of charge, forever.' },
  { q: 'Why is Fileora a better alternative to cloud-based PDF tools?', a: 'Cloud-based tools like iLovePDF, Smallpdf, or CamScanner require uploading your private files to their external servers. This poses significant privacy, data compliance, and security risks, especially for sensitive legal, financial, or personal documents. Fileora processes files inside your browser sandbox, meaning your data never leaves your physical device during compression, conversion, or editing. It is also faster since you do not have to wait for uploads or downloads.' },
  { q: 'Can I use Fileora without an active internet connection?', a: "Yes — for almost every tool. Once Fileora is loaded in your browser, you can compress images, convert formats, split or merge PDFs, scan documents, and process video offline. The only exception is P2P Share, which needs an internet connection to connect two devices. Your file still transfers directly between browsers and is never uploaded to Fileora." },
  { q: 'Does P2P Share work offline?', a: 'No. P2P Share needs an active internet connection (Wi‑Fi or mobile data) so two browsers can find each other. File content still streams device-to-device and is never stored on Fileora servers. All other tools work offline after the first page load.' },
  { q: 'Does Fileora store or look at my metadata?', a: 'No. We have a strict zero-data-collection policy. Fileora does not log your files, capture document metadata, or track your personal information. Everything is kept inside your browser session. Processing tools do not upload your files. P2P Share only uses the network to pair devices — not to store file content.' },
  { q: 'What is Continue with?', a: 'After any tool finishes, click Continue with to open sensible next steps for that file type. For example, after compressing an image you can jump to Image to PDF, Resizer, Converter, Scanner, or P2P Share. After merging a PDF you see PDF tools like Compress, Split, Protect, or Sign. Your output stays in the browser — no re-upload.' }
]

const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Fileora',
  url: 'https://fileora.tech',
  logo: 'https://fileora.tech/favicon.svg',
  description: 'Privacy-first browser-based document, image, and video tools. Process files locally offline — P2P Share is the only online pairing feature.',
  knowsAbout: [
    'PDF compression',
    'image optimization',
    'document scanning',
    'privacy-first utilities'
  ]
}

const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'Fileora',
  url: 'https://fileora.tech',
  description: 'Free browser-based file tools. Privacy-first, no signup.',
}

const softwareSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Fileora',
  url: 'https://fileora.tech',
  applicationCategory: 'UtilitiesApplication',
  operatingSystem: 'Any',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
}

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: { '@type': 'Answer', text: item.a },
  })),
}

export default function Home() {
  return (
    <div className="app-shell">
      <Helmet>
        <title>Fileora - Browser Tools for PDF, Video, JPG, PNG Files</title>
        <meta name="description" content="Free private browser tools by Fileora. Convert & compress PDF, JPG, PNG images or edit MP4, MOV, WebM video files locally in your browser without uploading." />
        <link rel="canonical" href="https://fileora.tech/" data-rh="true" />

        {/* Open Graph */}
        <meta property="og:site_name" content="Fileora" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://fileora.tech/" />
        <meta property="og:title" content="Fileora - Browser Tools for PDF, Video, JPG, PNG Files" />
        <meta property="og:description" content="Free private browser tools by Fileora. Convert & compress PDF, JPG, PNG images or edit MP4, MOV, WebM video files locally in your browser without uploading." />
        <meta property="og:image" content="https://fileora.tech/og-image.png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:type" content="image/png" />
        <meta property="og:image:alt" content="Fileora - Free Online Privacy-First File Tools" />

        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@fileora_tech" />
        <meta name="twitter:creator" content="@fileora_tech" />
        <meta name="twitter:title" content="Fileora - Browser Tools for PDF, Video, JPG, PNG Files" />
        <meta name="twitter:description" content="Free private browser tools by Fileora. Convert & compress PDF, JPG, PNG images or edit MP4, MOV, WebM video files locally in your browser without uploading." />
        <meta name="twitter:image" content="https://fileora.tech/og-image.png" />
        <meta name="twitter:image:alt" content="Fileora - Free Online Privacy-First File Tools" />
        <script type="application/ld+json">{JSON.stringify(organizationSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(websiteSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(softwareSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>

      <Navbar />
      <main className="fx-main">
        <div className="fx-wrap">
          <div className="fx-intro">
            <span className="fx-intro-kicker">Fileora / private file workspace</span>
            <p className="fx-intro-line">
              Private by design. <strong>On-device AI</strong> where it helps.
            </p>
            <span className="fx-intro-status">Everything runs in this tab</span>
          </div>

          <div className="fx-workbench">
            <FindToolCard />
            <DropCard />
          </div>

          <div className="fx-ticker" aria-hidden="true">
            <div className="fx-ticker-track">
              {[0, 1].map((group) => (
                <div className="fx-ticker-group" key={group}>
                  {['PDF', 'IMAGES', 'VIDEO', 'DOCX', 'NO UPLOADS', 'YOUR DEVICE', 'NO ACCOUNT', 'WORKS OFFLINE'].map((word) => (
                    <span key={word}>{word}<i>→</i></span>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <ToolDeck />

          <section className="fx-shelf" aria-labelledby="fx-shelf-title">
            <div className="fx-section-head">
              <span className="fx-kicker">03 / Your shelf</span>
              <h2 id="fx-shelf-title" className="fx-section-title">Pick up where you left off.</h2>
              <p className="fx-section-sub">Recent tools and pinned favourites, kept only in this browser.</p>
            </div>
            <div className="fx-shelf-grid">
              <RecentPanel />
              <FavoritesPanel />
            </div>
          </section>
        </div>

        <FaqSection faqs={faqs} />
      </main>
      <Footer />
    </div>
  )
}
