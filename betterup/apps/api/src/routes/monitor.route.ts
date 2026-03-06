import { PrismaClient } from "@prisma/client";
import fastify  , { FastifyInstance } from "fastify";

const prisma = new PrismaClient();




export async function monitorRoute(data: {
  userId: string;
  name: string;
  url: string;
  intervalSeconds: number;
  timeoutMs: number;
  method?: "GET" | "POST" | "PUT" | "DELETE";
}) {
  if (!data.userId) {
    throw new Error("userId is required");
  }

  return prisma.monitor.create({
    data: {
      userId: data.userId,
      name: data.name,
      url: data.url,
      intervalSeconds: data.intervalSeconds,
      timeoutMs: data.timeoutMs,
      method: data.method ?? "GET",
    },
  });
}



export  async function listMonitors(userId:string) {
    try {
        const monitors = await prisma.monitor.findMany({
            where:{
                userId: userId
            }
        })
        console.log("Monitors fetched:", monitors);
          return monitors;      
    } catch (error) {
        console.error("Error fetching monitors:", error);
        throw error;
        
    }

    
}



  export async function monitorRoutes(app: FastifyInstance) {
  
    // CREATE MONITOR
    app.post("/monitors", async (req) => {
      const {userId } = req.body as { userId: string }; // TODO: replace with auth
  
      return monitorRoute( req.body  as {
          userId: string;
          name: string;
          url: string;
          intervalSeconds: number;
          timeoutMs: number;
          method?: "GET" | "POST" | "PUT" | "DELETE";
      });
    });
  
    // LIST MONITORS
    app.get("/monitors", async () => {
      const userId = "demo-user-id";
      return listMonitors(userId);
    });
  }
  







async function createUser(data: { email: string; name: string , password: string}) {
  return prisma.user.create({
    data : data


  });
}

// LIST USERS
async function listUsers() {
  return prisma.user.findMany();
}

export async function userRoutes(app: FastifyInstance) {
  // Create user
  app.post("/users", async (req) => {
    const body = req.body as {
      email: string;
      name?: string;
        password: string;
    };

    return createUser({
      email: body.email,
      name: body.name || "",
        password: body.password,
    });

 
  });

  // List users
  app.get("/users", async () => {
    return listUsers();
  });
}
