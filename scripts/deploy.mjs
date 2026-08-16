import { Client } from "ssh2";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const envPath = resolve(root, "deploy/deploy.env");
if (!existsSync(envPath)) throw new Error("Missing deploy/deploy.env");

const parseEnv = (text) =>
  Object.fromEntries(
    text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => {
        const at = line.indexOf("=");
        return [line.slice(0, at), line.slice(at + 1)];
      }),
  );
const env = parseEnv(readFileSync(envPath, "utf8"));
for (const key of [
  "SSH_HOST",
  "SSH_USER",
  "VPS_PROJECT_PATH",
  "POSTGRES_PASSWORD",
  "JWT_SECRET",
])
  if (!env[key]) throw new Error(`Set ${key} in deploy/deploy.env`);
if (!env.SSH_PASSWORD && !env.SSH_KEY_PATH)
  throw new Error("Set SSH_PASSWORD or SSH_KEY_PATH in deploy/deploy.env");
if (!/^\/opt\/[a-zA-Z0-9._/-]+$/.test(env.VPS_PROJECT_PATH)) {
  throw new Error(
    "VPS_PROJECT_PATH must be an absolute project path under /opt",
  );
}

const temp = resolve(root, ".deploy-tmp");
rmSync(temp, { recursive: true, force: true });
mkdirSync(temp, { recursive: true });
const archive = resolve(temp, "source.tar.gz");
const archiveForTar = ".deploy-tmp/source.tar.gz";
const productionEnv = resolve(temp, "production.env");

const productionKeys = [
  "POSTGRES_DB",
  "POSTGRES_USER",
  "POSTGRES_PASSWORD",
  "JWT_SECRET",
  "APP_ORIGIN",
  "COOKIE_SECURE",
  "MAX_FILE_SIZE_MB",
  "DATA_ROOM_FRONTEND_PORT",
  "DATA_ROOM_API_PORT",
];
writeFileSync(
  productionEnv,
  productionKeys.map((key) => `${key}=${env[key]}`).join("\n") + "\n",
);
execFileSync(
  "tar",
  [
    "-czf",
    archiveForTar,
    "--exclude=.git",
    "--exclude=node_modules",
    "--exclude=dist",
    "--exclude=.deploy-tmp",
    "--exclude=*.tsbuildinfo",
    "--exclude=deploy/deploy.env",
    "--exclude=deploy/production.env",
    "--exclude=storage",
    ".",
  ],
  { cwd: root, stdio: "inherit" },
);
if (process.argv.includes("--package-only")) {
  console.log(
    `Deployment archive created successfully (${statSync(archive).size} bytes).`,
  );
  rmSync(temp, { recursive: true, force: true });
  process.exit(0);
}

const shellQuote = (value) => `'${String(value).replaceAll("'", "'\\''")}'`;
const conn = new Client();
const connect = () =>
  new Promise((ok, fail) =>
    conn
      .once("ready", ok)
      .once("error", fail)
      .connect({
        host: env.SSH_HOST,
        port: Number(env.SSH_PORT || 22),
        username: env.SSH_USER,
        password: env.SSH_PASSWORD || undefined,
        privateKey: env.SSH_KEY_PATH
          ? readFileSync(resolve(root, env.SSH_KEY_PATH))
          : undefined,
        readyTimeout: 20000,
      }),
  );
const exec = (command) =>
  new Promise((ok, fail) =>
    conn.exec(command, (error, stream) => {
      if (error) return fail(error);
      let stderr = "";
      stream.on("data", (data) => process.stdout.write(data));
      stream.stderr.on("data", (data) => {
        stderr += data;
        process.stderr.write(data);
      });
      stream.on("close", (code) =>
        code === 0
          ? ok()
          : fail(new Error(`Remote command failed (${code}): ${stderr}`)),
      );
    }),
  );
const upload = (local, remote) =>
  new Promise((ok, fail) =>
    conn.sftp((error, sftp) =>
      error
        ? fail(error)
        : sftp.fastPut(local, remote, (putError) =>
            putError ? fail(putError) : ok(),
          ),
    ),
  );

try {
  console.log(
    `Connecting to ${env.SSH_USER}@${env.SSH_HOST}:${env.SSH_PORT || 22}…`,
  );
  await connect();
  const stamp = Date.now();
  const remoteArchive = `/tmp/acme-data-room-${stamp}.tar.gz`;
  const remoteEnv = `/tmp/acme-data-room-${stamp}.env`;
  const remoteRelease = `${env.VPS_PROJECT_PATH}.incoming-${stamp}`;
  const remotePrevious = `${env.VPS_PROJECT_PATH}.previous`;
  await upload(archive, remoteArchive);
  await upload(productionEnv, remoteEnv);
  const sudoAuth =
    env.SSH_USER === "root"
      ? ""
      : `printf '%s\\n' ${shellQuote(env.SSH_PASSWORD || "")} | sudo -S -v`;
  const script = `set -euo pipefail
${sudoAuth}
SUDO=""; [ "$(id -u)" = "0" ] || SUDO="sudo"
if ! command -v docker >/dev/null 2>&1; then curl -fsSL https://get.docker.com | $SUDO sh; fi
$SUDO rm -rf ${shellQuote(remoteRelease)}
$SUDO mkdir -p ${shellQuote(remoteRelease)}
$SUDO tar -xzf ${shellQuote(remoteArchive)} -C ${shellQuote(remoteRelease)}
$SUDO mkdir -p ${shellQuote(remoteRelease + "/deploy")}
$SUDO mv ${shellQuote(remoteEnv)} ${shellQuote(remoteRelease + "/deploy/production.env")}
$SUDO rm -f ${shellQuote(remoteArchive)}
cd ${shellQuote(remoteRelease)}
$SUDO docker compose --env-file deploy/production.env -f docker-compose.prod.yml config --quiet
$SUDO rm -rf ${shellQuote(remotePrevious)}
if [ -d ${shellQuote(env.VPS_PROJECT_PATH)} ]; then
  $SUDO mv ${shellQuote(env.VPS_PROJECT_PATH)} ${shellQuote(remotePrevious)}
fi
$SUDO mv ${shellQuote(remoteRelease)} ${shellQuote(env.VPS_PROJECT_PATH)}
cd ${shellQuote(env.VPS_PROJECT_PATH)}
$SUDO docker compose --env-file deploy/production.env -f docker-compose.prod.yml up -d --build --remove-orphans
$SUDO rm -rf ${shellQuote(remotePrevious)}
if command -v ufw >/dev/null 2>&1 && $SUDO ufw status | grep -q '^Status: active'; then $SUDO ufw allow ${Number(env.DATA_ROOM_FRONTEND_PORT)}/tcp; fi
$SUDO docker compose --env-file deploy/production.env -f docker-compose.prod.yml ps`;
  await exec(`bash -lc ${shellQuote(script)}`);
  console.log(`\nDeployment complete: ${env.APP_ORIGIN}`);
} finally {
  conn.end();
  rmSync(temp, { recursive: true, force: true });
}
