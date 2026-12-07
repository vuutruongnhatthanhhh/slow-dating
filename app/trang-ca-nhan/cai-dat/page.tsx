import Image from "next/image";
import Link from "next/link";
import { requireProfile } from "../../../lib/account";
import AuthShell from "../../auth/shell";
import { characters } from "../../letters";
import SettingsForm from "./settings-form";

export const metadata = { title: "Cài đặt hồ sơ — Slow Dating" };

export default async function SettingsPage() {
  const { profile } = await requireProfile();
  return <AuthShell title="Cài đặt hồ sơ" description="Cập nhật tên, người bạn quan tâm và ảnh đại diện.">
    <div className="settings-avatar">
      <Image src={profile.avatarUrl ?? characters[profile.gender].portrait} alt="Ảnh đại diện hiện tại" width={62} height={62} unoptimized />
      <SettingsForm profile={profile} mode="avatar" />
    </div>
    <SettingsForm profile={profile} mode="details" />
    <Link href="/trang-ca-nhan" className="account-text-link settings-back">Về trang cá nhân</Link>
  </AuthShell>;
}
