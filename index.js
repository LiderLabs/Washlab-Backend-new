import { buildApp } from "./dist/app.js";
import { initRealtime } from "./dist/platform/realtime/index.js";

const app = await buildApp();
await initRealtime();
await app.ready();

export default app;
