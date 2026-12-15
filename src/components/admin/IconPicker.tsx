import { CATEGORY_ICONS } from "@/lib/category-icons";

/** ক্যাটাগরির আইকন বাছাই — না বাছলে ক্যাটাগরির ছবি ছোট করে দেখাবে */
export default function IconPicker({ name, defaultValue }: { name: string; defaultValue?: string | null }) {
  return (
    <fieldset>
      <legend className="label">সাইডবার আইকন</legend>
      <div className="grid grid-cols-6 gap-1.5">
        <label className="cursor-pointer" title="আইকন নেই (ছবি দেখাবে)">
          <input type="radio" name={name} value="" defaultChecked={!defaultValue} className="peer sr-only" />
          <span className="flex h-10 items-center justify-center rounded-lg border border-gray-200 text-[10px] leading-tight text-gray-500 peer-checked:border-brand peer-checked:bg-brand/10 peer-checked:ring-2 peer-checked:ring-brand/40 peer-focus-visible:ring-2">ছবি</span>
        </label>
        {Object.entries(CATEGORY_ICONS).map(([k, v]) => (
          <label key={k} className="cursor-pointer" title={v.label}>
            <input type="radio" name={name} value={k} defaultChecked={defaultValue === k} className="peer sr-only" />
            <span className="flex h-10 items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50 peer-checked:border-brand peer-checked:bg-brand/10 peer-checked:ring-2 peer-checked:ring-brand/40 peer-focus-visible:ring-2">
              <v.icon size={18} style={{ color: v.color }} />
            </span>
          </label>
        ))}
      </div>
      <p className="mt-1 text-xs text-gray-500">মাউস রাখলে আইকনের নাম দেখাবে। আইকন না বাছলে উপরের ছবিটা ছোট করে দেখাবে।</p>
    </fieldset>
  );
}
