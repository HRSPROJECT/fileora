import { Helmet } from 'react-helmet-async'
import Navbar from '../components/shared/Navbar'
import Footer from '../components/shared/Footer'

export default function Terms() {
  return (
    <div className="app-shell">
      <Navbar />
      <Helmet>
        <title>Terms of Service | Fileora</title>
        <meta name="description" content="Terms for using Fileora free browser-based file tools at fileora.tech." />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href="https://fileora.tech/terms" />
      </Helmet>
      <main className="tool-main container legal-page">
        <header className="legal-header">
          <p className="eyebrow">Legal</p>
          <h1>Terms of Service</h1>
          <p className="legal-meta">Last updated: June 2026</p>
        </header>

        <section className="tool-description-section">
          <h2>Using Fileora</h2>
          <p className="tool-description-para">
            Fileora provides free browser-based utilities for personal and commercial use. By using the site, you agree to use the tools lawfully and only on files you have the right to process.
          </p>
        </section>

        <section className="tool-description-section">
          <h2>No warranty</h2>
          <p className="tool-description-para">
            Tools are provided &quot;as is&quot;. Always keep a backup of important files before editing, compressing, or converting them.
          </p>
        </section>

        <section className="tool-description-section">
          <h2>Availability</h2>
          <p className="tool-description-para">
            Most tools work offline after the first load. P2P Share requires an active internet connection to pair devices. We may update or remove features without notice.
          </p>
        </section>

        <section className="tool-description-section">
          <h2>Contact</h2>
          <p className="tool-description-para-last">
            Questions about these terms: <a href="mailto:support@fileora.tech">support@fileora.tech</a>
          </p>
        </section>
      </main>
      <Footer />
    </div>
  )
}