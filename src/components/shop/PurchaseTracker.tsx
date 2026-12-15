"use client";
import { useEffect } from "react";
import { track, type TrackItem } from "@/lib/track-client";

/** থ্যাংক-ইউ পেজে Purchase — সার্ভার (CAPI) একই eventId দিয়ে আগেই পাঠিয়েছে, তাই ডুপ্লিকেট হয় না */
export default function PurchaseTracker({ orderId, orderNumber, value, items }: { orderId: string; orderNumber: number; value: number; items: TrackItem[] }) {
  useEffect(() => {
    const k = `purchase_fired_${orderId}`;
    if (localStorage.getItem(k)) return;
    const t = setTimeout(() => {
      track("Purchase", { items, value, eventId: `purchase-${orderId}`, orderId: String(orderNumber), skipServer: true });
      localStorage.setItem(k, "1");
    }, 600);
    return () => clearTimeout(t);
  }, [orderId, orderNumber, value, items]);
  return null;
}
