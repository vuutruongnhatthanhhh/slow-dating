import { supabaseConfig } from "../../lib/supabase/config";
import { AuthForm } from "../auth/form";
import AuthShell from "../auth/shell";

export const metadata = { title: "Đăng ký — Slow Dating" };

export default function Register() {
  return <AuthShell>
    <AuthForm mode="register" configured={Boolean(supabaseConfig())} />
  </AuthShell>;
}
