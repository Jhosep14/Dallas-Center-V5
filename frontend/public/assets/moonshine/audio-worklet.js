class SpeechAudioProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.packetSize = options?.processorOptions?.packetSize ?? 2048;
    this.buffer = new Float32Array(this.packetSize);
    this.offset = 0;
    this.startFrame = 0;
    this.flushed = false;
    this.port.onmessage = (event) => {
      if (event.data !== "flush" || this.flushed) return;
      this.flushed = true;
      const samples = this.buffer.slice(0, this.offset);
      this.port.postMessage({ samples, startFrame: this.startFrame, flushed: true }, [samples.buffer]);
    };
  }

  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input || this.flushed) return true;
    let position = 0;
    while (position < input.length) {
      if (this.offset === 0) this.startFrame = currentFrame + position;
      const count = Math.min(input.length - position, this.buffer.length - this.offset);
      this.buffer.set(input.subarray(position, position + count), this.offset);
      this.offset += count;
      position += count;
      if (this.offset === this.buffer.length) {
        const output = this.buffer;
        this.buffer = new Float32Array(this.packetSize);
        this.offset = 0;
        this.port.postMessage({ samples: output, startFrame: this.startFrame }, [output.buffer]);
      }
    }
    return true;
  }
}

registerProcessor("speech-audio-processor", SpeechAudioProcessor);
