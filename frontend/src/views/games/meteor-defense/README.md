# Meteor Defense · A1

This standalone local practice demo lives at [/design/meteor-defense?mode=en](http://localhost:3100/design/meteor-defense?mode=en) for English copying and [/design/meteor-defense?mode=es](http://localhost:3100/design/meteor-defense?mode=es) for Spanish prompts. Switch the prompt language at any time. Type English in both modes. On a phone, tap the input to bring up the keyboard. The first keystroke starts time. Matching ignores case and requires the source spelling, including the hyphen in T-shirt.

A correct initial selects a target. Backspace releases it when the input is empty. In translation mode the light bulb reveals a letter of the closest target or the selected one. A wrong letter leaves the correct prefix in place and resets the streak. The last letter launches automatically and prevents that target from costing a life. Escape or pause freezes play. The demo needs WebGL 2 and uses Web Audio for synthesized sound effects.

## Practice data

The [backend model](../../../../../backend/src/models/games/meteor-defense/demo.model.ts) samples 40 of the 316 single words in the shared A1 collection, across its twelve units. It excludes 47 entries with spaces. It uses A1 catalog translations and [demo-only Spanish supplements](../../../../../backend/src/models/games/meteor-defense/demo-spanish.json). Both sources still need review. Each of five waves has eight distinct English initials and gradually longer words. The preview has no catalog entry, quota, saved scores or classroom results.

Completed targets earn 100 points times a multiplier that rises every three consecutive hits, up to five. Typing speed uses completed characters divided by five per active minute. Accuracy compares completed letters against completed letters plus typing errors and the letters of missed words. Finishing all five waves with a life left wins.

Run the normal local app for the design preview. For browser checks use a disposable fixture database and run `node tools/testing/meteor-defense.mjs` from the project root. The test refuses live data. The preview query is disabled on production backends.

## Artwork

The launcher, interceptors and rotating meteorites are Three.js meshes. The flames use a procedural shader. The two textures below were generated with the built-in ImageGen tool and encoded as WebP.

### [Valley background](../../../../public/assets/meteor-defense/valley.webp)

```text
Use case: stylized-concept. Asset type: finished cinematic environment background plate for a high-end realistic 3D video game, widescreen 16:9 landscape 2048x1152. NO words, gameplay objects, or interface. 
Photorealistic blue hour at a remote air defense base in a vast mountain valley. A majestic, cobalt midnight sky fills the upper 70 percent of the frame, very dark navy blue overhead, subtly scattered sharp tiny stars, wispy atmospheric midnight-blue clouds soft and very sparse around the edges only. A single clearly detailed luminous pale blue-white gibbous moon in upper right at x=85%, y=23%, small, diameter 5% of frame width, atmospheric halo. Lots of clear calm empty negative space across the entire sky. Down low between two mountain ranges thin fading apricot sunset glows brightly along horizon just above mountains, gradients through muted violet and rich indigo blue. Snow-covered craggy sharp alpine mountain ranges, glacial rock detail lit up by cool moonlight along the lower left and lower right edges. Valley center opens into hazy layers of more distant mountains with scattered tiny warm golden city lights far below. 
BOTTOM quarter: From ground level an elevated modern military outpost on a broad flat dark gritty concrete runway, symmetrical looking out towards that deep valley. In the distance at extreme left a slender lattice communications tower with tiny red blinking lights and small military buildings with warm yellow window lights, a few large satellite radar dishes on the far right silhouetted against the landscape. Low angular concrete safety barriers along the edges. Rows of small glowing amber runway beacons dot both sides, glints in the damp asphalt. The bottom 16 percent is empty textured dark tarmac with weathered faded yellow parking lines inset on the sides running away from the viewer, center clear to park a vehicle later. No vehicles, no launchers, no foreground objects at all in center. No people. No shooting stars, no meteors or streaks, no weapons, no explosions, no labels, no borders. High-budget video game environment, highly realistic lighting, crisp clarity, deep shadows with painted-in detail, dramatic atmospheric depth, premium film still.
```

### [Meteorite material](../../../../public/assets/meteor-defense/basalt.webp)

```text
Use case: stylized-concept. Square seamless game material texture for 3D meteorites. A flat edge-to-edge, orthographic, straight down texture map of a VERY craggy volcanic black basalt crust with angular charred, pitted fragments, dense photoreal rock detail, ashy ridges catching cool silver light, extremely hot molten orange and golden lava glowing through a few branching jagged cracks with intense fiery hot orange rims under rocks. Coarse chunky irregular formations with groups of smaller rocks. Approximately 8 main large chunks and plenty of detail. 85% dark charcoal and medium cool gray stony rocks, 15% incandescent orange fissures distributed evenly across image. High contrast and intense saturation in the cracks. No background, no sky or horizon, no space, no perspective, no framing, no round shape, no ball, no asteroid object, no fire plume, no text. Should tile on all sides. AAA high fidelity photoreal game texture.
```

