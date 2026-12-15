import { spawn } from "node:child_process";

const isWin = process.platform === "win32";

function launch(name, commandLine) {
  const child = spawn(commandLine, {
    stdio: "inherit",
    shell: true,
  });

  child.on("exit", (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });

  return child;
}

const backend = launch("backend", "pnpm dev:be");
const frontend = launch("fe-civitas", "pnpm --dir fe-civitas dev");

function killTree(child) {
  if (!child.pid) return;
  if (isWin) {
    spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], {
      stdio: "ignore",
    });
  } else {
    child.kill("SIGTERM");
  }
}

function shutdown() {
  killTree(backend);
  killTree(frontend);
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
