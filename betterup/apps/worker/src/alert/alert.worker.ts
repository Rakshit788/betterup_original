import { Worker } from "bullmq";
import { alertQueue, redisconnection } from "@repo/queue";
import { prisma } from "@repo/db";
import { sendDiscordMessage } from "../discord/notify.js";


console.log("🚀 [ALERT WORKER] Starting alert worker...");

new Worker(
  "alert-queue",
  async (job) => {
    console.log("📥 [JOB RECEIVED]", {
      jobId: job.id,
      jobName: job.name,
      data: job.data,
      timestamp: new Date().toISOString(),
    });

    try {
      /* -------------------- DOWN ALERT -------------------- */
      if (job.name === "Down") {
        console.log("🚨 [DOWN ALERT] Processing monitor down event");

        const { incidentId } = job.data;

        if (!incidentId) {
          console.warn("⚠️ [DOWN ALERT] incidentId missing in job data");
          return;
        }

        console.log("🔍 Fetching incident from DB:", incidentId);

        const incident = await prisma.incident.findUnique({
          where: { id: incidentId },
          include: { monitor: true },
        });

        if (!incident) {
          console.warn("⚠️ Incident not found:", incidentId);
          return;
        }

        console.log("🚨 ALERT: MONITOR DOWN");
           await sendDiscordMessage(`🚨 **ALERT: Monitor Down**
**Monitor ID:** ${job.data.monitorId}
**URL:** ${job.data.url}
**Time:** ${new Date().toISOString()}` ,  process.env.DISCORD_WEBHOOK_URL! );
        console.log("🚨 [DOWN ALERT] Discord notification sent"); 
      }

      /* -------------------- RECOVERY ALERT -------------------- */
      if (job.name === "incident-resolved") {
        console.log("✅ [RECOVERY ALERT] Processing monitor recovery event");

        const { incidentId } = job.data;

        if (!incidentId) {
          console.warn("⚠️ [RECOVERY ALERT] incidentId missing in job data");
          return;
        }

        console.log("🔍 Fetching incident from DB:", incidentId);

        const incident = await prisma.incident.findUnique({
          where: { id: incidentId },
          include: { monitor: true },
        });

        if (!incident) {
          console.warn("⚠️ Incident not found:", incidentId);
          return;
        }

        console.log("✅ ALERT: MONITOR RECOVERED");
      await sendDiscordMessage(`✅ **ALERT: Monitor Recovered**
**Monitor ID:** ${job.data.monitorId}
**URL:** ${job.data.url}
**Time:** ${new Date().toISOString()}` ,  process.env.DISCORD_WEBHOOK_URL! );
        console.log("✅ [RECOVERY ALERT] Discord notification sent");

      }

      console.log(" [JOB SUCCESS]", {
        jobId: job.id,
        jobName: job.name,
      });
    } catch (error) {
      console.error("❌ [JOB ERROR]", {
        jobId: job.id,
        jobName: job.name,
        error,
      });

      throw error; // Important so BullMQ marks job as failed
    }
  },
  {
    connection: redisconnection,
    concurrency: 5,
  }
);
