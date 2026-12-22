import { createElement } from 'react';
import { AbsoluteFill, Composition, registerRoot } from 'remotion';

const Video = () => createElement(AbsoluteFill, { style: { background: '#111', color: '#fff', fontSize: 40 } }, 'Halo');
registerRoot(() => createElement(Composition, { id: 'Smoke', component: Video, width: 360, height: 640, fps: 24, durationInFrames: 24 }));
