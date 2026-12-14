import FishingGame from "./fishing-game";
import { authenticatedClient, requireProfile } from "../../lib/account";
import { listMatches } from "../../lib/matches";

async function loadBay() {
  const auth = await authenticatedClient();
  if (!auth) return null;
  const [bottles, released, matches] = await Promise.all([
    auth.supabase.rpc("slow_dating_bottle_count"),
    auth.supabase.from("slow_dating_posts").select("id", { count: "exact", head: true }).eq("published", true),
    listMatches(auth.supabase).catch(() => []),
  ]);
  if (bottles.error || released.error) throw new Error("Không thể tải chai thư trong vịnh.");
  return { bottles: bottles.data ?? 0, released: released.count ?? 0, matches };
}

export default async function GamePage() {
  const [{ profile }, bay] = await Promise.all([requireProfile(), loadBay()]);
  return <FishingGame profile={profile} initialBottleCount={bay?.bottles ?? 0} initialReleasedCount={bay?.released ?? 0}
    initialMatches={bay?.matches ?? []} />;
}
