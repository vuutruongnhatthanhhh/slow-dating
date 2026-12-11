import { ArrowRight, Fish, Mail, PenLine } from "lucide-react";
import Image from "next/image";
import Brand from "../brand";

export default function GameLoading() {
  return (
    <main className="game" aria-busy="true" aria-label="Đang tải Đảo tâm sự">
      <Image className="game-background" src="/art/bay.webp" fill unoptimized alt="" />
      <header className="game-header">
        <div className="game-brand"><Brand /><h1>Đảo tâm sự</h1></div>
      </header>
      <div className="game-dock">
        <div className="dock-info">
          <span className="dock-icon"><Mail size={21} aria-hidden="true" /></span>
          <div><strong>Đang chèo ra vịnh…</strong><p>Đợi thêm một chút nhé.</p></div>
        </div>
        <div className="dock-actions">
          <button type="button" className="button compose-button" disabled><PenLine size={17} aria-hidden="true" /> Viết tâm sự</button>
          <button type="button" className="button button-pink fish-button" disabled>
            <Fish size={21} aria-hidden="true" /> Bắt đầu câu <ArrowRight className="fish-arrow" size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </main>
  );
}
