const { spawn } = require("node:child_process");

const port = process.env.PORT || "3000";
const hostname = "0.0.0.0";

const child = spawn(
  process.execPath,
  [require.resolve("next/dist/bin/next"), "start", "--hostname", hostname, "--port", port],
  { stdio: "inherit", env: process.env }
);

child.on("error", (error) => {
  console.error("Unable to start the Next.js web server:", error);
  process.exit(1);
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
