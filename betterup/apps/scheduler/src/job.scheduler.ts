import { prisma } from "@repo/db";
import { monitorQueue } from "@repo/queue";

export async function synconizeMonitors() {
    const startTime = new Date();
    console.log("🔄 [SYNC START] Synchronizing monitors at:", startTime.toISOString());

    try {
        console.log("📡 Fetching active monitors from DB...");

        const monitors = await prisma.monitor.findMany({
            where: { isActive: true },
            select: {
                id: true,
                intervalSeconds: true,
            },
        });

        console.log(`✅ Found ${monitors.length} active monitor(s)`);

        for (const monitor of monitors) {
            console.log(
                `🕒 Scheduling monitor`,
                {
                    monitorId: monitor.id,
                    intervalSeconds: monitor.intervalSeconds,
                    jobId: `monitor-${monitor.id}`,
                }
            );

            await monitorQueue.add(
                "check-monitor",
                { monitorId: monitor.id },
                {
                    jobId: `monitor-${monitor.id}`,
                    repeat: { every: monitor.intervalSeconds * 1000 },
                    removeOnComplete: true,
                    removeOnFail: true,
                }
            );

            console.log(`📥 Job added/updated for monitor-${monitor.id}`);
        }

        console.log(
            "🎉 [SYNC COMPLETE] All monitors synchronized successfully"
        );
    } catch (error) {
        console.error("❌ [SYNC ERROR] Failed to synchronize monitors:", error);
    } finally {
        const endTime = new Date();
        console.log(
            "⏱️ Sync duration:",
            `${endTime.getTime() - startTime.getTime()} ms`
        );
    }
}

// Initial run
synconizeMonitors().catch((error) => {
    console.error("🔥 Initial sync failed:", error);
});

// Periodic resync every 2 minutes
setInterval(() => {
    console.log("⏲️ Triggering scheduled resynchronization...");
    synconizeMonitors();
}, 2 * 60 * 1000);
