// কুরিয়ার/ডেলিভারির সময় কত টাকা নিতে হবে — সব জায়গায় (কুরিয়ার API, ইনভয়েস, লেবেল, CSV) এই একটাই হিসাব
type Payable = { total: number; codCollected: boolean; advancePaid: number };

/** এখন কাস্টমারের কাছ থেকে আদায় বাকি (অগ্রিম/অনলাইনে পাওয়া টাকা বাদ) */
export function codDue(o: Payable) {
  return o.codCollected ? 0 : Math.max(0, o.total - o.advancePaid);
}

/** কুরিয়ার মোট কত ক্যাশ তোলে/তুলেছে — COD চার্জের হিসাবের জন্য (ডেলিভারড হলেও শূন্য হয় না) */
export function courierCash(o: Payable & { status: string }) {
  return o.codCollected && o.status !== "DELIVERED" ? 0 : Math.max(0, o.total - o.advancePaid);
}
