import { LockKeyhole } from "lucide-react";

export function Logo() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <LockKeyhole size={18} />
      </span>
      <span>
        Acme <b>Vault</b>
      </span>
    </div>
  );
}
