import type { Article } from '@/lib/types';

/** MERIDIAN BRIEF syllabus linkage: CURRENT DISPATCH -> STATIC CONCEPTS -> EXAM RELEVANCE. */
export function ConceptMap({ article }: { article: Article }) {
  if (!article.static_concepts.length && !article.gs_paper) return null;

  return (
    <div className="concept-map" aria-label="UPSC syllabus connection map">
      <div className="concept-node">
        <div className="cn-label">CURRENT DISPATCH</div>
        {article.title.replace(/^Sample briefing — /, '')}
      </div>
      <div className="concept-link" aria-hidden="true" />
      <div className="concept-node dim">
        <div className="cn-label">STATIC SYLLABUS CONCEPTS</div>
        {article.static_concepts.length ? (
          <div className="tags" style={{ marginTop: 4 }}>
            {article.static_concepts.map((c) => <span key={c} className="tag">{c}</span>)}
          </div>
        ) : (
          <span className="muted">General awareness anchor.</span>
        )}
      </div>
      <div className="concept-link" aria-hidden="true" />
      <div className="concept-node">
        <div className="cn-label">EXAM RELEVANCE & MAINS ANGLE</div>
        <span>
          {article.gs_paper ? <span className="badge gs" style={{ marginRight: 8 }}>{article.gs_paper}</span> : null}
          {article.exam_relevance ?? 'General awareness relevance.'}
        </span>
        {article.upsc_angle && <p className="small muted" style={{ margin: '6px 0 0' }}>Analytical angle: {article.upsc_angle}</p>}
      </div>
    </div>
  );
}
