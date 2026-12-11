import FormSkeleton from "../auth/form-skeleton";
import AuthShell from "../auth/shell";

export default function Loading() {
  return <AuthShell title="Đăng nhập" description="Vào Slow Dating để tiếp tục những câu chuyện của bạn."><FormSkeleton rows={3} /></AuthShell>;
}
