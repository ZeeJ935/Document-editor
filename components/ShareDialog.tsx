"use client";

import { Users, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { z } from "zod";
import { SHARE_ROLES, type ShareRole } from "@/lib/access";
import { apiErrorMessage } from "@/lib/api-client";
import { shareInputSchema } from "@/lib/validation";
import { Avatar } from "./Avatar";
import { buttonClass } from "./ui/button";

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

export function ShareDialog({ docId, docTitle }: { docId: string; docTitle: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  // Only the latest load may write state, so a slow earlier response can't clobber a newer one.
  const loadSeq = useRef(0);
  const router = useRouter();
  // Set when a share/role/remove succeeds, so closing refreshes the page's access avatars.
  const changed = useRef(false);
  const pressedOnBackdrop = useRef(false);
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
        changed.current = true;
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
    } else {
      changed.current = true;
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
    } else {
      changed.current = true;
    }
    setRowBusy(member.userId, false);
  }

  const memberIds = new Set(members.map((m) => m.userId));
  const suggestions = users.filter((u) => u.id !== owner?.id && !memberIds.has(u.id));

  const field =
    "h-9 rounded-control border border-border-strong bg-surface px-2.5 text-sm transition-colors hover:border-border-hover disabled:opacity-60 aria-invalid:border-red-500";

  return (
    <>
      <button type="button" onClick={open} className={buttonClass("primary", "sm")}>
        <Users aria-hidden className="size-4" />
        Share
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        // A click on the backdrop lands on the <dialog> element itself.
        onPointerDown={(e) => {
          pressedOnBackdrop.current = e.target === e.currentTarget;
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget && pressedOnBackdrop.current) e.currentTarget.close();
        }}
        onClose={() => {
          if (!changed.current) return;
          changed.current = false;
          router.refresh();
        }}
        className="fade-in m-auto w-[calc(100%-2rem)] max-w-[480px] rounded-card border border-border bg-surface p-0 text-fg shadow-dialog backdrop:bg-overlay"
      >
        <div className="p-5">
          <div className="flex items-start justify-between gap-4">
            <h2 id={titleId} className="min-w-0 truncate text-base font-semibold">
              Share “{docTitle}”
            </h2>
            <button
              type="button"
              aria-label="Close share dialog"
              onClick={() => dialogRef.current?.close()}
              className={`${buttonClass("ghost", "icon")} -mt-1 -mr-1`}
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>

          <form onSubmit={share} noValidate className="mt-4">
            <div className="flex gap-2">
              <label htmlFor={emailId} className="sr-only">
                Email
              </label>
              <input
                id={emailId}
                ref={emailRef}
                type="email"
                list={datalistId}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Add people by email"
                autoComplete="off"
                aria-invalid={formError !== null}
                aria-describedby={formError ? `${hintId} ${formErrorId}` : hintId}
                className={`${field} min-w-0 flex-1`}
              />
              <datalist id={datalistId}>
                {suggestions.map((u) => (
                  <option key={u.id} value={u.email}>
                    {u.name}
                  </option>
                ))}
              </datalist>
              <label htmlFor={roleId} className="sr-only">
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
              <button
                type="submit"
                disabled={submitting || loading}
                className={buttonClass("primary")}
              >
                {submitting ? "Inviting…" : "Invite"}
              </button>
            </div>
            {formError && (
              <p id={formErrorId} role="alert" className="mt-2 text-sm text-red-700">
                {formError}
              </p>
            )}
          </form>

          <h3 className="mt-6 text-xs font-semibold tracking-wide text-muted uppercase">
            People with access
          </h3>
          {/* Always mounted so screen readers announce the text when it changes. */}
          <p role="status" className="mt-2 text-sm text-muted empty:hidden">
            {loading ? "Loading…" : ""}
          </p>
          {loadError && (
            <div role="alert" className="mt-2 flex items-center gap-2 text-sm text-red-700">
              {loadError}
              <button type="button" onClick={() => void load()} className="font-medium underline">
                Retry
              </button>
            </div>
          )}
          {!loading && !loadError && owner && (
            <ul className="mt-1">
              <li className="flex items-center justify-between gap-3 py-2">
                <PersonLabel name={owner.name} email={owner.email} />
                <span className="pr-1 text-sm text-muted">Owner</span>
              </li>
              {members.map((m) => {
                const busy = busyRows.has(m.userId);
                const error = rowErrors[m.userId];
                return (
                  <li key={m.userId} className="py-2">
                    <div className="flex items-center justify-between gap-3">
                      <PersonLabel name={m.name} email={m.email} />
                      <div className="flex items-center gap-1">
                        <select
                          aria-label={`Role for ${m.name}`}
                          value={m.role}
                          // aria-disabled (not disabled) so the focused control keeps focus.
                          aria-disabled={busy}
                          onChange={(e) =>
                            void changeRole(m, e.target.value === "editor" ? "editor" : "viewer")
                          }
                          className={`${field} h-8 border-transparent hover:border-border-strong aria-disabled:opacity-60`}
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
                          className={`${buttonClass("ghost", "icon")} group relative hover:bg-red-50 hover:text-red-700`}
                        >
                          <X aria-hidden className="size-4" />
                          {/* Right-aligned so it never overflows the dialog (which would add a scrollbar). */}
                          <span aria-hidden className="tooltip right-0 left-auto translate-x-0">
                            Remove access
                          </span>
                        </button>
                      </div>
                    </div>
                    {error && (
                      <p role="alert" className="mt-1 text-sm text-red-700">
                        {error}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {!loading && !loadError && owner && members.length === 0 && (
            <p className="mt-1 text-sm text-muted">Not shared with anyone yet.</p>
          )}

          <p id={hintId} className="mt-5 border-t border-border pt-4 text-xs text-muted">
            Demo workspace: only the demo accounts can be added (alice@, bob@ or carol@ajaia.test).
          </p>
        </div>
      </dialog>
    </>
  );
}

function PersonLabel({ name, email }: { name: string; email: string }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={name} size="sm" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{name}</span>
        <span className="block truncate text-xs text-muted">{email}</span>
      </span>
    </span>
  );
}
