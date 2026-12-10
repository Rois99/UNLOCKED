'use client';

import { useState } from 'react';

/** A button that reveals server-rendered content above the button row. */
export default function Reveal({ label, children, buttonClass }: { label: string; children: React.ReactNode; buttonClass: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {open && <div className="order-first w-full basis-full">{children}</div>}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={buttonClass}>{label}</button>
    </>
  );
}
