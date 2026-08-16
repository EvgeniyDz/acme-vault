import { Loader2, Trash2 } from "lucide-react";
import { FormEvent, useState } from "react";
import { Modal } from "./Modal.js";

type PromptProps = {
  title: string;
  label: string;
  placeholder?: string;
  initial?: string;
  action: string;
  error?: string;
  onClose: () => void;
  onSubmit: (value: string) => Promise<void>;
};

export function Prompt({
  title,
  label,
  placeholder,
  initial = "",
  action,
  error,
  onClose,
  onSubmit,
}: PromptProps) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [submissionError, setSubmissionError] = useState(error ?? "");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setSubmissionError("");

    try {
      await onSubmit(value);
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong";
      setSubmissionError(message);
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose}>
      <h2>{title}</h2>
      <p className="modal-sub">Names can be changed later.</p>
      <form onSubmit={handleSubmit}>
        <label>
          {label}
          <input
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={placeholder}
          />
        </label>
        {submissionError && <div className="form-error">{submissionError}</div>}
        <div className="modal-actions">
          <button type="button" className="ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={!value.trim() || busy}>
            {busy ? <Loader2 className="spin" /> : action}
          </button>
        </div>
      </form>
    </Modal>
  );
}

type ConfirmProps = {
  title: string;
  detail: string;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  confirmLabel?: string;
};

export function Confirm({
  title,
  detail,
  onClose,
  onConfirm,
  confirmLabel = "Delete permanently",
}: ConfirmProps) {
  const [busy, setBusy] = useState(false);

  return (
    <Modal onClose={onClose}>
      <div className="warning-icon">
        <Trash2 />
      </div>
      <h2>{title}</h2>
      <p className="modal-sub">{detail}</p>
      <div className="modal-actions">
        <button className="ghost" onClick={onClose}>
          Cancel
        </button>
        <button
          className="delete-btn"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onConfirm();
          }}
        >
          {busy ? <Loader2 className="spin" /> : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
