# Word Blast

This local A1 game covers Rooms and furniture. The preview uses English spelling and pronunciation with Spanish instructions, translations and review. It runs without an account and keeps scores in memory.

## Play

- Start with **CH_IR**, **FRID_E** and **BEDR_OM**. Shoot the gold **O** into **BEDR_OM** by clicking or tapping the gap. On a phone, hold a finger over a word to see its spelling before releasing.
- All 14 words and phrases share one spiral. Read each color left to right, or top to bottom on the steep sides. The letters and gaps change direction together.
- After the first shot, the chain cruises at 1.5× the original opening speed (0.213 marble diameters per second). The other 11 words roll through the green gate one marble at a time. The launcher, hints and keyboard selection only use complete groups on the board.
- Use the arrow keys to select a gap and Enter to shoot. Use Space or the smaller gold marble to swap letters. Escape pauses the game.
- Each mistake pushes the chain forward and keeps the same letter loaded. Consecutive completions award up to 500 points each. The last four phrases require two shots each.
- Freeze stops normal movement for seven seconds. Rewind moves the chain back up to four positions. Hint lights a valid target.
- Select an English word on the results screen to hear it again with sound enabled. Pronunciation uses a browser English voice. WebGL 2 draws the track and glass marbles.

## Vocabulary

The [deck model](../../../../../backend/src/models/games/word-blast/demo.model.ts) selects all 12 A1 entries in *Rooms in a home* plus *chair* and *table* from *Homes*. The source glossary remains under review. The demo supplies *silla* and *mesa* locally and leaves the original catalog intact. The preview query `wordBlastDemo` is disabled in production.

## Local verification

From the project root, start the app with an isolated database.

```sh
DALLAS_DATA_MODE=fixtures DALLAS_DATABASE_PATH="$(mktemp -d)/word-blast.sqlite" npm run dev
```

Open [the local preview](http://localhost:3100/design/word-blast). In a separate terminal run `node --import tsx tools/testing/word-blast.mjs` to play through the continuous 14-word queue in Chrome and check touch controls, missed shots, review and restart.

## Artwork

The two original, generated WebP assets sit behind the interactive scene. Three.js renders the marbles and brass rail. The canvas overlay draws the letters, targets, aiming guide and fragments.

### [Temple courtyard](../../../../public/assets/word-blast/temple.webp)

```text
Use case: stylized-concept. Asset type: final background environment texture of a luxurious realistic 3D ancient jungle temple adventure game. Full bleed 16:9 wide landscape. Straight down, true overhead view with NO horizon. Exquisite very high detail photorealistic game art, warm god rays from the upper left, rich emerald rainforest greenery and warm golden sunlight. The vast empty playing field in the middle is one flat, old brownish warm grey sandstone pavement. Large worn irregular square stone slabs, subtle seams and hairline cracks, subtle moss and occasional finely carved faded geometric details. In the very center, a single extremely faint weathered circular sun motif engraved flush on the paving stones, barely discernible. Most of the ground is even, comfortably mid-dark and open, offering a calm backdrop so colorful marbles can be added later. 
The narrow outermost edges and corners are very rich and alive, like the surrounding jungle spilling onto the floor of the lost temple. Dense, beautifully layered 3D tropical monstera, fern and banana leaves, lianas, ancient mossy carved ruined stone lintels with meander patterns, occasional tiny bright scarlet tropical flowers. A pair of small warm burning gold fire bowls on stone pedestals viewed from above, one at the far LEFT edge and one at the far RIGHT edge at 55 percent height. Both brazier centers within 3% from outer edges. Leave the central 88% of the screen clear of props. Broad diagonal dappled leaf shadows on the stone, amber rim light, rich atmospheric depth, top quality realistic materials. Strong contrast, a captivating archaeological fantasy atmosphere. NO path or tracks, no marbles or balls or characters whatsoever, NO letters, no numbers, NO game UI, no frames, no logo, no text.
```

### [Jade jaguar](../../../../public/assets/word-blast/jaguar.webp)

```text
Use case: stylized-concept. Asset type: a single isolated original hero asset for a realistic high-end jungle temple puzzle video game. Transparent background, square composition. A symmetrical front view of an exquisitely detailed ancient ceremonial JAGUAR HEAD idol, just the head with two round ears, broad feline snout and open round dark mouth surrounded by two short polished ivory fangs. A breathtaking sculptural 3D game icon. Made of carved dark forest green jade stone with chunky beveled shapes, etched swirls and spotted jaguar markings, lavish polished gold inlaid edges, studded gold ear ornaments and a brilliant luminous turquoise cut diamond on the center of its forehead. Big radiant aqua jewel eyes. Friendly fierce expression, regal and powerful, iconic readable silhouette, no gore. Compact rounded proportions, width and height approximately equal. Rich aged gold highlights, subtle scratches and chiseled forms, cinematic high contrast sculptural realism. Lighting from above left. Its gaping wide dark circular mouth at the lower center should be EMPTY — it is a launcher and a large colored ball will be added over the open mouth later in the game. The center of the mouth should be at about 71% of image height. The head fills most of the image with a little transparent margin on all sides. Face directly towards camera. Isolated head only, no neck, no body, no pedestal, no background, no halo, no feathers or foliage, no text, no letters, no numbers, no ball.
```
