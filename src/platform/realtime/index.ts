import Redis from "ioredis";
import { FastifyReply, FastifyRequest } from "fastify";
import { config } from "../config/index.js";
import { logger } from "../logger/index.js";

// connectTimeout keeps a bad REDIS_URL from stalling a serverless cold start; maxRetriesPerRequest stops commands
// (publish) from queueing for ages while Redis is down.
const redisOptions = { lazyConnect: true, connectTimeout: 5000, maxRetriesPerRequest: 1 } as const;
// REDIS_URL is optional. Without it there are no Redis clients and realtime SSE stays off.
const redisPublisher = config.REDIS_URL ? new Redis(config.REDIS_URL, redisOptions) : null;
const redisSubscriber = config.REDIS_URL ? new Redis(config.REDIS_URL, redisOptions) : null;

// Without an error listener ioredis prints "Unhandled error event" on every failed reconnect.
let lastRedisErrorLog = 0;
const onRedisError = (err: Error) => {
  const now = Date.now();
  if (now - lastRedisErrorLog > 60_000) {
    lastRedisErrorLog = now;
    logger.warn({ err }, "Redis error (realtime events may be unavailable)");
  }
};
redisPublisher?.on("error", onRedisError);
redisSubscriber?.on("error", onRedisError);

/** True when REDIS_URL points at this machine, which can never work on Vercel / in production. */
function redisIsLocalPlaceholder(): boolean {
  if (!config.REDIS_URL) return false;
  try {
    const host = new URL(config.REDIS_URL).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
  } catch {
    return false;
  }
}

let realtimeEnabled = true;

export async function initRealtime() {
  if (!redisPublisher || !redisSubscriber) {
    realtimeEnabled = false;
    logger.info("REDIS_URL not set: realtime SSE is disabled.");
    return;
  }
  if (process.env.NODE_ENV === "production" && redisIsLocalPlaceholder()) {
    realtimeEnabled = false;
    logger.warn("REDIS_URL points at localhost in production: realtime SSE is disabled until a real Redis URL is set.");
    return;
  }
  try {
    await redisPublisher.connect();
    await redisSubscriber.connect();
    logger.info("✅ Redis Pub/Sub connected for real-time SSE");
  } catch (error) {
    logger.warn({ err: error }, "Redis not connected. Local in-memory fallback enabled.");
  }
}

/**
 * Broadcast event to all listening instances via Redis Pub/Sub
 */
export async function broadcastRealtimeEvent(channel: string, event: string, data: unknown) {
  const payload = JSON.stringify({ event, data, timestamp: new Date().toISOString() });
  try {
    if (redisPublisher?.status === "ready") {
      await redisPublisher.publish(`washlab:${channel}`, payload);
    }
  } catch (err) {
    logger.warn({ err }, `Failed to publish realtime event to channel: ${channel}`);
  }
}

/**
 * Handle Server-Sent Events (SSE) connection
 */
export function handleSseConnection(request: FastifyRequest, reply: FastifyReply, channels: string[]) {
  // Take over the raw socket, but keep the headers other plugins set (CORS, request id).
  reply.hijack();
  for (const [k, v] of Object.entries(reply.getHeaders())) {
    if (v !== undefined) reply.raw.setHeader(k, v as string | number | string[]);
  }
  reply.raw.setHeader("Content-Type", "text/event-stream");
  reply.raw.setHeader("Cache-Control", "no-cache");
  reply.raw.setHeader("Connection", "keep-alive");
  reply.raw.flushHeaders();

  // Send initial connection ACK
  reply.raw.write(`event: connected\ndata: ${JSON.stringify({ status: "connected" })}\n\n`);

  // Heartbeat ping every 15s to keep connection alive through ALBs / Cloudflare
  const heartbeat = setInterval(() => {
    reply.raw.write(":ping\n\n");
  }, 15000);

  if (!realtimeEnabled || !redisSubscriber) {
    // No Redis: tell the client, keep the heartbeat so it behaves like a quiet stream, and don't open a doomed subscriber.
    reply.raw.write(`event: realtime_unavailable\ndata: ${JSON.stringify({ status: "unavailable" })}\n\n`);
    request.raw.on("close", () => clearInterval(heartbeat));
    return;
  }

  const subscriber = redisSubscriber.duplicate();
  subscriber.on("error", onRedisError);

  channels.forEach((ch) => {
    subscriber.subscribe(`washlab:${ch}`).catch(() => {});
  });

  subscriber.on("message", (_channel, message) => {
    try {
      const parsed = JSON.parse(message);
      reply.raw.write(`event: ${parsed.event}\ndata: ${JSON.stringify(parsed.data)}\n\n`);
    } catch {
      reply.raw.write(`data: ${message}\n\n`);
    }
  });

  request.raw.on("close", () => {
    clearInterval(heartbeat);
    subscriber.disconnect();
  });
}
