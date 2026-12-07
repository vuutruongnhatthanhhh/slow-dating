"use client";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  Heart,
  UsersRound,
  Waves,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Brand from "./brand";
import { characters, genders, type Gender } from "./letters";
import { MusicToggle } from "./music";
import {
  enterFullscreen,
  readDraft,
  saveDraft,
  saveProfile,
  type Interest,
} from "./profile";

type Step = "name" | "gender" | "interest";

const steps = [
  { name: "name", label: "Tên" },
  { name: "gender", label: "Giới tính" },
  { name: "interest", label: "Quan tâm" },
] as const;

const interests = [...genders, "both"] as const;

export default function ProfileWizard({ step }: { step: Step }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [gender, setGender] = useState<Gender>();
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const activeIndex = steps.findIndex(({ name }) => name === step);

  useEffect(() => {
    const draft = readDraft();
    setName(draft.name);
    setGender(draft.gender);
    setLeaving(false);
    if (step !== "name" && !draft.name) router.replace("/");
    else if (step === "interest" && !draft.gender) router.replace("/gioi-tinh");
    if (step === "name") router.prefetch("/gioi-tinh");
    if (step === "gender") router.prefetch("/quan-tam");
    if (step === "interest") router.prefetch("/game");
  }, [router, step]);

  function chooseName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError("Bạn nhập tên trước khi tiếp tục nhé.");
      nameRef.current?.focus();
      return;
    }
    saveDraft({ name: cleanName, gender });
    router.push("/gioi-tinh");
  }

  function chooseGender(choice: Gender) {
    if (!name || leaving) return;
    setGender(choice);
    setLeaving(true);
    saveDraft({ name, gender: choice });
    router.push("/quan-tam");
  }

  function chooseInterest(interest: Interest) {
    if (!name || !gender || leaving) return;
    setLeaving(true);
    saveProfile({ name, gender, interest });
    enterFullscreen();
    router.push("/game");
  }

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/" aria-label="Slow Dating, bắt đầu">
            <Brand />
          </Link>
          <MusicToggle className="icon-button" />
        </div>
      </header>
      <main className="wizard-shell">
        <section className="wizard-card" aria-labelledby="wizard-title">
          <ol className="wizard-progress" aria-label="Các bước tạo nhân vật">
            {steps.map((item, index) => (
              <li
                key={item.name}
                aria-current={index === activeIndex ? "step" : undefined}
                data-complete={index < activeIndex}
              >
                <span className="step-number">
                  {index < activeIndex ? (
                    <Check size={13} aria-hidden="true" />
                  ) : (
                    index + 1
                  )}
                </span>
                {item.label}
              </li>
            ))}
          </ol>
          {step === "name" && (
            <>
              <h1 id="wizard-title">
                Lên thuyền <em>thôi!</em>
              </h1>
              <p className="wizard-description">
                Bạn muốn được gọi là gì khi ghé Đảo tâm sự?
              </p>
              <form onSubmit={chooseName}>
                <label className="name-field">
                  <span>Tên của bạn</span>
                  <input
                    ref={nameRef}
                    name="name"
                    autoComplete="nickname"
                    maxLength={24}
                    placeholder="Ví dụ như Mây"
                    value={name}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? "name-error" : undefined}
                    onChange={(event) => {
                      setName(event.target.value);
                      setError("");
                    }}
                  />
                </label>
                {error && (
                  <p className="form-error" id="name-error" role="alert">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  className="button button-green wizard-next"
                >
                  Tiếp tục <ArrowRight size={18} aria-hidden="true" />
                </button>
              </form>
            </>
          )}
          {step === "gender" && (
            <>
              <h1 id="wizard-title">
                Chọn <em>nhân vật.</em>
              </h1>
              <p className="wizard-description">
                Nhân vật nào sẽ cùng bạn ra vịnh?
              </p>
              <div className="gender-choices">
                {genders.map((choice) => (
                  <button
                    className={`choice-card ${choice}`}
                    key={choice}
                    type="button"
                    disabled={!name || leaving}
                    onClick={() => chooseGender(choice)}
                  >
                    <span className="choice-portrait">
                      <Image
                        src={characters[choice].portrait}
                        alt=""
                        fill
                        unoptimized
                      />
                    </span>
                    {characters[choice].label}
                  </button>
                ))}
              </div>
              <Link className="wizard-back" href="/">
                <ArrowLeft size={17} aria-hidden="true" /> Quay lại
              </Link>
            </>
          )}
          {step === "interest" && (
            <>
              <h1 id="wizard-title">
                Bạn quan tâm <em>đến ai?</em>
              </h1>
              <p className="wizard-description">
                Chọn một mục để tìm những lá thư bạn muốn đọc.
              </p>
              <div className="interest-choices">
                {interests.map((choice) => (
                  <button
                    className="interest-row"
                    key={choice}
                    type="button"
                    disabled={!name || !gender || leaving}
                    onClick={() => chooseInterest(choice)}
                  >
                    <span className="interest-icon">
                      {choice === "both" ? (
                        <UsersRound size={17} aria-hidden="true" />
                      ) : (
                        <Heart size={17} aria-hidden="true" />
                      )}
                    </span>
                    <span>
                      {choice === "both" ? "Cả hai" : characters[choice].label}
                    </span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                ))}
              </div>
              <Link className="wizard-back" href="/gioi-tinh">
                <ArrowLeft size={17} aria-hidden="true" /> Quay lại
              </Link>
            </>
          )}
        </section>
        <div className="wizard-art" aria-hidden="true">
          <Image
            className="wizard-background"
            src="/art/bay.webp"
            alt=""
            fill
            preload
            unoptimized
          />
          <div className="wizard-boat">
            <Image
              src={characters[gender ?? "female"].boat}
              alt=""
              fill
              unoptimized
            />
          </div>
          <Image
            className="wizard-bottle one"
            src="/art/bottle.webp"
            alt=""
            width={43}
            height={45}
            unoptimized
          />
          <Image
            className="wizard-bottle two"
            src="/art/bottle.webp"
            alt=""
            width={32}
            height={34}
            unoptimized
          />
          <span className="wizard-art-caption">
            <Waves size={15} /> Đảo tâm sự
          </span>
        </div>
      </main>
    </>
  );
}
