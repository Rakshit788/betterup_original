import { Worker } from "bullmq";
import { prisma } from "@repo/db";
import { redisconnection, alertQueue } from "@repo/queue";

console.log("🚀 [MONITOR WORKER] Starting monitor worker...");

new Worker(
  "monitor-queue",
  async (job) => {
    if (job.name !== "check-monitor") return;

    console.log("📥 [JOB RECEIVED]", {
      jobId: job.id,
      jobName: job.name,
      data: job.data,
      at: new Date().toISOString(),
    });

    const { monitorId } = job.data as { monitorId: string };

    console.log("🔍 Fetching monitor from DB:", monitorId);

    const monitor = await prisma.monitor.findUnique({
      where: { id: monitorId },
    });

    if (!monitor) {
      console.error("❌ Monitor not found:", monitorId);
      return;
    }

    const start = Date.now();
    const controller = new AbortController();

    const timeoutId = setTimeout(() => {
      console.warn("⏱️ Request timed out – aborting fetch", {
        monitorId,
        timeoutMs: monitor.timeoutMs,
      });
      controller.abort();
    }, monitor.timeoutMs);

    try {
      console.log("🌐 Pinging monitor", {
        url: monitor.url,
        method: monitor.method || "GET",
      });

      const res = await fetch(monitor.url, {
        method: monitor.method || "GET",
        signal: controller.signal,
      });

      const responseTime = Date.now() - start;

      console.log("✅ Monitor UP", {
        monitorId,
        statusCode: res.status,
        responseTimeMs: responseTime,
      });

      let resolvedIncidents: { id: string }[] = [];

      await prisma.$transaction(async (tx) => {
        console.log("📝 Writing UP check result");

        await tx.checkResult.create({
          data: {
            monitorId,
            status: "UP",
            statusCode: res.status,
            responseTimeMs: responseTime,
          },
        });

        console.log("🔎 Fetching unresolved incidents");

        resolvedIncidents = await tx.incident.findMany({
          where: { monitorId, resolvedAt: null },
          select: { id: true },
        });

        if (resolvedIncidents.length > 0) {
          console.log("✅ Resolving incidents:", resolvedIncidents.map(i => i.id));

          await tx.incident.updateMany({
            where: { monitorId, resolvedAt: null },
            data: { resolvedAt: new Date() },
          });
        }
      });

      for (const incident of resolvedIncidents) {
        console.log("📣 Emitting INCIDENT RESOLVED alert", incident.id);

        await alertQueue.add("incident-resolved", {
          incidentId: incident.id,
        });
      }

      console.log("🎉 Monitor check completed successfully", monitorId);

    } catch (error) {
      console.error("🚨 Monitor DOWN", {
        monitorId,
        error: error instanceof Error ? error.message : error,
      });

      await prisma.$transaction(async (tx) => {
        console.log("📝 Writing DOWN check result");

        await tx.checkResult.create({
          data: {
            monitorId,
            status: "DOWN",
          },
        });

        console.log("🔎 Checking for existing open incident");

        const existing = await tx.incident.findFirst({
          where: { monitorId, resolvedAt: null },
        });

        if (!existing) {
          console.log("🚨 Creating NEW incident");

          const incident = await tx.incident.create({
            data: {
              monitorId,
              startedAt: new Date(),
              reason: "Ping failed",
            },
          });

          console.log("📣 Emitting DOWN alert", incident.id);

          await alertQueue.add("Down", {
            incidentId: incident.id,
          });
        } else {
          console.log("⚠️ Incident already open – skipping creation");
        }
      });
    } finally {
      clearTimeout(timeoutId);
      console.log("🧹 Cleanup complete for monitor", monitorId);
    }
  },
  {
    connection: redisconnection,
    concurrency: 5,
  }
);
