export default function ErrorBanner({ message, onRetry }) {
  return (
    <div className="page-banner page-banner-error dash-error" role="alert">
      <span>{message}</span>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={onRetry}
      >
        Try again
      </button>
    </div>
  );
}
