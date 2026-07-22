import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AppHeader from "@/components/AppHeader";
import Generator from "@/components/Generator";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: memberships } = await supabase
    .from("memberships")
    .select("role, club_id")
    .limit(1);

  const membership = memberships?.[0];
  if (!membership) redirect("/onboarding");

  const { data: club } = await supabase
    .from("clubs")
    .select("id, name")
    .eq("id", membership.club_id)
    .single();

  if (!club) redirect("/onboarding");

  return (
    <div className="min-h-full">
      <AppHeader clubName={club.name} role={membership.role} userEmail={user.email ?? ""} />
      <Generator clubId={club.id} />
      <footer className="no-print mx-auto max-w-7xl px-4 py-8 text-center text-xs text-slate-400">
        BoxProgram · Motor de variedad y anti-repetición · Datos en Supabase
      </footer>
    </div>
  );
}
