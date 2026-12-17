"use client";

import {
  ArrowLeft, ArrowRight, Check, HeartCrack, HeartHandshake, History, ImagePlus, MoreHorizontal, Pencil, Send, Undo2, UserRoundX, X,
} from "lucide-react";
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
type Version = { body: string; writtenAt: string };

const isPending = (message: ChatMessage) => message.id.startsWith("pending-");

/** Puts sent, edited and recalled messages from the server into the list, keeping it in sending order. */
function merge(list: ChatMessage[], incoming: ChatMessage[]) {
  const byId = new Map(list.map((message) => [message.id, message]));
  for (const message of incoming) {
    const known = byId.get(message.id);
    // A slower answer must not undo a newer change.
    if (!known || isPending(known) || message.changedAt >= known.changedAt) byId.set(message.id, message);
  }
  return [...byId.values()].sort((a, b) =>
    Number(isPending(a)) - Number(isPending(b)) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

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
  // The message whose wording is being changed in the compose box, and the draft set aside meanwhile.
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const setAside = useRef("");
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [recalling, setRecalling] = useState<ChatMessage | null>(null);
  const [recallBusy, setRecallBusy] = useState(false);
  const [recallError, setRecallError] = useState("");
  const recallRef = useRef<HTMLDialogElement>(null);
  const [history, setHistory] = useState<{ message: ChatMessage; versions: Version[] | null; error: string } | null>(null);
  const historyRef = useRef<HTMLDialogElement>(null);
  const draftField = useRef<HTMLTextAreaElement>(null);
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
  const photos = messages.flatMap((message) => message.image && !isPending(message) ? [message.image] : []);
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
    if (recalling && recallRef.current && !recallRef.current.open) recallRef.current.showModal();
  }, [recalling]);

  useEffect(() => {
    if (history && historyRef.current && !historyRef.current.open) historyRef.current.showModal();
  }, [history]);

  // A click anywhere else, or Escape, closes the message menu.
  useEffect(() => {
    if (!menuFor) return;
    function close(event: Event) {
      if (event instanceof KeyboardEvent ? event.key === "Escape"
        : !(event.target instanceof Element && event.target.closest(".island-message-menu"))) setMenuFor(null);
    }
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menuFor]);

  useEffect(() => {
    if (!ended) return;
    confirmRef.current?.close();
    recallRef.current?.close();
    historyRef.current?.close();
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

  // Which message each speech bubble shows, so a recall can take it down.
  const bubbleSource = useRef<Partial<Record<Side, string>>>({});

  function unsay(messageId: string) {
    for (const side of ["me", "partner"] as const) {
      if (bubbleSource.current[side] !== messageId) continue;
      clearTimeout(bubbleTimers.current[side]);
      setBubbles((old) => ({ ...old, [side]: undefined }));
    }
  }

  function say(side: Side, body: string, messageId?: string) {
    clearTimeout(bubbleTimers.current[side]);
    bubbleSource.current[side] = messageId;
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
        // Ask for whatever changed since the newest change seen, so edits and recalls arrive too.
        const since = latest.current.filter((message) => !isPending(message))
          .reduce<string | undefined>((newest, { changedAt }) => !newest || changedAt > newest ? changedAt : newest, undefined);
        const response = await fetch(`/api/dao-hoang/${partner.matchId}/tin-nhan${since ? `?sau=${encodeURIComponent(since)}` : ""}`,
          { cache: "no-store" });
        if (response.status === 410) {
          stopped = true;
          setEnded(true);
          return;
        }
        if (!response.ok || stopped) return;
        const { messages: incoming }: { messages: ChatMessage[] } = await response.json();
        if (!incoming.length) return;
        const ids = new Set(latest.current.map(({ id }) => id));
        setMessages((old) => merge(old, incoming));
        const heard = incoming.filter((message) => !ids.has(message.id) && !message.mine && !message.recalled).at(-1);
        if (heard) say("partner", heard.body || photoSaid, heard.id);
        incoming.filter(({ recalled }) => recalled).forEach(({ id }) => unsay(id));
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

  function startEditing(message: ChatMessage) {
    setMenuFor(null);
    if (!editing) setAside.current = draft;
    setEditing(message);
    setDraft(message.body);
    setError("");
    requestAnimationFrame(() => {
      const field = draftField.current;
      field?.focus();
      field?.setSelectionRange(field.value.length, field.value.length);
    });
  }

  function stopEditing() {
    setEditing(null);
    setDraft(setAside.current);
    setAside.current = "";
    setError("");
  }

  async function saveEdit() {
    if (!editing || ended || unmatching) return;
    const target = editing;
    const body = draft.trim();
    if (body === target.body) {
      stopEditing();
      return;
    }
    if (!body) {
      setError("Bạn nhập tin nhắn trước khi lưu nhé. Muốn gỡ tin nhắn thì chọn Thu hồi.");
      return;
    }
    if (body.length > messageMaxLength) {
      setError(`Tin nhắn tối đa ${messageMaxLength} ký tự.`);
      return;
    }
    const now = new Date().toISOString();
    setMessages((old) => old.map((item) => item.id === target.id ? { ...item, body, editedAt: now, changedAt: now } : item));
    stopEditing();
    try {
      const response = await fetch(`/api/dao-hoang/${partner.matchId}/tin-nhan/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      if (response.status === 410) {
        setEnded(true);
        return;
      }
      const result: { message?: ChatMessage; error?: string } = await response.json().catch(() => ({}));
      const saved = result.message;
      if (!response.ok || !saved) throw new Error(result.error);
      setMessages((old) => merge(old, [saved]));
    } catch (problem) {
      setMessages((old) => old.map((item) => item.id === target.id ? target : item));
      setError(problem instanceof Error && problem.message ? problem.message : "Chưa sửa được tin nhắn. Bạn thử lại nhé.");
    }
  }

  async function recall() {
    const target = recalling;
    if (!target) return;
    setRecallBusy(true);
    setRecallError("");
    try {
      const response = await fetch(`/api/dao-hoang/${partner.matchId}/tin-nhan/${target.id}`, { method: "DELETE" });
      if (response.status === 410) {
        setEnded(true);
        return;
      }
      if (!response.ok) {
        const result: { error?: string } = await response.json().catch(() => ({}));
        throw new Error(result.error);
      }
      const now = new Date().toISOString();
      setMessages((old) => old.map((item) => item.id === target.id
        ? { id: item.id, body: "", mine: item.mine, createdAt: item.createdAt, changedAt: now, recalled: true }
        : item));
      if (editing?.id === target.id) stopEditing();
      unsay(target.id);
      recallRef.current?.close();
    } catch (problem) {
      setRecallError(problem instanceof Error && problem.message ? problem.message : "Chưa thu hồi được tin nhắn. Bạn thử lại nhé.");
    } finally {
      setRecallBusy(false);
    }
  }

  async function openHistory(message: ChatMessage) {
    setHistory({ message, versions: null, error: "" });
    try {
      const response = await fetch(`/api/dao-hoang/${partner.matchId}/tin-nhan/${message.id}/lich-su`, { cache: "no-store" });
      const result: { versions?: Version[]; error?: string } = await response.json().catch(() => ({}));
      if (!response.ok || !result.versions) throw new Error(result.error);
      const versions = result.versions;
      setHistory((old) => old?.message.id === message.id ? { ...old, versions } : old);
    } catch (problem) {
      const text = problem instanceof Error && problem.message ? problem.message : "Chưa tải được lịch sử chỉnh sửa.";
      setHistory((old) => old?.message.id === message.id ? { ...old, error: text } : old);
    }
  }

  async function send(event?: FormEvent) {
    event?.preventDefault();
    if (editing) {
      void saveEdit();
      return;
    }
    const body = draft.trim();
    const sending = photo;
    if ((!body && !sending) || ended || unmatching) return;
    if (body.length > messageMaxLength) {
      setError(`Tin nhắn tối đa ${messageMaxLength} ký tự.`);
      return;
    }
    const sentAt = new Date().toISOString();
    const pending: ChatMessage = { id: `pending-${crypto.randomUUID()}`, body, mine: true, createdAt: sentAt, changedAt: sentAt };
    if (sending) pending.image = { id: pending.id, url: sending.url, width: sending.width, height: sending.height };
    stuckToBottom.current = true;
    setMessages((old) => [...old, pending]);
    setDraft("");
    setPhoto(null);
    setError("");
    say("me", body || photoSaid, pending.id);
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
      setMessages((old) => merge(old.filter(({ id }) => id !== pending.id), [saved]));
      if (bubbleSource.current.me === pending.id) bubbleSource.current.me = saved.id;
    } catch (problem) {
      setMessages((old) => old.filter(({ id }) => id !== pending.id));
      setDraft((current) => current || body);
      if (sending) setPhoto((current) => current ?? sending);
      setError(problem instanceof Error && problem.message ? problem.message : "Chưa gửi được tin nhắn. Bạn thử lại nhé.");
    }
  }

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Escape" && editing) {
      event.preventDefault();
      stopEditing();
      return;
    }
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
            <li key={message.id} className={message.mine ? "mine" : undefined} data-pending={isPending(message) || undefined}
              data-editing={editing?.id === message.id || undefined}>
              {message.recalled ? (
                <p className="island-recalled">{message.mine ? "Bạn đã thu hồi một tin nhắn" : "Tin nhắn đã được thu hồi"}</p>
              ) : <>
              {message.mine && !isPending(message) && (
                <div className="island-message-menu">
                  <button type="button" className="island-more" aria-label="Tùy chọn tin nhắn" aria-expanded={menuFor === message.id}
                    disabled={ended || unmatching} onClick={() => setMenuFor(menuFor === message.id ? null : message.id)}>
                    <MoreHorizontal size={16} aria-hidden="true" />
                  </button>
                  {menuFor === message.id && (
                    <div className="island-message-actions" role="group" aria-label="Tùy chọn tin nhắn">
                      {/* A photo message can only be recalled, and a text message edited once. */}
                      {!message.image && !message.editedAt && (
                        <button type="button" onClick={() => startEditing(message)}>
                          <Pencil size={14} aria-hidden="true" /> Chỉnh sửa
                        </button>
                      )}
                      <button type="button" onClick={() => { setMenuFor(null); setRecallError(""); setRecalling(message); }}>
                        <Undo2 size={14} aria-hidden="true" /> Thu hồi
                      </button>
                    </div>
                  )}
                </div>
              )}
              {message.image && (
                <button type="button" className="island-photo" disabled={isPending(message)}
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
              </>}
              <div className="island-message-meta">
                <time dateTime={message.createdAt}>{isPending(message) ? "Đang gửi…" : messageTime(message.createdAt)}</time>
                {message.editedAt && !message.recalled && (
                  <button type="button" className="island-edited" onClick={() => void openHistory(message)}
                    title="Xem lịch sử chỉnh sửa">· Đã chỉnh sửa</button>
                )}
              </div>
            </li>
          ))}
        </ol>
        <form className="island-compose" onSubmit={send}>
          {error && <p className="form-error" role="alert">{error}</p>}
          {editing && (
            <div className="island-editing">
              <Pencil size={14} aria-hidden="true" />
              <span>Đang chỉnh sửa tin nhắn</span>
              <button type="button" onClick={stopEditing} aria-label="Hủy chỉnh sửa"><X size={15} /></button>
            </div>
          )}
          {photo && !editing && (
            <figure className="island-compose-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt="Ảnh sắp gửi" />
              <button type="button" onClick={() => setPhoto(null)} aria-label="Bỏ ảnh"><X size={14} /></button>
            </figure>
          )}
          <label className="island-attach" title="Gửi ảnh" aria-disabled={ended || unmatching || Boolean(editing) || undefined}>
            <ImagePlus size={19} aria-hidden="true" />
            <span className="visually-hidden">Chọn ảnh để gửi</span>
            <input className="visually-hidden" type="file" accept="image/*" disabled={ended || unmatching || Boolean(editing)}
              onChange={(event) => { void pickPhoto(event.target.files?.[0]); event.target.value = ""; }} />
          </label>
          <label htmlFor="island-draft" className="visually-hidden">Tin nhắn cho {partner.name}</label>
          <textarea id="island-draft" ref={draftField} rows={2} value={draft} maxLength={messageMaxLength} placeholder={`Nhắn cho ${partner.name}…`}
            onChange={(event) => setDraft(event.target.value)} onKeyDown={sendOnEnter} disabled={ended || unmatching}
            onPaste={(event) => {
              const pasted = editing ? undefined : [...event.clipboardData.files].find(({ type }) => type.startsWith("image/"));
              if (pasted) {
                event.preventDefault();
                void pickPhoto(pasted);
              }
            }} />
          <button type="submit" className="button button-green"
            disabled={(editing ? !draft.trim() : !draft.trim() && !photo) || ended || unmatching}
            aria-label={editing ? "Lưu chỉnh sửa" : "Gửi tin nhắn"}>
            {editing ? <Check size={18} aria-hidden="true" /> : <Send size={17} aria-hidden="true" />}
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

      <dialog ref={recallRef} className="paper-dialog" aria-labelledby="recall-title"
        onClose={() => { setRecalling(null); setRecallError(""); }}
        onCancel={(event) => { if (recallBusy) event.preventDefault(); }}>
        {recalling && (
          <div className="paper-inner">
            <div className="help-icon unmatch-icon"><Undo2 size={23} aria-hidden="true" /></div>
            <h2 id="recall-title">Thu hồi tin nhắn này?</h2>
            {(recalling.body || recalling.image) && (
              <blockquote className="delete-preview">{recalling.body || "Một tấm ảnh"}</blockquote>
            )}
            <p className="wizard-description">
              Tin nhắn{recalling.image ? " và ảnh" : ""} sẽ bị gỡ với cả hai bạn, kể cả lịch sử chỉnh sửa. {partner.name} sẽ thấy
              “Tin nhắn đã được thu hồi”.
            </p>
            {recallError && <p className="form-error" role="alert">{recallError}</p>}
            <div className="unmatch-actions">
              <button type="button" className="button compose-button" onClick={() => recallRef.current?.close()} disabled={recallBusy}>
                Giữ lại
              </button>
              <button type="button" className="button button-danger" onClick={() => void recall()} disabled={recallBusy}>
                {recallBusy ? "Đang thu hồi…" : "Thu hồi"}
              </button>
            </div>
          </div>
        )}
      </dialog>

      <dialog ref={historyRef} className="paper-dialog" aria-labelledby="history-title" onClose={() => setHistory(null)}
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        {history && (
          <div className="paper-inner">
            <button type="button" className="icon-button close-dialog" onClick={() => historyRef.current?.close()} aria-label="Đóng">
              <X size={18} />
            </button>
            <div className="help-icon"><History size={23} aria-hidden="true" /></div>
            <h2 id="history-title">Lịch sử chỉnh sửa</h2>
            {history.error ? <p className="form-error" role="alert">{history.error}</p>
              : !history.versions ? <p className="wizard-description">Đang tải…</p>
                : (
                  <ol className="message-history">
                    {history.versions.map((version, index) => (
                      <li key={index}>
                        <span>{index === 0 ? "Bản gốc" : `Bản sửa ${index}`} · {messageTime(version.writtenAt)}</span>
                        <p>{version.body || "(không có chữ)"}</p>
                      </li>
                    ))}
                    {(() => {
                      // The current wording comes from the list, which polling keeps up to date.
                      const now = messages.find(({ id }) => id === history.message.id) ?? history.message;
                      return (
                        <li className="current">
                          <span>Hiện tại{now.editedAt ? ` · ${messageTime(now.editedAt)}` : ""}</span>
                          <p>{now.recalled ? "Tin nhắn đã được thu hồi" : now.body || "(không có chữ)"}</p>
                        </li>
                      );
                    })()}
                  </ol>
                )}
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
