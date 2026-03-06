import { Queue } from "bullmq";
import { redis } from "./redis";

/**
 * Main execution queue
 */
export const monitorQueue = new Queue("monitor-queue", {
  connection: redis,
});

export const alertQueue  =  new Queue("alert-queue" ,{
  connection : redis
})

export  const redisconnection =  redis 
