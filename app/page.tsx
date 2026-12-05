import ProfileWizard from "./profile-wizard";

export const metadata = { title: "Đặt tên — Slow Dating" };

export default function Home() {
  return <ProfileWizard step="name" />;
}
