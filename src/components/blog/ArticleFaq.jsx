export default function ArticleFaq({ faqs }) {
  if (!faqs?.length) return null

  return (
    <section className="article-faq" aria-labelledby="article-faq-heading">
      <h2 id="article-faq-heading" className="article-h2">Frequently asked questions</h2>
      <div className="article-faq-list">
        {faqs.map((faq, i) => (
          <details key={i} className="article-faq-item">
            <summary>{faq.q}</summary>
            <p>{faq.a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}