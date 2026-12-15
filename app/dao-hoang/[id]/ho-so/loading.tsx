import Image from "next/image";
import Brand from "../../../brand";
import { MusicToggle } from "../../../music";

export default function PartnerProfileLoading() {
  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Brand />
          <div className="account-header-actions"><MusicToggle className="icon-button" /></div>
        </div>
      </header>
      <main className="personal-profile" aria-busy="true" aria-label="Đang tải hồ sơ">
        <span className="profile-back"><span className="skeleton" style={{ width: 110, height: 14 }} /></span>
        <section className="profile-panel">
          <div className="profile-cover"><Image src="/art/bay.webp" alt="" fill unoptimized /></div>
          <div className="profile-identity">
            <div className="profile-portrait"><span className="skeleton" style={{ height: "100%" }} /></div>
            <div className="profile-title"><p>Người bạn trên đảo</p><span className="skeleton skeleton-title" /></div>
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
