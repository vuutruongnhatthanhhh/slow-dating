"use client";

import { ArrowRight, Heart, TreePalm } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { characters } from "../letters";
import { markMatchesSeen, seenMatches, type Partner } from "../matches";
import type { Profile } from "../profile";

const pollEvery = 15000;

function useModal(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (open && element && !element.open) element.showModal();
  }, [open]);
  return ref;
}

function avatar(partner: Partner) {
  return partner.avatarUrl ?? characters[partner.gender].portrait;
}

/** The island button in the bay, and the moment a new match is announced. */
export default function MatchCenter({ profile, initialMatches, onLeave }: {
  profile: Profile; initialMatches: Partner[]; onLeave: () => void;
}) {
  const [matches, setMatches] = useState(initialMatches);
  const [listing, setListing] = useState(false);
  const [celebrating, setCelebrating] = useState<Partner | null>(null);
  const listRef = useModal(listing);
  const celebrationRef = useModal(celebrating !== null);

  useEffect(() => {
    let stopped = false;

    function announce(list: Partner[]) {
      // Wait while a letter or another dialog is open, and try again on the next check.
      if (stopped || document.querySelector("dialog[open]")) return;
      const seen = seenMatches();
      const fresh = list.find(({ matchId }) => !seen.has(matchId));
      if (!fresh) return;
      markMatchesSeen([fresh.matchId]);
      setCelebrating(fresh);
    }

    async function refresh() {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/dao-hoang", { cache: "no-store" });
        if (!response.ok || stopped) return;
        const { matches: list }: { matches: Partner[] } = await response.json();
        setMatches(list);
        announce(list);
      } catch {
        // The next check tries again.
      }
    }

    announce(initialMatches);
    const interval = setInterval(refresh, pollEvery);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      stopped = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [initialMatches]);

  return (
    <>
      <button type="button" className="icon-button game-control island-button" onClick={() => setListing(true)}
        aria-label={`Đảo hoang, ${matches.length} kết nối`} title="Đảo hoang">
        <TreePalm size={19} aria-hidden="true" />
        {matches.length > 0 && <span className="island-count">{matches.length}</span>}
      </button>

      <dialog ref={listRef} className="paper-dialog" aria-labelledby="islands-title" onClose={(event) => { if (event.target === event.currentTarget) setListing(false); }}
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        {listing && (
          <div className="paper-inner">
            <div className="help-icon"><TreePalm size={25} aria-hidden="true" /></div>
            <h2 id="islands-title">Đảo hoang</h2>
            {matches.length === 0 ? (
              <p className="wizard-description">
                Khi bạn nhấn <strong>Kết nối</strong> ở thư của một người và người đó cũng nhấn <strong>Kết nối</strong> ở thư của bạn,
                hai bạn sẽ gặp nhau trên đảo hoang để trò chuyện.
              </p>
            ) : (
              <ul className="island-list">
                {matches.map((match) => (
                  <li key={match.matchId}>
                    <Link href={`/dao-hoang/${match.matchId}`} onClick={onLeave}>
                      <Image src={avatar(match)} width={42} height={42} unoptimized alt="" />
                      <span>
                        <strong>{match.name}</strong>
                        <small>{match.lastMessage ? `${match.lastMessage.mine ? "Bạn: " : ""}${match.lastMessage.body}` : "Chưa có tin nhắn"}</small>
                      </span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className="button button-green dialog-button" onClick={() => listRef.current?.close()}>
              Quay lại <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        )}
      </dialog>

      <dialog ref={celebrationRef} className="paper-dialog match-dialog" aria-labelledby="match-title"
        onClose={(event) => { if (event.target === event.currentTarget) setCelebrating(null); }}>
        {celebrating && (
          <div className="paper-inner">
            <div className="match-portraits" aria-hidden="true">
              <Image src={profile.avatarUrl ?? characters[profile.gender].portrait} width={76} height={76} unoptimized alt="" />
              <Heart className="match-heart" size={26} />
              <Image src={avatar(celebrating)} width={76} height={76} unoptimized alt="" />
            </div>
            <h2 id="match-title">Hai bạn đã kết nối!</h2>
            <p className="wizard-description">
              <strong>{celebrating.name}</strong> cũng muốn kết nối với bạn. Hai bạn có thể gặp nhau và trò chuyện trên đảo hoang.
            </p>
            <Link href={`/dao-hoang/${celebrating.matchId}`} className="button button-pink dialog-button" onClick={onLeave}>
              Lên đảo hoang <TreePalm size={18} aria-hidden="true" />
            </Link>
            <button type="button" className="match-later" onClick={() => celebrationRef.current?.close()}>Để sau</button>
          </div>
        )}
      </dialog>
    </>
  );
}
