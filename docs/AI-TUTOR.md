# How Sophie runs the A1 introduction review

Open [Games → Assessment](http://localhost:3100/games/assessment) as an administrator and choose [Unit 1 · Hello!](http://localhost:3100/games/assessment/introductions). **Hear Sophie** plays a sample without starting the microphone. Choose **Female**, **Male** or **Any** to draw a fictional role. Read the ID and three objectives. **Meet Sophie** prepares speech recognition. Hold the microphone to speak, then release it. The same control interrupts Sophie while she is talking.

Sophie is a guided speaking partner. AI transcribes the learner’s voice, an optional small language model interprets the purpose of a turn, and the activity rules choose the next recorded line. This gives the author control over A1 vocabulary and exactly which answers earn credit. There is no live generation of new dialogue, open-ended chat, or pronunciation score.

## One turn, from sound to the next question

In this example the learner draws Alex Rivera, a fictional traveller. Sophie has already heard Alex’s name and how Alex feels. She asks “I'm from Australia. Where are you from?” The learner replies “I'm from Peru, but I live in Canada.”

```mermaid
flowchart TD
  A["Open Unit 1 and choose an ID group"] --> R["Admin check, then a random matching ID"]
  R --> B["Show the ID and three objectives covering eight details"]
  B --> C["Meet Sophie starts the review with hello"]
  C --> D["Play Warm MP3 and animate Sophie"]
  D --> E["Hold mic to speak or interrupt"]
  E --> F["Release mic or reach 20 seconds"]
  F --> G{"Cohere Nano loaded?"}
  G -- Yes --> H["Cohere Transcribe 2 Nano via WebGPU"]
  G -- No --> I["Whisper Tiny English via WebAssembly"]
  H --> J["Transcript and optional LFM intent"]
  I --> J
  T["Typed reply if mic setup fails"] --> J
  J --> K["Match all outstanding ID card facts"]
  K --> L{"Which line comes next?"}
  L -- "Question or repeat" --> M["Reply and return to current prompt"]
  L -- "More details needed" --> N["Ask for next missing detail"]
  M --> D
  N --> D
  L -- "All topics visited" --> O["Play bye and show feedback"]
  D -- "End session" --> P["Review details covered so far"]
```

The engine recognizes **origin** and **current country** in the same turn. It skips the separate question about Canada. The next prompt is `nationality`, so the player reads the subtitle from `lines.json` and plays [nationality.mp3](../frontend/public/assets/vacation/warm/nationality.mp3). The count moves from 2 to 4 of 8. Nationality still needs its own answer.

## Source map

All paths below point to the implementation in this checkout.

| Responsibility | Source | What to change there |
| --- | --- | --- |
| Admin navigation | [Games banner](../frontend/src/views/games/components/AccountBanner.tsx) · [Assessment layout](../frontend/src/app/games/assessment/layout.tsx) · [page](../frontend/src/views/games/assessment/assessment.tsx) | The admin link, route guard, unit list and activity cards |
| Unit registry | [units.ts](../backend/src/models/activities/units.ts) · [shared types](../shared/activities/assessment.ts) | Level, unit number, skill, descriptions, artwork and activity destination |
| Server access | [assessment.controller.ts](../backend/src/controllers/assessment.controller.ts) · [GraphQL schema and resolvers](../backend/src/graphql/core.ts) | Both `assessmentUnits` and `vacationAssessment` require an authenticated admin |
| Identity and objectives | [profiles.json](../backend/src/models/activities/vacation/profiles.json) · [briefing.json](../backend/src/models/activities/vacation/briefing.json) | Edit fictional identities and the groups of details learners need to share |
| Reusable components | [RoleId.tsx](../frontend/src/views/activities/RoleId.tsx) · [Briefing.tsx](../frontend/src/views/activities/Briefing.tsx) · [role-play.ts](../shared/activities/role-play.ts) | Sunrise ID layout, objectives dialog and their typed inputs |
| Speaking content | [activity.ts](../backend/src/models/activities/vacation/activity.ts) · [lines.json](../backend/src/models/activities/vacation/lines.json) | Random selection, examples, matching patterns, captions and scripts |
| Offline preparation | [render-voice.py](../backend/src/models/activities/vacation/render-voice.py) · [cache-models.mjs](../backend/src/models/activities/vacation/cache-models.mjs) | Kokoro voice, pace, MP3 export and optional local model cache |
| Screen and controls | [Unit 1 route](../frontend/src/app/games/assessment/introductions/page.tsx) · [vacation.tsx](../frontend/src/views/activities/vacation/vacation.tsx) | Activity loading, ID card, microphone, subtitles, replay, interruption and final review |
| Speech recognition | [speech.ts](../frontend/src/views/activities/speech.ts) · [language.worker.ts](../frontend/src/views/activities/language.worker.ts) | Microphone lifecycle, transcription, fallback and optional intent classification |
| Reusable dialogue rules | [speaking.ts](../shared/activities/speaking.ts) | Start, pending goals, retries, volunteered details and completion |
| Introduction-specific rules | [introductions.ts](../shared/activities/introductions.ts) | Normalize transcripts, recognize facts, parse spoken digits, respond to questions |
| Voice and animation | [dialogue.ts](../frontend/src/views/activities/dialogue.ts) · [Sophie.tsx](../frontend/src/views/activities/vacation/Sophie.tsx) · [scene CSS](../frontend/src/views/activities/vacation/vacation.module.css) | Play clips, measure volume, move lips, blink and position the character |
| Source artwork | [Sophie](../frontend/public/assets/vacation/sophie.png) · [Positano terrace](../frontend/public/assets/vacation/terrace.png) | The selected portrait and background. Changing the portrait may require moving the mouth and eyelid overlays |
| Regression tests | [Conversation tests](../backend/tests/vacation-review.test.ts) · [integration tests](../backend/tests/integration.test.ts) | Exercise the rubric with known answers and check who can fetch the activity |

## 1. Define the task and the answer key

The account has no gender field. The initial choice applies to this activity alone. The server uses `randomInt` to pick uniformly from the eligible fictional IDs. Female draws Mia or Emma, Male draws Alex or Daniel, and Any includes all four. Closing the dialog, replaying a prompt or retrying the microphone keeps the same role. **Try again** draws from the same group and can repeat a card.

Edit the eight text values in [profiles.json](../backend/src/models/activities/vacation/profiles.json). For example, changing Alex’s `city` to `Ottawa` updates the displayed city, the expected answer and the example “I live in Ottawa.” Keep phone numbers as strings. The `portrait` number picks a quadrant of [the artwork](../frontend/public/assets/vacation/portraits.png), numbered 0 to 3 from top left in reading order. Use the local backend with the new JSON and draw a fresh card to see changes. Active attempts keep their original data.

In [briefing.json](../backend/src/models/activities/vacation/briefing.json), each objective pairs its learner-facing title and text with a list of goal IDs. Those lists select which details to check and group the results at the end. Each selected ID must appear exactly once. Keep `name` in the introduction because the opening audio asks for it. The optional text model classifies the intent of a reply. The matching rules determine credit. Editing a card or regrouping objectives requires no model retraining or new voice tracks.

Here is the answer key for Alex’s role.

| Goal | Card | Example reply |
| --- | --- | --- |
| Name | Alex Rivera | My name is Alex Rivera. |
| Feeling | Great | I'm feeling great. |
| Country of origin | Peru | I'm from Peru. |
| Country of residence | Canada | I live in Canada. |
| Nationality | Peruvian | I'm Peruvian. |
| City | Toronto | I live in Toronto. |
| Job | Teacher | I'm a teacher. |
| Phone | 416 555 0142 | Four one six, triple five, oh one four two. |

The server sends the scenario through a single GraphQL query when a role is drawn. In [activity.ts](../backend/src/models/activities/vacation/activity.ts), `roleScenario()` builds examples and matching patterns from the selected profile. In [introductions.ts](../shared/activities/introductions.ts), `introductions()` rebuilds the matchers and indexes the recorded lines by ID. Normalization handles case, accents and apostrophes. A short “Peru” is enough when Sophie explicitly asks about origin. A volunteered country usually needs context such as “from Peru.” The phone matcher accepts spoken digits, “oh,” “double” and “triple.”

## 2. Produce the voice before the session

[render-voice.py](../backend/src/models/activities/vacation/render-voice.py) loads the local MLX Kokoro 82M model from VoiceStudio on Briana. It blends voice tensors and synthesizes every script entry. The approved **Warm** setting is 55% Heart, 30% Sarah and 15% Bella at 0.93× speed. The other recorded voice is unused. These excerpts show the configuration and the render call.

```python
'warm': ({'af_heart': .55, 'af_sarah': .30, 'af_bella': .15}, .93),
```

```python
chunks = list(model.generate(text=text, voice=str(voice), speed=speed, lang_code='a'))
```

The renderer checks the waveform, normalizes loudness with FFmpeg, and writes 24 kHz mono MP3 files at 96 kbps. The [Warm collection](../frontend/public/assets/vacation/warm/) includes [the sample](../frontend/public/assets/vacation/warm/sample.mp3), [opening](../frontend/public/assets/vacation/warm/hello.mp3), [country prompt](../frontend/public/assets/vacation/warm/origin.mp3), retries, reciprocal answers and a goodbye. Each filename corresponds to one key in the script. A learner’s computer only needs to play these clips.

To render a complete review copy without overwriting the game assets, run this from the repository root on the Mac with Briana mounted.

```sh
/Volumes/Briana/VoiceStudio/project/.venv/bin/python \
  backend/src/models/activities/vacation/render-voice.py \
  --output .local/sophie-review
```

The default output without `--output` is the public vacation asset folder. Use `--missing` only for new keys. It skips an edited sentence if an MP3 with the same name already exists. Regenerate changed lines so their speech and subtitles agree.

## 3. Listen and interpret in the browser

[Speech.prepare()](../frontend/src/views/activities/speech.ts) makes a brief microphone permission check and releases that stream before loading models. The browser checks for a local model cache. It may need a substantial first download. Static weights can be prepared ahead of time with `node backend/src/models/activities/vacation/cache-models.mjs`.

- With WebGPU, the browser tries Cohere Transcribe 2 Nano through `@vpalmisano/cohere-nano-web`. It requests verbatim English.
- If that model cannot initialize, a worker runs `onnx-community/whisper-tiny.en` with 8-bit weights on the CPU via WebAssembly. If the microphone or recognition setup fails, the screen offers a typed reply.
- Once Cohere loads, the browser can also load `LiquidAI/LFM2.5-230M-ONNX` with 4-bit weights. The worker sees only the current utterance, capped at 320 characters. It suggests answer, repeat, question or greeting. If unavailable, the text rules still run.

In [vacation.tsx](../frontend/src/views/activities/vacation/vacation.tsx), `press()` stops Sophie and begins a new recording. `release()` stops the recorder and audio tracks. Capture has a 20-second limit. Very short or quiet clips get a repeat prompt. The browser keeps the recording, transcript and attempt in memory. Network requests fetch account state, authored content, assets and model files. The application has no endpoint in this flow for uploading learner audio or posting a review grade.

## 4. Choose a reply and play it

The turn handler in [vacation.tsx](../frontend/src/views/activities/vacation/vacation.tsx) passes the transcript and optional intent to the shared engine.

```ts
async function submit(raw: string) {
  const run = epoch.current;
  setPhase("thinking");
  const intent = raw ? await speech.current?.intent(raw) : undefined;
  if (run !== epoch.current) return;
  setHeard(raw);
  void say(advance(vacation, attempt, raw, intent));
}
```

The epoch check discards stale work if the learner interrupts, ends or restarts. [advance()](../shared/activities/speaking.ts) evaluates every outstanding goal so one utterance can answer several questions.

```ts
for (const g of activity.goals) {
  if (answers[g.id] && answers[g.id] !== "unconfirmed") continue;
  const result = g.match(text, g === goal);
  if (result) {
    answers[g.id] = result;
    recognized = true;
  }
}
```

A question like “And you?” can queue an answer from Sophie before the next question. Silence and requests to repeat leave the retry available. An unmatched answer gets one rephrased question. A second miss marks the detail unconfirmed and moves on. The learner can still supply it later. A matching short answer and a full sentence each earn one detail.

```ts
const clip = (key: string) => "/assets/vacation/warm/" + key + ".mp3";
```

Inside `say()`, the line IDs become audio files through `await audio.play(next.prompts.map(clip))`. [Dialogue](../frontend/src/views/activities/dialogue.ts) decodes and caches the audio. A Web Audio analyser measures the energy in each buffer. [Sophie](../frontend/src/views/activities/vacation/Sophie.tsx) smooths that value and adjusts the SVG mouth on each animation frame. Blinking has its own timer. The mouth follows volume, so it approximates speech without predicting individual lip shapes. Replay repeats the current clips without advancing the attempt. Subtitles use the same text as the recordings.

## 5. Review the outcome and extend it

The feedback panel groups details as complete, short answer accepted, unconfirmed, or not covered. It suggests a full-sentence example for any detail that did not receive a full-sentence match. Transcription errors and unexpected paraphrases can affect this result. Treat it as feedback on the expected details. Formal grades would require separate server-side assessment and validation.

To reproduce the decision without audio, run this in the repository root.

```sh
node --import tsx --input-type=module <<'JS'
import profiles from './backend/src/models/activities/vacation/profiles.json' with { type: 'json' }
import { roleScenario } from './backend/src/models/activities/vacation/activity.ts'
import { introductions } from './shared/activities/introductions.ts'
import { begin, advance } from './shared/activities/speaking.ts'

const activity = introductions(roleScenario(profiles[0]))
let turn = begin()
for (const text of ["I'm Alex.", "I'm great.", "I'm from Peru, but I live in Canada."]) {
  turn = advance(activity, turn, text)
  console.log(text, turn.answers, turn.prompts)
}
JS
```

The final prompt list should be `["nationality"]`. For the full set of dialogue examples, run `node --import tsx --test backend/tests/vacation-review.test.ts`.

To add another unit, register the new activity in [units.ts](../backend/src/models/activities/units.ts) and place its route under [the admin layout](../frontend/src/app/games/assessment/). For another speaking activity, supply its own goals, reply patterns, script and recordings. Reuse the shared turn engine and speech components. The current introduction screen includes an ID card, a Positano setting and an eight-topic indicator. Adapt those pieces to the new situation. DRAGOP uses its own [listening script](../backend/src/models/games/listen-place/bedroom.json) and [renderer](../backend/src/models/games/listen-place/render-kokoro.py).
