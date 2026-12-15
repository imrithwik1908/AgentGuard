import { logoutAction } from "@/app/auth/actions";
import { RetryButton } from "@/components/retry-button";

export function ApiUnavailable({
  title = "AgentGuard is waking up",
  detail
}: {
  title?: string;
  detail?: string;
}) {
  const authenticationRequired = Boolean(
    detail && /auth|session|token|401|credential/i.test(detail)
  );
  return (
    <section className="card mx-auto max-w-2xl p-7">
      <span className="pill bg-amber-50 text-amber-900 ring-1 ring-amber-200">
        {authenticationRequired ? "Signed out" : "Connection problem"}
      </span>
      <h1 className="mt-4 text-xl font-extrabold tracking-tight text-ink-950">
        {authenticationRequired ? "Sign in again to continue" : title}
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        {authenticationRequired
          ? "Your session ended. Sign in again and you’ll be back where you were."
          : "The hosted API sleeps when nobody is using it and can take up to a minute to wake up. Your stored data is not affected."}
      </p>
      <div className="mt-5">
        {authenticationRequired ? (
          <form action={logoutAction}>
            <button className="btn-dark">Sign in again</button>
          </form>
        ) : (
          <RetryButton />
        )}
      </div>
      {detail ? (
        <details className="mt-5 text-sm text-slate-500">
          <summary className="font-semibold">Technical details</summary>
          <pre className="mt-2 max-w-full overflow-x-auto rounded-lg bg-slate-100 p-3 font-mono text-xs text-slate-700">{detail}</pre>
        </details>
      ) : null}
    </section>
  );
}
