import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AppHeader from "@/components/AppHeader";
import TrackingManager from "@/components/TrackingManager";

export default async function SeguimientoPage() {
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
    .select("id, name, profile_type, level")
    .eq("club_id", club.id)
    .eq("active", true)
    .order("name");

  const { data: logs } = await supabase
    .from("results")
    .select("exercise_id, muscles, session_date")
    .eq("club_id", club.id)
    .order("session_date", { ascending: false })
    .limit(300);

  const { data: programs } = await supabase
    .from("saved_programs")
    .select("id, name, plan, session_date, scope")
    .eq("club_id", club.id)
    .eq("status", "approved")
    .order("session_date", { ascending: false })
    .limit(60);

  return (
    <div className="min-h-full">
      <AppHeader clubName={club.name} role={membership.role} userEmail={user.email ?? ""} />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <h1 className="mb-1 text-xl font-bold text-slate-900">Seguimiento</h1>
        <p className="mb-4 text-sm text-slate-500">
          Marca asistencia y registra qué hizo cada alumno. El análisis de carga muscular alimenta
          la programación para no sobrecargar semana a semana.
        </p>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <TrackingManager
          clubId={club.id}
          athletes={athletes ?? []}
          logs={logs ?? []}
          programs={(programs ?? []) as any}
        />
      </main>
    </div>
  );
}
