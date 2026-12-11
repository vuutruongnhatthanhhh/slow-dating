import FormSkeleton from "../../auth/form-skeleton";
import AuthShell from "../../auth/shell";

export default function Loading() {
  return <AuthShell home="/game" title="Cài đặt hồ sơ" description="Cập nhật tên, người bạn quan tâm và ảnh đại diện."><FormSkeleton rows={4} /></AuthShell>;
}
