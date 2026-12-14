import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import Brand from "../../brand";
import IslandArt from "./island-art";

export default function IslandLoading() {
  return (
    <main className="island" aria-busy="true" aria-label="Đang tải đảo hoang">
      <Image className="game-background" src="/art/bay.webp" fill unoptimized alt="" />
      <section className="island-scene">
        <header className="game-header">
          <div className="game-brand"><Brand /><h1>Đảo hoang</h1></div>
          <div className="game-actions">
            <Link href="/game" className="game-control island-back"><ArrowLeft size={17} aria-hidden="true" /> Về vịnh</Link>
          </div>
        </header>
        <div className="island-stage"><IslandArt /></div>
      </section>
      <aside className="island-chat">
        <header className="island-chat-header">
          <span className="skeleton" style={{ width: 44, height: 44, borderRadius: 13 }} />
          <span className="skeleton skeleton-title" />
        </header>
        <div className="island-messages">
          {[60, 45, 70].map((width, index) => (
            <span key={index} className="skeleton" style={{ width: `${width}%`, height: 46, marginLeft: index % 2 ? "auto" : 0 }} />
          ))}
        </div>
      </aside>
    </main>
  );
}
