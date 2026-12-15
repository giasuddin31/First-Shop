import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import Flash, { PageHeader } from "@/components/admin/Flash";
import { SubmitButton, ConfirmSubmit } from "@/components/admin/ui";
import { saveZone, deleteZone, addLocation } from "@/app/actions/admin/commerce";
import LocationRow from "@/components/admin/LocationRow";

export const metadata = { title: "ডেলিভারি চার্জ" };

export default async function Delivery({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("delivery.edit");
  const sp = await searchParams;
  const zones = await db.deliveryZone.findMany({ orderBy: { sortOrder: "asc" }, include: { locations: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }] } } });
  const zl = zones.map((z) => ({ id: z.id, name: z.name }));
  return (
    <div className="max-w-5xl">
      <PageHeader title="ডেলিভারি চার্জ (জেলা/জোন অনুযায়ী)" />
      <Flash sp={sp} />
      <p className="mb-4 text-sm text-gray-600">চেকআউটে কাস্টমার যে জেলা/এলাকা বাছাই করবে, সেটা যে জোনে আছে সেই জোনের চার্জ নিজে থেকে যোগ হবে। জোনের চার্জ বদলালে সাথে সাথে সব জায়গায় কার্যকর হবে।</p>
      <div className="space-y-4">
        {zones.map((z) => (
          <div key={z.id} className="card p-4">
            <form action={saveZone} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={z.id} />
              <div><label className="label">জোনের নাম</label><input name="name" defaultValue={z.name} className="input" /></div>
              <div><label className="label">চার্জ (৳)</label><input name="charge" type="number" min={0} defaultValue={z.charge} className="input w-28" /></div>
              <SubmitButton className="btn-primary text-sm">সেভ</SubmitButton>
            </form>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm text-teal-700">এই জোনের এলাকা/জেলা ({z.locations.length}টি)</summary>
              <div className="mt-2 grid gap-1 sm:grid-cols-2">
                {z.locations.map((l) => <LocationRow key={l.id} l={{ id: l.id, name: l.name, active: l.active, zoneId: z.id }} zones={zl} />)}
              </div>
            </details>
            {z.locations.length === 0 && <form action={deleteZone} className="mt-2"><input type="hidden" name="id" value={z.id} /><ConfirmSubmit className="text-xs text-red-600">জোন ডিলিট</ConfirmSubmit></form>}
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <form action={addLocation} className="card space-y-2 p-4">
          <h2 className="font-semibold">নতুন এলাকা/জেলা যোগ</h2>
          <input name="name" required placeholder="যেমন: কেরানীগঞ্জ (Keraniganj)" className="input" />
          <select name="zoneId" className="input">{zones.map((z) => <option key={z.id} value={z.id}>{z.name} — ৳{z.charge}</option>)}</select>
          <SubmitButton className="btn-primary text-sm">যোগ করুন</SubmitButton>
        </form>
        <form action={saveZone} className="card space-y-2 p-4">
          <h2 className="font-semibold">নতুন জোন</h2>
          <input name="name" required placeholder="জোনের নাম" className="input" />
          <input name="charge" type="number" min={0} required placeholder="চার্জ ৳" className="input" />
          <SubmitButton className="btn-primary text-sm">তৈরি করুন</SubmitButton>
        </form>
      </div>
    </div>
  );
}
