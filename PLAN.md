# Rebuild BJJ Game Map — Tactical Flow Explorer

## Features

- [x] **Tactical Canvas** — An interactive graph where each technique is a node with a distinct shape based on its type: positions are rounded rectangles with a subtle glow, submissions are circles with an aggressive accent, sweeps are diamonds, escapes are hexagons, and transitions are compact pills
- [x] **Live Dragging & Smart Connectors** — Drag any node to reposition it while curved Bezier connectors update in real-time, keeping start and end points pinned to node edges. The canvas pans freely when you drag empty space
- [x] **Reaction Labels on Connections** — Each connector can carry a label like "Opponent stacks" or "Opponent steps back" showing directly on the line, turning the map into a decision tree
- [x] **Focus Mode** — Toggle to spotlight only the selected node and its immediate connections; everything else fades into the background so you can study one tactical scenario at a time
- [x] **Level-Based Node Colors** — Nodes show their difficulty level through color: green for beginner, amber for intermediate, coral for advanced — making your game plan readable at a glance
- [x] **Bottom Context Panel** — Tapping a node slides up a clean panel showing the technique name, category, level, and quick actions (add a branch, delete, or deselect)
- [x] **Zoom Controls** — Pinch or use the +/- buttons to zoom from 30% to 250%, with a reset button to snap back to full view
- [x] **Strategy List** — Browse all your saved game plans, create new ones, and delete old ones from a polished card-based list

## Design

Dark mode throughout with a tactical, athletic feel. The background is a deep near-black (#0D0D0F), surfaces use dark gray (#16161A), and the accent is a sharp cyan (#00D4FF). Nodes glow softly with their level color when unselected, and light up with a bright cyan ring when selected. Connectors are semi-transparent cyan curves that animate as nodes move. The interface uses soft shadows, smooth springs for transitions, and haptic feedback on every interaction. The overall vibe is premium and focused — like a chess analysis app crossed with fight strategy software.

## Screens

1. [x] **Strategy List** — Shows all saved game plans as cards with name, description, technique count, and a category-colored icon. A prominent gradient button at the top creates new strategies. Empty state shows a helpful illustration.

2. [x] **Tactical Canvas** — The main interactive screen with a header (back button, strategy name, focus mode toggle, add node button), the graph area with draggable nodes and live connectors, zoom controls floating on the right, and a bottom instruction bar that guides first-time use.

3. [x] **Bottom Context Panel** — Slides up when a node is selected, showing the technique name, category badge, level indicator, and action buttons (add linked technique, delete node, deselect).

4. [x] **Add Node Modal** — A bottom sheet listing all techniques from the vault, each showing category color bar, name, level tag, and an "Added" indicator if already in the current strategy. Tapping adds the node connected to the currently selected parent.

5. [x] **New Strategy Modal** — A centered dialog with name and optional description fields, plus a create button.
