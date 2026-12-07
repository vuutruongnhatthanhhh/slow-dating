import ProfileWizard from "./profile-wizard";
import { redirect } from "next/navigation";
import { requireAccount } from "../lib/account";

export const metadata = { title: "Đặt tên — Slow Dating" };

export default async function Home() {
  const { row } = await requireAccount();
  if (row.display_name) redirect(!row.gender ? "/gioi-tinh" : !row.interest ? "/quan-tam" : "/game");
  return <ProfileWizard step="name" name="" gender={row.gender} />;
}
