import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/auth";
import LoginForm from "./LoginForm";
import { getSetting } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "অ্যাডমিন লগইন", robots: { index: false } };

export default async function LoginPage() {
  if (await currentAdmin()) redirect("/admin");
  const g = await getSetting("general");
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-gray-100 p-4">
      {g.logo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={g.logo} alt={g.siteName} className="h-10 w-auto" />
      )}
      <LoginForm />
    </div>
  );
}
