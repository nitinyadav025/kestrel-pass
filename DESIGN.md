---
name: Kestrel Pass
description: First-person trailhead and driving instruments for a Pacific Northwest road game
colors:
  paper: "#f6f7ef"
  mint: "#adf0d0"
  orange: "#ff834f"
  pine: "#10201f"
  coal: "#0a1415"
  frost: "#bed1c8"
  line: "#a4c6b32e"
  veil: "rgba(7,18,19,.79)"
typography:
  body:
    fontFamily: "Adwaita, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.45
spacing:
  edge: "clamp(18px,2.5vw,44px)"
---
# Kestrel Pass

## Overview

The first view is the game. Stand among wet pines looking toward three parked cars and the forest reserve sign. The green coupe sits straight ahead. Let players approach, listen to the starter, then follow the painted road. Preserve the cut wing on the trailhead and instruments.

## Colors

Use paper for primary readings and frost for supporting labels over pine and coal. Mint shows active controls and useful guidance. Reserve orange for instrument accents and attention. Keep the road paint warm against cool trees and gray sky. Body colors belong to the fleet definitions in src/sim/models.ts.

## Typography

Adwaita Sans regular and italic variable fonts ship as WOFF2 subsets in public/fonts. The source TTFs and license remain available. Use tabular numbers to keep readings steady and a heavier italic face for the wordmark and speed. Keep labels legible when render resolution drops.

## Layout

Keep the horizon and approach path clear. Place the location upper left, tools upper right, rotating map lower left, contextual prompt low center and driving instruments lower right. Respect safe insets and allow players to move touch controls per activity and orientation. Pause and inspection share the full window.

## Elevation & Depth

Place dark translucent surfaces behind controls that cross reflective paint or bright sky. Vehicle depth comes from shaped body sections, wheel openings, trim, glazing, cabin layers and reflected surroundings. Check both three-quarter views in the studio and the cockpit at road level.

## Shapes

Repeat the wing cuts, circular gauges, thin rings and short instrument ticks. Keep the analog dial silhouettes readable on narrow screens. Use the SVG paths in src/ui/icons.ts for tool actions.

## Components

The prompt follows vehicle proximity and ignition state. The map and minimap share road samples. Inspect uses the live vehicle geometry on a reflective studio floor. A native dialog hosts pause pages. Match transitions to the easing in src/ui/style.css and respect reduced motion.

## Do's and Don'ts

Preserve the on-foot opening, individual silhouettes, material contrast and usable steering room. Avoid decorative overlays in the driving line, baked text in the world view and generic substitutions for the fleet.

All shipping raster surfaces are produced locally at runtime. The seeded trees, terrain detail, signs, plates, instruments, vehicle finishes and maps use project geometry, canvas drawing and shader code under src/render, src/vehicles and src/ui. Reflections and shadows are render targets. There are no shipped bitmap files. Review captures come from the local production game via tests/playtest.mjs and are excluded from the game.
