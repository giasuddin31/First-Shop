import { currentAdmin } from "@/lib/auth";
import { saveUpload } from "@/lib/uploads";

export async function POST(req: Request) {
  const u = await currentAdmin();
  if (!u) return Response.json({ error: "লগইন করুন" }, { status: 401 });
  const form = await req.formData();
  const files = form.getAll("file").filter((f): f is File => f instanceof File);
  try {
    const urls = [];
    for (const f of files.slice(0, 20)) urls.push(await saveUpload(f));
    return Response.json({ urls });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
