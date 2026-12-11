import FormSkeleton from "../auth/form-skeleton";
import AuthShell from "../auth/shell";

export default function Loading() {
  return <AuthShell title="Chọn nhân vật."><FormSkeleton rows={2} /></AuthShell>;
}
