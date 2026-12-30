import {useEffect, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';

/**
 * Loads the local Space Grotesk Variable font (docs/video/public/fonts — copied
 * from the app's @fontsource-variable package; no network at render time,
 * per remotion-plan §5 determinism). Falls back to the system stack if the
 * face fails to load, and never blocks a render indefinitely.
 */
export const useSpaceGrotesk = () => {
  const [handle] = useState(() => delayRender('Loading Space Grotesk Variable'));

  useEffect(() => {
    let cancelled = false;
    const face = new FontFace(
      'Space Grotesk Variable',
      `url(${staticFile('fonts/space-grotesk-latin.woff2')}) format('woff2')`,
      {weight: '300 700'},
    );
    face
      .load()
      .then((loaded) => {
        if (cancelled) return;
        document.fonts.add(loaded);
        continueRender(handle);
      })
      .catch(() => {
        if (!cancelled) continueRender(handle);
      });
    return () => {
      cancelled = true;
    };
  }, [handle]);
};
