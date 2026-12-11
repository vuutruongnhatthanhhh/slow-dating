import Link from "next/link";
import { requireAccount } from "../../../lib/account";
import AuthShell from "../../auth/shell";
import ChangePasswordForm from "./form";

export const metadata = { title: "Đổi mật khẩu — Slow Dating" };

export default async function ChangePasswordPage() {
  await requireAccount();
  return (
    <AuthShell home="/game" title="Đổi mật khẩu" description="Mật khẩu mới cần từ 8 đến 128 ký tự.">
      <ChangePasswordForm />
      <Link href="/trang-ca-nhan" className="account-text-link settings-back">Về trang cá nhân</Link>
    </AuthShell>
  );
}
