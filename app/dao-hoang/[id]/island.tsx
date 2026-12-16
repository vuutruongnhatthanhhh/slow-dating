"use client";

import { ArrowLeft, ArrowRight, HeartCrack, HeartHandshake, ImagePlus, Send, UserRoundX, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Brand from "../../brand";
import { PhotoViewer } from "../../letter-images";
import { characters, type Gender } from "../../letters";
import { shrinkImage } from "../../shrink-image";
import { markMatchesSeen, messageMaxLength, messageTime, type ChatMessage, type Partner } from "../../matches";
import { MusicToggle } from "../../music";
import type { Profile } from "../../profile";
import IslandArt from "./island-art";

const pollEvery = 3000;
const bubbleFor = 7000;
const leaveAfter = 6000;
const photoSaid = "Đã gửi một ảnh";

type Photo = { file: File; url: string; width: number; height: number };

async function readPhoto(file: File): Promise<Photo | null> {
  const url = URL.createObjectURL(file);
  const image = new window.Image();
  image.src = url;
  try {
    await image.decode();
    return { file, url, width: image.naturalWidth, height: image.naturalHeight };
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}

type Side = "me" | "partner";

function Person({ side, name, gender, avatar, bubble, href }: {
  side: Side; name: string; gender: Gender; avatar: string; bubble?: string; href?: string;
}) {
  const tag = (
    <>
      <Image src={avatar} width={30} height={30} unoptimized alt="" />
      <span>{name}</span>
    </>
  );
  return (
    <figure className={`island-person ${side}`}>
      {bubble && <p className="island-bubble">{bubble}</p>}
      <figcaption className="island-tag">
        {href ? <Link href={href} title={`Xem hồ sơ của ${name}`}>{tag}</Link> : tag}
      </figcaption>
      <Image className="island-character" src={`/art/character-${gender}.webp`} width={gender === "male" ? 428 : 400} height={816}
        unoptimized preload alt="" />
    </figure>
  );
}

export default function Island({ profile, partner, initialMessages }: {
  profile: Profile; partner: Partner; initialMessages: ChatMessage[];
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  // Local previews of photos being sent, freed when the island closes.
  const localUrls = useRef<string[]>([]);
  const [error, setError] = useState("");
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [unmatching, setUnmatching] = useState(false);
  const [unmatchError, setUnmatchError] = useState("");
  // Set when the other person ends the match while this island is open.
  const [ended, setEnded] = useState(false);
  const confirmRef = useRef<HTMLDialogElement>(null);
  const endedRef = useRef<HTMLDialogElement>(null);
  const [bubbles, setBubbles] = useState<Partial<Record<Side, string>>>({});
  const latest = useRef(messages);
  const list = useRef<HTMLOListElement>(null);
  const stuckToBottom = useRef(true);
  const bubbleTimers = useRef<Partial<Record<Side, ReturnType<typeof setTimeout>>>>({});
  const myAvatar = profile.avatarUrl ?? characters[profile.gender].portrait;
  const partnerAvatar = partner.avatarUrl ?? characters[partner.gender].portrait;
  const photos = messages.flatMap(({ id, image }) => image && !id.startsWith("pending-") ? [image] : []);
  const profileHref = `/dao-hoang/${partner.matchId}/ho-so`;

  useEffect(() => {
    latest.current = messages;
    const element = list.current;
    if (element && stuckToBottom.current) element.scrollTop = element.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (confirming && confirmRef.current && !confirmRef.current.open) confirmRef.current.showModal();
  }, [confirming]);

  useEffect(() => {
    if (!ended) return;
    confirmRef.current?.close();
    if (endedRef.current && !endedRef.current.open) endedRef.current.showModal();
    const timer = setTimeout(() => router.replace("/game"), leaveAfter);
    return () => clearTimeout(timer);
  }, [ended, router]);

  async function unmatch() {
    setUnmatching(true);
    setUnmatchError("");
    try {
      const response = await fetch(`/api/dao-hoang/${partner.matchId}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      router.replace("/game");
    } catch {
      setUnmatching(false);
      setUnmatchError("Chưa hủy được kết nối. Bạn thử lại nhé.");
    }
  }

  function say(side: Side, body: string) {
    clearTimeout(bubbleTimers.current[side]);
    setBubbles((old) => ({ ...old, [side]: body }));
    bubbleTimers.current[side] = setTimeout(() => setBubbles((old) => ({ ...old, [side]: undefined })), bubbleFor);
  }

  useEffect(() => () => localUrls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/") && file.type !== "") {
      setError("Bạn chọn một tấm ảnh nhé.");
      return;
    }
    const picked = await readPhoto(file);
    if (!picked) {
      setError("Ảnh này chưa đọc được. Bạn chọn ảnh JPG, PNG hoặc WebP khác nhé.");
      return;
    }
    localUrls.current.push(picked.url);
    setError("");
    setPhoto(picked);
  }

  useEffect(() => {
    markMatchesSeen([partner.matchId]);
    const timers = bubbleTimers.current;
    let stopped = false;
    let waiting = false;

    async function poll() {
      if (stopped || waiting || document.hidden) return;
      waiting = true;
      try {
        const known = latest.current.filter(({ id }) => !id.startsWith("pending-"));
        const since = known.at(-1)?.createdAt;
        const response = await fetch(`/api/dao-hoang/${partner.matchId}/tin-nhan${since ? `?sau=${encodeURIComponent(since)}` : ""}`,
          { cache: "no-store" });
        if (response.status === 410) {
          stopped = true;
          setEnded(true);
          return;
        }
        if (!response.ok || stopped) return;
        const { messages: incoming }: { messages: ChatMessage[] } = await response.json();
        const ids = new Set(latest.current.map(({ id }) => id));
        const fresh = incoming.filter(({ id }) => !ids.has(id));
        if (!fresh.length) return;
        setMessages((old) => [...old, ...fresh.filter(({ id }) => !old.some((item) => item.id === id))]);
        const heard = fresh.filter(({ mine }) => !mine).at(-1);
        if (heard) say("partner", heard.body || photoSaid);
      } catch {
        // The next poll tries again.
      } finally {
        waiting = false;
      }
    }

    const interval = setInterval(poll, pollEvery);
    document.addEventListener("visibilitychange", poll);
    return () => {
      stopped = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", poll);
      Object.values(timers).forEach(clearTimeout);
    };
  }, [partner.matchId]);

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const body = draft.trim();
    const sending = photo;
    if ((!body && !sending) || ended || unmatching) return;
    if (body.length > messageMaxLength) {
      setError(`Tin nhắn tối đa ${messageMaxLength} ký tự.`);
      return;
    }
    const pending: ChatMessage = { id: `pending-${crypto.randomUUID()}`, body, mine: true, createdAt: new Date().toISOString() };
    if (sending) pending.image = { id: pending.id, url: sending.url, width: sending.width, height: sending.height };
    stuckToBottom.current = true;
    setMessages((old) => [...old, pending]);
    setDraft("");
    setPhoto(null);
    setError("");
    say("me", body || photoSaid);
    try {
      let request: RequestInit;
      if (sending) {
        const form = new FormData();
        form.set("body", body);
        form.set("image", await shrinkImage(sending.file), "photo.jpg");
        request = { method: "POST", body: form };
      } else {
        request = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) };
      }
      const response = await fetch(`/api/dao-hoang/${partner.matchId}/tin-nhan`, request);
      const result: { message?: ChatMessage; error?: string } = await response.json().catch(() => ({}));
      if (response.status === 410) {
        setMessages((old) => old.filter(({ id }) => id !== pending.id));
        setEnded(true);
        return;
      }
      const saved = result.message;
      if (!response.ok || !saved) throw new Error(result.error);
      setMessages((old) => old.some(({ id }) => id === saved.id)
        ? old.filter(({ id }) => id !== pending.id)
        : old.map((item) => item.id === pending.id ? saved : item));
    } catch (problem) {
      setMessages((old) => old.filter(({ id }) => id !== pending.id));
      setDraft((current) => current || body);
      if (sending) setPhoto((current) => current ?? sending);
      setError(problem instanceof Error && problem.message ? problem.message : "Chưa gửi được tin nhắn. Bạn thử lại nhé.");
    }
  }

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Vietnamese input methods use Enter while composing, so only a finished line is sent.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  }

  return (
    <main className="island">
      <Image className="game-background" src="/art/bay.webp" fill preload unoptimized alt="" />
      <section className="island-scene" aria-label={`Bạn và ${partner.name} trên đảo hoang`}>
        <header className="game-header">
          <div className="game-brand"><Brand /><h1>Đảo hoang</h1></div>
          <div className="game-actions">
            <MusicToggle className="icon-button game-control" />
            <Link href="/game" className="game-control island-back"><ArrowLeft size={17} aria-hidden="true" /> Về vịnh</Link>
          </div>
        </header>
        <div className="island-stage">
          <IslandArt />
          <Person side="me" name={profile.name} gender={profile.gender} avatar={myAvatar} bubble={bubbles.me} />
          <Person side="partner" name={partner.name} gender={partner.gender} avatar={partnerAvatar} bubble={bubbles.partner}
            href={profileHref} />
        </div>
      </section>

      <aside className="island-chat" aria-label={`Trò chuyện với ${partner.name}`}>
        <header className="island-chat-header">
          <Link href={profileHref} className="island-partner-link" aria-label={`Xem hồ sơ của ${partner.name}`}>
            <Image src={partnerAvatar} width={44} height={44} unoptimized alt="" />
            <div>
              <h2>{partner.name}</h2>
              <p><HeartHandshake size={14} aria-hidden="true" /> Xem hồ sơ <ArrowRight size={12} aria-hidden="true" /></p>
            </div>
          </Link>
          <button type="button" className="icon-button island-unmatch" onClick={() => setConfirming(true)}
            disabled={ended || unmatching} aria-label={`Hủy kết nối với ${partner.name}`} title="Hủy kết nối">
            <UserRoundX size={18} aria-hidden="true" />
          </button>
        </header>
        <ol className="island-messages" ref={list} aria-live="polite"
          onScroll={(event) => {
            const element = event.currentTarget;
            stuckToBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 40;
          }}>
          {messages.length === 0 && (
            <li className="island-empty">Hai bạn đã cùng lên đảo. Gửi lời chào đầu tiên tới {partner.name} nhé!</li>
          )}
          {messages.map((message) => (
            <li key={message.id} className={message.mine ? "mine" : undefined} data-pending={message.id.startsWith("pending-") || undefined}>
              {message.image && (
                <button type="button" className="island-photo" disabled={message.id.startsWith("pending-")}
                  onClick={() => setViewing(photos.findIndex(({ id }) => id === message.image?.id))} aria-label="Xem ảnh">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={message.image.url} width={message.image.width} height={message.image.height} alt=""
                    onLoad={() => {
                      // A photo that loads late would otherwise push the newest message out of view.
                      const element = list.current;
                      if (element && stuckToBottom.current) element.scrollTop = element.scrollHeight;
                    }} />
                </button>
              )}
              {message.body && <p>{message.body}</p>}
              <time dateTime={message.createdAt}>
                {message.id.startsWith("pending-") ? "Đang gửi…" : messageTime(message.createdAt)}
              </time>
            </li>
          ))}
        </ol>
        <form className="island-compose" onSubmit={send}>
          {error && <p className="form-error" role="alert">{error}</p>}
          {photo && (
            <figure className="island-compose-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt="Ảnh sắp gửi" />
              <button type="button" onClick={() => setPhoto(null)} aria-label="Bỏ ảnh"><X size={14} /></button>
            </figure>
          )}
          <label className="island-attach" title="Gửi ảnh" aria-disabled={ended || unmatching || undefined}>
            <ImagePlus size={19} aria-hidden="true" />
            <span className="visually-hidden">Chọn ảnh để gửi</span>
            <input className="visually-hidden" type="file" accept="image/*" disabled={ended || unmatching}
              onChange={(event) => { void pickPhoto(event.target.files?.[0]); event.target.value = ""; }} />
          </label>
          <label htmlFor="island-draft" className="visually-hidden">Tin nhắn cho {partner.name}</label>
          <textarea id="island-draft" rows={2} value={draft} maxLength={messageMaxLength} placeholder={`Nhắn cho ${partner.name}…`}
            onChange={(event) => setDraft(event.target.value)} onKeyDown={sendOnEnter} disabled={ended || unmatching}
            onPaste={(event) => {
              const pasted = [...event.clipboardData.files].find(({ type }) => type.startsWith("image/"));
              if (pasted) {
                event.preventDefault();
                void pickPhoto(pasted);
              }
            }} />
          <button type="submit" className="button button-green" disabled={(!draft.trim() && !photo) || ended || unmatching}
            aria-label="Gửi tin nhắn">
            <Send size={17} aria-hidden="true" />
          </button>
        </form>
      </aside>
      {viewing !== null && viewing >= 0 && <PhotoViewer images={photos} start={viewing} onClose={() => setViewing(null)} />}

      <dialog ref={confirmRef} className="paper-dialog" aria-labelledby="unmatch-title"
        onClose={() => { setConfirming(false); setUnmatchError(""); }}
        onCancel={(event) => { if (unmatching) event.preventDefault(); }}>
        {confirming && (
          <div className="paper-inner">
            <div className="help-icon unmatch-icon"><HeartCrack size={25} aria-hidden="true" /></div>
            <h2 id="unmatch-title">Hủy kết nối với {partner.name}?</h2>
            <p className="wizard-description">
              Đảo hoang và toàn bộ tin nhắn của hai bạn sẽ bị xóa. Cả hai sẽ quay về vịnh và không thể nhắn tin cho nhau nữa.
            </p>
            {unmatchError && <p className="form-error" role="alert">{unmatchError}</p>}
            <div className="unmatch-actions">
              <button type="button" className="button compose-button" onClick={() => confirmRef.current?.close()} disabled={unmatching}>
                Ở lại đảo
              </button>
              <button type="button" className="button button-danger" onClick={() => void unmatch()} disabled={unmatching}>
                {unmatching ? "Đang hủy…" : "Hủy kết nối"}
              </button>
            </div>
          </div>
        )}
      </dialog>

      <dialog ref={endedRef} className="paper-dialog" aria-labelledby="ended-title" onCancel={(event) => event.preventDefault()}>
        {ended && (
          <div className="paper-inner">
            <div className="help-icon unmatch-icon"><HeartCrack size={25} aria-hidden="true" /></div>
            <h2 id="ended-title">Kết nối đã kết thúc</h2>
            <p className="wizard-description">
              {partner.name} đã hủy kết nối. Tin nhắn của hai bạn đã được xóa. Thuyền đang đưa bạn về vịnh để câu tiếp.
            </p>
            <button type="button" className="button button-green dialog-button" onClick={() => router.replace("/game")}>
              Về vịnh ngay <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        )}
      </dialog>
    </main>
  );
}
