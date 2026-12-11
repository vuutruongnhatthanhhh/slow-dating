import FormSkeleton from "../../auth/form-skeleton";
import AuthShell from "../../auth/shell";

export default function Loading() {
  return <AuthShell home="/game" title="Đổi mật khẩu" description="Mật khẩu mới cần từ 8 đến 128 ký tự."><FormSkeleton rows={4} /></AuthShell>;
}
