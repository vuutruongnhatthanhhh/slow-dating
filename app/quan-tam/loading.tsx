import FormSkeleton from "../auth/form-skeleton";
import AuthShell from "../auth/shell";

export default function Loading() {
  return <AuthShell title="Bạn quan tâm đến ai?"><FormSkeleton rows={3} /></AuthShell>;
}
