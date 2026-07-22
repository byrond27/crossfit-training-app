import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AppHeader from "@/components/AppHeader";
import AthletesManager from "@/components/AthletesManager";

export default async function AlumnosPage() {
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

  const { data: athletes } = await supabase
    .from("athletes")
    .select("*")
    .eq("club_id", club.id)
    .order("created_at", { ascending: false });

  const { data: maxRows } = await supabase
    .from("maxes")
    .select("athlete_id, lift, value")
    .eq("club_id", club.id);
  const initialMaxes: Record<string, Record<string, number>> = {};
  for (const r of maxRows ?? []) {
    (initialMaxes[r.athlete_id] ??= {})[r.lift] = Number(r.value);
  }

  return (
    <div className="min-h-full">
      <AppHeader clubName={club.name} role={membership.role} userEmail={user.email ?? ""} />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <h1 className="mb-1 text-xl font-bold text-slate-900">Alumnos</h1>
        <p className="mb-4 text-sm text-slate-500">
          Cada alumno tiene su perfil, nivel y limitaciones. El motor usa esto para adaptar sus rutinas.
        </p>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <AthletesManager
          clubId={club.id}
          initial={(athletes ?? []) as any}
          initialMaxes={initialMaxes}
        />
      </main>
    </div>
  );
}
