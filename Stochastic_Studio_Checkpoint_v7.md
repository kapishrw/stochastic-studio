# Stochastic Studio
## Project checkpoint • 22 December 2026

[Open Stochastic Studio](https://stochastic-studio.satiny-glade-9751.chatgpt.site/)

The public site is at version 7 before the Girsanov work. The verified Git revision is `c9aa167cfe4eb442404a8e6f3d41ef6546f4e317` in the existing Stochastic Studio site repository. Its working tree was clean. To recover the original code, open this revision in a separate worktree and serve the dist directory. The entry points are dist/index.html and dist/studio.js. This record identifies the source checkpoint and contains the design decisions.

## 01 · Genesis

Explore X(t) = μt + σB(t) through paths, a Gaussian density surface and a combined sculpture. The mean is μt and the pointwise standard deviation is σ√t. Keep the camera scale fixed over each sweep. For a time sweep the time axis extends to the maximum horizon. Brownian scaling reuses the same normalized paths. Drag to orbit, Shift-drag to pan, scroll to zoom. Reset view leaves the model unchanged.

## 02 · Reflection

The first hit of a level x has probability 2Φ(−|x|/√T) by time T. Positive levels use the maximum, negative levels the minimum, and zero is hit at inception. The visualization rotates returning paths about the barrier from the first hit. The bridge correction accounts for crossings between grid points. The displayed location of the hit is approximate. The one-sided extrema are unsuitable for joint double-barrier calculations.

## Working conventions

- Start with 10,000 trajectories, 150 drawn, 256 time steps and seed 637. Simulation size and visible count are independent. Keep paths fixed during sensitivity sweeps.
- Maintain full-screen chapter navigation, speed selection from 0.1× to 8×, optional statistics, mean and ±1, ±2, ±3 standard-deviation overlays.
- Keep equations, intuition and a guide to the visual encodings together in a collapsed chapter section. Let the simulation take priority.
- Use the positive sign convention for the next chapter. Under P, B is standard Brownian motion. Weight by exp(θB(t) − θ²t/2) to give B drift +θ under Q.

## Artistic direction

Use the browser to scout compositions. Save the model, seed, camera pose, visible layers, palette, sweep bounds, speed and selected frames for promising scenes. Choose Blender compositions only after seeing several chapters in motion. Combine compatible mathematical objects into original OLED wallpapers and cinematic animations. Preserve the simulated geometry and explain any artistic mapping of brightness or color. Favor black backgrounds, violet and cyan illumination, selective gold highlights, glass and metal.
