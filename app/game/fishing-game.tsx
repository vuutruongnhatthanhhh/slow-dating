"use client";

import {
  ArrowRight,
  BookOpen,
  Fish,
  Heart,
  ImagePlus,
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
import LetterImages from "../letter-images";
import LetterVoice from "../letter-voice";
import { characters, maxLetterImages, type Letter } from "../letters";
import { shrinkImage } from "../shrink-image";
import { MusicToggle, useSoundEnabled } from "../music";
import { enterFullscreen, type Profile } from "../profile";
import FishingScene, { bottleSpots, castHold, castSplash, castWhip, releaseSplash, type SceneMotion } from "./fishing-scene";
import { throwAt } from "./bottle-release";
import { createFishingSound } from "./fishing-sound";
import LetterFeedback from "./letter-feedback";
import MatchCenter from "./match-center";
import VoiceRecorder, { type RecordedVoice } from "./voice-recorder";
import type { Partner } from "../matches";

const castDuration = 1900;
const reelDuration = 1500;
const releaseDuration = 3450;

const pause = (duration: number) => new Promise<void>((resolve) => { setTimeout(resolve, duration); });

async function findLetter(): Promise<{ letter?: Letter | null; remaining?: number; error?: string }> {
  try {
    return await catchLetter();
  } catch {
    return { error: "Chưa câu được thư. Bạn thử lại nhé." };
  }
}

function CaughtLink({ onClick }: { onClick: () => void }) {
  return (
    <Link href="/trang-ca-nhan?muc=da-cau" className="account-text-link caught-link" onClick={onClick}>
      Xem lại các chai đã câu
    </Link>
  );
}

export default function FishingGame({ profile, initialBottleCount, initialReleasedCount, initialMatches }: {
  profile: Profile; initialBottleCount: number; initialReleasedCount: number; initialMatches: Partner[];
}) {
  const [motion, setMotion] = useState<SceneMotion | null>(null);
  const [dialog, setDialog] = useState<Letter | "help" | "compose" | "empty" | null>(
    null,
  );
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState("");
  const [photos, setPhotos] = useState<{ id: string; file: File; preview: string }[]>([]);
  const previews = useRef<string[]>([]);
  const [voice, setVoice] = useState<RecordedVoice | null>(null);
  const [recording, setRecording] = useState(false);
  const voiceUrl = useRef<string | null>(null);
  voiceUrl.current = voice?.url ?? null;
  const [releasedCount, setReleasedCount] = useState(initialReleasedCount);
  const [bottleCount, setBottleCount] = useState(initialBottleCount);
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
  const soundEnabled = useSoundEnabled();
  const soundOn = useRef(soundEnabled);
  const [sound] = useState(createFishingSound);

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
      sound.close();
      previews.current.forEach((url) => URL.revokeObjectURL(url));
      if (voiceUrl.current) URL.revokeObjectURL(voiceUrl.current);
    };
  }, [sound]);

  useEffect(() => {
    soundOn.current = soundEnabled;
    if (!soundEnabled) sound.stop();
  }, [sound, soundEnabled]);

  useEffect(() => {
    const element = dialogRef.current;
    if (dialog && element && !element.open) element.showModal();
  }, [dialog]);

  async function startFishing() {
    if (busy.current || timer.current !== null) return;
    busy.current = true;
    setFishingError("");
    setSent(false);

    // The line goes out right away while the server picks a letter.
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const castTime = reducedMotion ? 160 : castDuration;
    const reelTime = reducedMotion ? 160 : reelDuration;
    // Take the last visible bottle so the others stay put, unless another one drifts in to replace it.
    const spot = bottleCount > 0 && bottleCount <= bottleSpots.length
      ? bottleCount - 1
      : Math.floor(Math.random() * bottleSpots.length);
    const cast = { kind: "cast", start: performance.now(), duration: castTime, spot } as const;
    setMotion({ ...cast, reel: null });
    if (soundOn.current && !reducedMotion) {
      sound.cast((castWhip / castHold) * castTime, (castSplash / castHold) * castTime);
    }

    const [{ letter = null, remaining = 0, error }] = await Promise.all([findLetter(), pause(castTime)]);
    if (!mounted.current) return;
    setMotion({ ...cast, reel: { start: performance.now(), duration: reelTime, caught: letter !== null } });
    if (soundOn.current) sound.reel(Math.max(reelTime, 600));

    await pause(reelTime);
    if (!mounted.current) return;
    busy.current = false;
    setMotion(null);
    if (error) {
      setFishingError(error);
      return;
    }
    setBottleCount(remaining);
    setDialog(letter ?? "empty");
  }

  function addPhotos(files: FileList | null) {
    const chosen = [...(files ?? [])].filter(({ type }) => type.startsWith("image/") || type === "");
    const room = maxLetterImages - photos.length;
    if (chosen.length > room) setDraftError(`Mỗi tâm sự có tối đa ${maxLetterImages} ảnh.`);
    else setDraftError("");
    const added = chosen.slice(0, room).map((file) => {
      const preview = URL.createObjectURL(file);
      previews.current.push(preview);
      return { id: preview, file, preview };
    });
    setPhotos((old) => [...old, ...added]);
  }

  function removePhoto(id: string) {
    URL.revokeObjectURL(id);
    previews.current = previews.current.filter((url) => url !== id);
    setPhotos((old) => old.filter((photo) => photo.id !== id));
  }

  async function sendLetter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || timer.current !== null) return;
    const letter = draft.trim();
    if (recording) {
      setDraftError("Bạn dừng thu âm trước khi gửi nhé.");
      return;
    }
    if (!letter && !voice) {
      setDraftError("Bạn viết vài dòng hoặc thu giọng nói trước khi gửi nhé.");
      draftField.current?.focus();
      return;
    }

    busy.current = true;
    setSending(true);
    setDraftError("");
    setFishingError("");
    let total: number | null;
    try {
      const form = new FormData();
      form.set("body", letter);
      for (const blob of await Promise.all(photos.map(({ file }) => shrinkImage(file)))) {
        form.append("images", blob, "photo.jpg");
      }
      if (voice) {
        form.set("voice", voice.blob, "voice");
        form.set("voiceDuration", String(Math.round(voice.durationMs)));
      }
      const result = await saveSentLetter(form);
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
    if (soundOn.current && !reducedMotion) {
      // The cork is home at about half way, matching the scene's bottle animation.
      sound.release({ sealAt: duration * .5, throwAt: duration * throwAt, splashAt: duration * releaseSplash });
    }
    setDraft("");
    photos.forEach(({ id }) => removePhoto(id));
    if (voice) URL.revokeObjectURL(voice.url);
    setVoice(null);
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
  const actionUnavailable = sending || motion !== null;
  const status = releasing
    ? "Đang thả chai…"
    : casting
      ? motion.reel ? "Đang kéo về…" : "Đang câu thư…"
        : sent
          ? "Chai đã trôi ra vịnh!"
          : bottleCount
            ? `${bottleCount} chai phù hợp`
            : "Chưa có chai mới";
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
        <div className="game-actions-stack">
          <div className="game-actions">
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
          <div className="game-actions">
            <MatchCenter profile={profile} initialMatches={initialMatches} onLeave={exitFullscreen} />
            <MusicToggle className="icon-button game-control" />
          </div>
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
              {fishingError || (motion
                ? "Đợi thêm một chút nhé."
                : sent
                  ? "Xem lại trong Trang cá nhân"
                  : bottleCount ? "Tâm sự ẩn danh từ người dùng khác" : "Chai đã câu nằm trong Trang cá nhân")}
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
            {casting ? "Đang câu…" : "Bắt đầu câu"}
            <ArrowRight className="fish-arrow" size={17} aria-hidden="true" />
          </button>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        className="paper-dialog"
        aria-labelledby="dialog-title"
        onClose={(event) => {
          if (event.target !== event.currentTarget) return;
          if (reading || dialog === "empty") fishButton.current?.focus({ preventScroll: true });
          setDialog(null);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        // Escape leaves an open letter or an unfinished draft alone; the photo viewer inside still closes with it.
        // Blocking the key itself, not only the cancel event, also stops Chrome closing on a second press.
        onKeyDown={(event) => {
          const insideViewer = event.target instanceof Element && event.target.closest(".photo-viewer");
          if (event.key === "Escape" && (reading || dialog === "compose") && !insideViewer) event.preventDefault();
        }}
        onCancel={(event) => {
          if (event.target === event.currentTarget && (reading || dialog === "compose")) event.preventDefault();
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
                    placeholder="Hôm nay mình muốn kể… hoặc thu giọng nói bên dưới"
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
                  <div className="compose-photos">
                    {photos.map((photo, position) => (
                      <figure key={photo.id}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={photo.preview} alt={`Ảnh ${position + 1}`} />
                        <button type="button" onClick={() => removePhoto(photo.id)} disabled={sending}
                          aria-label={`Bỏ ảnh ${position + 1}`}>
                          <X size={14} />
                        </button>
                      </figure>
                    ))}
                    {photos.length < maxLetterImages && (
                      <label className="compose-photo-add">
                        <ImagePlus size={20} aria-hidden="true" />
                        <span>Thêm ảnh</span>
                        <small>{photos.length}/{maxLetterImages}</small>
                        <input className="visually-hidden" type="file" accept="image/*" multiple disabled={sending}
                          onChange={(event) => { addPhotos(event.target.files); event.target.value = ""; }} />
                      </label>
                    )}
                  </div>
                  <VoiceRecorder voice={voice} onChange={setVoice} onRecordingChange={(on) => { setRecording(on); if (!on) setDraftError(""); }} disabled={sending} />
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
                {reading.body && <blockquote>{reading.body}</blockquote>}
                <LetterVoice voice={reading.voice} />
                <LetterImages images={reading.images} />
                <p className="letter-signature">
                  <Heart size={14} aria-hidden="true" /> Một người xa lạ
                </p>
                <LetterFeedback key={reading.id} id={reading.id} />
                <CaughtLink onClick={exitFullscreen} />
              </>
            ) : dialog === "empty" ? (
              <>
                <div className="help-icon" aria-hidden="true">
                  <Fish size={24} />
                </div>
                <h2 id="dialog-title">Chưa có chai mới</h2>
                <p className="wizard-description">
                  Mỗi chai chỉ câu được một lần. Bạn có thể câu tiếp khi một tài khoản khác thả chai phù hợp với mục <strong>Quan tâm đến</strong> của bạn.
                </p>
                <CaughtLink onClick={exitFullscreen} />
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
                    Mỗi chai chỉ câu được một lần. Thư đã câu được cất trong{" "}
                    <strong>Trang cá nhân → Đã câu</strong>.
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
