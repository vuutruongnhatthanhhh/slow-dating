import Link from "next/link";
import { requireProfile } from "../../../lib/account";
import AuthShell from "../../auth/shell";
import { characters } from "../../letters";
import SettingsForm, { AvatarSettingsForm } from "./settings-form";

export const metadata = { title: "Cài đặt hồ sơ — Slow Dating" };

export default async function SettingsPage() {
  const { profile } = await requireProfile();
  return <AuthShell home="/game" title="Cài đặt hồ sơ" description="Cập nhật tên, người bạn quan tâm và ảnh đại diện.">
    <AvatarSettingsForm currentAvatar={profile.avatarUrl ?? characters[profile.gender].portrait} />
    <SettingsForm profile={profile} />
    <Link href="/trang-ca-nhan" className="account-text-link settings-back">Về trang cá nhân</Link>
  </AuthShell>;
}
