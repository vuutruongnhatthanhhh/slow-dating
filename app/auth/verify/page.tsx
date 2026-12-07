import Link from "next/link";
import { VerifyForm } from "../form";
import AuthShell from "../shell";

export const metadata = { title: "Xác thực email — Slow Dating" };

export default async function Verify({ searchParams }: { searchParams: Promise<{ type?: string; token_hash?: string }> }) {
  const { type, token_hash: token } = await searchParams;
  const valid = (type === "email" || type === "recovery") && typeof token === "string" && /^[\w-]{32,160}$/.test(token);
  return <AuthShell title={type === "recovery" ? "Xác thực đặt lại mật khẩu" : "Xác nhận email"}
    description={valid ? "Bấm nút bên dưới để tiếp tục với Slow Dating." : "Liên kết không hợp lệ hoặc đã hết hạn."}>
    {valid ? <VerifyForm type={type} token={token} /> : (
      <Link className="account-text-link" href={type === "recovery" ? "/forgot-password" : "/resend-confirmation"}>Yêu cầu liên kết mới</Link>
    )}
  </AuthShell>;
}
