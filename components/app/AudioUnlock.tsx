'use client';

import { useEffect } from 'react';
import { installAudioUnlock } from '@/lib/sound';

/** Starts the sound engine on the first tap (iOS needs that), once per page load. */
export default function AudioUnlock() {
  useEffect(() => { installAudioUnlock(); }, []);
  return null;
}
