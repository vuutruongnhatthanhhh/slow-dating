import ProfileWizard from "../profile-wizard";
import { redirect } from "next/navigation";
import { requireAccount } from "../../lib/account";

export const metadata = { title: "Chọn người bạn quan tâm — Slow Dating" };

export default async function InterestPage() {
  const { row } = await requireAccount();
  if (!row.display_name || !row.gender || row.interest) redirect("/");
  return <ProfileWizard step="interest" name={row.display_name} gender={row.gender} />;
}
