# Moonshine Voice assets

These browser runtime files are from [Moonshine Voice 0.1.5](https://github.com/moonshine-ai/moonshine), distributed under the MIT License. The npm package is pinned in `package.json`.

The game uses the English Medium Streaming speech model, downloaded from Moonshine's model CDN by the runtime and cached by the browser. [Moonshine's model catalog](https://github.com/moonshine-ai/moonshine/blob/main/docs/models/available-models.md) lists that model under the MIT License. No game audio is sent to the model CDN.

The included `audio-worklet.js` is project code used to supply microphone samples to the worker.
