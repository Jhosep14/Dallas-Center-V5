# Speech recognition assets

The browser runtime is from [Sherpaw 0.3.0](https://github.com/moeru-ai/sherpaw), an Apache-2.0-licensed WebAssembly wrapper around [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx). See the accompanying `LICENSE` file.

The model is the English [streaming Zipformer 20M](https://k2-fsa.github.io/sherpa/onnx/pretrained_models/online-transducer/zipformer-transducer-models.html), derived from [an Apache-2.0-licensed LibriSpeech model](https://huggingface.co/desh2608/icefall-asr-librispeech-pruned-transducer-stateless7-streaming-small). The encoder has been split into unchanged byte fragments to fit static-asset size limits; the worker joins them before loading.
