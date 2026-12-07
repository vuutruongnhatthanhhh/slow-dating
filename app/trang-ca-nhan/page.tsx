import PersonalProfile from "./personal-profile";
import { requireProfile } from "../../lib/account";
import { profileActivity } from "../../lib/activity";

export const metadata = { title: "Trang cá nhân — Slow Dating" };

export default async function ProfilePage() {
  const { profile, supabase } = await requireProfile();
  return <PersonalProfile profile={profile} {...await profileActivity(supabase)} />;
}
