import { saveSettingsForm } from "@/app/actions/admin/settings";
import { SubmitButton } from "./ui";
import { SingleMedia } from "./MediaInput";
import type { SettingKey } from "@/lib/settings";

export type Field =
  | { name: string; label: string; type?: "text" | "number" | "password" | "url" | "color"; hint?: string; placeholder?: string }
  | { name: string; label: string; type: "textarea" | "code"; hint?: string; rows?: number; placeholder?: string }
  | { name: string; label: string; type: "checkbox"; hint?: string }
  | { name: string; label: string; type: "image"; hint?: string }
  | { name: string; label: string; type: "select"; options: [string, string][]; hint?: string };

/** সেটিংস ফর্ম — ঘরের তালিকা দিলেই ফর্ম তৈরি */
export default function SettingsForm({ id, settingKey, values, fields, back, title, description }: {
  id?: string; settingKey: SettingKey; values: Record<string, unknown>; fields: Field[]; back: string; title?: string; description?: React.ReactNode;
}) {
  return (
    <form id={id} action={saveSettingsForm} className="card scroll-mt-20 space-y-4 p-5">
      <input type="hidden" name="_key" value={settingKey} />
      <input type="hidden" name="_back" value={back} />
      {title && <h2 className="text-lg font-semibold">{title}</h2>}
      {description && <div className="text-sm text-gray-600">{description}</div>}
      {fields.map((f) => {
        const v = values[f.name];
        if (f.type === "checkbox")
          return (
            <div key={f.name}>
              <input type="hidden" name={`_has_${f.name}`} value="1" />
              <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name={f.name} defaultChecked={!!v} /> {f.label}</label>
              {f.hint && <p className="ml-6 text-xs text-gray-500">{f.hint}</p>}
            </div>
          );
        return (
          <div key={f.name} id={`${settingKey}-${f.name}`} className="scroll-mt-20">
            {f.type === "image" ? (
              <SingleMedia name={f.name} label={f.label} defaultValue={String(v || "")} />
            ) : (
              <>
                <label className="label">{f.label}</label>
                {f.type === "textarea" || f.type === "code" ? (
                  <textarea name={f.name} rows={f.rows || 3} defaultValue={String(v ?? "")} placeholder={f.placeholder} className={`input ${f.type === "code" ? "font-mono text-xs" : ""}`} spellCheck={f.type !== "code"} />
                ) : f.type === "select" ? (
                  <select name={f.name} defaultValue={String(v ?? "")} className="input">{f.options.map(([val, l]) => <option key={val} value={val}>{l}</option>)}</select>
                ) : f.type === "color" ? (
                  <input type="color" name={f.name} defaultValue={String(v || "#000000")} className="h-10 w-20 rounded border" />
                ) : (
                  <input name={f.name} type={f.type || "text"} step={f.type === "number" ? "any" : undefined} defaultValue={String(v ?? "")} placeholder={f.placeholder} className="input" autoComplete="off" />
                )}
              </>
            )}
            {f.hint && <p className="mt-1 text-xs text-gray-500">{f.hint}</p>}
          </div>
        );
      })}
      <SubmitButton>সেভ করুন</SubmitButton>
    </form>
  );
}
