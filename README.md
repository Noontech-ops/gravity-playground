# Gravity Playground

An interactive N-body gravity simulator. Click to place stars, drag to launch them, and watch orbital mechanics unfold in real time.

**[Live Demo](https://noontech-ops.github.io/gravity-playground/)**

## What it does

Drop celestial bodies onto a canvas and watch gravity do its thing. Bodies attract each other, form orbits, collide and merge, and occasionally collapse into black holes. Six preset scenarios let you explore classic orbital configurations.

## Features

- **N-body simulation** — every body pulls on every other body, no cheating
- **Velocity Verlet integration** — conserves energy far better than naive Euler
- **Slingshot launch** — click and drag to set direction and speed
- **Collision merging** — overlapping bodies merge with conserved mass and momentum
- **Black holes** — bodies above a mass threshold become black holes with accretion glow
- **6 preset scenarios** — Solar System, Binary Star, Asteroid Field, Galaxy, Figure Eight, Random Chaos
- **Adaptive time stepping** — smaller dt when bodies are close for accuracy
- **Gravitational softening** — prevents singularities at close approach
- **Zoom and pan** — scroll to zoom, middle-click or ctrl+click to pan
- **Touch support** — long press to place, pinch to zoom
- **Dark/light mode** — dark-first with one-click toggle

## Physics

The simulation uses Velocity Verlet integration with gravitational softening:

```
F = G * m1 * m2 / (r² + ε²)^(3/2) * r̂
```

Where ε is the softening length that prevents infinite forces at zero separation. Time steps adapt based on the minimum separation between any two bodies.

## Tech

Static site — vanilla HTML, CSS, and JavaScript. No build step, no dependencies. Canvas API for rendering with radial gradients for glow effects.

## License

MIT
