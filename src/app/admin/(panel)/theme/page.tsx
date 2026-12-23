import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getDraftSettings } from "@/lib/draft";
import Flash, { PageHeader } from "@/components/admin/Flash";
import ThemePicker from "@/components/admin/ThemePicker";

export const metadata = { title: "কালার থিম" };

export default async function Theme({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("settings.edit");
  const [sp, live, draft] = await Promise.all([searchParams, getSettings("theme"), getDraftSettings("theme", "general")]);
  return (
    // খসড়া বাতিল করলে ফর্মের ঘরগুলো যেন লাইভ মানে ফেরে, তাই key
    <div key={sp.discarded} className="max-w-5xl">
      <PageHeader title="কালার থিম" />
      <Flash sp={sp} />
      <ThemePicker live={live.theme.id} draft={draft.theme.id} brand={draft.general.primaryColor} accent={draft.general.accentColor} />
    </div>
  );
}
