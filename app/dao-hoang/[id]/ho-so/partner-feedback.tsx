"use client";

import { Heart, MessageCircle, Send } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { sendLetterComment, setReactionFlag } from "../../../activity-actions";
import type { PartnerLetter } from "../../../../lib/matches";

/** Like and comment on a partner's letter, starting from the counts the page was rendered with. */
export default function PartnerFeedback({ letter }: { letter: PartnerLetter }) {
  const commentsId = useId();
  const draftId = useId();
  const [liked, setLiked] = useState(letter.liked);
  const [likes, setLikes] = useState(letter.likes);
  const [comments, setComments] = useState(letter.comments);
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  // Set by the comment button, so opening the list by keyboard or click goes straight to writing.
  const focusOnOpen = useRef(false);

  useEffect(() => {
    if (expanded && focusOnOpen.current) field.current?.focus();
    focusOnOpen.current = false;
  }, [expanded]);

  async function toggleLike() {
    if (pending) return;
    const next = !liked;
    const show = (on: boolean) => {
      setLiked(on);
      setLikes((count) => Math.max(0, count + (on ? 1 : -1)));
    };
    setPending(true);
    setError("");
    show(next);
    try {
      const result = await setReactionFlag(letter.id, "liked", next);
      if (result.error) {
        show(!next);
        setError(result.error);
      }
    } catch {
      show(!next);
      setError("Chưa lưu được lượt thích.");
    } finally {
      setPending(false);
    }
  }

  async function addComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || pending) return;
    setPending(true);
    setError("");
    try {
      const result = await sendLetterComment(letter.id, body);
      if (result.comment) {
        const comment = result.comment;
        setComments((old) => [...old, comment]);
        setDraft("");
        field.current?.focus({ preventScroll: true });
      } else setError(result.error ?? "Chưa gửi được bình luận.");
    } catch {
      setError("Chưa gửi được bình luận.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="letter-feedback partner-letter-feedback">
      <div className="letter-actions">
        <button type="button" aria-pressed={liked} disabled={pending} onClick={() => void toggleLike()}
          aria-label={`${liked ? "Bỏ thích" : "Thích"} · ${likes} lượt thích`}>
          <Heart size={16} aria-hidden="true" /> Thích <span className="comment-count">{likes}</span>
        </button>
        <button type="button" aria-expanded={expanded} aria-controls={commentsId}
          onClick={() => { focusOnOpen.current = !expanded; setExpanded(!expanded); }}>
          <MessageCircle size={16} aria-hidden="true" /> Bình luận <span className="comment-count">{comments.length}</span>
        </button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <section className="letter-comments" id={commentsId} hidden={!expanded} aria-label="Bình luận">
        {comments.length > 0 && (
          <ul className="comment-list">
            {comments.map(({ id, body, mine }) => (
              <li key={id}><strong>{mine ? "Bạn" : "Người xa lạ"}</strong><p>{body}</p></li>
            ))}
          </ul>
        )}
        <form className="comment-form" onSubmit={addComment}>
          <label htmlFor={draftId}>Bình luận của bạn</label>
          <textarea ref={field} id={draftId} rows={2} value={draft} onChange={(event) => setDraft(event.target.value)}
            placeholder="Gửi vài lời đến người ấy…" />
          <button type="submit" className="button button-green" disabled={pending || !draft.trim()}>
            Gửi bình luận <Send size={15} aria-hidden="true" />
          </button>
        </form>
      </section>
    </div>
  );
}
