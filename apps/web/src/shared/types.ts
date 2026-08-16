export type User = { id: string; email: string; name: string };
export type Room = {
  id: string;
  name: string;
  updatedAt: string;
  _count?: { folders: number; files: number; shares: number };
};
export type FolderItem = {
  id: string;
  name: string;
  _count?: { children: number; files: number };
};
export type FileItem = {
  id: string;
  name: string;
  size: number;
  updatedAt: string;
  folderId?: string | null;
  folder?: { id: string; name: string } | null;
};
