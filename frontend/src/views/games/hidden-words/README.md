# Hidden Words

The [catalog entry](./hidden-words.tsx) and [A1 preview](./preview/preview.tsx) share the same [board](./board.tsx), [3D scene](./doll-scene.ts) and [artwork](./ARTWORK.md).

## Playing

Choose the picture that matches the English prompt by clicking, tapping or pressing its number. A correct choice earns 100 in-game points. The doll opens at its painted seam and the picture drops inside. A mistake removes a heart and leaves the same prompt in place.

Four dolls hold 3, 4, 5 and 6 pictures. Their respective scales are 50%, 60%, 70% and 80% of the original responsive sizes. Each completed doll nests inside the next. The game ends after 18 matches or three lost hearts. Reduced motion and browsers without WebGL 2 use the static artwork.

## Content and progress

- `/games/hidden-words` uses the catalog session, level, progress block and server-selected exercise. Approved image reviews take precedence over local photos. The catalog level selector lets administrators choose a level before starting.
- Starting a game uses its daily play. The result records matches out of 18 against the assigned set. The back arrow and results link return to the catalog.
- `/design/hidden-words` is the local A1 design preview with unlimited replay. It uses its own demo query and does not consume a daily play or record progress.
- The backend test in `backend/tests/hidden-words.test.ts` checks all eight levels for correct stage sizes, distinct choices and existing local photo files.
