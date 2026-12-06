'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/icons';

const EXAMS = ['All', 'UPSC', 'APPSC', 'SSC', 'Banking', 'General Knowledge'];
const LOCATIONS = ['India', 'Andhra Pradesh', 'Visakhapatnam'];
const TOPICS = ['AI', 'Geopolitics', 'Economy', 'Science', 'Politics', 'Environment', 'Defence', 'Government schemes', 'Jobs'];

export function SettingsForm() {
  const router = useRouter();
  const [exam, setExam] = useState('All');
  const [location, setLocation] = useState('India');
  const [topics, setTopics] = useState<string[]>([]);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [explain, setExplain] = useState('standard');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch('/api/settings', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: Record<string, unknown>) => {
        if (d.exam) setExam(String(d.exam));
        if (d.location) setLocation(String(d.location));
        if (Array.isArray(d.topics)) setTopics((d.topics as string[]).map(String));
        if (d.explain_level) setExplain(String(d.explain_level));
        if (d.theme === 'light' || d.theme === 'dark') setTheme(d.theme);
      })
      .catch(() => {});
    const t = localStorage.getItem('meridian-theme') || localStorage.getItem('prism-theme');
    if (t === 'light' || t === 'dark') setTheme(t);
  }, []);

  const toggleTopic = (t: string) => {
    setTopics((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const save = async () => {
    setSaving(true);
    localStorage.setItem('meridian-theme', theme);
    document.documentElement.dataset.theme = theme;
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ exam, location, topics, explain_level: explain, theme }),
      });
      setSaved(true);
      router.refresh();
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 700 }}>
      <header className="panel">
        <div className="section-head" style={{ marginBottom: 4 }}>
          <h2>
            <span className="sh-glyph"><Icon name="settings" size={18} /></span>
            <span>Desk Personalization</span>
          </h2>
          {saved && (
            <span className="sh-link" style={{ color: 'var(--green)' }}>
              <Icon name="check" size={14} />
              <span>Preferences active</span>
            </span>
          )}
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          Exam focus, region, and preferred topics actively boost ranking on the Command Desk, Exam Radar, and Topic feeds.
        </p>
      </header>

      <section className="panel mt-3">
        <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Target Exam</h3>
        <div className="chips">
          {EXAMS.map((e) => (
            <button key={e} type="button" className={`chip${exam === e ? ' active' : ''}`} onClick={() => setExam(e)}>
              {e}
            </button>
          ))}
        </div>

        <h3 style={{ margin: '18px 0 10px', fontSize: 14 }}>Regional Priority</h3>
        <div className="chips">
          {LOCATIONS.map((l) => (
            <button key={l} type="button" className={`chip${location === l ? ' active' : ''}`} onClick={() => setLocation(l)}>
              {l}
            </button>
          ))}
        </div>

        <h3 style={{ margin: '18px 0 10px', fontSize: 14 }}>Priority Topics</h3>
        <div className="chips">
          {TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              className={`chip${topics.includes(t) ? ' active' : ''}`}
              onClick={() => toggleTopic(t)}
              aria-pressed={topics.includes(t)}
            >
              {t}
            </button>
          ))}
        </div>

        <h3 style={{ margin: '18px 0 10px', fontSize: 14 }}>Default Synthesis Depth</h3>
        <div className="chips">
          {['quick', 'standard', 'deep'].map((l) => (
            <button key={l} type="button" className={`chip${explain === l ? ' active' : ''}`} onClick={() => setExplain(l)}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>

        <h3 style={{ margin: '18px 0 10px', fontSize: 14 }}>Interface Theme</h3>
        <div className="chips">
          {(['dark', 'light'] as const).map((t) => (
            <button
              key={t}
              type="button"
              className={`chip${theme === t ? ' active' : ''}`}
              onClick={() => {
                setTheme(t);
                localStorage.setItem('meridian-theme', t);
                document.documentElement.dataset.theme = t;
                const m = document.querySelector('meta[name="theme-color"]');
                if (m) m.setAttribute('content', t === 'light' ? '#f6f3ec' : '#0b0d11');
              }}
            >
              <Icon name={t === 'dark' ? 'moon' : 'sun'} size={13} />
              <span>{t === 'dark' ? 'Dark Obsidian' : 'Light Alabaster'}</span>
            </button>
          ))}
        </div>

        <button type="button" className="btn primary mt-4" onClick={save} disabled={saving}>
          {saving ? 'Applying…' : 'Save & Apply Ranking'}
        </button>
      </section>
    </div>
  );
}
