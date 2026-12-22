"use client";

import { requestGraphQL } from "@/graphql/core-client";
import { HiddenWordsBoard, type Picture } from "../board";

async function demoRounds(signal: AbortSignal): Promise<Picture[][]> {
  const result = await requestGraphQL(
    "query HiddenWordsDemo { hiddenWordsDemo { id english src alt } }",
    {},
    { signal },
  );
  return result.data?.hiddenWordsDemo;
}

export default function Preview() {
  return <HiddenWordsBoard level="A1" loadRounds={demoRounds} />;
}
