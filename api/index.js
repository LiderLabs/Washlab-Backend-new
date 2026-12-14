import { buildApp } from "../dist/app.js";
import { initRealtime } from "../dist/platform/realtime/index.js";

let appPromise;
function getApp() {
  appPromise ??= (async () => {
    const app = await buildApp();
    await initRealtime();
    await app.ready();
    return app;
  })();
  return appPromise;
}

export default async function handler(req, res) {
  const app = await getApp();
  app.server.emit("request", req, res);
}
