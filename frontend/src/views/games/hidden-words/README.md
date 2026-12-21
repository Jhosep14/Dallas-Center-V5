# Hidden Words

## Route & Metadata
- **Route**: `/games/hidden-words`
- **Name**: Hidden Words
- **Target Levels**: A1, A1+, A2, A2+, B1, B1+, B2, B2+
- **Stages**: 4 Matryoshka dolls (Stage 1: 3 pictures, Stage 2: 4 pictures, Stage 3: 5 pictures, Stage 4: 6 pictures)
- **Image Pool**: 9 approved words from the active three-unit block; images are assigned only after the vocabulary review and selected words may repeat in later stages for reinforcement.
- **Lives**: 3 lives
- **XP Policy**: 100 XP daily goal contributor, +20 XP completion bonus

## Gameplay Mechanics
1. **Direct play state**: The game opens immediately on the matching scene, as requested for the desktop demo. The earlier editorial memory-preview reference remains visual research only; it is not a blocking intro screen.
2. **Active Recall Stage**: Warm faceted-paper background (`#ebd2a0`). Top HUD shows score, current target word chip, and 3 heart lives.
3. **Matching & Saving**: User taps the image tile matching the target word. Correct image tile travels smoothly into the doll's pocket.
4. **Doll Growth / Containment**: When a doll is full, the next larger doll reveals itself and visually swallows/contains the smaller doll.
5. **Completion**: Clearing all 4 doll stages displays all 4 dolls ordered by size with final score and +20 XP bonus.

## Asset Provenance
- Faceted paper background: SVG procedural low-poly geometric gradients.
- Photo pairing: one curated, local Unsplash-derived asset per vocabulary word at `public/assets/vocabulary/`. `app/modules/vocabulary/assets/vocabularyImages.ts` keeps the word, source page, photographer, alt text, and local file together. There is no random image lookup at runtime.
- Matryoshka Doll Rig: Multi-layered CSS/vector illustrations of traditional nesting dolls with painted floral & geometric aprons.
