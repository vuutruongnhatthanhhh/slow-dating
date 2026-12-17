"use client";

import { ArrowLeft, Fish, Heart, KeyRound, MessageCircle, PenLine, Trash2, UserRoundPlus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { type ProfileLetter, type Reactions } from "../activity";
import { deleteOwnLetter, publishSavedLetter } from "../activity-actions";
import { logout } from "../auth/actions";
import Brand from "../brand";
import LetterFeedback from "../game/letter-feedback";
import LetterImages from "../letter-images";
import LetterVoice from "../letter-voice";
import { characters, letterPreview, type Letter } from "../letters";
import { MusicToggle } from "../music";
import { type Profile } from "../profile";

const sections = [
  { id: "posts", name: "Đã viết", icon: PenLine, empty: "Bạn chưa viết tâm sự nào." },
  { id: "caught", name: "Đã câu", icon: Fish, empty: "Những chai bạn câu được sẽ nằm ở đây." },
  { id: "likes", name: "Đã thích", icon: Heart, empty: "Những lá thư bạn thích sẽ xuất hiện ở đây." },
  { id: "comments", name: "Bình luận", icon: MessageCircle, empty: "Bạn chưa bình luận về lá thư nào." },
  { id: "connections", name: "Kết nối", icon: UserRoundPlus, empty: "Bạn chưa gửi lời mời kết nối nào." },
] as const;

type Section = (typeof sections)[number]["id"];

function ActivityLetter({ letter, comments, connection }: { letter: Letter; comments?: Letter[]; connection?: boolean }) {
  return (
    <article className="activity-card">
      <details className="activity-letter">
        <summary><strong>{letterPreview(letter.body)}</strong></summary>
        {letter.body && <p>{letter.body}</p>}
        <LetterVoice voice={letter.voice} />
        <LetterImages images={letter.images} />
        <small>Một người xa lạ</small>
      </details>
      {comments && (
        <ul className="profile-comments">
          {comments.map(({ id, body }) => <li key={id}>{body}</li>)}
        </ul>
      )}
      {connection && <p className="profile-connection">Đã lưu lời mời kết nối</p>}
    </article>
  );
}

function CaughtLetter({ letter }: { letter: Letter }) {
  const [opened, setOpened] = useState(false);

  return (
    <article className="activity-card">
      <details className="activity-letter" onToggle={(event) => { if (event.currentTarget.open) setOpened(true); }}>
        <summary><strong>{letterPreview(letter.body)}</strong></summary>
        {letter.body && <p>{letter.body}</p>}
        <LetterVoice voice={letter.voice} />
        <LetterImages images={letter.images} />
        <small>Một người xa lạ</small>
        {opened && <LetterFeedback id={letter.id} />}
      </details>
    </article>
  );
}

function DeleteLetter({ post, onDeleted }: { post: ProfileLetter; onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (confirming && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [confirming]);

  async function remove() {
    setDeleting(true);
    setError("");
    try {
      const result = await deleteOwnLetter(post.id);
      if (result.error) throw new Error(result.error);
      onDeleted();
      dialog.current?.close();
    } catch (problem) {
      setError(problem instanceof Error && problem.message ? problem.message : "Chưa xóa được tâm sự. Bạn thử lại nhé.");
      setDeleting(false);
    }
  }

  return (
    <>
      <button type="button" className="icon-button post-delete" onClick={() => setConfirming(true)}
        aria-label="Xóa tâm sự này" title="Xóa tâm sự">
        <Trash2 size={16} aria-hidden="true" />
      </button>
      <dialog ref={dialog} className="paper-dialog" aria-labelledby={`delete-${post.id}`}
        onClose={(event) => { if (event.target === event.currentTarget) { setConfirming(false); setError(""); } }}
        onCancel={(event) => { if (deleting) event.preventDefault(); }}>
        {confirming && (
          <div className="paper-inner">
            <div className="help-icon unmatch-icon"><Trash2 size={23} aria-hidden="true" /></div>
            <h2 id={`delete-${post.id}`}>Xóa tâm sự này?</h2>
            <blockquote className="delete-preview">{post.body || letterPreview(post.body)}</blockquote>
            <p className="wizard-description">
              {post.published
                ? "Chai sẽ biến khỏi vịnh. Người đã câu được không xem lại được nữa, và ảnh, lượt thích, bình luận, lời mời kết nối của thư này cũng bị xóa."
                : "Thư và ảnh của thư sẽ bị xóa."}{" "}
              Bạn không thể hoàn tác.
            </p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="unmatch-actions">
              <button type="button" className="button compose-button" onClick={() => dialog.current?.close()} disabled={deleting}>
                Giữ lại
              </button>
              <button type="button" className="button button-danger" onClick={() => void remove()} disabled={deleting}>
                {deleting ? "Đang xóa…" : "Xóa tâm sự"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}

function OwnLetter({ post }: { post: ProfileLetter }) {
  const [state, action, pending] = useActionState(publishSavedLetter, {});
  // Hidden right away; the refreshed page then drops it from the list.
  const [deleted, setDeleted] = useState(false);
  if (deleted) return null;

  return (
    <article className="activity-card profile-post">
      <div className="profile-post-head">
        <span className="activity-topic">{post.published ? "Đã thả vào vịnh" : "Chỉ mình bạn"}</span>
        <DeleteLetter post={post} onDeleted={() => setDeleted(true)} />
      </div>
      {post.body && <p>{post.body}</p>}
      <LetterVoice voice={post.voice} />
      <LetterImages images={post.images} />
      {post.published ? (
        <>
          <p className="profile-post-feedback">{post.likes} lượt thích · {post.connections} lời mời kết nối</p>
          {post.comments.length > 0 && (
            <details className="activity-letter profile-post-feedback">
              <summary>{post.comments.length} bình luận</summary>
              <ul className="profile-comments">
                {post.comments.map(({ id, body }) => <li key={id}>{body}</li>)}
              </ul>
            </details>
          )}
        </>
      ) : (
        <form action={action} className="profile-post-feedback">
          <input type="hidden" name="letter" value={post.id} />
          {state.error && <p className="form-error" role="alert">{state.error}</p>}
          <button type="submit" className="button compose-button" disabled={pending}>
            {pending ? "Đang thả…" : "Thả vào vịnh"}
          </button>
        </form>
      )}
    </article>
  );
}

export default function PersonalProfile({ profile, posts, letters, caught, reactions, initialSection }: {
  profile: Profile; posts: ProfileLetter[]; letters: Letter[]; caught: Letter[]; reactions: Reactions; initialSection: Section;
}) {
  const [section, setSection] = useState(initialSection);

  const likes = letters.filter(({ id }) => reactions[id]?.liked);
  const discussed = letters.filter(({ id }) => reactions[id]?.comments.length);
  const connections = letters.filter(({ id }) => reactions[id]?.connected);
  const counts = {
    posts: posts.length, caught: caught.length, likes: likes.length,
    comments: discussed.reduce((sum, { id }) => sum + reactions[id].comments.length, 0),
    connections: connections.length,
  };
  const active = sections.find(({ id }) => id === section) ?? sections[0];

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/game" aria-label="Slow Dating, về vịnh"><Brand /></Link>
          <div className="account-header-actions">
            <MusicToggle className="icon-button" />
            <form action={logout}><button type="submit" className="account-signout">Đăng xuất</button></form>
          </div>
        </div>
      </header>
      <main className="personal-profile">
        <Link href="/game" className="profile-back"><ArrowLeft size={16} aria-hidden="true" /> Về vịnh</Link>
        <section className="profile-panel" aria-labelledby="profile-title">
          <div className="profile-cover"><Image src="/art/bay.webp" alt="" fill unoptimized /></div>
          <div className="profile-identity">
            <div className="profile-portrait">
              <Image src={profile.avatarUrl ?? characters[profile.gender].portrait} width={88} height={88} unoptimized alt="" />
            </div>
            <div className="profile-title">
              <p>Trang cá nhân</p>
              <h1 id="profile-title">{profile.name}</h1>
            </div>
            <div className="profile-actions">
              <Link href="/trang-ca-nhan/cai-dat" className="button compose-button"><PenLine size={15} aria-hidden="true" /> Sửa hồ sơ</Link>
              <Link href="/trang-ca-nhan/doi-mat-khau" className="button compose-button"><KeyRound size={15} aria-hidden="true" /> Đổi mật khẩu</Link>
            </div>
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
                {section === "posts" && posts.map((post) => <OwnLetter key={post.id} post={post} />)}
                {section === "caught" && caught.map((letter) => <CaughtLetter key={letter.id} letter={letter} />)}
                {section === "likes" && likes.map((letter) => <ActivityLetter key={letter.id} letter={letter} />)}
                {section === "comments" && discussed.map((letter) => <ActivityLetter key={letter.id} letter={letter} comments={reactions[letter.id].comments} />)}
                {section === "connections" && connections.map((letter) => <ActivityLetter key={letter.id} letter={letter} connection />)}
              </div>
            )}
          </section>
          <p className="profile-storage">Hoạt động của bạn được lưu trong tài khoản Slow Dating.</p>
        </section>
      </main>
    </>
  );
}
