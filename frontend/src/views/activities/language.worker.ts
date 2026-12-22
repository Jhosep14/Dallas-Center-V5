// Inference stays in this worker. Only static model files are fetched.
import {
  env,
  AutoTokenizer,
  AutoProcessor,
  AutoModelForCausalLM,
  WhisperForConditionalGeneration,
  TextGenerationPipeline,
  AutomaticSpeechRecognitionPipeline,
} from "@huggingface/transformers";

const local = new URL("/assets/vacation/models/", self.location.origin).href;
function setup(cached: boolean) {
  env.allowRemoteModels = !cached;
  env.allowLocalModels = cached;
  if (cached) {
    env.localModelPath = "/assets/vacation/models/";
    if (env.backends.onnx.wasm)
      env.backends.onnx.wasm.wasmPaths = {
        mjs: local + "ort-wasm-simd-threaded.asyncify.mjs",
        wasm: local + "ort-wasm-simd-threaded.asyncify.wasm",
      };
  }
  if (env.backends.onnx.wasm) env.backends.onnx.wasm.numThreads = 1;
}
// Explicit components work with self-hosted weights even when there is no
// remote model manifest or HEAD support for model file discovery.
async function whisper() {
  const id = "onnx-community/whisper-tiny.en";
  const [model, tokenizer, processor] = await Promise.all([
    WhisperForConditionalGeneration.from_pretrained(id, {
      device: "wasm",
      dtype: "q8",
      progress_callback: (event) => {
        if (event.status === "progress" && Number.isFinite(event.progress))
          self.postMessage({ progress: Math.round(event.progress) });
      },
    }),
    AutoTokenizer.from_pretrained(id),
    AutoProcessor.from_pretrained(id),
  ]);
  return new AutomaticSpeechRecognitionPipeline({
    task: "automatic-speech-recognition",
    model,
    tokenizer,
    processor,
  });
}
async function language() {
  const id = "LiquidAI/LFM2.5-230M-ONNX";
  const [model, tokenizer] = await Promise.all([
    AutoModelForCausalLM.from_pretrained(id, { device: "webgpu", dtype: "q4" }),
    AutoTokenizer.from_pretrained(id),
  ]);
  return new TextGenerationPipeline({
    task: "text-generation",
    model,
    tokenizer,
  });
}
let asr: Awaited<ReturnType<typeof whisper>> | undefined;
let model: Awaited<ReturnType<typeof language>> | undefined;

self.onmessage = async ({ data }) => {
  try {
    let result = "";
    if (data.type === "load") {
      setup(data.cached);
      if (data.task === "speech") asr = await whisper();
      else model = await language();
    } else if (data.type === "listen" && asr) {
      const output = await asr(data.samples);
      result = Array.isArray(output) ? output[0].text : output.text;
    } else if (data.type === "intent" && model) {
      // Classify just this turn. Never ask the model to invent the answer or award credit.
      const examples = `"I'm from Germany." => ANSWER
"Could you say it again?" => REPEAT
"What about you?" => QUESTION
"Hey there!" => GREETING
"Hi! I'm Alex." => ANSWER
"Sorry, I didn't get that." => REPEAT
"I live in Spain. And you?" => QUESTION
"Toronto." => ANSWER
`;
      const output = await model(
        examples + JSON.stringify(data.text.slice(0, 320)) + " =>",
        {
          max_new_tokens: 7,
          do_sample: false,
          return_full_text: false,
        },
      );
      const label = output[0].generated_text.trim().toLowerCase();
      result = label.startsWith("rep")
        ? "repeat"
        : label.startsWith("ques")
          ? "question"
          : label.startsWith("gre")
            ? "greeting"
            : "answer";
    } else throw new Error("Model not ready");
    self.postMessage({ result });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
