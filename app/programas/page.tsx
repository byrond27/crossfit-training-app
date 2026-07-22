import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AppHeader from "@/components/AppHeader";
import ProgramsList from "@/components/ProgramsList";

export default async function ProgramasPage() {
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

  const { data: programs } = await supabase
    .from("saved_programs")
    .select("id, name, status, scope, created_at, session_date, plan")
    .eq("club_id", club.id)
    .order("created_at", { ascending: false });

  return (
    <div className="min-h-full">
      <AppHeader clubName={club.name} role={membership.role} userEmail={user.email ?? ""} />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <h1 className="mb-1 text-xl font-bold text-slate-900">Programaciones</h1>
        <p className="mb-4 text-sm text-slate-500">
          Revisa y aprueba las rutinas. Solo las aprobadas están listas para la clase o el atleta.
        </p>
        <ProgramsList userId={user.id} initial={programs ?? []} />
      </main>
    </div>
  );
}
