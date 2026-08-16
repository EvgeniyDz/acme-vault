import type { ReactNode } from "react";
import { X } from "lucide-react";

export function Modal({
  children,
  onClose,
}: {
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="modal">
        <button className="modal-x" onClick={onClose}>
          <X />
        </button>
        {children}
      </div>
    </div>
  );
}
