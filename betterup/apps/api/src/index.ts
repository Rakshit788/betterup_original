import fastify from "fastify";
import { monitorRoutes , userRoutes } from "./routes/monitor.route";
import { redisconnection } from "@repo/queue";





const app = fastify({ logger: true });

async function start() {
  try {
    await app.register(monitorRoutes);
    await app.register(userRoutes);

    await app.listen({
      port: 3000,
      host: "0.0.0.0",
    });

    console.log("🚀 API server running at http://localhost:3001");
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();
