import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { api } from "../../shared/api.js";

export function Notifications() {
  const [items, setItems] = useState<any[]>([]),
    [open, setOpen] = useState(false);
  const unread = items.filter((x) => !x.readAt).length;
  const load = () =>
    api("/notifications").then((x) => setItems(x.notifications));
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="notification-wrap">
      <button
        className="notification-button"
        title="Notifications"
        onClick={() => setOpen(!open)}
      >
        <Bell />
        {unread > 0 && <span>{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="notification-menu">
          <b>Notifications</b>
          {items.length ? (
            items.map((n) => (
              <button
                key={n.id}
                className={n.readAt ? "" : "unread"}
                onClick={async () => {
                  if (!n.readAt)
                    await api(`/notifications/${n.id}/read`, {
                      method: "PATCH",
                    });
                  if (n.share?.token)
                    location.href = `/shared/${n.share.token}`;
                  else load();
                }}
              >
                <span>{n.title}</span>
                <small>
                  {n.body} · {new Date(n.createdAt).toLocaleString()}
                </small>
              </button>
            ))
          ) : (
            <p>No notifications yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
