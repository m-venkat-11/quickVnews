'use client';

import { useState } from 'react';

export function HeroImage({ src, alt = '' }: { src: string; alt?: string }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  return (
    <div className="dossier-hero-img">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="eager" onError={() => setHidden(true)} />
    </div>
  );
}
