# Words Per Minute

## Runtime contract

- Route: `/games/processing-information`
- Playable levels: A1+ through B2+
- One database reading is one replayable set with five sequential checkpoints.
- Each level contains 20 readings, divided into four progression blocks of five.
- Starting pace is 120 WPM at A1+, 150 WPM at A2/A2+, and 180 WPM from B1 upward.
- A correct response adds 30 WPM. A wrong response holds the pace and removes one of three lives.
- Words are released individually using `60000 / WPM` milliseconds per word.

## Source-level mapping

The uploaded databases describe the reading-language level, which is one step below the playable game level:

`A1 → A1+`, `A1+ → A2`, `A2 → A2+`, `A2+ → B1`, `B1 → B1+`, `B1+ → B2`, `B2 → B2+`.

Run `npm run ingest:wpm -- /path/to/source/directory` to validate and rebuild the seven runtime files.
