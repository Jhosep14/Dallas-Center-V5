# Homepage bear

`BearTracker` is used by `views/home.tsx`. Its required `beeBoundaryId` identifies the banner that contains the bee interaction; `label` provides the localized accessible description.

The bear uses a 1920 × 1080 SVG viewBox with bounded, independently animated pupils. Pointer movement controls its gaze; focused arrow-key controls remain available. Animation frames stop when the eyes settle, and reduced-motion preferences remove interpolation.

`BeeCursor` is portaled outside the artwork’s CSS mask and clipped to the banner. Its pointer listeners attach only to that banner. Leaving, scrolling, resizing, switching windows, or releasing touch clears the bee and trail. Reduced-motion preferences suppress the trail. Effects clean up listeners and animation frames when unmounted.

The `bear-base.webp` asset in `public/assets/bear` is used at runtime. It is adapted from the supplied video’s first frame, with the original pupils removed for animation. The live pupils remain layered over the artwork, and the bee was generated from the supplied reference. The source video is not needed at runtime.

Sizing lives only in `bee-cursor.module.css`: change `--bee-size` (currently 30px). Mobile uses `--bee-scale: .5`. The image has no width/height attributes, and its wrapper has no fixed dimensions. Percentage-based positioning keeps its center aligned with the trail. The banner’s `--bee-offset-y` CSS property controls the cursor offset. Short Tailwind utility groups live in the components. Longer styles use Tailwind in adjacent CSS Modules. JavaScript supplies live coordinates, clipping bounds, and trail progress through CSS custom properties.
