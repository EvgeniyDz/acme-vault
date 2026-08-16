import React, { useEffect, useRef, useState } from "react";
import { Auth } from "../features/auth/Auth.js";
import { MoveDialog } from "../features/files/MoveDialog.js";
import { FilePreview, UploadProgress } from "../features/files/FileFeedback.js";
import { Notifications } from "../features/notifications/Notifications.js";
import { api } from "../shared/api.js";
import { formatSize, initials } from "../shared/format.js";
import type {
  FileItem as FileT,
  FolderItem as FolderT,
  Room,
  User,
} from "../shared/types.js";
import { Confirm, Prompt } from "../ui/FeedbackDialogs.js";
import { Modal } from "../ui/Modal.js";
import { Logo } from "../ui/Logo.js";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  Archive,
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Link2,
  Loader2,
  LockKeyhole,
  LogOut,
  MoreHorizontal,
  Move,
  Pencil,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import "../styles.css";
import "../notifications.css";
import "../move-dialog.css";

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
function AppRoutes() {
  const [user, setUser] = useState<User | null | undefined>();
  const location = useLocation();
  useEffect(() => {
    if (location.pathname.startsWith("/s/")) {
      setUser(null);
      return;
    }
    api("/auth/me")
      .then((x) => setUser(x.user))
      .catch(() => setUser(null));
  }, []);
  return (
    <Routes>
      <Route path="/s/:token/*" element={<PublicRoute />} />
      <Route
        path="/*"
        element={
          user === undefined ? (
            <Splash />
          ) : !user ? (
            <Auth onAuth={setUser} />
          ) : (
            <Workspace
              user={user}
              onLogout={async () => {
                await api("/auth/logout", { method: "POST" });
                setUser(null);
              }}
            />
          )
        }
      />
    </Routes>
  );
}
function PublicRoute() {
  const params = useParams();
  const folderId = params["*"]?.match(/^folders\/([^/]+)/)?.[1];
  return <PublicView token={params.token!} folderId={folderId} routeBase="s" />;
}
function Splash() {
  return (
    <div className="splash">
      <div className="brand-mark">
        <LockKeyhole size={20} />
      </div>
      <Loader2 className="spin" />
    </div>
  );
}

function Workspace({ user, onLogout }: { user: User; onLogout: () => void }) {
  const navigate = useNavigate(),
    location = useLocation();
  const section = location.pathname.startsWith("/shared") ? "shared" : "owned";
  return (
    <div className="app-shell">
      <aside>
        <Logo />
        <nav>
          <button
            className={section === "owned" ? "active" : ""}
            onClick={() => navigate("/rooms")}
          >
            <HardDrive />
            My data rooms
          </button>
          <button
            className={section === "shared" ? "active" : ""}
            onClick={() => navigate("/shared")}
          >
            <Users />
            Shared with me
          </button>
        </nav>
        <div className="security-note">
          <ShieldCheck />
          <div>
            <b>Protected workspace</b>
            <span>Encrypted in transit</span>
          </div>
        </div>
        <Notifications />
        <div className="profile">
          <span className="avatar">{initials(user.name)}</span>
          <div>
            <b>{user.name}</b>
            <span>{user.email}</span>
          </div>
          <button title="Sign out" onClick={onLogout}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <main className="content">
        <Routes>
          <Route
            path="/rooms"
            element={<Dashboard onOpen={(r) => navigate(`/rooms/${r.id}`)} />}
          />
          <Route path="/rooms/:roomId" element={<RoomPage />} />
          <Route
            path="/rooms/:roomId/folders/:folderId"
            element={<RoomPage />}
          />
          <Route path="/rooms/:roomId/files/:fileId" element={<RoomPage />} />
          <Route
            path="/rooms/:roomId/folders/:folderId/files/:fileId"
            element={<RoomPage />}
          />
          <Route path="/shared" element={<SharedDashboard />} />
          <Route path="/shared/:token/*" element={<SharedRoute />} />
          <Route path="*" element={<Navigate to="/rooms" replace />} />
        </Routes>
      </main>
    </div>
  );
}
function RoomPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState<Room>();
  const [error, setError] = useState("");
  useEffect(() => {
    api("/rooms")
      .then((x) => {
        const found = x.owned.find((r: Room) => r.id === roomId);
        if (!found) throw new Error("Data room not found");
        setRoom(found);
      })
      .catch((e) => setError(e.message));
  }, [roomId]);
  if (error)
    return (
      <div className="link-error">
        <LockKeyhole />
        <h1>Room unavailable</h1>
        <p>{error}</p>
        <button onClick={() => navigate("/rooms")}>Back to data rooms</button>
      </div>
    );
  if (!room) return <EmptyLoader />;
  return <Browser room={room} onBack={() => navigate("/rooms")} />;
}
function SharedRoute() {
  const params = useParams();
  const folderId = params["*"]?.match(/^folders\/([^/]+)/)?.[1];
  return (
    <PublicView token={params.token!} folderId={folderId} routeBase="shared" />
  );
}
function SharedDashboard() {
  const [items, setItems] = useState<any[]>([]),
    [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  useEffect(() => {
    api("/rooms")
      .then((x) => setItems(x.sharedRooms ?? []))
      .finally(() => setLoading(false));
  }, []);
  if (loading) return <EmptyLoader />;
  return (
    <>
      <header className="topbar">
        <div>
          <span className="eyebrow">COLLABORATION</span>
          <h1>Shared with me</h1>
          <p>Data rooms other people invited you to view.</p>
        </div>
      </header>
      {items.length ? (
        <section className="room-grid">
          {items.map((x) => (
            <button
              className="room-card"
              key={x.shareId}
              onClick={() => navigate(`/shared/${x.token}`)}
            >
              <div className="room-icon">
                <Users />
              </div>
              <div className="room-head">
                <h3>{x.room.name}</h3>
                <ChevronRight />
              </div>
              <p>
                Invited by {x.invitedBy.name} ({x.invitedBy.email})
              </p>
              <div className="room-meta">
                <span>
                  <FileText />
                  {x.room._count?.files ?? 0} files
                </span>
                <span>
                  Invited {new Date(x.invitedAt).toLocaleDateString()}
                </span>
              </div>
            </button>
          ))}
        </section>
      ) : (
        <section className="empty-state">
          <div className="empty-art">
            <Users />
          </div>
          <h2>Nothing shared yet</h2>
          <p>Rooms shared with your account will appear here automatically.</p>
        </section>
      )}
    </>
  );
}

function Dashboard({ onOpen }: { onOpen: (r: Room) => void }) {
  const [rooms, setRooms] = useState<Room[]>([]),
    [loading, setLoading] = useState(true),
    [modal, setModal] = useState(false),
    [error, setError] = useState("");
  const load = () =>
    api("/rooms")
      .then((x) => setRooms(x.owned))
      .finally(() => setLoading(false));
  useEffect(() => {
    load();
  }, []);
  const create = async (name: string) => {
    try {
      const r = await api("/rooms", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setModal(false);
      onOpen(r);
    } catch (e: any) {
      setError(e.message);
    }
  };
  return (
    <>
      <header className="topbar">
        <div>
          <span className="eyebrow">WORKSPACE</span>
          <h1>Data rooms</h1>
          <p>Secure spaces for your most important transactions.</p>
        </div>
        <button className="primary" onClick={() => setModal(true)}>
          <Plus size={18} />
          New data room
        </button>
      </header>
      {loading ? (
        <EmptyLoader />
      ) : rooms.length ? (
        <section className="room-grid">
          {rooms.map((r) => (
            <button className="room-card" key={r.id} onClick={() => onOpen(r)}>
              <div className="room-icon">
                <Archive />
              </div>
              <div className="room-head">
                <h3>{r.name}</h3>
                <MoreHorizontal />
              </div>
              <p>
                Updated{" "}
                {new Date(r.updatedAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}
              </p>
              <div className="room-meta">
                <span>
                  <Folder size={15} />
                  {r._count?.folders ?? 0} folders
                </span>
                <span>
                  <FileText size={15} />
                  {r._count?.files ?? 0} files
                </span>
              </div>
              <div className="card-arrow">
                <ChevronRight />
              </div>
            </button>
          ))}
        </section>
      ) : (
        <section className="empty-state">
          <div className="empty-art">
            <Folder />
            <span>+</span>
          </div>
          <h2>Create your first data room</h2>
          <p>
            Organize documents, control access, and keep due diligence moving.
          </p>
          <button className="primary" onClick={() => setModal(true)}>
            <Plus size={18} />
            New data room
          </button>
        </section>
      )}
      {modal && (
        <Prompt
          title="Create a data room"
          label="Data room name"
          placeholder="Project Atlas"
          action="Create data room"
          error={error}
          onClose={() => setModal(false)}
          onSubmit={create}
        />
      )}
    </>
  );
}

function Browser({ room, onBack }: { room: Room; onBack: () => void }) {
  const { folderId: folderParam, fileId } = useParams();
  const navigate = useNavigate();
  const folderId = folderParam ?? null;
  const setFolderId = (id: string | null) =>
    navigate(id ? `/rooms/${room.id}/folders/${id}` : `/rooms/${room.id}`);
  const [data, setData] = useState<{
      folders: FolderT[];
      files: FileT[];
      breadcrumbs: { id: string; name: string }[];
    }>({ folders: [], files: [], breadcrumbs: [] }),
    [loading, setLoading] = useState(true),
    [dialog, setDialog] = useState<any>(null),
    [preview, setPreview] = useState<FileT | null>(null),
    [search, setSearch] = useState(""),
    [results, setResults] = useState<FileT[] | null>(null),
    [toast, setToast] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const load = async () => {
    setLoading(true);
    try {
      setData(
        await api(
          `/rooms/${room.id}/contents${folderId ? `?folderId=${folderId}` : ""}`,
        ),
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, [folderId]);
  useEffect(() => {
    const t = setTimeout(
      () =>
        search.trim().length > 1
          ? api(
              `/rooms/${room.id}/search?q=${encodeURIComponent(search)}`,
            ).then((x) => setResults(x.files))
          : setResults(null),
      250,
    );
    return () => clearTimeout(t);
  }, [search]);
  const notify = (s: string) => {
    setToast(s);
    setTimeout(() => setToast(""), 2500);
  };
  const createFolder = async (name: string) => {
    await api("/folders", {
      method: "POST",
      body: JSON.stringify({ roomId: room.id, parentId: folderId, name }),
    });
    setDialog(null);
    notify("Folder created");
    load();
  };
  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    setDialog({ type: "upload", files: list, progress: 5 });
    const form = new FormData();
    form.append("roomId", room.id);
    if (folderId) form.append("folderId", folderId);
    list.forEach((f) => form.append("files", f));
    try {
      await new Promise<void>((resolve, reject) => {
        const x = new XMLHttpRequest();
        x.open("POST", "/api/files/upload");
        x.withCredentials = true;
        x.upload.onprogress = (e) =>
          setDialog((d: any) => ({
            ...d,
            progress: e.lengthComputable
              ? Math.round((e.loaded / e.total) * 100)
              : 50,
          }));
        x.onload = () =>
          x.status < 300
            ? resolve()
            : reject(
                new Error(
                  JSON.parse(x.responseText)?.error?.message || "Upload failed",
                ),
              );
        x.onerror = () => reject(new Error("Upload failed"));
        x.send(form);
      });
      setDialog(null);
      notify(`${list.length} file${list.length > 1 ? "s" : ""} uploaded`);
      load();
    } catch (e: any) {
      setDialog({ type: "error", message: e.message });
    }
  };
  const action = async (type: string, item: any) => {
    if (type === "rename")
      setDialog({ type, title: `Rename ${item.name}`, item });
    if (type === "delete") {
      let detail = "";
      if (item.kind === "folder") {
        const p = await api(`/folders/${item.id}/delete-preview`);
        detail = `This permanently deletes ${p.folders} nested folders and ${p.files} files (${formatSize(p.size)}).`;
      }
      setDialog({ type, item, detail });
    }
    if (type === "share") setDialog({ type, item });
    if (type === "move") setDialog({ type, item });
  };
  const doDelete = async () => {
    await api(`/${dialog.item.kind}s/${dialog.item.id}`, { method: "DELETE" });
    setDialog(null);
    notify("Deleted permanently");
    load();
  };
  const doRename = async (name: string) => {
    await api(`/${dialog.item.kind}s/${dialog.item.id}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    });
    setDialog(null);
    notify("Renamed");
    load();
  };
  const openFile = (f: FileT) => {
    setPreview(f);
    navigate(
      folderId
        ? `/rooms/${room.id}/folders/${folderId}/files/${f.id}`
        : `/rooms/${room.id}/files/${f.id}`,
    );
  };
  useEffect(() => {
    if (fileId && data.files.length) {
      const file = data.files.find((f) => f.id === fileId);
      if (file) setPreview(file);
    }
  }, [fileId, data.files]);
  return (
    <>
      <header className="browser-header">
        <button className="back" onClick={onBack}>
          <ArrowLeft />
        </button>
        <div className="browser-title">
          <span className="eyebrow">DATA ROOM</span>
          <h1>{room.name}</h1>
        </div>
        <div className="header-actions">
          <div className="search">
            <Search />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search files…"
            />
            {search && (
              <button onClick={() => setSearch("")}>
                <X />
              </button>
            )}
          </div>
          <button
            className="secondary"
            onClick={() =>
              setDialog({
                type: "share",
                item: { id: room.id, name: room.name, kind: "room" },
              })
            }
          >
            <Share2 />
            Share
          </button>
          <button className="primary" onClick={() => input.current?.click()}>
            <Upload />
            Upload
          </button>
          <input
            ref={input}
            hidden
            type="file"
            accept="application/pdf,.pdf"
            multiple
            onChange={(e) => e.target.files && uploadFiles(e.target.files)}
          />
        </div>
      </header>
      <div className="crumbs">
        <button onClick={() => setFolderId(null)}>{room.name}</button>
        {data.breadcrumbs.map((b) => (
          <React.Fragment key={b.id}>
            <ChevronRight />
            <button onClick={() => setFolderId(b.id)}>{b.name}</button>
          </React.Fragment>
        ))}
      </div>
      <div className="toolbar">
        <span>
          {results
            ? `${results.length} search results`
            : `${data.folders.length + data.files.length} items`}
        </span>
        <div>
          <button onClick={() => setDialog({ type: "folder" })}>
            <FolderPlus />
            New folder
          </button>
        </div>
      </div>
      {loading ? (
        <EmptyLoader />
      ) : (
        <Dropzone onFiles={uploadFiles}>
          {results ? (
            <FileTable
              files={results}
              onOpen={(f) => {
                setSearch("");
                if (f.folder?.id) setFolderId(f.folder.id);
                else openFile(f);
              }}
              onAction={action}
            />
          ) : !data.folders.length && !data.files.length ? (
            <div className="folder-empty">
              <Upload />
              <h3>Drop PDFs here</h3>
              <p>or use Upload to add documents to this folder.</p>
            </div>
          ) : (
            <div className="item-list">
              <div className="list-head">
                <span>Name</span>
                <span>Size</span>
                <span>Modified</span>
                <span />
              </div>
              {data.folders.map((f) => (
                <ItemRow
                  key={f.id}
                  icon={<Folder className="folder-color" />}
                  name={f.name}
                  meta={`${(f._count?.children ?? 0) + (f._count?.files ?? 0)} items`}
                  onOpen={() => setFolderId(f.id)}
                  onAction={(x) => action(x, { ...f, kind: "folder" })}
                />
              ))}
              <FileTable
                files={data.files}
                onOpen={openFile}
                onAction={(x, f) => action(x, { ...f, kind: "file" })}
              />
            </div>
          )}
        </Dropzone>
      )}
      {preview && (
        <FilePreview
          file={preview}
          onClose={() => {
            setPreview(null);
            setFolderId(folderId);
          }}
          onAction={(x) => action(x, { ...preview, kind: "file" })}
        />
      )}{" "}
      {dialog?.type === "folder" && (
        <Prompt
          title="New folder"
          label="Folder name"
          placeholder="Financial statements"
          action="Create folder"
          onClose={() => setDialog(null)}
          onSubmit={createFolder}
        />
      )}{" "}
      {dialog?.type === "rename" && (
        <Prompt
          title={dialog.title}
          label="New name"
          initial={dialog.item.name}
          action="Save changes"
          onClose={() => setDialog(null)}
          onSubmit={doRename}
        />
      )}{" "}
      {dialog?.type === "delete" && (
        <Confirm
          title={`Delete “${dialog.item.name}”?`}
          detail={
            dialog.detail ||
            "This file will be permanently deleted. This action cannot be undone."
          }
          onClose={() => setDialog(null)}
          onConfirm={doDelete}
        />
      )}{" "}
      {dialog?.type === "share" && (
        <ShareDialog
          item={dialog.item}
          onClose={() => setDialog(null)}
          notify={notify}
        />
      )}{" "}
      {dialog?.type === "move" && (
        <MoveDialog
          roomId={room.id}
          file={dialog.item}
          currentFolderId={folderId}
          onClose={() => setDialog(null)}
          onMoved={() => {
            setDialog(null);
            notify("File moved");
            load();
          }}
        />
      )}{" "}
      {dialog?.type === "upload" && <UploadProgress {...dialog} />}{" "}
      {dialog?.type === "error" && (
        <Confirm
          title="Upload failed"
          detail={dialog.message}
          confirmLabel="Close"
          onClose={() => setDialog(null)}
          onConfirm={() => setDialog(null)}
        />
      )}{" "}
      {toast && (
        <div className="toast">
          <Check />
          {toast}
        </div>
      )}
    </>
  );
}

function FileTable({
  files,
  onOpen,
  onAction,
}: {
  files: FileT[];
  onOpen: (f: FileT) => void;
  onAction: (a: string, f: FileT) => void;
}) {
  return (
    <>
      {files.map((f) => (
        <ItemRow
          key={f.id}
          icon={<FileText className="pdf-color" />}
          name={f.name}
          meta={formatSize(f.size)}
          modified={new Date(f.updatedAt).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
          onOpen={() => onOpen(f)}
          onAction={(x) => onAction(x, f)}
        />
      ))}
    </>
  );
}
function ItemRow({
  icon,
  name,
  meta,
  modified,
  onOpen,
  onAction,
}: {
  icon: React.ReactNode;
  name: string;
  meta: string;
  modified?: string;
  onOpen: () => void;
  onAction: (x: string) => void;
}) {
  const [menu, setMenu] = useState(false);
  return (
    <div className="item-row" onDoubleClick={onOpen}>
      <button className="item-name" onClick={onOpen}>
        {icon}
        <span>{name}</span>
      </button>
      <span>{meta}</span>
      <span>{modified || "—"}</span>
      <div className="menu-wrap">
        <button onClick={() => setMenu(!menu)}>
          <MoreHorizontal />
        </button>
        {menu && (
          <div className="menu" onMouseLeave={() => setMenu(false)}>
            <button onClick={() => onOpen()}>
              <FileText />
              Open
            </button>
            <button onClick={() => onAction("rename")}>
              <Pencil />
              Rename
            </button>
            {modified && (
              <button onClick={() => onAction("move")}>
                <Move />
                Move
              </button>
            )}
            <button onClick={() => onAction("share")}>
              <Share2 />
              Share
            </button>
            <button className="danger" onClick={() => onAction("delete")}>
              <Trash2 />
              Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
function Dropzone({
  children,
  onFiles,
}: {
  children: React.ReactNode;
  onFiles: (f: File[]) => void;
}) {
  const [over, setOver] = useState(false);
  return (
    <div
      className={`dropzone ${over ? "over" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        onFiles(
          Array.from(e.dataTransfer.files).filter(
            (f) => f.type === "application/pdf" || f.name.endsWith(".pdf"),
          ),
        );
      }}
    >
      {children}
      {over && (
        <div className="drop-overlay">
          <Upload />
          <b>Drop PDFs to upload</b>
        </div>
      )}
    </div>
  );
}
function ShareDialog({
  item,
  onClose,
  notify,
}: {
  item: any;
  onClose: () => void;
  notify: (x: string) => void;
}) {
  const [mode, setMode] = useState<"PUBLIC" | "PERMISSIONED">("PERMISSIONED"),
    [email, setEmail] = useState(""),
    [url, setUrl] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [activeShares, setActiveShares] = useState<any[]>([]);
  useEffect(() => {
    api("/shares").then((x) =>
      setActiveShares(
        x.shares.filter((s: any) => s[`${item.kind}Id`] === item.id),
      ),
    );
  }, [item.id]);
  const duplicate = activeShares.some(
    (s) =>
      s.mode === mode &&
      (mode === "PUBLIC" ||
        s.recipientEmail?.toLowerCase() === email.trim().toLowerCase()),
  );
  const create = async () => {
    setBusy(true);
    setError("");
    try {
      const x = await api("/shares", {
        method: "POST",
        body: JSON.stringify({
          targetType: item.kind,
          targetId: item.id,
          mode,
          recipientEmail: mode === "PERMISSIONED" ? email : undefined,
        }),
      });
      setUrl(new URL(x.url, window.location.origin).toString());
      notify("Access granted");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal onClose={onClose}>
      <div className="share-heading">
        <span>
          <Share2 />
        </span>
        <div>
          <h2>Share “{item.name}”</h2>
          <p className="modal-sub">Recipients get read-only access.</p>
        </div>
      </div>
      <ExistingShares item={item} notify={notify} />
      <div className="segmented">
        <button
          className={mode === "PERMISSIONED" ? "active" : ""}
          onClick={() => setMode("PERMISSIONED")}
        >
          <Users />
          Specific people
        </button>
        <button
          className={mode === "PUBLIC" ? "active" : ""}
          onClick={() => setMode("PUBLIC")}
        >
          <Link2 />
          Public link
        </button>
      </div>
      {mode === "PERMISSIONED" ? (
        <label>
          Recipient email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="colleague@company.com"
          />
        </label>
      ) : (
        <div className="public-note">
          <ShieldCheck />
          <span>
            Anyone with this link can view this item and its contents. They
            cannot edit or upload.
          </span>
        </div>
      )}
      {duplicate && (
        <div className="form-error">
          {mode === "PUBLIC"
            ? "A public link already exists for this item."
            : "This user already has access."}
        </div>
      )}
      {error && <div className="form-error">{error}</div>}
      {url ? (
        <div className="copy-row">
          <input readOnly value={url} />
          <button
            className="secondary"
            onClick={() => {
              navigator.clipboard.writeText(url);
              notify("Link copied");
            }}
          >
            <Copy />
            Copy
          </button>
        </div>
      ) : (
        <div className="modal-actions">
          <button className="ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="primary"
            onClick={create}
            disabled={busy || duplicate || (mode === "PERMISSIONED" && !email)}
            title={
              duplicate
                ? mode === "PUBLIC"
                  ? "A public link already exists"
                  : "This user already has access"
                : undefined
            }
          >
            {busy ? <Loader2 className="spin" /> : "Grant access"}
          </button>
        </div>
      )}
    </Modal>
  );
}
function EmptyLoader() {
  return (
    <div className="empty-loader">
      <Loader2 className="spin" />
      <span>Loading securely…</span>
    </div>
  );
}

function PublicView({
  token,
  folderId,
  routeBase,
}: {
  token: string;
  folderId?: string;
  routeBase: "s" | "shared";
}) {
  const [data, setData] = useState<any>(),
    [error, setError] = useState("");
  const navigate = useNavigate();
  const folder = folderId;
  const setFolder = (id?: string) =>
    navigate(
      id ? `/${routeBase}/${token}/folders/${id}` : `/${routeBase}/${token}`,
    );
  const load = (id?: string) =>
    api(id ? `/public/${token}/folders/${id}` : `/public/${token}`)
      .then(setData)
      .catch((e) => setError(e.message));
  useEffect(() => {
    load(folder);
  }, [folder, token]);
  if (error)
    return (
      <RevokedShareError
        message={error}
        destination={routeBase === "shared" ? "/shared" : "/rooms"}
      />
    );
  if (!data) return <Splash />;
  return (
    <div className="public-page">
      <header>
        <Logo />
        <span className="readonly">
          <ShieldCheck />
          Read-only access
        </span>
      </header>
      <main>
        <span className="eyebrow">SHARED SECURELY</span>
        <h1>{data.target?.name || data.breadcrumbs?.at(-1)?.name}</h1>
        <p className="public-intro">
          You can view and download these documents. Changes are disabled.
        </p>
        {folder && (
          <button className="public-back" onClick={() => setFolder(undefined)}>
            <ArrowLeft />
            Back to shared folder
          </button>
        )}
        <div className="item-list public-list">
          {data.folders?.map((f: FolderT) => (
            <ItemRow
              key={f.id}
              icon={<Folder className="folder-color" />}
              name={f.name}
              meta="Folder"
              onOpen={() => setFolder(f.id)}
              onAction={() => {}}
            />
          ))}
          {data.files?.map((f: FileT) => (
            <div className="item-row" key={f.id}>
              <a
                className="item-name"
                target="_blank"
                href={`/api/public/${token}/files/${f.id}/content`}
              >
                <FileText className="pdf-color" />
                <span>{f.name}</span>
              </a>
              <span>{formatSize(f.size)}</span>
              <span>PDF</span>
              <a
                className="download"
                href={`/api/public/${token}/files/${f.id}/content`}
                download
              >
                <Download />
              </a>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

function ExistingShares({
  item,
  notify,
}: {
  item: any;
  notify: (x: string) => void;
}) {
  const [shares, setShares] = useState<any[]>([]);
  const load = () =>
    api("/shares").then((x) =>
      setShares(x.shares.filter((s: any) => s[`${item.kind}Id`] === item.id)),
    );
  useEffect(() => {
    load().catch(() => {});
  }, [item.id]);
  if (!shares.length) return null;
  return (
    <div className="existing-shares">
      <b>People & links with access</b>
      {shares.map((s) => (
        <div key={s.id}>
          <span>
            {s.mode === "PUBLIC" ? "Anyone with the link" : s.recipientEmail}
          </span>
          <button
            title="Revoke access"
            onClick={async () => {
              await api(`/shares/${s.id}`, { method: "DELETE" });
              notify("Access revoked");
              load();
            }}
          >
            <X />
          </button>
        </div>
      ))}
    </div>
  );
}

function RevokedShareError({
  message,
  destination,
}: {
  message: string;
  destination: string;
}) {
  const navigate = useNavigate();
  useEffect(() => {
    const timer = setTimeout(
      () => navigate(destination, { replace: true }),
      3000,
    );
    return () => clearTimeout(timer);
  }, [destination]);
  return (
    <div className="link-error">
      <LockKeyhole />
      <h1>Access unavailable</h1>
      <p>{message}</p>
      <p>Redirecting to your rooms…</p>
      <button
        className="primary"
        onClick={() => navigate(destination, { replace: true })}
      >
        Go back now
      </button>
    </div>
  );
}

export default App;
