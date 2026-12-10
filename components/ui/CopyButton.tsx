'use client';

import { useState } from 'react';

/** Copies a text to the clipboard and says so for two seconds. */
export default function CopyButton({ text, label, done, className }: { text: string; label: string; done: string; className: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className={className} aria-live="polite"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* not allowed: the link is still shown */ }
      }}>
      {copied ? done : label}
    </button>
  );
}
