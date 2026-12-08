"use client";

import {
  ArrowRight,
  BookOpen,
  Fish,
  Heart,
  Mail,
  Maximize,
  Minimize,
  PenLine,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { catchLetter, saveSentLetter } from "../activity-actions";
import Brand from "../brand";
import { characters, type Letter } from "../letters";
import { MusicToggle } from "../music";
import { enterFullscreen, type Profile } from "../profile";
import FishingScene, { bottleSpots, type SceneMotion } from "./fishing-scene";
import LetterFeedback from "./letter-feedback";

const castDuration = 3300;
const releaseDuration = 3450;

export default function FishingGame({ profile, initialBottleCount, initialReleasedCount }: {
  profile: Profile; initialBottleCount: number; initialReleasedCount: number;
}) {
  const [motion, setMotion] = useState<SceneMotion | null>(null);
  const [lastLetter, setLastLetter] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Letter | "help" | "compose" | "empty" | null>(
    null,
  );
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState("");
  const [releasedCount, setReleasedCount] = useState(initialReleasedCount);
  const [bottleCount, setBottleCount] = useState(initialBottleCount);
  const [looking, setLooking] = useState(false);
  const [fishingError, setFishingError] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fishButton = useRef<HTMLButtonElement>(null);
  const composeButton = useRef<HTMLButtonElement>(null);
  const draftField = useRef<HTMLTextAreaElement>(null);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    function syncFullscreen() {
      setFullscreen(Boolean(document.fullscreenElement));
      setCanFullscreen(document.fullscreenEnabled);
    }
    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => {
      mounted.current = false;
      document.removeEventListener("fullscreenchange", syncFullscreen);
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    const element = dialogRef.current;
    if (dialog && element && !element.open) element.showModal();
  }, [dialog]);

  async function startFishing() {
    if (busy.current || timer.current !== null) return;
    busy.current = true;
    setLooking(true);
    setFishingError("");
    setSent(false);
    try {
      const { letter, count, error } = await catchLetter(lastLetter);
      if (!mounted.current) return;
      if (error) {
        setFishingError(error);
        return;
      }
      const available = count ?? 0;
      setBottleCount(available);
      if (!letter) {
        setDialog("empty");
        return;
      }
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const duration = reducedMotion ? 160 : castDuration;
      setMotion({
        kind: "cast",
        start: performance.now(),
        duration,
        spot: Math.floor(Math.random() * Math.min(available, bottleSpots.length)),
      });
      timer.current = setTimeout(() => {
        timer.current = null;
        setMotion(null);
        setLastLetter(letter.id);
        setDialog(letter);
      }, duration);
    } catch {
      if (mounted.current) setFishingError("Chưa câu được thư. Bạn thử lại nhé.");
    } finally {
      busy.current = false;
      if (mounted.current) setLooking(false);
    }
  }

  async function sendLetter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || timer.current !== null) return;
    const letter = draft.trim();
    if (!letter) {
      setDraftError("Bạn viết vài dòng trước khi gửi nhé.");
      draftField.current?.focus();
      return;
    }

    busy.current = true;
    setSending(true);
    setDraftError("");
    setFishingError("");
    let total: number | null;
    try {
      const result = await saveSentLetter(letter);
      if (!mounted.current) return;
      if (result.error) {
        setDraftError(result.error);
        return;
      }
      total = result.count ?? null;
    } catch {
      if (!mounted.current) return;
      setDraftError("Chưa gửi được lá thư. Bạn thử lại nhé.");
      return;
    } finally {
      busy.current = false;
      if (mounted.current) setSending(false);
    }
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const duration = reducedMotion ? 160 : releaseDuration;
    setMotion({ kind: "release", start: performance.now(), duration });
    setDraft("");
    setSent(false);
    dialogRef.current?.close();
    timer.current = setTimeout(() => {
      timer.current = null;
      setMotion(null);
      setReleasedCount((previous) => total ?? previous + 1);
      setSent(true);
      requestAnimationFrame(() =>
        composeButton.current?.focus({ preventScroll: true }),
      );
    }, duration);
  }

  function exitFullscreen() {
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => {});
  }

  const reading = typeof dialog === "object" ? dialog : null;
  const casting = motion?.kind === "cast";
  const releasing = motion?.kind === "release";
  const actionUnavailable = sending || looking || motion !== null;
  const status = releasing
    ? "Đang thả chai…"
    : casting
      ? "Đang câu thư…"
      : looking
        ? "Đang tìm chai…"
        : sent
          ? "Chai đã trôi ra vịnh!"
          : bottleCount
            ? `${bottleCount} chai phù hợp`
            : "Chưa có chai phù hợp";
  const character = characters[profile.gender];

  return (
    <main className="game" aria-label="Đảo tâm sự">
      <Image
        className="game-background"
        src="/art/bay.webp"
        fill
        preload
        unoptimized
        alt=""
      />
      <FishingScene
        gender={profile.gender}
        motion={motion}
        bottleCount={bottleCount}
        releasedCount={releasedCount}
      />
      <header className="game-header">
        <div className="game-brand">
          <Brand />
          <h1>Đảo tâm sự</h1>
        </div>
        <div className="game-actions">
          <MusicToggle className="icon-button game-control" />
          <button
            type="button"
            className="icon-button game-control"
            onClick={() => setDialog("help")}
            aria-label="Cách chơi"
            title="Cách chơi"
            disabled={actionUnavailable}
          >
            <BookOpen size={18} />
          </button>
          {canFullscreen && (
            <button
              type="button"
              className="icon-button game-control"
              aria-label={
                fullscreen ? "Thoát toàn màn hình" : "Mở toàn màn hình"
              }
              title={fullscreen ? "Thoát toàn màn hình" : "Mở toàn màn hình"}
              onClick={fullscreen ? exitFullscreen : enterFullscreen}
            >
              {fullscreen ? <Minimize size={19} /> : <Maximize size={19} />}
            </button>
          )}
          <Link
            href="/trang-ca-nhan"
            className="game-profile"
            aria-label={`Trang cá nhân của ${profile.name}`}
            onClick={exitFullscreen}
          >
            <span>
              <Image
                src={profile.avatarUrl ?? character.portrait}
                width={33}
                height={33}
                unoptimized
                alt=""
              />
            </span>
            <b>{profile.name}</b>
          </Link>
        </div>
      </header>

      <div className="game-dock">
        <div className="dock-info" aria-live="polite">
          <span className="dock-icon">
            <Mail size={21} aria-hidden="true" />
          </span>
          <div>
            <strong>{status}</strong>
            <p>
              {fishingError || (motion || looking
                ? "Đợi thêm một chút nhé."
                : sent
                  ? "Xem lại trong Trang cá nhân"
                  : bottleCount ? "Tâm sự ẩn danh từ người dùng khác" : "Đang chờ thư phù hợp từ người khác.")}
            </p>
          </div>
        </div>
        <div className="dock-actions">
          <button
            ref={composeButton}
            type="button"
            className="button compose-button"
            onClick={() => {
              setDraftError("");
              setDialog("compose");
            }}
            disabled={actionUnavailable}
          >
            <PenLine size={17} aria-hidden="true" /> Viết tâm sự
          </button>
          <button
            ref={fishButton}
            type="button"
            className="button button-pink fish-button"
            onClick={startFishing}
            disabled={actionUnavailable}
          >
            <Fish size={21} aria-hidden="true" />
            {casting || looking ? "Đang câu…" : "Bắt đầu câu"}
            <ArrowRight className="fish-arrow" size={17} aria-hidden="true" />
          </button>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        className="paper-dialog"
        aria-labelledby="dialog-title"
        onClose={() => {
          if (reading || dialog === "empty") fishButton.current?.focus({ preventScroll: true });
          setDialog(null);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        {dialog && (
          <div className="paper-inner">
            <button
              type="button"
              className="icon-button close-dialog"
              onClick={() => dialogRef.current?.close()}
              aria-label="Đóng"
            >
              <X size={20} />
            </button>
            {dialog === "compose" ? (
              <>
                <div className="help-icon">
                  <PenLine size={24} aria-hidden="true" />
                </div>
                <h2 id="dialog-title">Viết tâm sự</h2>
                <form className="compose-form" onSubmit={sendLetter}>
                  <label htmlFor="letter-draft">
                    Điều bạn muốn gửi vào chai
                  </label>
                  <textarea
                    id="letter-draft"
                    ref={draftField}
                    value={draft}
                    rows={5}
                    placeholder="Hôm nay mình muốn kể…"
                    aria-invalid={Boolean(draftError)}
                    aria-describedby={
                      draftError ? "letter-draft-error" : "letter-storage"
                    }
                    onChange={(event) => {
                      setDraft(event.target.value);
                      setDraftError("");
                    }}
                    disabled={sending}
                  />
                  <p className="compose-details" id="letter-storage">
                    Người khác có thể câu được thư này. Tên của bạn được giữ kín.
                  </p>
                  {draftError && (
                    <p
                      className="form-error"
                      id="letter-draft-error"
                      role="alert"
                    >
                      {draftError}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="button button-green dialog-button"
                    disabled={sending}
                  >
                    {sending ? "Đang lưu…" : "Gửi tâm sự"} <Send size={17} aria-hidden="true" />
                  </button>
                </form>
              </>
            ) : reading ? (
              <>
                <div className="letter-bottle" aria-hidden="true">
                  <Sparkles className="letter-sparkles" size={24} />
                  <Image
                    src="/art/bottle.webp"
                    width={64}
                    height={67}
                    unoptimized
                    alt=""
                  />
                </div>
                <h2 id="dialog-title">Tâm sự ẩn danh</h2>
                <blockquote>{reading.body}</blockquote>
                <p className="letter-signature">
                  <Heart size={14} aria-hidden="true" /> Một người xa lạ
                </p>
                <LetterFeedback key={reading.id} id={reading.id} />
              </>
            ) : dialog === "empty" ? (
              <>
                <div className="help-icon" aria-hidden="true">
                  <Fish size={24} />
                </div>
                <h2 id="dialog-title">Chưa có chai phù hợp</h2>
                <p className="wizard-description">
                  Bạn có thể câu thư ẩn danh khi một tài khoản khác thả chai phù hợp với mục <strong>Quan tâm đến</strong> của bạn.
                </p>
              </>
            ) : (
              <>
                <div className="help-icon">
                  <BookOpen size={27} aria-hidden="true" />
                </div>
                <h2 id="dialog-title">Cách chơi</h2>
                <ol className="help-steps">
                  <li>
                    Bấm <strong>Bắt đầu câu</strong> để vớt ngẫu nhiên một chiếc
                    chai phù hợp với lựa chọn của bạn.
                  </li>
                  <li>
                    Đọc thư ẩn danh rồi quay lại vịnh để câu tiếp khi bạn muốn.
                  </li>
                  <li>
                    Bấm <strong>Viết tâm sự</strong> để gửi lời của bạn vào một
                    chiếc chai.
                  </li>
                </ol>
              </>
            )}
            {dialog !== "compose" && (
              <button
                className="button button-green dialog-button"
                onClick={() => dialogRef.current?.close()}
              >
                Quay lại <ArrowRight size={17} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </dialog>
    </main>
  );
}
