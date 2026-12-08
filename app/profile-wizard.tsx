"use client";

import {
  ArrowRight,
  Check,
  Heart,
  UsersRound,
  Waves,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import Brand from "./brand";
import { logout } from "./auth/actions";
import { characters, genders, type Gender } from "./letters";
import { MusicToggle } from "./music";
import { displayName, enterFullscreen, interests, profileNameMaxLength, type Interest } from "./profile";
import { saveWizardStep } from "./profile-actions";

type Step = "name" | "gender" | "interest";

const steps = [
  { name: "name", label: "Tên" },
  { name: "gender", label: "Giới tính" },
  { name: "interest", label: "Quan tâm" },
] as const;

export default function ProfileWizard({ step, name: initialName, gender }: {
  step: Step; name: string; gender: Gender | null;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const activeIndex = steps.findIndex(({ name }) => name === step);

  async function save(value: string, next: string) {
    setLeaving(true);
    setError("");
    try {
      const result = await saveWizardStep(step, value);
      if (!result.error) {
        router.replace(next);
        return;
      }
      setError(result.error);
    } catch {
      setError("Chưa lưu được lựa chọn. Bạn thử lại nhé.");
    }
    setLeaving(false);
    if (step === "interest" && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }

  function chooseName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (leaving) return;
    const cleanName = displayName(name);
    if (!cleanName) {
      setError(`Tên cần có từ 1 đến ${profileNameMaxLength} ký tự.`);
      nameRef.current?.focus();
      return;
    }
    void save(cleanName, "/gioi-tinh");
  }

  function chooseGender(choice: Gender) {
    if (!name || leaving) return;
    void save(choice, "/quan-tam");
  }

  function chooseInterest(interest: Interest) {
    if (!name || !gender || leaving) return;
    enterFullscreen();
    void save(interest, "/game");
  }

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/" aria-label="Slow Dating, bắt đầu">
            <Brand />
          </Link>
          <div className="account-header-actions">
            <MusicToggle className="icon-button" />
            <form action={logout}><button type="submit" className="account-signout">Đăng xuất</button></form>
          </div>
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
                  <span id="wizard-name-label">Tên của bạn</span>
                  <input
                    ref={nameRef}
                    name="name"
                    autoComplete="nickname"
                    maxLength={profileNameMaxLength}
                    placeholder="Ví dụ như Mây"
                    value={name}
                    aria-invalid={Boolean(error)}
                    aria-labelledby="wizard-name-label"
                    aria-describedby={error ? "name-limit name-error" : "name-limit"}
                    onChange={(event) => {
                      setName(event.target.value);
                      setError("");
                    }}
                  />
                  <small id="name-limit">Tối đa {profileNameMaxLength} ký tự</small>
                </label>
                {error && (
                  <p className="form-error" id="name-error" role="alert">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  className="button button-green wizard-next"
                  disabled={leaving}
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
                Mỗi tài khoản chọn giới tính nhân vật một lần.
              </p>
              {error && <p className="form-error" role="alert">{error}</p>}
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
              {error && <p className="form-error" role="alert">{error}</p>}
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
