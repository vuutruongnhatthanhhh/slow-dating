"use client";

import { Heart, MessageCircle, Send, TreePalm, UserRoundCheck, UserRoundPlus } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { emptyReaction } from "../activity";
import { loadReaction, sendLetterComment, setReactionFlag } from "../activity-actions";
import { markMatchesSeen } from "../matches";

export default function LetterFeedback({ id }: { id: string }) {
  const commentsId = useId();
  const draftId = useId();
  const [value, setValue] = useState(emptyReaction);
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [matchId, setMatchId] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let cancelled = false;
    loadReaction(id).then((result) => {
      if (cancelled) return;
      if (result.reaction) setValue(result.reaction);
      if (result.matchId) setMatchId(result.matchId);
      if (result.error) setError(result.error);
    }).catch(() => {
      if (!cancelled) setError("Chưa tải được lượt tương tác.");
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => {
    if (expanded) field.current?.focus();
  }, [expanded]);

  async function addComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || pending || loading) return;
    setPending(true);
    setError("");
    try {
      const result = await sendLetterComment(id, body);
      if (result.comment) {
        const comment = result.comment;
        setValue((old) => ({ ...old, comments: [...old.comments, comment] }));
        setDraft("");
        field.current?.focus({ preventScroll: true });
      } else setError(result.error ?? "Chưa gửi được bình luận.");
    } catch {
      setError("Chưa gửi được bình luận.");
    } finally {
      setPending(false);
    }
  }

  async function toggleFlag(key: "liked" | "connected") {
    if (loading || pending) return;
    const next = !value[key];
    const show = (on: boolean) => setValue((old) => ({ ...old, [key]: on }));
    setPending(true);
    setError("");
    show(next);
    try {
      const result = await setReactionFlag(id, key, next);
      if (result.error) {
        show(!next);
        setError(result.error);
      } else if (result.matchId) {
        markMatchesSeen([result.matchId]);
        setMatchId(result.matchId);
      }
    } catch {
      show(!next);
      setError("Chưa lưu được tương tác.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="letter-feedback">
      <div className="letter-actions">
        <button type="button" aria-pressed={value.liked} disabled={loading || pending}
          onClick={() => void toggleFlag("liked")}>
          <Heart size={16} aria-hidden="true" /> Thích
        </button>
        <button type="button" aria-expanded={expanded} aria-controls={commentsId} onClick={() => setExpanded(!expanded)}>
          <MessageCircle size={16} aria-hidden="true" /> Bình luận
          {value.comments.length > 0 && <span className="comment-count">{value.comments.length}</span>}
        </button>
        <button type="button" aria-pressed={value.connected} disabled={loading || pending}
          title={value.connected ? "Hủy lời mời kết nối" : "Gửi lời mời kết nối"}
          onClick={() => void toggleFlag("connected")}>
          {value.connected ? <UserRoundCheck size={16} aria-hidden="true" /> : <UserRoundPlus size={16} aria-hidden="true" />}
          Kết nối
        </button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {matchId ? (
        <div className="letter-match" role="status">
          <p><strong>Người viết cũng muốn kết nối với bạn!</strong> Hai bạn có thể gặp nhau trên đảo hoang.</p>
          <Link href={`/dao-hoang/${matchId}`} className="button button-pink">
            <TreePalm size={16} aria-hidden="true" /> Lên đảo hoang
          </Link>
        </div>
      ) : value.connected && !pending && <p className="connection-status" role="status">Đã lưu lời mời kết nối.</p>}
      <section className="letter-comments" id={commentsId} hidden={!expanded} aria-label="Bình luận">
        {value.comments.length > 0 && (
          <ul className="comment-list">
            {value.comments.map(({ id, body, mine }) => (
              <li key={id}><strong>{mine ? "Bạn" : "Người xa lạ"}</strong><p>{body}</p></li>
            ))}
          </ul>
        )}
        <form className="comment-form" onSubmit={addComment}>
          <label htmlFor={draftId}>Bình luận của bạn</label>
          <textarea ref={field} id={draftId} rows={2} value={draft} onChange={(event) => setDraft(event.target.value)}
            placeholder="Gửi vài lời đến người viết…" />
          <button type="submit" className="button button-green" disabled={loading || pending || !draft.trim()}>
            Gửi bình luận <Send size={15} aria-hidden="true" />
          </button>
        </form>
      </section>
    </div>
  );
}
