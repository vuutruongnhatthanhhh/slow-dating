import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import Brand from "../../brand";
import { MusicToggle } from "../../music";

export default function ProfileLoading() {
  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/game" aria-label="Slow Dating, về vịnh"><Brand /></Link>
          <div className="account-header-actions"><MusicToggle className="icon-button" /></div>
        </div>
      </header>
      <main className="personal-profile" aria-busy="true" aria-label="Đang tải trang cá nhân">
        <Link href="/game" className="profile-back"><ArrowLeft size={16} aria-hidden="true" /> Về vịnh</Link>
        <section className="profile-panel">
          <div className="profile-cover"><Image src="/art/bay.webp" alt="" fill unoptimized /></div>
          <div className="profile-identity">
            <div className="profile-portrait"><span className="skeleton" style={{ height: "100%" }} /></div>
            <div className="profile-title"><p>Trang cá nhân</p><span className="skeleton skeleton-title" /></div>
          </div>
          <div className="profile-nav">
            {Array.from({ length: 5 }, (_, index) => <span key={index} className="skeleton skeleton-tab" />)}
          </div>
          <div className="profile-activity">
            <div className="activity-list">
              {Array.from({ length: 3 }, (_, index) => <span key={index} className="skeleton skeleton-card" />)}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
