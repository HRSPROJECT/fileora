import { Link } from 'react-router-dom'
import { UploadCloud, Cpu, ArrowRight, GitBranch, ShieldCheck, Zap, FileImage, FileText, Share2 } from 'lucide-react'

/**
 * "Continue with" differentiator showcase: a 3-step visual flow showing how a
 * dropped file chains across tools without ever being re-uploaded.
 */
export default function ContinueWithShowcase() {
  return (
    <section className="section container continue-showcase" aria-label="Continue with workflow">
      <div className="section-heading">
        <p className="eyebrow">The Fileora differentiator</p>
        <h2>Chain tools together. Never re-upload.</h2>
        <p>
          Cloud tools make you download and re-upload at every step. Fileora
          keeps your output in browser memory and hands it to the next tool.
        </p>
      </div>

      <div className="continue-flow">
        <div className="continue-flow-step">
          <span className="continue-flow-num">1</span>
          <span className="tool-icon-badge cat-image" aria-hidden="true"><UploadCloud size={22} /></span>
          <h3>Drop your file</h3>
          <p>Any PDF, image or video — it never leaves your device.</p>
        </div>

        <ArrowRight size={22} className="continue-flow-arrow" aria-hidden="true" />

        <div className="continue-flow-step">
          <span className="continue-flow-num">2</span>
          <span className="tool-icon-badge cat-pdf" aria-hidden="true"><Cpu size={22} /></span>
          <h3>Process locally</h3>
          <p>WebAssembly speed, zero upload latency, sandboxed memory.</p>
        </div>

        <ArrowRight size={22} className="continue-flow-arrow" aria-hidden="true" />

        <div className="continue-flow-step continue-flow-highlight">
          <span className="continue-flow-num">3</span>
          <span className="tool-icon-badge cat-extra" aria-hidden="true"><GitBranch size={22} /></span>
          <h3>Continue with…</h3>
          <p>One tap chains the next tool with your output pre-loaded.</p>
        </div>
      </div>

      {/* Concrete example chain */}
      <div className="continue-example">
        <span className="continue-example-label">Example chain</span>
        <div className="continue-chain">
          <Link to="/compress" className="continue-chain-node">
            <FileImage size={16} /> Compress image
          </Link>
          <ArrowRight size={16} className="continue-chain-arrow" aria-hidden="true" />
          <Link to="/image-to-pdf" className="continue-chain-node">
            <FileText size={16} /> Image to PDF
          </Link>
          <ArrowRight size={16} className="continue-chain-arrow" aria-hidden="true" />
          <Link to="/share" className="continue-chain-node">
            <Share2 size={16} /> P2P Share
          </Link>
        </div>
        <p className="continue-example-note">
          Every hop stays in browser memory — <strong>0 KB re-uploaded</strong>,
          something iLovePDF and Smallpdf simply can't do.
        </p>
      </div>

      <ul className="continue-benefits">
        <li><Zap size={15} /> No download/upload between steps</li>
        <li><ShieldCheck size={15} /> Output never touches a server</li>
        <li><GitBranch size={15} /> Smart next steps per file type</li>
      </ul>
    </section>
  )
}
