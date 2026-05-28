# Fix mindmap crash and rebuild with stable architecture


## Problem
The mindmap screen crashes the app immediately when entering the canvas. Three root causes:

1. **PanResponders created during render** — Both the canvas and each node create `PanResponder.create()` inside the render cycle. React Native can't handle native module calls during render, which crashes the app (often silently on iOS, hard crash on Android).

2. **Giant 4000x4000 SVG canvas** — The SVG layer that draws connectors uses a 4000×4000px canvas, which strains memory and the renderer. Combined with node drag updates that trigger re-renders, this can freeze or crash the app.

3. **Stale closure race conditions** — PanResponders cache internal callbacks at creation time, but the code reuses old responders even after state changes, leading to mismatched position calculations and potential NaN values in layout.

## Fix Plan

- [x] ### 1. Rewrite the drag system with `react-native-gesture-handler`
- [x] ### 2. Replace SVG connectors with simple View-based lines
- [x] ### 3. Centralize position state in a single ref-based store
- [x] ### 4. Keep the existing design and features

## Result
The screen won't crash, nodes will be draggable with live connector updates, and the interface will feel responsive.
