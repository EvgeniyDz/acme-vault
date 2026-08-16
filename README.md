# Acme Vault — Data Room MVP

A secure, full-stack virtual data room for acquisition due diligence. Owners can organize nested folders, upload and preview PDFs, search, rename, move and delete documents, and grant revocable read-only access through public links or email-restricted shares.

## Product decisions

- **One calm workspace.** The interface follows familiar Drive/Dropbox conventions: room cards, breadcrumbs, a dense file list, drag-and-drop and an in-context PDF drawer.
- **Safe destructive actions.** Folder deletion first computes its entire subtree and shows nested folder count, file count and bytes. Database rows cascade in one transaction; physical blobs are removed afterward.
- **Conflict handling.** Folder names are unique among siblings. Uploading `report.pdf` twice creates `report (1).pdf`; renaming/moving also resolves conflicts predictably.
- **Security boundaries.** Every owner API query verifies `room.ownerId`. Share tokens are random UUIDs; permissioned links additionally require a signed-in account with the invited email. Cookies are HTTP-only, SameSite=Lax and Secure in production.
- **Storage adapter boundary.** Metadata lives in PostgreSQL while bytes live in a persistent volume. `storageKey` is opaque, so replacing the filesystem calls with S3/R2 is isolated from the data model and UI.

## Stack

- React 19, TypeScript, Vite, responsive hand-built design system
- Node.js 22, NestJS 11, Prisma, class-validator
- PostgreSQL 17
- Nginx, Docker Compose, persistent database and file volumes

## Local setup

Prerequisites: Docker Desktop (or Docker Engine with Compose) and Node.js/npm for the convenient command below. No local `.env`, manual database setup, or third-party account is required. If Node.js is unavailable, run `docker compose -f docker-compose.local.yml up -d --build` directly.

```bash
npm run local
```

Open `http://localhost:18091`. The command builds and starts PostgreSQL, API, Nginx frontend, applies Prisma migrations automatically, and creates persistent local volumes.

```bash
npm run local:logs   # follow API and frontend logs
npm run local:down   # stop containers, preserve local data
npm run local:reset  # stop containers and delete local database/files
```

`local:reset` is destructive. Environment files are only required for production/VPS secrets; use `deploy/production.env.example` there.

Useful checks:

```bash
npm run typecheck
npm run build
```

## Production / VPS

The target Ubuntu VPS is preconfigured in the ignored `deploy/deploy.env`:

- host: `185.237.206.34`;
- project: `acme-data-room`;
- directory: `/opt/acme-data-room`;
- public URL: `http://185.237.206.34:18091`;
- API diagnostic port: `127.0.0.1:18090`.

Port 80 already serves another website, so Data Room deliberately uses port 18091 until a dedicated domain and HTTPS reverse proxy are configured.

Fill only the SSH credentials in `deploy/deploy.env`:

```dotenv
SSH_USER=root
SSH_PASSWORD=your-vps-password
```

Alternatively, leave `SSH_PASSWORD` blank and set an SSH key path relative to the repository or as an absolute path:

```dotenv
SSH_USER=deploy
SSH_KEY_PATH=C:/Users/you/.ssh/id_ed25519
```

Then deploy from the project root:

```bash
npm run deploy
```

The command creates a clean source archive, connects over SSH/SFTP, installs Docker on Ubuntu when missing, uploads the production environment, deploys into `/opt/acme-data-room`, applies Prisma migrations, builds/restarts containers, opens port 18091 in UFW when active, and prints container status. Application secrets are already randomly generated in the ignored env file.

The current IP-only HTTP deployment uses `COOKIE_SECURE=false`. After assigning a domain and TLS, change `APP_ORIGIN` to the HTTPS URL and set `COOKIE_SECURE=true`.

Production data lives in `dataroom_prod_postgres` and `dataroom_prod_files`; back up both volumes. Never commit `deploy/deploy.env` or `deploy/production.env`.

## Data model / ERD

```mermaid
erDiagram
  User ||--o{ DataRoom : owns
  DataRoom ||--o{ Folder : contains
  Folder o|--o{ Folder : parent
  DataRoom ||--o{ FileObject : contains
  Folder o|--o{ FileObject : contains
  User o|--o{ Share : receives
  DataRoom o|--o{ Share : targets
  Folder o|--o{ Share : targets
  FileObject o|--o{ Share : targets
```

`Share` has exactly one target (`roomId`, `folderId`, or `fileId`). `mode` is `PUBLIC` or `PERMISSIONED`; `role` is already modeled as `VIEWER | EDITOR`, while this MVP only creates viewer shares. Folder adjacency (`parentId`) supports arbitrary nesting without path rewrites.

## How it scales

### Total subtree size and item count

The current delete preview uses a PostgreSQL recursive CTE over `Folder.parentId`, then aggregates `COUNT(*)` and `SUM(FileObject.size)`. This is exact and appropriate for on-demand operations. At high read volume, add `folder_stats(folder_id, direct_bytes, subtree_bytes, direct_items, subtree_items)` and update ancestors asynchronously from an outbox whenever a file/folder changes. The exact CTE remains a reconciliation job.

### A room with 100,000 files

- File listing is bounded and cursor-paginated (`name, id`) rather than loading a room recursively.
- Existing composite indexes cover folder listing and room-wide case-insensitive search. At larger scale, add a PostgreSQL trigram GIN index on `lower(name)` for substring search.
- Keep folders and files in separate queries (or a union read model), return only UI columns, virtualize long lists, and use object storage presigned upload/download URLs so API instances never proxy large bytes.
- Run recursive deletion and blob cleanup as resumable background jobs; mark a subtree `DELETING` immediately so active shared viewers receive a deterministic “no longer available” state.
- Partition very large metadata tables by tenant/room only when index and vacuum pressure justify it; 100k rows alone does not require partitioning.

### Extending sharing to viewer/editor roles

No remodel is needed: `Share.role` already stores `VIEWER` or `EDITOR`. Centralize authorization as `effectivePermission(user, resource)` and combine owner status, direct share, inherited ancestor-folder share and room share. Mutating routes require `EDITOR`; read routes require `VIEWER`. If multiple grants overlap, choose the strongest non-expired role. A later `OWNER/ADMIN` room membership table can coexist with resource shares.

## Edge cases handled

- Duplicate upload, rename and move names
- Cross-room move rejection
- Empty/unsafe names and path traversal characters
- Non-PDF, too-large and over-20-file uploads
- Recursive deletion preview plus physical blob cleanup
- Revoked, expired or wrong-account share links
- Shared ancestor authorization for nested content
- Empty folders, loading, upload progress and API errors
- Owner isolation on every mutation and read

## AI usage

AI was used as an implementation partner to scaffold the monorepo, reason about the schema and authorization edges, draft UI components/styles, and review build errors. The architecture, security boundaries, UX prioritization and final verification were explicitly directed and reviewed. No generated code should be treated as a substitute for production security review, observability, object-storage lifecycle policies or automated integration tests.

## Deliberate MVP limits

PDF only; local-volume blob storage; password auth rather than Google OAuth; read-only shares; no email delivery (the owner copies the generated link); no file version history. Search is included as extra credit. These boundaries keep every visible control functional and the deployment self-contained.
