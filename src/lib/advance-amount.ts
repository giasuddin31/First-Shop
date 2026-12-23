/** কত টাকা অগ্রিম: নির্দিষ্ট টাকা দেওয়া থাকলে সেটা, নাহলে ডেলিভারি চার্জ; অর্ডারের মোটের বেশি নয় */
export function advanceAmount(fixed: number, q: { deliveryCharge: number; total: number }) {
  return Math.min(q.total, fixed > 0 ? fixed : q.deliveryCharge);
}
