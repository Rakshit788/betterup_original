import { FastifyInstance } from "fastify";
import {monitorQueue} from "@repo/queue";



export async function pingRoutes(app: FastifyInstance) {
  app.post("/ping/:monitorId", async (req) => {
    const { monitorId } = req.params as { monitorId: string };

    await monitorQueue.add("check-monitor", {
      monitorId,
    });

    return { queued: true };
  });
}


