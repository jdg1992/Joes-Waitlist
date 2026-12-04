"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Header } from "@/components/brand";
import { QUOTE_PRESETS, parseNewParty } from "@/lib/party-input";
import { formatAdded, formatWaited, isOverdue } from "@/lib/time";
import type { Party, TextingMode } from "@/lib/types";

type UndoState = { id: string; name: string; action: "seat" | "remove" };

export function WaitlistBoard({
  initialParties,
  initialNow,
  texting: initialTexting,
}: {
  initialParties: Party[];
  initialNow: number;
  texting: TextingMode;
}) {
  const [parties, setParties] = useState(initialParties);
  const [texting, setTexting] = useState(initialTexting);
  const [now, setNow] = useState(initialNow);
  const [adding, setAdding] = useState(false);
  const [readyParty, setReadyParty] = useState<Party | null>(null);
  const [joinedParty, setJoinedParty] = useState<Party | null>(null);
  const [joinedSent, setJoinedSent] = useState(false);
  const [banner, setBanner] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [undo, setUndo] = useState<UndoState | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const response = await fetch("/api/parties", { cache: "no-store" });
      if (id !== requestId.current) return;
      if (response.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!response.ok) return;
      const data = (await response.json()) as { parties: Party[]; texting: TextingMode };
      if (id !== requestId.current) return;
      setParties(data.parties);
      setTexting(data.texting);
    } catch {
      // The next poll retries. A failed background refresh should not cover the list.
    }
  }, []);

  useEffect(() => {
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    const poll = window.setInterval(() => void refresh(), 8000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(clock);
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), 8000);
    return () => window.clearTimeout(timer);
  }, [undo]);

  async function signOut() {
    await fetch("/api/logout", { method: "POST" });
    window.location.href = "/login";
  }

  async function finish(party: Party, action: "seat" | "remove") {
    setSavingId(party.id);
    setBanner("");
    try {
      const response = await fetch(`/api/parties/${party.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (response.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!response.ok && response.status !== 409) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setBanner(data?.error || "Something went wrong. Try again.");
        return;
      }
      setReadyParty(null);
      setUndo({ id: party.id, name: party.name, action });
      await refresh();
    } catch {
      setBanner("Could not reach the server.");
    } finally {
      setSavingId(null);
    }
  }

  async function undoClose() {
    if (!undo) return;
    const current = undo;
    setUndo(null);
    setSavingId(current.id);
    try {
      const response = await fetch(`/api/parties/${current.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      });
      if (response.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!response.ok && response.status !== 409) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setBanner(data?.error || "Could not undo that.");
      }
      await refresh();
    } catch {
      setBanner("Could not reach the server.");
    } finally {
      setSavingId(null);
    }
  }

  async function addParty(input: { name: string; phone: string; quotedMinutes: number; partySize: number | null }) {
    setBanner("");
    const response = await fetch("/api/parties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (response.status === 401) {
      window.location.href = "/login";
      return;
    }
    const data = (await response.json().catch(() => null)) as { error?: string; party?: Party } | null;
    if (!response.ok || !data?.party) {
      throw new Error(data?.error || "Could not add that party.");
    }
    setAdding(false);
    setJoinedSent(false);
    setJoinedParty(data.party);
    await refresh();
  }

  const countLabel =
    parties.length === 0
      ? "Nobody waiting"
      : `${parties.length} ${parties.length === 1 ? "party" : "parties"} · oldest first`;

  return (
    <div className="app">
      <Header>
        <button type="button" className="btn-signout" onClick={() => void signOut()}>
          Sign out
        </button>
      </Header>
      <div className="list-scroll">
        <div className="intro">
          <h1>Waiting</h1>
          <p>{countLabel}</p>
        </div>
        {banner ? (
          <p className="banner" role="alert">
            {banner}
          </p>
        ) : null}
        {parties.length === 0 ? (
          <div className="empty">
            <strong>No one is waiting.</strong>
            <p>Add a party when a guest puts their name in.</p>
          </div>
        ) : (
          <div className="cards" data-testid="waitlist">
            {parties.map((party) => (
              <PartyCard
                key={party.id}
                party={party}
                now={now}
                disabled={savingId === party.id}
                onReady={() => {
                  setSentId(null);
                  setReadyParty(party);
                }}
                onJoined={() => {
                  setJoinedSent(false);
                  setJoinedParty(party);
                }}
                onSeat={() => void finish(party, "seat")}
                onRemove={() => void finish(party, "remove")}
              />
            ))}
          </div>
        )}
      </div>
      <div className="add-bar">
        <div className="add-bar-inner">
          <button type="button" className="btn btn-primary" data-testid="add-party" onClick={() => setAdding(true)}>
            Add party
          </button>
        </div>
      </div>
      {adding ? <AddPartySheet onClose={() => setAdding(false)} onSave={addParty} /> : null}
      {joinedParty ? (
        <JoinedSheet
          party={joinedParty}
          texting={texting}
          sent={joinedSent}
          onClose={() => setJoinedParty(null)}
          onSent={() => setJoinedSent(true)}
          onError={setBanner}
        />
      ) : null}
      {readyParty ? (
        <ReadySheet
          party={readyParty}
          texting={texting}
          sent={sentId === readyParty.id}
          busy={savingId === readyParty.id}
          onClose={() => setReadyParty(null)}
          onSeat={() => void finish(readyParty, "seat")}
          onRemove={() => void finish(readyParty, "remove")}
          onSent={() => setSentId(readyParty.id)}
          onError={setBanner}
        />
      ) : null}
      {undo ? (
        <div className="toast" role="status" data-testid="toast">
          <span>
            {undo.action === "seat" ? "Seated" : "Removed"} {undo.name}
          </span>
          <button type="button" onClick={() => void undoClose()}>
            Undo
          </button>
        </div>
      ) : null}
    </div>
  );
}

function PartyCard({
  party,
  now,
  disabled,
  onReady,
  onJoined,
  onSeat,
  onRemove,
}: {
  party: Party;
  now: number;
  disabled: boolean;
  onReady: () => void;
  onJoined: () => void;
  onSeat: () => void;
  onRemove: () => void;
}) {
  const overdue = isOverdue(party.createdAt, party.quotedMinutes, now);
  return (
    <article className={overdue ? "card overdue" : "card"} data-testid="party-card" data-overdue={overdue ? "true" : "false"} data-name={party.name}>
      <div className="card-top">
        <div>
          <h2 className="guest-name" data-testid="guest-name">
            {party.name}
          </h2>
          <a className="phone" href={`tel:${party.phoneE164}`}>
            {party.phoneDisplay}
          </a>
          {party.partySize ? <p className="size">Party of {party.partySize}</p> : null}
        </div>
        <div className="wait-block">
          <div className="wait-num" data-testid="wait-time">
            {formatWaited(party.createdAt, now)}
          </div>
          {overdue ? <div className="past-pill">Past quote</div> : <div className="wait-caption">Waited</div>}
        </div>
      </div>
      <p className="meta">
        <span className="quote-chip" data-testid="quoted-wait">
          {party.quotedMinutes} min quote
        </span>
        <span data-testid="added-time">Added {formatAdded(party.createdAt, now)}</span>
      </p>
      <div className="card-actions">
        <button type="button" className="btn btn-primary" data-testid="table-ready" onClick={onReady} disabled={disabled}>
          Table ready
        </button>
        <button type="button" className="btn btn-seat" data-testid="seat" onClick={onSeat} disabled={disabled}>
          Seated
        </button>
        <button type="button" className="btn btn-ghost" data-testid="remove" onClick={onRemove} disabled={disabled}>
          Remove
        </button>
        <button type="button" className="btn btn-quiet" data-testid="send-waitlist" onClick={onJoined} disabled={disabled}>
          Send waitlist text
        </button>
      </div>
    </article>
  );
}

function AddPartySheet({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (input: { name: string; phone: string; quotedMinutes: number; partySize: number | null }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [preset, setPreset] = useState<number | "custom" | null>(null);
  const [customMinutes, setCustomMinutes] = useState("");
  const [partySize, setPartySize] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (preset === null) {
      setError("Choose a quoted wait.");
      return;
    }
    if (preset === "custom" && !customMinutes.trim()) {
      setError("Enter the quoted minutes.");
      return;
    }
    const quotedMinutes = preset === "custom" ? Number(customMinutes) : preset;
    const parsed = parseNewParty({ name, phone, quotedMinutes, partySize });
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSave(parsed.value);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not add that party.");
      setBusy(false);
    }
  }

  function bump(delta: number) {
    setPartySize((current) => {
      if (current == null) return delta > 0 ? 1 : null;
      const next = current + delta;
      if (next < 1) return null;
      return Math.min(30, next);
    });
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-title"
        data-testid="add-form"
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => void onSubmit(event)}
      >
        <div className="sheet-handle" />
        <div className="sheet-head">
          <h2 id="add-title">Add a party</h2>
          <button type="button" className="btn-text" onClick={onClose}>
            Close
          </button>
        </div>
        <label className="field">
          <span className="field-label">Name</span>
          <input
            type="text"
            name="name"
            autoComplete="name"
            autoCapitalize="words"
            autoFocus
            maxLength={80}
            placeholder="Guest name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">Phone</span>
          <input
            type="tel"
            name="phone"
            autoComplete="tel"
            inputMode="tel"
            placeholder="(718) 555-0100"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        </label>
        <div className="field">
          <span className="field-label">Quoted wait</span>
          <div className="presets">
            {QUOTE_PRESETS.map((minutes) => (
              <button
                key={minutes}
                type="button"
                className={preset === minutes ? "preset on" : "preset"}
                aria-pressed={preset === minutes}
                data-testid={`quote-${minutes}`}
                onClick={() => setPreset(minutes)}
              >
                <span className="preset-num">{minutes}</span>
                <span className="preset-unit">min</span>
              </button>
            ))}
            <button
              type="button"
              className={preset === "custom" ? "preset on" : "preset"}
              aria-pressed={preset === "custom"}
              data-testid="quote-custom"
              onClick={() => setPreset("custom")}
            >
              <span className="preset-num">+</span>
              <span className="preset-unit">Custom</span>
            </button>
          </div>
        </div>
        {preset === "custom" ? (
          <label className="field">
            <span className="field-label">Custom minutes</span>
            <input
              type="text"
              inputMode="numeric"
              autoFocus
              placeholder="25"
              value={customMinutes}
              onChange={(event) => setCustomMinutes(event.target.value.replace(/\D/g, "").slice(0, 3))}
            />
          </label>
        ) : null}
        <div className="field">
          <span className="field-label">
            Party size <span className="optional">optional</span>
          </span>
          <div className="stepper">
            <button type="button" onClick={() => bump(-1)} aria-label="Fewer guests">
              −
            </button>
            <span className="stepper-value" aria-live="polite">
              {partySize ?? "—"}
            </span>
            <button type="button" onClick={() => bump(1)} aria-label="More guests">
              +
            </button>
          </div>
        </div>
        {error ? (
          <p className="field-error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="btn btn-primary" type="submit" disabled={busy} data-testid="save-party">
          {busy ? "Adding…" : "Add to waitlist"}
        </button>
      </form>
    </div>
  );
}

function JoinedSheet({
  party,
  texting,
  sent,
  onClose,
  onSent,
  onError,
}: {
  party: Party;
  texting: TextingMode;
  sent: boolean;
  onClose: () => void;
  onSent: () => void;
  onError: (message: string) => void;
}) {
  const [sending, setSending] = useState(false);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function sendText() {
    setSending(true);
    try {
      const response = await fetch(`/api/parties/${party.id}/joined`, { method: "POST" });
      if (response.status === 401) {
        window.location.href = "/login";
        return;
      }
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        onError(data?.error || "Could not send the text.");
        return;
      }
      onSent();
    } catch {
      onError("Could not reach the server.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="joined-title"
        data-testid="joined-sheet"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div className="sheet-head">
          <h2 id="joined-title">On the list</h2>
          <button type="button" className="btn-text" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="sheet-who">{party.name}</p>
        <p className="sheet-phone">{party.phoneDisplay}</p>
        <p className="sheet-label">Text message</p>
        <p className="bubble" data-testid="joined-message">
          {party.joinedMessage}
        </p>
        {texting === "twilio" ? (
          <button
            type="button"
            className="btn btn-primary"
            data-testid="text-on-list"
            onClick={() => void sendText()}
            disabled={sending || sent}
          >
            {sent ? "Text sent" : sending ? "Sending…" : "Text them they're on the list"}
          </button>
        ) : (
          <a className="btn btn-primary" href={party.joinedSmsHref} data-testid="text-on-list">
            Text them they're on the list
          </a>
        )}
        {sent ? <p className="sent">Text sent.</p> : null}
        <p className="hint">
          {texting === "twilio"
            ? "This sends the message from your Twilio number."
            : "This opens the Messages app on this phone with the text filled in. You still press send there. No texting account needed."}
        </p>
      </div>
    </div>
  );
}

function ReadySheet({
  party,
  texting,
  sent,
  busy,
  onClose,
  onSeat,
  onRemove,
  onSent,
  onError,
}: {
  party: Party;
  texting: TextingMode;
  sent: boolean;
  busy: boolean;
  onClose: () => void;
  onSeat: () => void;
  onRemove: () => void;
  onSent: () => void;
  onError: (message: string) => void;
}) {
  const [sending, setSending] = useState(false);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function sendText() {
    setSending(true);
    try {
      const response = await fetch(`/api/parties/${party.id}/ready`, { method: "POST" });
      if (response.status === 401) {
        window.location.href = "/login";
        return;
      }
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        onError(data?.error || "Could not send the text.");
        return;
      }
      onSent();
    } catch {
      onError("Could not reach the server.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ready-title"
        data-testid="ready-sheet"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div className="sheet-head">
          <h2 id="ready-title">Table ready</h2>
          <button type="button" className="btn-text" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="sheet-who">{party.name}</p>
        <p className="sheet-phone">{party.phoneDisplay}</p>
        <p className="sheet-label">Text message</p>
        <p className="bubble" data-testid="ready-message">
          {party.readyMessage}
        </p>
        {texting === "twilio" ? (
          <button type="button" className="btn btn-primary" data-testid="send-text" onClick={() => void sendText()} disabled={sending || sent}>
            {sent ? "Text sent" : sending ? "Sending…" : "Send text"}
          </button>
        ) : (
          <a className="btn btn-primary" href={party.smsHref} data-testid="open-messages">
            Open Messages
          </a>
        )}
        {sent ? <p className="sent">Text sent.</p> : null}
        <p className="hint">
          {texting === "twilio"
            ? "This sends the message from your Twilio number. Then mark the party seated, or remove them."
            : "This opens the Messages app on this phone with the text filled in. You still press send there. No texting account needed. Then mark the party seated, or remove them."}
        </p>
        <div className="pair">
          <button type="button" className="btn btn-seat" onClick={onSeat} disabled={busy}>
            Seated
          </button>
          <button type="button" className="btn btn-ghost" onClick={onRemove} disabled={busy}>
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}
