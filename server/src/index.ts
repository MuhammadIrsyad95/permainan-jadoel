import { fileURLToPath } from "node:url";
import { SERVER_PORT } from "../../src/shared/protocol";

// Optional local settings; hosting platforms provide real environment variables instead.
try {
  process.loadEnvFile(fileURLToPath(new URL("../.env", import.meta.url)));
} catch {
  // No server/.env file.
}

// Imported after the settings are loaded, because rooms read them when first evaluated.
const { startServer } = await import("./app");
const port = Number(process.env.PORT ?? SERVER_PORT);
await startServer(port);
console.log(`Permainan Jadoel game server: ws://localhost:${port}`);
