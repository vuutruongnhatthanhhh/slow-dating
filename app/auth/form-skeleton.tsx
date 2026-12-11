export default function FormSkeleton({ rows }: { rows: number }) {
  return (
    <div className="skeleton-form" role="status" aria-label="Đang tải">
      {Array.from({ length: rows }, (_, index) => <span key={index} className="skeleton" />)}
    </div>
  );
}
