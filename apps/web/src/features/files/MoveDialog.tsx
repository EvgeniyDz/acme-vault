import React, { useEffect, useState } from "react";
import {
  Check,
  ChevronRight,
  FileText,
  Folder,
  HardDrive,
  Loader2,
  Move,
} from "lucide-react";
import { api } from "../../shared/api.js";
import type { FileItem } from "../../shared/types.js";
import { Modal } from "../../ui/Modal.js";

export function MoveDialog({
  roomId,
  file,
  currentFolderId,
  onClose,
  onMoved,
}: {
  roomId: string;
  file: FileItem;
  currentFolderId: string | null;
  onClose: () => void;
  onMoved: () => void;
}) {
  type MoveFolder = { id: string; name: string; parentId: string | null };
  const [folders, setFolders] = useState<MoveFolder[]>([]),
    [target, setTarget] = useState(currentFolderId ?? "root"),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  useEffect(() => {
    api(`/rooms/${roomId}/folder-options`)
      .then((x) => setFolders(x.folders))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [roomId]);
  const children = (parentId: string | null) =>
    folders
      .filter((f) => f.parentId === parentId)
      .sort((a, b) => a.name.localeCompare(b.name));
  const pathFor = (id: string) => {
    if (id === "root") return "Data room root";
    const names: string[] = [];
    let current = folders.find((f) => f.id === id);
    while (current) {
      names.unshift(current.name);
      current = current.parentId
        ? folders.find((f) => f.id === current!.parentId)
        : undefined;
    }
    return `Data room root / ${names.join(" / ")}`;
  };
  const rows: { folder: MoveFolder; depth: number; hasChildren: boolean }[] =
    [];
  const walk = (parentId: string | null, depth: number) =>
    children(parentId).forEach((folder) => {
      const hasChildren = children(folder.id).length > 0;
      rows.push({ folder, depth, hasChildren });
      if (!collapsed.has(folder.id)) walk(folder.id, depth + 1);
    });
  walk(null, 0);
  const current = currentFolderId ?? "root",
    unchanged = target === current;
  const move = async () => {
    setBusy(true);
    setError("");
    try {
      await api(`/files/${file.id}`, {
        method: "PATCH",
        body: JSON.stringify({ folderId: target === "root" ? null : target }),
      });
      onMoved();
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Modal onClose={onClose}>
      <div className="move-picker">
        <div className="move-heading">
          <span className="move-file-icon">
            <FileText />
          </span>
          <div>
            <h2>Move “{file.name}”</h2>
            <p className="modal-sub">Select a folder in this data room.</p>
          </div>
        </div>
        <div className="move-current">
          <span>Selected destination</span>
          <b>
            <Folder />
            {pathFor(target)}
          </b>
          {unchanged && <small>This file is already here</small>}
        </div>
        <div
          className="folder-tree"
          role="tree"
          aria-label="Destination folder"
        >
          <button
            className={`tree-row root ${target === "root" ? "selected" : ""}`}
            onClick={() => setTarget("root")}
          >
            <span className="tree-toggle placeholder" />
            <HardDrive />
            <span>Data room root</span>
            {current === "root" && <em>Current</em>}
            {target === "root" && <Check />}
          </button>
          {loading ? (
            <div className="tree-loading">
              <Loader2 className="spin" />
              Loading folders…
            </div>
          ) : (
            rows.map(({ folder, depth, hasChildren }) => (
              <button
                key={folder.id}
                role="treeitem"
                aria-level={depth + 1}
                aria-selected={target === folder.id}
                className={`tree-row ${target === folder.id ? "selected" : ""}`}
                style={{ "--tree-depth": depth } as React.CSSProperties}
                onClick={() => setTarget(folder.id)}
              >
                <span
                  className={`tree-toggle ${hasChildren ? "" : "placeholder"}`}
                  onClick={(e) => {
                    if (!hasChildren) return;
                    e.stopPropagation();
                    setCollapsed((prev) => {
                      const next = new Set(prev);
                      next.has(folder.id)
                        ? next.delete(folder.id)
                        : next.add(folder.id);
                      return next;
                    });
                  }}
                >
                  {hasChildren &&
                    (collapsed.has(folder.id) ? (
                      <ChevronRight />
                    ) : (
                      <ChevronRight className="expanded" />
                    ))}
                </span>
                <Folder />
                <span>{folder.name}</span>
                {current === folder.id && <em>Current</em>}
                {target === folder.id && <Check />}
              </button>
            ))
          )}
        </div>
        {!loading && !folders.length && (
          <p className="tree-empty">
            No folders yet. The file can only be moved to the data room root.
          </p>
        )}
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions">
          <button className="ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="primary"
            disabled={busy || unchanged || loading}
            onClick={move}
          >
            {busy ? <Loader2 className="spin" /> : <Move />}
            {busy ? "Moving…" : "Move here"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
