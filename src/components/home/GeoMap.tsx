'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { relTime } from '@/lib/utils/time';

export interface GeoArticleItem {
  id: string;
  title: string;
  quick_summary: string | null;
  india_angle: string | null;
  priority: string;
  category: string;
  source_name: string;
  published_at: string;
  countries: string[];
}

/** Equirectangular projection onto 800x400 SVG canvas */
function project(lat: number, lon: number): [number, number] {
  const x = ((lon + 180) / 360) * 800;
  const y = ((90 - lat) / 180) * 400;
  return [Math.round(x), Math.round(y)];
}

const COUNTRY_COORDS: Record<string, [number, number]> = {
  'United States': [39, -98],
  Canada: [56, -106],
  Brazil: [-14, -51],
  'United Kingdom': [54, -2],
  France: [46, 2],
  Germany: [51, 10],
  Ukraine: [49, 32],
  Russia: [60, 95],
  Israel: [31.5, 35],
  Palestine: [31.9, 35.2],
  Iran: [32, 53],
  'Saudi Arabia': [24, 45],
  'United Arab Emirates': [24, 54],
  'South Africa': [-29, 24],
  Pakistan: [30, 69],
  India: [22, 79],
  Nepal: [28, 84],
  Bangladesh: [24, 90],
  'Sri Lanka': [7.8, 80.7],
  China: [35, 104],
  Vietnam: [16, 106],
  Singapore: [1.3, 103.8],
  Indonesia: [-2, 117],
  Japan: [36, 138],
  Australia: [-25, 134],
};

/** Simplified lightweight continent outlines on 800x400 equirectangular projection */
const CONTINENT_PATHS = [
  // North America
  'M85,78 L165,68 L225,84 L245,112 L208,142 L188,162 L212,188 L190,196 L154,166 L122,140 L94,104 Z',
  // South America
  'M215,198 L266,214 L294,252 L274,312 L246,356 L228,350 L226,288 L206,232 Z',
  // Europe
  'M376,74 L448,66 L472,88 L462,118 L426,124 L388,118 L374,98 Z',
  // Africa
  'M378,136 L448,134 L488,168 L506,204 L482,258 L448,302 L422,294 L410,236 L372,196 Z',
  // Eurasia / Asia
  'M462,72 L620,62 L712,84 L700,126 L650,152 L612,182 L582,208 L552,198 L528,168 L480,154 L466,122 Z',
  // India Subcontinent emphasis
  'M552,150 L586,154 L594,186 L574,218 L558,186 Z',
  // SE Asia / Maritime
  'M612,194 L668,202 L688,224 L636,228 Z',
  // Japan arc
  'M704,110 L720,104 L718,128 L702,134 Z',
  // Australia
  'M658,256 L728,254 L746,298 L708,324 L662,306 Z',
];

export function GeoMap({
  counts,
  articles,
}: {
  counts: Record<string, number>;
  articles: GeoArticleItem[];
}) {
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [hoveredCountry, setHoveredCountry] = useState<string | null>(null);

  const entries = useMemo(
    () => Object.entries(counts).sort((a, b) => b[1] - a[1]),
    [counts]
  );
  const max = Math.max(1, ...entries.map(([, c]) => c));

  const filtered = useMemo(() => {
    if (!selectedCountry) return articles.slice(0, 8);
    return articles.filter((a) => a.countries.includes(selectedCountry)).slice(0, 12);
  }, [articles, selectedCountry]);

  const activeName = hoveredCountry ?? selectedCountry;

  return (
    <section className="panel" aria-label="Interactive geopolitical theatre map">
      <div className="section-head">
        <h2>
          <span className="sh-glyph"><Icon name="globe" size={17} /></span>
          <span>Geopolitical Theatre Map</span>
        </h2>
        <div className="flex items-center gap-2">
          {selectedCountry ? (
            <button
              type="button"
              className="chip active"
              onClick={() => setSelectedCountry(null)}
            >
              <span>Filter: {selectedCountry}</span>
              <Icon name="x" size={12} />
            </button>
          ) : (
            <span className="small muted">Click any theatre node or tag to filter dispatches</span>
          )}
        </div>
      </div>

      <div className="geomap-grid">
        {/* Interactive SVG Map Canvas */}
        <div>
          <div className="geomap-canvas">
            <svg viewBox="0 0 800 400" className="geomap-svg" role="img" aria-label="Interactive world geopolitical map">
              {/* Latitude/Longitude graticule */}
              <g stroke="var(--line-soft)" strokeWidth="0.7" opacity="0.7">
                {[80, 140, 200, 260, 320].map((y) => (
                  <line key={`lat-${y}`} x1="0" y1={y} x2="800" y2={y} strokeDasharray={y === 200 ? 'none' : '3 4'} />
                ))}
                {[100, 200, 300, 400, 500, 600, 700].map((x) => (
                  <line key={`lon-${x}`} x1={x} y1="0" x2={x} y2="400" strokeDasharray="3 4" />
                ))}
              </g>

              {/* Continents */}
              <g fill="var(--panel-2)" stroke="var(--line)" strokeWidth="1.1">
                {CONTINENT_PATHS.map((d, idx) => (
                  <path key={idx} d={d} opacity={idx === 5 ? 0.95 : 0.85} />
                ))}
              </g>

              {/* Strategic connection arcs from India */}
              {entries.slice(0, 6).map(([country]) => {
                if (country === 'India' || !COUNTRY_COORDS[country]) return null;
                const [ix, iy] = project(22, 79);
                const [cx, cy] = project(...COUNTRY_COORDS[country]);
                const mx = (ix + cx) / 2;
                const my = Math.min(iy, cy) - 24;
                const isSel = selectedCountry === country;
                return (
                  <path
                    key={`arc-${country}`}
                    d={`M ${ix} ${iy} Q ${mx} ${my} ${cx} ${cy}`}
                    fill="none"
                    stroke={isSel ? 'var(--amber)' : 'var(--accent)'}
                    strokeWidth={isSel ? 1.6 : 0.9}
                    strokeDasharray="4 4"
                    opacity={selectedCountry && !isSel ? 0.15 : 0.45}
                  />
                );
              })}

              {/* Interactive Country Nodes */}
              {entries.map(([country, count]) => {
                const coords = COUNTRY_COORDS[country];
                if (!coords) return null;
                const [x, y] = project(coords[0], coords[1]);
                const intensity = count / max;
                const r = 4.5 + intensity * 6.5;
                const isSelected = selectedCountry === country;
                const isIndia = country === 'India';
                const fill = isSelected ? 'var(--amber)' : isIndia ? 'var(--green)' : 'var(--accent)';

                return (
                  <g
                    key={country}
                    className="geomap-node"
                    onClick={() => setSelectedCountry((prev) => (prev === country ? null : country))}
                    onMouseEnter={() => setHoveredCountry(country)}
                    onMouseLeave={() => setHoveredCountry(null)}
                    role="button"
                    tabIndex={0}
                    aria-label={`${country}: ${count} dispatches`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedCountry((prev) => (prev === country ? null : country));
                      }
                    }}
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={r + 6}
                      fill={fill}
                      opacity={isSelected ? 0.28 : 0.14}
                    />
                    <circle
                      className="core"
                      cx={x}
                      cy={y}
                      r={r}
                      fill={fill}
                      stroke="var(--bg)"
                      strokeWidth="1.5"
                    />
                    {(intensity >= 0.45 || isSelected || hoveredCountry === country || isIndia) && (
                      <text
                        x={x + r + 5}
                        y={y + 4}
                        fontSize="11"
                        fontWeight={isSelected ? '700' : '600'}
                        fill="var(--text)"
                        style={{ pointerEvents: 'none', textShadow: '0 1px 3px var(--bg)' }}
                      >
                        {country === 'United States' ? 'USA' : country === 'United Kingdom' ? 'UK' : country} ({count})
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {activeName && (
              <div
                className="mono small"
                style={{
                  position: 'absolute',
                  bottom: 10,
                  left: 12,
                  background: 'color-mix(in srgb, var(--panel) 92%, transparent)',
                  border: '1px solid var(--line)',
                  borderRadius: 6,
                  padding: '4px 10px',
                }}
              >
                {activeName} · {counts[activeName] ?? 0} active {counts[activeName] === 1 ? 'dispatch' : 'dispatches'}
              </div>
            )}
          </div>

          {/* Clickable country selector pills */}
          <div className="chips mt-3">
            <button
              type="button"
              className={`chip${selectedCountry === null ? ' active' : ''}`}
              onClick={() => setSelectedCountry(null)}
            >
              All Theatres ({articles.length})
            </button>
            {entries.map(([country, count]) => (
              <button
                key={country}
                type="button"
                className={`chip${selectedCountry === country ? ' active' : ''}`}
                onClick={() => setSelectedCountry((prev) => (prev === country ? null : country))}
              >
                <span>{country}</span>
                <span className="mono" style={{ fontSize: 10.5, opacity: 0.8 }}>{count}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Filtered Geopolitical Dispatch Drawer */}
        <div className="wire-stack">
          <div className="wire-head">
            <span>{selectedCountry ? `${selectedCountry} Dispatches` : 'Top Geopolitical Wire'}</span>
            <span className="mono">{filtered.length}</span>
          </div>
          {filtered.length === 0 ? (
            <div style={{ padding: 24 }} className="small muted">
              No dispatches tagged for this theatre in the selected window.
            </div>
          ) : (
            filtered.map((a, idx) => (
              <Link key={a.id} href={`/article/${a.id}`} className="wire-item">
                <span className="wire-num">{String(idx + 1).padStart(2, '0')}</span>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className={`badge ${a.priority.toLowerCase()}`}>{a.priority}</span>
                    <span className="mono small muted">{relTime(a.published_at)}</span>
                  </div>
                  <div className="wire-item-title">{a.title}</div>
                  {a.india_angle && (
                    <div className="small muted mt-1" style={{ lineHeight: 1.42 }}>
                      {a.india_angle}
                    </div>
                  )}
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

export default GeoMap;
