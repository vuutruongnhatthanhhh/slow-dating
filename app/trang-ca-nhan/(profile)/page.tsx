import PersonalProfile from "../personal-profile";
import { authenticatedClient, requireProfile } from "../../../lib/account";
import { profileActivity } from "../../../lib/activity";

export const metadata = { title: "Trang cá nhân — Slow Dating" };

async function loadActivity() {
  const auth = await authenticatedClient();
  return auth && profileActivity(auth.supabase);
}

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ muc?: string }> }) {
  const [{ profile }, activity, { muc }] = await Promise.all([requireProfile(), loadActivity(), searchParams]);
  if (!activity) throw new Error("Không thể tải hoạt động Slow Dating.");
  return <PersonalProfile profile={profile} {...activity} initialSection={muc === "da-cau" ? "caught" : "posts"} />;
}
