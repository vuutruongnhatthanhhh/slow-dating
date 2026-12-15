import { notFound } from "next/navigation";
import { authenticatedClient, requireProfile } from "../../../../lib/account";
import { findMatch, partnerLetters } from "../../../../lib/matches";
import PartnerProfile from "./partner-profile";

export const metadata = { title: "Hồ sơ — Slow Dating" };

async function loadPartner(id: string) {
  const auth = await authenticatedClient();
  if (!auth) return null;
  const [match, letters] = await Promise.all([findMatch(auth.supabase, id), partnerLetters(auth.supabase, id)]);
  return match && { partner: match.partner, letters };
}

export default async function PartnerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Only someone in this match gets past here; once it ends the page is gone for both.
  const [, found] = await Promise.all([requireProfile(), loadPartner(id)]);
  if (!found) notFound();
  return <PartnerProfile partner={found.partner} letters={found.letters} />;
}
