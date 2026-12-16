# Fieldlab — Magnetic fields

An interactive educational 3D laboratory for the magnetic fields of an infinite straight conductor, circular winding, and finite solenoid. All geometry is procedural; there are no external model or texture downloads.

Live site: [Fieldlab](https://ngduonq.github.io/field/). Pushes to `main` automatically test, build, and deploy to GitHub Pages through `.github/workflows/deploy.yml`.

[Cân dòng điện](https://ngduonq.github.io/field/#can-dong-dien) offers three Vietnamese simulations: a digital scale measuring the reaction on a U-shaped magnet, a wire suspended by two springs, and a lever balance with an adjustable counterweight. Orbit and zoom each 3D model, select a camera preset, or switch to the 2D diagram. Change current, field, wire length, angle and turns, then compare readings, plot the force and export measurements as CSV.

[Lực Lorentz](https://ngduonq.github.io/field/#luc-lorentz) simulates a particle in a uniform magnetic field. Explore circular, helical and straight paths, compare the force, radius and period, and practice finding the force direction with the left-hand rule.

[Từ thông](https://ngduonq.github.io/field/#tu-thong) models five ways to explore magnetic flux: rotating a loop, changing field strength or loop area, moving across a field boundary, and combining two regions with independent fields. Each model includes a 3D view and a live graph.

[Thắp sáng bóng đèn](https://ngduonq.github.io/field/#tu-thong-den) connects changing flux to Faraday induction through a moving magnet, a translating loop, and an AC generator. Compare open and closed circuits and read induced emf, current and lamp power.

[Bài 07 – Cảm ứng điện từ](https://ngduonq.github.io/field/#cam-ung-dien-tu) includes a galvanometer for Lenz’s law, a time-dependent Faraday experiment, and a side-by-side eddy-current damping demonstration.

## Run locally

Requires Node.js 22.12+ (or a supported newer LTS) and npm.

```bash
npm install
npm run dev
```

Open the localhost URL printed by Vite. For production:

```bash
npm test
npm run build
npx vite preview
```

`dist/` is a self-contained static website, suitable for a static web host. No API keys or backend are required. WebGL / hardware acceleration must be available. The app uses bundled dependencies and system fonts, with no runtime CDN dependencies.

## Included interactions

- Switch between straight conductor, circular loop and finite solenoid.
- Orbit, zoom, pan; front, back, top, side and isometric presets; camera reset and focus.
- Click components or choose them in the hierarchy. Hover the conductor for its name; persistent labels can be toggled.
- Independently hide layers, isolate components, restore all, and inspect technical information.
- Live current slider with sign reversal; radius, turns and solenoid length; movable radial/axial field probe.
- Solid, X-ray and wireframe modes; separated display layers; coordinate axes.
- Play, pause, restart, speed controls and automatic camera orbit.
- Export the current WebGL viewport as a PNG. Export includes 3D geometry, not HTML labels or surrounding UI.
- Responsive desktop/tablet/mobile UI with compact side-panel drawers.
- Lab notes, model assumptions and primary physics sources in the app.

## Project layout

```
src/
  App.tsx          UI, experiment state, educational content
  Scene.tsx        R3F scene, procedural meshes, animation, camera
  physics.ts      SI field calculations and streamline integration
  physics.test.ts Analytic and numerical physics checks
  main.tsx        React entry
  style.css       Tailwind import, responsive design system
index.html
vite.config.ts
tsconfig.json
package.json
package-lock.json
```

Stack: React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei, Tailwind CSS 4, Framer Motion, Lucide icons. UI styling combines Tailwind's pipeline with a custom CSS design system.

## Physics and conventions

SI units are used internally; geometry is scaled at 1 scene unit = 10 cm. For positive current a straight wire carries current along +y and B at +x points along −z. Circular windings use `(x, R cos θ, R sin θ)`, so increasing θ produces an axial field along +x. Negative current reverses both sets of direction cues.

The wire field is analytic: `B = μ₀I / (2πr)`. A finite visible wire represents an infinite ideal conductor; return leads are omitted.

The loop on-axis readout uses `Bₓ = μ₀NIR² / [2(R² + x²)^(3/2)]`. N ideal co-located turns are represented by one visible ring. Solenoid readout uses the finite thin-current-sheet formula with end effects. Its center value is `μ₀NI / [2√(R² + (L/2)²)]`, and approaches `μ₀NI/L` for a long solenoid.

Loop/solenoid streamlines use midpoint numerical Biot–Savart integration for ideal circular turns. They are traced with normalized midpoint steps in a meridional plane and replicated rotationally. Solenoid turns are rendered as a helix, whereas field tracing treats them as stacked closed loops. Leads, insulation, electron drift, heating and transient inductive effects are omitted. Sparse coils can differ from the smooth current-sheet readout. Line count is illustrative, not a calibrated density plot. Moving markers are direction cues, not moving magnetic particles or current drift speeds. Positive conventional current is opposite electron drift.

Exploded mode separates the conductor, probe and stage for inspection; it does **not** recalculate fields at these display offsets. The app identifies this explicitly. The stage has no magnetic effect. Copper is visual; no iron core is simulated. Air is approximated as vacuum. μ₀ = 4π×10⁻⁷ H/m is used as a close approximation under the post-2019 SI.

## Verification

`npm test` checks wire magnitude/direction and inverse-radius law, loop numerical/analytic agreement, current reversal, zero current, the long-solenoid limit, and convergence of discrete turns toward the finite current-sheet solution. `npm run build` type-checks and creates a production bundle.

Hardware/browser-dependent frame rate is not guaranteed. Rendering caps pixel ratio at 1.7, uses modest tube segments, caches field geometry by shape, and avoids React state updates in frame loops. Lower Field detail on slower devices. WebGL initialization errors show a fallback while numerical controls remain usable.

## Sources

- https://openstax.org/books/university-physics-volume-2/pages/12-2-magnetic-field-due-to-a-thin-straight-wire
- https://openstax.org/books/university-physics-volume-2/pages/12-4-magnetic-field-of-a-current-loop
- https://openstax.org/books/university-physics-volume-2/pages/12-6-solenoids-and-toroids
