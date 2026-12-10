import type { MetadataRoute } from 'next';

/** Lets the site be added to the home screen and open full screen, like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'UNLOCKED',
    short_name: 'UNLOCKED',
    start_url: '/today',
    display: 'standalone',
    background_color: '#0E0F11',
    theme_color: '#0E0F11',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
