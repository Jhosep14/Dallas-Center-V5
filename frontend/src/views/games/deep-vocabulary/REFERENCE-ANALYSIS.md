# Reference Analysis — Deep Vocabulary

## 1. Reference State & Composition Analysis
- **Source Canvas**: Widescreen 1440×900 desktop viewport. Ocean background spans full bleed.
- **Submarine Position**: Upper-right third (`x: 72%, y: 28%`).
- **HUD Placement**: Score at top-left (`SCORE 1420`), 3 Heart icons at top-right, vertical depth rail along right edge (`0m ... 500m`).
- **Prompt Placement**: Center-left lower area (`x: 35%, y: 55%`). Large sans headline (`SUMERGIRSE` or `PROFOUND`).
- **Answer Controls**: Stacked 2-choice buttons in lower-center area (`x: 50%, y: 75%`).

## 2. Animation & Particle Model
- **Normal Cruise**: Downward particle drift (speed ~2px/frame). Submarine subtle bobbing animation (`Math.sin(time)`).
- **Speed Streaks (Correct Answer)**: 45 vertical speed streaks, high alpha, downward speed spikes to 18px/frame. `SPEEDY ANSWER +52` popup animation.
- **Slow Down (Incorrect Answer)**: Background motion slows down (0.5px/frame), screen flash red overlay, life heart disappears.

## 3. Rendering Layer Stack
1. Deep sea ocean gradient (Dark teal `#041725` to `#0d4859`).
2. Caustic light rays & background sea flora silhouettes.
3. Vertical bubble particle stream & speed line particles.
4. Submarine vector vehicle sprite with glowing headlight & bubble exhaust.
5. DOM Overlay (HUD, Prompt, Choice panels, Feedback toasts).
