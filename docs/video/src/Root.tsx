import React from 'react';
import {Composition} from 'remotion';
import {LaunchTrailer} from './compositions/LaunchTrailer';
import {WorldStinger, type StingerProps} from './compositions/WorldStinger';
import {ChartCardAnimated} from './compositions/ChartCardAnimated';
import {SAMPLE_RESULT, type ChartResult} from './chartResult';
import {WORLDS} from './tokens';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* (a) Launch trailer — 1920×1080, 30 fps, 750 frames = 25 s. */}
      <Composition
        id="LaunchTrailer"
        component={LaunchTrailer}
        durationInFrames={750}
        fps={30}
        width={1920}
        height={1080}
      />
      {/* (b) Per-world stingers — one parametric composition, six renders
          (StingerW1…StingerW6), 1280×720, 180 frames = 6 s loops. */}
      {WORLDS.map((w) => (
        <Composition
          key={w.n}
          id={`StingerW${w.n}`}
          component={WorldStinger}
          durationInFrames={180}
          fps={30}
          width={1280}
          height={720}
          defaultProps={{world: w.n, theme: 'light'} satisfies StingerProps}
        />
      ))}
      {/* (c) Animated completion card — 1080×1350, 120 frames = 4 s. */}
      <Composition
        id="ChartCardAnimated"
        component={ChartCardAnimated}
        durationInFrames={120}
        fps={30}
        width={1080}
        height={1350}
        defaultProps={SAMPLE_RESULT satisfies ChartResult}
      />
    </>
  );
};
