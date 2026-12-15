"use client";
import { useEffect } from "react";
import { track, type TrackItem } from "@/lib/track-client";

/** পেজ খুললে ViewContent ইভেন্ট */
export default function ViewTracker({ items, name }: { items: TrackItem[]; name: string }) {
  const key = items.map((i) => i.id).join(",");
  useEffect(() => {
    const t = setTimeout(() => track("ViewContent", { items, contentName: name }), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}
