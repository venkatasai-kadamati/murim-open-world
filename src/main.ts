import * as THREE from 'three';
import { preloadGameAssets } from './assets/AssetLibrary';
import { MurimGame } from './Game';

window.addEventListener('DOMContentLoaded', async () => {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  await preloadGameAssets(renderer);
  new MurimGame(renderer);
  const curtain = document.getElementById('loading-curtain');
  if (curtain) curtain.remove();
});
