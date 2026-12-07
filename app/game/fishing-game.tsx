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
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { readSentLetters, saveSentLetter } from "../activity";
import Brand from "../brand";
import { characters, letters, type Letter } from "../letters";
import { MusicToggle } from "../music";
import { enterFullscreen, readProfile, type Profile } from "../profile";
import FishingScene, { bottleSpots, type SceneMotion } from "./fishing-scene";
import LetterFeedback from "./letter-feedback";

const castDuration = 3300;
const releaseDuration = 3450;

export default function FishingGame() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [motion, setMotion] = useState<SceneMotion | null>(null);
  const [lastLetter, setLastLetter] = useState<string>();
  const [dialog, setDialog] = useState<Letter | "help" | "compose" | null>(
    null,
  );
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState(false);
  const [releasedCount, setReleasedCount] = useState(0);
  const [sent, setSent] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fishButton = useRef<HTMLButtonElement>(null);
  const composeButton = useRef<HTMLButtonElement>(null);
  const draftField = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const saved = readProfile();
    if (saved) setProfile(saved);
    else router.replace("/");
    setReleasedCount(readSentLetters().length);

    function syncFullscreen() {
      setFullscreen(Boolean(document.fullscreenElement));
      setCanFullscreen(document.fullscreenEnabled);
    }
    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, [router]);

  useEffect(() => {
    const element = dialogRef.current;
    if (dialog && element && !element.open) element.showModal();
  }, [dialog]);

  const matchingLetters = profile
    ? letters.filter(
        ({ gender }) =>
          profile.interest === "both" || gender === profile.interest,
      )
    : [];

  function startFishing() {
    if (timer.current !== null || !matchingLetters.length) return;
    const unseen = matchingLetters.filter(({ id }) => id !== lastLetter);
    const pool = unseen.length ? unseen : matchingLetters;
    const letter = pool[Math.floor(Math.random() * pool.length)];
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const duration = reducedMotion ? 160 : castDuration;
    setSent(false);
    setMotion({
      kind: "cast",
      start: performance.now(),
      duration,
      spot: Math.floor(Math.random() * bottleSpots.length),
    });
    timer.current = setTimeout(() => {
      timer.current = null;
      setMotion(null);
      setLastLetter(letter.id);
      setDialog(letter);
    }, duration);
  }

  function sendLetter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || timer.current !== null) return;
    const letter = draft.trim();
    if (!letter) {
      setDraftError(true);
      draftField.current?.focus();
      return;
    }

    const total = saveSentLetter(letter);
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const duration = reducedMotion ? 160 : releaseDuration;
    setMotion({ kind: "release", start: performance.now(), duration });
    setDraft("");
    setDraftError(false);
    setSent(false);
    dialogRef.current?.close();
    timer.current = setTimeout(() => {
      timer.current = null;
      setMotion(null);
      setReleasedCount(total);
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
  const actionUnavailable = !profile || motion !== null;
  const status = releasing
    ? "Đang thả chai…"
    : casting
      ? "Đang câu thư…"
      : sent
        ? "Chai đã trôi ra vịnh!"
        : profile
          ? `${matchingLetters.length} chai phù hợp`
          : "Đang mở vịnh…";
  const character = profile ? characters[profile.gender] : characters.female;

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
        gender={profile?.gender ?? "female"}
        motion={motion}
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
            aria-label={
              profile ? `Trang cá nhân của ${profile.name}` : "Trang cá nhân"
            }
            onClick={exitFullscreen}
          >
            <span>
              <Image
                src={character.portrait}
                width={33}
                height={33}
                unoptimized
                alt=""
              />
            </span>
            {profile && <b>{profile.name}</b>}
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
              {motion
                ? "Đợi thêm một chút nhé."
                : sent
                  ? "Thư của bạn được lưu trên thiết bị này"
                  : "Thư mẫu ẩn danh"}
            </p>
          </div>
        </div>
        <div className="dock-actions">
          <button
            ref={composeButton}
            type="button"
            className="button compose-button"
            onClick={() => {
              setDraftError(false);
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
            {casting ? "Đang câu…" : "Bắt đầu câu"}
            <ArrowRight className="fish-arrow" size={17} aria-hidden="true" />
          </button>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        className="paper-dialog"
        aria-labelledby="dialog-title"
        onClose={() => {
          if (reading) fishButton.current?.focus({ preventScroll: true });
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
                    aria-invalid={draftError}
                    aria-describedby={
                      draftError ? "letter-draft-error" : "letter-storage"
                    }
                    onChange={(event) => {
                      setDraft(event.target.value);
                      setDraftError(false);
                    }}
                  />
                  <p className="compose-details" id="letter-storage">
                    Thư ẩn danh, lưu trên thiết bị này.
                  </p>
                  {draftError && (
                    <p
                      className="form-error"
                      id="letter-draft-error"
                      role="alert"
                    >
                      Bạn viết vài dòng trước khi gửi nhé.
                    </p>
                  )}
                  <button
                    type="submit"
                    className="button button-green dialog-button"
                  >
                    Gửi tâm sự <Send size={17} aria-hidden="true" />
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
                <div className="letter-topic">{reading.topic}</div>
                <h2 id="dialog-title">{reading.title}</h2>
                <blockquote>{reading.body}</blockquote>
                <p className="letter-signature">
                  <Heart size={14} aria-hidden="true" /> Một người xa lạ
                </p>
                <LetterFeedback key={reading.id} id={reading.id} />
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
