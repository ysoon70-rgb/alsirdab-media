import React from 'react';
import {Composition} from 'remotion';
import {Episode, EpisodeProps} from './Episode';

const defaults: EpisodeProps = {
  fps: 30,
  duration: 10,
  audio: null,
  mood: 'mystery',
  brand: 'السرداب',
  scenes: [
    {start: 0, img: null, kicker: 'مثال', big: 'عنوان المشهد', cap: 'سطر <b>مميز</b> تحت'},
  ],
};

export const Root: React.FC = () => (
  <Composition
    id="Sirdab"
    component={Episode as unknown as React.FC<Record<string, unknown>>}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={300}
    defaultProps={defaults as unknown as Record<string, unknown>}
    calculateMetadata={({props}) => {
      const p = props as unknown as EpisodeProps;
      const fps = p.fps || 30;
      return {fps, durationInFrames: Math.max(1, Math.round((p.duration || 10) * fps))};
    }}
  />
);
