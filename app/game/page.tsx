import FishingGame from "./fishing-game";
import { requireProfile } from "../../lib/account";

export default async function GamePage() {
  const { profile, supabase } = await requireProfile();
  const { count, error } = await supabase.from("slow_dating_posts").select("id", { count: "exact", head: true });
  if (error) throw new Error("Không thể tải thư đã gửi.");
  return <FishingGame profile={profile} initialReleasedCount={count ?? 0} />;
}
