"use client";

import { useId, useRef, useState } from "react";
import { z } from "zod";
import { SHARE_ROLES, type ShareRole } from "@/lib/access";
import { apiErrorMessage } from "@/lib/api-client";
import { shareInputSchema } from "@/lib/validation";

const personSchema = z.object({ id: z.string(), name: z.string(), email: z.string() });
const memberSchema = z.object({
  userId: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(SHARE_ROLES),
});
const sharesResponse = z.object({ owner: personSchema, members: z.array(memberSchema) });
const usersResponse = z.object({ users: z.array(personSchema) });

type Person = z.infer<typeof personSchema>;
type Member = z.infer<typeof memberSchema>;

const ROLE_LABELS: Record<ShareRole, string> = { viewer: "Viewer", editor: "Editor" };
const NETWORK_ERROR = "Network error. Check your connection and try again.";

const byName = (a: Member, b: Member) => a.name.localeCompare(b.name);

/** Sends a request; a failure comes back as the API's human-readable message. */
async function send(
  url: string,
  init: RequestInit,
): Promise<{ error: string } | { res: Response }> {
  try {
    const res = await fetch(url, init);
    return res.ok ? { res } : { error: await apiErrorMessage(res) };
  } catch {
    return { error: NETWORK_ERROR };
  }
}

export function ShareDialog({ docId }: { docId: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  // Only the latest load may write state, so a slow earlier response can't clobber a newer one.
  const loadSeq = useRef(0);
  const [owner, setOwner] = useState<Person | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [users, setUsers] = useState<Person[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("viewer");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // One mutation per row at a time, so a late failure can't roll back a newer change.
  const [busyRows, setBusyRows] = useState<ReadonlySet<string>>(new Set());
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

  const titleId = useId();
  const emailId = useId();
  const roleId = useId();
  const hintId = useId();
  const formErrorId = useId();
  const datalistId = useId();

  const sharesUrl = `/api/documents/${docId}/shares`;

  function setRowBusy(userId: string, busy: boolean) {
    setBusyRows((prev) => {
      const next = new Set(prev);
      if (busy) next.add(userId);
      else next.delete(userId);
      return next;
    });
  }

  function setRowError(userId: string, message: string | null) {
    setRowErrors((prev) => {
      const next = { ...prev };
      if (message) next[userId] = message;
      else delete next[userId];
      return next;
    });
  }

  async function load() {
    const seq = ++loadSeq.current;
    setLoading(true);
    setLoadError(null);
    const [sharesResult, usersResult] = await Promise.all([
      send(sharesUrl, {}),
      send("/api/users", {}),
    ]);
    if (seq !== loadSeq.current) return;
    const failed =
      "error" in sharesResult ? sharesResult : "error" in usersResult ? usersResult : null;
    if (failed) {
      setLoadError(failed.error);
    } else if ("res" in sharesResult && "res" in usersResult) {
      const shares = sharesResponse.safeParse(await sharesResult.res.json().catch(() => null));
      const people = usersResponse.safeParse(await usersResult.res.json().catch(() => null));
      if (seq !== loadSeq.current) return;
      if (shares.success && people.success) {
        setOwner(shares.data.owner);
        setMembers(shares.data.members);
        setUsers(people.data.users);
      } else {
        setLoadError("Couldn't load sharing settings. Please try again.");
      }
    }
    setLoading(false);
  }

  function open() {
    setFormError(null);
    setRowErrors({});
    dialogRef.current?.showModal();
    // showModal() focuses the first focusable (the close button); start where the user types.
    emailRef.current?.focus();
    // A reload while a change is in flight could read the pre-change list and resurrect a
    // just-removed member; the local list is already the freshest view in that case.
    if (busyRows.size === 0) void load();
  }

  // Upsert a member locally; returns a function that restores the row's previous state.
  function applyLocally(next: Member): () => void {
    const previous = members.find((m) => m.userId === next.userId) ?? null;
    setMembers((ms) => [...ms.filter((m) => m.userId !== next.userId), next].sort(byName));
    return () =>
      setMembers((ms) => {
        const others = ms.filter((m) => m.userId !== next.userId);
        return previous ? [...others, previous].sort(byName) : others;
      });
  }

  async function share(e: React.FormEvent) {
    e.preventDefault();
    const parsed = shareInputSchema.safeParse({ email, role });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    const target = users.find((u) => u.email === parsed.data.email);
    if (target && target.id === owner?.id) {
      setFormError("You already own this document");
      return;
    }
    if (target && busyRows.has(target.id)) {
      setFormError(`Wait for the change to ${target.name}'s access to finish`);
      return;
    }

    setFormError(null);
    setSubmitting(true);
    // Optimistic only when we know who it is; unknown emails wait for the server's answer.
    const rollback = target
      ? applyLocally({ userId: target.id, name: target.name, email: target.email, role })
      : null;
    if (target) setRowBusy(target.id, true);

    const result = await send(sharesUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    if ("error" in result) {
      rollback?.();
      setFormError(result.error);
    } else {
      const saved = memberSchema.safeParse(await result.res.json().catch(() => null));
      if (saved.success) {
        applyLocally(saved.data);
        setRowError(saved.data.userId, null);
      }
      setEmail("");
    }
    if (target) setRowBusy(target.id, false);
    setSubmitting(false);
  }

  async function changeRole(member: Member, nextRole: ShareRole) {
    if (nextRole === member.role || busyRows.has(member.userId)) return;
    setRowError(member.userId, null);
    setRowBusy(member.userId, true);
    const rollback = applyLocally({ ...member, role: nextRole });
    const result = await send(sharesUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: member.email, role: nextRole }),
    });
    if ("error" in result) {
      rollback();
      setRowError(member.userId, result.error);
    }
    setRowBusy(member.userId, false);
  }

  async function remove(member: Member) {
    if (busyRows.has(member.userId)) return;
    // The focused Remove button is about to disappear; keep keyboard users inside the dialog.
    emailRef.current?.focus();
    setRowError(member.userId, null);
    setRowBusy(member.userId, true);
    setMembers((ms) => ms.filter((m) => m.userId !== member.userId));
    const result = await send(`${sharesUrl}/${member.userId}`, { method: "DELETE" });
    if ("error" in result) {
      setMembers((ms) => [...ms.filter((m) => m.userId !== member.userId), member].sort(byName));
      setRowError(member.userId, result.error);
    }
    setRowBusy(member.userId, false);
  }

  const memberIds = new Set(members.map((m) => m.userId));
  const suggestions = users.filter((u) => u.id !== owner?.id && !memberIds.has(u.id));

  const button =
    "rounded-md px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60 aria-disabled:opacity-60";
  const field =
    "rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900";

  return (
    <>
      <button
        type="button"
        onClick={open}
        className={`${button} bg-blue-600 text-white hover:bg-blue-700`}
      >
        Share
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto w-full max-w-lg rounded-lg border border-zinc-200 bg-white p-0 text-zinc-900 shadow-xl backdrop:bg-black/40 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
      >
        <div className="p-5">
          <div className="flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-lg font-semibold">
              Share this document
            </h2>
            <button
              type="button"
              aria-label="Close share dialog"
              onClick={() => dialogRef.current?.close()}
              className="rounded px-2 py-0.5 text-lg leading-none text-zinc-500 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:bg-zinc-800"
            >
              ×
            </button>
          </div>

          <form onSubmit={share} noValidate className="mt-4">
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex min-w-48 flex-1 flex-col gap-1">
                <label htmlFor={emailId} className="text-sm font-medium">
                  Email
                </label>
                <input
                  id={emailId}
                  ref={emailRef}
                  type="email"
                  list={datalistId}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@ajaia.test"
                  autoComplete="off"
                  aria-invalid={formError !== null}
                  aria-describedby={formError ? `${hintId} ${formErrorId}` : hintId}
                  className={field}
                />
                <datalist id={datalistId}>
                  {suggestions.map((u) => (
                    <option key={u.id} value={u.email}>
                      {u.name}
                    </option>
                  ))}
                </datalist>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={roleId} className="text-sm font-medium">
                  Role
                </label>
                <select
                  id={roleId}
                  value={role}
                  onChange={(e) => setRole(e.target.value === "editor" ? "editor" : "viewer")}
                  className={field}
                >
                  {SHARE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={submitting || loading}
                className={`${button} bg-blue-600 text-white hover:bg-blue-700`}
              >
                {submitting ? "Sharing…" : "Share"}
              </button>
            </div>
            <p id={hintId} className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Only the demo accounts can be added (alice@, bob@ or carol@ajaia.test).
            </p>
            {formError && (
              <p
                id={formErrorId}
                role="alert"
                className="mt-2 text-sm text-red-600 dark:text-red-400"
              >
                {formError}
              </p>
            )}
          </form>

          <h3 className="mt-6 text-sm font-medium">People with access</h3>
          {/* Always mounted so screen readers announce the text when it changes. */}
          <p role="status" className="mt-2 text-sm text-zinc-500 empty:hidden">
            {loading ? "Loading…" : ""}
          </p>
          {loadError && (
            <div
              role="alert"
              className="mt-2 flex items-center gap-2 text-sm text-red-600 dark:text-red-400"
            >
              {loadError}
              <button type="button" onClick={() => void load()} className="font-medium underline">
                Retry
              </button>
            </div>
          )}
          {!loading && !loadError && owner && (
            <ul className="mt-2 divide-y divide-zinc-200 dark:divide-zinc-800">
              <li className="flex items-center justify-between gap-3 py-2">
                <PersonLabel name={owner.name} email={owner.email} />
                <span className="text-sm text-zinc-500 dark:text-zinc-400">Owner</span>
              </li>
              {members.map((m) => {
                const busy = busyRows.has(m.userId);
                const error = rowErrors[m.userId];
                return (
                  <li key={m.userId} className="py-2">
                    <div className="flex items-center justify-between gap-3">
                      <PersonLabel name={m.name} email={m.email} />
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Role for ${m.name}`}
                          value={m.role}
                          // aria-disabled (not disabled) so the focused control keeps focus.
                          aria-disabled={busy}
                          onChange={(e) =>
                            void changeRole(m, e.target.value === "editor" ? "editor" : "viewer")
                          }
                          className={field}
                        >
                          {SHARE_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          aria-label={`Remove ${m.name}`}
                          aria-disabled={busy}
                          onClick={() => void remove(m)}
                          className={`${button} text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950`}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    {error && (
                      <p role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                        {error}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {!loading && !loadError && owner && members.length === 0 && (
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Not shared with anyone yet.
            </p>
          )}
        </div>
      </dialog>
    </>
  );
}

function PersonLabel({ name, email }: { name: string; email: string }) {
  return (
    <span className="min-w-0">
      <span className="block truncate text-sm font-medium">{name}</span>
      <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">{email}</span>
    </span>
  );
}
