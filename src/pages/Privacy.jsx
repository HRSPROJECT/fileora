import { Helmet } from 'react-helmet-async'
import Navbar from '../components/shared/Navbar'
import Footer from '../components/shared/Footer'

export default function Privacy() {
  return (
    <div className="app-shell">
      <Navbar />
      <Helmet>
        <title>Privacy Policy | Fileora</title>
        <meta name="description" content="How Fileora handles your files and data. Client-side processing by default — your documents stay on your device." />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href="https://fileora.tech/privacy" />
      </Helmet>
      <main className="tool-main container legal-page">
        <header className="legal-header">
          <p className="eyebrow">Legal</p>
          <h1>Privacy Policy</h1>
          <p className="legal-meta">Last updated: June 2026</p>
        </header>

        <section className="tool-description-section">
          <h2>Local-first by design</h2>
          <p className="tool-description-para">
            Fileora tools process files inside your browser. For compress, convert, PDF, image, scan, and video tools, your files are not uploaded to Fileora servers for processing.
          </p>
          <p className="tool-description-para">
            The only exception is <strong>P2P Share</strong>, which uses the internet to help two browsers find each other. File content still transfers peer-to-peer and is not stored on Fileora servers.
          </p>
          <p className="tool-description-para">
            Some AI tools download model files from third-party providers when needed. The model download may require an internet connection; your selected file is processed in the browser and is not sent with that download.
          </p>
        </section>

        <section className="tool-description-section">
          <h2>What we do not collect</h2>
          <p className="tool-description-para">
            We do not require an account. We do not store your uploaded files, document contents, passwords used in Unlock PDF, or processing outputs on our servers.
          </p>
        </section>

        <section className="tool-description-section">
          <h2>Analytics</h2>
          <p className="tool-description-para">
            We may use privacy-oriented analytics (such as Google Analytics or Cloudflare Web Analytics) to understand aggregate traffic and improve the site. These services receive page-view metadata, not your file contents.
          </p>
        </section>

        <section className="tool-description-section">
          <h2>Contact</h2>
          <p className="tool-description-para-last">
            Questions about privacy: <a href="mailto:support@fileora.tech">support@fileora.tech</a>
          </p>
        </section>
      </main>
      <Footer />
    </div>
  )
}
