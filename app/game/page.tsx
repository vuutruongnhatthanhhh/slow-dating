import FishingGame from "./fishing-game";
import { requireProfile } from "../../lib/account";

export default async function GamePage() {
  const { profile, supabase } = await requireProfile();
  const [bottles, released] = await Promise.all([
    supabase.rpc("slow_dating_bottle_count"),
    supabase.from("slow_dating_posts").select("id", { count: "exact", head: true }).eq("published", true),
  ]);
  if (bottles.error || released.error) throw new Error("Không thể tải chai thư trong vịnh.");
  return <FishingGame profile={profile} initialBottleCount={bottles.data ?? 0} initialReleasedCount={released.count ?? 0} />;
}
