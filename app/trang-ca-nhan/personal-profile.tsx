"use client";

import { ArrowLeft, Heart, MessageCircle, PenLine, UserRoundPlus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { readReactions, readSentLetters } from "../activity";
import Brand from "../brand";
import { characters, letters, type Letter } from "../letters";
import { MusicToggle } from "../music";
import { readProfile, type Profile } from "../profile";

const sections = [
  { id: "posts", name: "Đã viết", icon: PenLine, empty: "Bạn chưa viết tâm sự nào." },
  { id: "likes", name: "Đã thích", icon: Heart, empty: "Những lá thư bạn thích sẽ xuất hiện ở đây." },
  { id: "comments", name: "Bình luận", icon: MessageCircle, empty: "Bạn chưa bình luận về lá thư nào." },
  { id: "connections", name: "Kết nối", icon: UserRoundPlus, empty: "Bạn chưa gửi lời mời kết nối nào." },
] as const;

type Section = (typeof sections)[number]["id"];

function ActivityLetter({ letter, comments, connection }: { letter: Letter; comments?: string[]; connection?: boolean }) {
  return (
    <article className="activity-card">
      <details className="activity-letter">
        <summary><span className="activity-topic">{letter.topic}</span><strong>{letter.title}</strong></summary>
        <p>{letter.body}</p>
        <small>Một người xa lạ</small>
      </details>
      {comments && (
        <ul className="profile-comments">
          {comments.map((comment, index) => <li key={index}>{comment}</li>)}
        </ul>
      )}
      {connection && <p className="profile-connection">Đã lưu lời mời kết nối</p>}
    </article>
  );
}

export default function PersonalProfile() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<string[]>([]);
  const [reactions, setReactions] = useState<ReturnType<typeof readReactions>>({});
  const [section, setSection] = useState<Section>("posts");

  useEffect(() => {
    const saved = readProfile();
    if (!saved) {
      router.replace("/");
      return;
    }
    setProfile(saved);
    function refreshActivity() {
      setPosts(readSentLetters());
      setReactions(readReactions());
    }
    refreshActivity();
    window.addEventListener("storage", refreshActivity);
    return () => window.removeEventListener("storage", refreshActivity);
  }, [router]);

  const likes = letters.filter(({ id }) => reactions[id]?.liked);
  const discussed = letters.filter(({ id }) => reactions[id]?.comments.length);
  const connections = letters.filter(({ id }) => reactions[id]?.connected);
  const counts = {
    posts: posts.length, likes: likes.length,
    comments: discussed.reduce((sum, { id }) => sum + reactions[id].comments.length, 0),
    connections: connections.length,
  };
  const active = sections.find(({ id }) => id === section) ?? sections[0];

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/game" aria-label="Slow Dating, về vịnh"><Brand /></Link>
          <MusicToggle className="icon-button" />
        </div>
      </header>
      <main className="personal-profile">
        <Link href="/game" className="profile-back"><ArrowLeft size={16} aria-hidden="true" /> Về vịnh</Link>
        <section className="profile-panel" aria-labelledby="profile-title">
          <div className="profile-cover"><Image src="/art/bay.webp" alt="" fill unoptimized /></div>
          <div className="profile-identity">
            {profile && (
              <div className="profile-portrait">
                <Image src={characters[profile.gender].portrait} width={88} height={88} unoptimized alt="" />
              </div>
            )}
            <div className="profile-title">
              <p>Trang cá nhân</p>
              <h1 id="profile-title">{profile?.name ?? "Nhật ký ở vịnh"}</h1>
            </div>
            <Link href="/" className="button compose-button profile-edit"><PenLine size={15} aria-hidden="true" /> Đổi nhân vật</Link>
          </div>
          <div className="profile-nav" role="group" aria-label="Hoạt động ở vịnh">
            {sections.map(({ id, name, icon: Icon }) => (
              <button key={id} type="button" aria-pressed={section === id} onClick={() => setSection(id)}>
                <Icon size={17} aria-hidden="true" />
                <span>{name}</span> <strong>{counts[id]}</strong>
              </button>
            ))}
          </div>
          <section className="profile-activity" aria-label={active.name}>
            {counts[section] === 0 ? (
              <div className="profile-empty"><active.icon size={23} aria-hidden="true" /><p>{active.empty}</p></div>
            ) : (
              <div className="activity-list">
                {section === "posts" && [...posts].reverse().map((post, index) => (
                  <article className="activity-card profile-post" key={posts.length - index}>
                    <span className="activity-topic">Thư đã thả</span>
                    <p>{post}</p>
                  </article>
                ))}
                {section === "likes" && likes.map((letter) => <ActivityLetter key={letter.id} letter={letter} />)}
                {section === "comments" && discussed.map((letter) => <ActivityLetter key={letter.id} letter={letter} comments={reactions[letter.id].comments} />)}
                {section === "connections" && connections.map((letter) => <ActivityLetter key={letter.id} letter={letter} connection />)}
              </div>
            )}
          </section>
          <p className="profile-storage">Hoạt động của bạn được lưu trên trình duyệt này.</p>
        </section>
      </main>
    </>
  );
}
