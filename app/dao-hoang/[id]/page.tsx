import { notFound } from "next/navigation";
import { authenticatedClient, requireProfile } from "../../../lib/account";
import { findMatch, readMessages } from "../../../lib/matches";
import Island from "./island";

export const metadata = { title: "Đảo hoang — Slow Dating" };

async function loadIsland(id: string) {
  const auth = await authenticatedClient();
  if (!auth) return null;
  const [match, messages] = await Promise.all([findMatch(auth.supabase, id), readMessages(auth.supabase, id).catch(() => [])]);
  return match && { partner: match.partner, messages };
}

export default async function IslandPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ profile }, island] = await Promise.all([requireProfile(), loadIsland(id)]);
  if (!island) notFound();
  return <Island profile={profile} partner={island.partner} initialMessages={island.messages} />;
}
