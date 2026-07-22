import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function MembersPage() {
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
    .select("id, name, join_code, plan_status, plan_tier")
    .eq("id", membership.club_id)
    .single();
  if (!club) redirect("/onboarding");

  const { data: allMembers } = await supabase
    .from("memberships")
    .select("role, user_id, created_at")
    .eq("club_id", club.id);

  const ids = (allMembers ?? []).map((m) => m.user_id);
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, email, full_name")
    .in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);

  const profileById = new Map((profiles ?? []).map((p) => [p.id, p]));
  const isOwner = membership.role === "owner";

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-3xl px-4 py-8">
        <Link href="/" className="text-sm text-orange-600">
          ← Volver
        </Link>
        <h1 className="mt-2 text-xl font-bold text-slate-900">Miembros de {club.name}</h1>

        {isOwner && (
          <div className="mt-4 rounded-lg border border-orange-200 bg-orange-50 p-4">
            <p className="text-sm text-slate-700">
              Comparte este código para que otros coaches se unan a tu club:
            </p>
            <div className="mt-2 inline-block rounded-md bg-white px-3 py-1.5 font-mono text-lg font-bold tracking-widest text-slate-900 ring-1 ring-slate-200">
              {club.join_code}
            </div>
          </div>
        )}

        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Nombre</th>
                <th className="px-4 py-2.5">Email</th>
                <th className="px-4 py-2.5">Rol</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(allMembers ?? []).map((m) => {
                const p = profileById.get(m.user_id);
                return (
                  <tr key={m.user_id}>
                    <td className="px-4 py-2.5 font-medium text-slate-800">
                      {p?.full_name || "—"}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{p?.email || "—"}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          m.role === "owner"
                            ? "bg-orange-100 text-orange-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {m.role === "owner" ? "Dueño" : "Coach"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
          <div className="font-medium text-slate-700">Suscripción (próximamente)</div>
          <p className="mt-1">
            Plan actual: <span className="font-medium">{club.plan_tier}</span> ·{" "}
            {club.plan_status}. Aquí irá el cobro por club y por usuario ({ids.length}{" "}
            {ids.length === 1 ? "asiento usado" : "asientos usados"}).
          </p>
        </div>
      </div>
    </div>
  );
}
