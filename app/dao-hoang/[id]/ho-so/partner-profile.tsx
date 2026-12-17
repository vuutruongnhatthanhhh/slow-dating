import { ArrowLeft, HeartHandshake, MessageCircle, PenLine } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import Brand from "../../../brand";
import LetterImages from "../../../letter-images";
import LetterVoice from "../../../letter-voice";
import { characters } from "../../../letters";
import { calendarDate, type Partner } from "../../../matches";
import { MusicToggle } from "../../../music";
import type { PartnerLetter } from "../../../../lib/matches";
import PartnerFeedback from "./partner-feedback";

export default function PartnerProfile({ partner, letters }: {
  partner: Partner; letters: PartnerLetter[];
}) {
  const island = `/dao-hoang/${partner.matchId}`;

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/game" aria-label="Slow Dating, về vịnh"><Brand /></Link>
          <div className="account-header-actions"><MusicToggle className="icon-button" /></div>
        </div>
      </header>
      <main className="personal-profile">
        <Link href={island} className="profile-back"><ArrowLeft size={16} aria-hidden="true" /> Về đảo hoang</Link>
        <section className="profile-panel" aria-labelledby="profile-title">
          <div className="profile-cover"><Image src="/art/bay.webp" alt="" fill unoptimized /></div>
          <div className="profile-identity">
            <div className="profile-portrait">
              <Image src={partner.avatarUrl ?? characters[partner.gender].portrait} width={88} height={88} unoptimized alt="" />
            </div>
            <div className="profile-title">
              <p>Người bạn trên đảo</p>
              <h1 id="profile-title">{partner.name}</h1>
            </div>
            <div className="profile-actions">
              <Link href={island} className="button button-green"><MessageCircle size={15} aria-hidden="true" /> Nhắn tin</Link>
            </div>
          </div>
          <p className="partner-since">
            <HeartHandshake size={15} aria-hidden="true" /> Hai bạn kết nối từ ngày {calendarDate(partner.matchedAt)}
          </p>
          <section className="profile-activity" aria-labelledby="partner-letters">
            <h2 id="partner-letters" className="partner-heading">
              <PenLine size={16} aria-hidden="true" /> Tâm sự đã thả vào vịnh <strong>{letters.length}</strong>
            </h2>
            {letters.length === 0 ? (
              <div className="profile-empty">
                <PenLine size={23} aria-hidden="true" />
                <p>{partner.name} chưa thả tâm sự nào vào vịnh.</p>
              </div>
            ) : (
              <div className="activity-list">
                {letters.map((letter) => (
                  <article key={letter.id} className="activity-card profile-post">
                    <time className="activity-topic" dateTime={letter.createdAt}>{calendarDate(letter.createdAt)}</time>
                    {letter.body && <p>{letter.body}</p>}
                    <LetterVoice voice={letter.voice} />
                    <LetterImages images={letter.images} />
                    <PartnerFeedback letter={letter} />
                  </article>
                ))}
              </div>
            )}
          </section>
          <p className="profile-storage">Chỉ hai bạn thấy trang này khi còn kết nối với nhau.</p>
        </section>
      </main>
    </>
  );
}
