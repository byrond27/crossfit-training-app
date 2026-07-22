import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import OnboardingForm from "@/components/OnboardingForm";

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: memberships } = await supabase
    .from("memberships")
    .select("club_id")
    .limit(1);

  // Si ya pertenece a un club, va directo a la app
  if (memberships && memberships.length > 0) redirect("/");

  return <OnboardingForm />;
}
