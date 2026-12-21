"use client";
import { useEffect, useState } from "react";
import { requestGraphQL } from "@/graphql/core-client";
import Bedroom from "./bedroom";
import type { Track } from "./board";
import s from "./bedroom.module.css";

export default function Preview() {
  const [tracks, setTracks] = useState<Track[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const result = await requestGraphQL(
        "query ListenPlaceDemo { listenPlaceDemo { word place english spanish audio } }",
        {},
        { signal: controller.signal },
      );
      const data: Track[] = result.data?.listenPlaceDemo;
      if (data?.length !== 7) throw Error("Missing tracks");
      if (!controller.signal.aborted) setTracks(data);
    }
    load().catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, []);
  return tracks ? (
    <Bedroom tracks={tracks} />
  ) : (
    <main className={s.loading}>
      {failed ? (
        <>
          <p>No se pudo cargar la habitación.</p>
          <button onClick={() => location.reload()}>Reintentar</button>
        </>
      ) : (
        "Preparando la habitación…"
      )}
    </main>
  );
}
