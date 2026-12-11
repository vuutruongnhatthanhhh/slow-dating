import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import Brand from "../brand";
import { MusicToggle } from "../music";

export default function AuthShell({ title, description, home = "/", children }: {
  title?: string; description?: string; home?: string; children: ReactNode;
}) {
  return (
    <>
      <header className="site-header"><div className="header-inner">
        <Link href={home}><Brand /></Link>
        <MusicToggle className="icon-button" />
      </div></header>
      <main className="wizard-shell account-shell">
        <section className="wizard-card" aria-labelledby="account-title">
          {title && <h1 id="account-title">{title}</h1>}
          {description && <p className="wizard-description">{description}</p>}
          {children}
        </section>
        <div className="wizard-art account-art" aria-hidden="true">
          <Image className="wizard-background" src="/art/bay.webp" alt="" fill preload unoptimized />
          <div className="wizard-boat"><Image src="/art/boat-female.webp" alt="" fill unoptimized /></div>
        </div>
      </main>
    </>
  );
}
