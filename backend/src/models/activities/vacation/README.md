# Nice to meet you!

Sign in as an admin and open [Games → Assessment → Unit 1](http://localhost:3100/games/assessment/introductions). See [Sophie’s workflow and code](../../../../../docs/AI-TUTOR.md). The review uses a fictional ID card and keeps feedback in the browser.

## Content and playback

- Edit [profiles.json](profiles.json) to change role names, feelings, places, nationalities, jobs and fictional phone numbers. Use a unique string ID for each role. The `portrait` index selects one of four portraits in reading order, starting at 0. The `gender` field controls the matching pool. A learner can choose either pool or draw from all four for this attempt.
- Edit [briefing.json](briefing.json) to change the instructions, objective groups and feedback headings. Each objective’s `goals` lists the details that count toward it. Keep `name` and use each selected key once.
- [activity.ts](activity.ts) draws a card and generates all accepted facts and examples from that record. The admin-only `vacationAssessment(group: ...)` query sends the assigned ID, objectives, goals and script together. Start a fresh attempt after editing. Only changes to Sophie’s spoken lines in [lines.json](lines.json) require new recordings.
- The shared practice logic in `shared/activities/` handles volunteered facts, short answers, questions, silence, retries and end feedback. Scores are local practice feedback. No transcript, recording or attempt is sent back to the application.
- Sophie uses the approved Warm voice (option A) for the sample, dialogue and replays. Bright remains an unused recording set. The portrait and terrace are approved.
- The microphone is push-to-talk. Pressing it cuts off the current dialogue. The browser chooses among the authored recordings. The local model can suggest the intent of a reply. Only the ID card rules determine coverage. This preview does not generate arbitrary dialogue or grade pronunciation.

## Local preparation

The web client uses Cohere Transcribe 2 Nano with WebGPU, plus LFM2.5-230M for intent classification when available. Browsers without a compatible GPU use Whisper Tiny English with WebAssembly and the rule-based dialogue. A typing fallback is available when the microphone cannot start.

To prefetch the model files for local hosting, run this optional command from the project root. The cache is ignored by Git. Without it, the browser requests the public model files on first use.

```sh
node backend/src/models/activities/vacation/cache-models.mjs
```

To regenerate both sets of recordings with the existing VoiceStudio installation, run the following command. Add `--missing` to record only new lines. Add `--fixtures .local/vacation-fixtures` for synthetic student speech.

```sh
/Volumes/Briana/VoiceStudio/project/.venv/bin/python backend/src/models/activities/vacation/render-voice.py
```

Run `node --import tsx --test backend/tests/vacation-review.test.ts` for the local scenario checks.
