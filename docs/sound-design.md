# Sound design

All sounds are synthesized in `lib/sound.ts` (Web Audio, no files).

## Why nothing played on iPhone (fixed 2026-12-12)
- iOS starts an AudioContext suspended; only `resume()` inside a tap starts it.
  Most sounds fire from effects and timers (rest over, workout done, confetti),
  so they asked a context no tap had started. `components/app/AudioUnlock.tsx`
  (root layout) now starts it on the first tap anywhere, with the silent
  one-sample buffer older iOS needs, and again after iOS "interrupts" it
  (background, call, Siri).
- Web Audio follows the silent switch. Default session is `ambient` (mixes
  with music, muted on silent). Settings has an opt-in "also when on silent"
  that sets `navigator.audioSession.type = 'playback'` (Safari 17+); that
  pauses other apps' music while a sound plays, so it is off by default.

## Principles (from UX / game-audio guidance)
- One palette: soft mallet tones in D major pentatonic, so every sound is
  consonant with every other and with itself when stacked.
- Frequency of use sets loudness and length: taps, steppers, chips are
  ~40-70 ms and quiet; set done is short and medium; wins (new best, workout
  done, trophy) are the only long, layered sounds. Over-rewarding frequent
  actions wears thin.
- Up means good: rising intervals for success and progress, a soft step down
  for back/skip, never a buzzer (pain report is a gentle two-note fall).
- Progress you can hear: each set done climbs a pentatonic step; the
  slide-to-start knob plays a rising note per quarter, then "ignites".
- Slight random pitch (a few cents) so repeats never sound identical.
- Synced to the animation it belongs to; a sound that can no longer play on
  time is dropped, never played late.
- A compressor on the master bus keeps stacked sounds from clipping on a
  phone speaker. Off switch in settings, kept on the device.

Sources: Toptal "UX sounds guide", Audiokinetic "Approaching UI audio from a
UI design perspective", W3C Audio Session spec.

## Adding a sound to a button
`<button data-sound="select">` (any name in `sounds`). Timed or result-based
sounds call `sounds.x()` directly.
