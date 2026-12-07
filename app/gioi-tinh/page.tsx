import ProfileWizard from "../profile-wizard";
import { redirect } from "next/navigation";
import { requireAccount } from "../../lib/account";

export const metadata = { title: "Chọn giới tính — Slow Dating" };

export default async function GenderPage() {
  const { row } = await requireAccount();
  if (!row.display_name || row.gender) redirect("/");
  return <ProfileWizard step="gender" name={row.display_name} gender={null} />;
}
