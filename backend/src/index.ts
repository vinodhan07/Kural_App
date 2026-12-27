import os from "os";
import { app } from "./app.js";
import { env } from "./config/env.js";
import { logJson } from "./observability/logger.js";

function getLocalIp(): string {
  const interfaces = os.networkInterfaces();
  let candidate = "";
  for (const name of Object.keys(interfaces)) {
    const isVirtual = /vEthernet|wsl|virtual|vmware|loopback/i.test(name);
    const ifaceList = interfaces[name];
    if (ifaceList) {
      for (const iface of ifaceList) {
        if (iface.family === "IPv4" && !iface.internal) {
          if (!isVirtual) {
            return iface.address; // Real Wi-Fi or Ethernet adapter
          }
          if (!candidate) candidate = iface.address;
        }
      }
    }
  }
  return candidate || "localhost";
}

const server = app.listen(env.PORT, "0.0.0.0", () => {
  const localIp = getLocalIp();
  console.log(`\n======================================================`);
  console.log(`🎙️  KURAL by VHX — AI Voice Agent Backend Running`);
  console.log(`======================================================`);
  console.log(`📡 Local:   http://localhost:${env.PORT}`);
  console.log(`📱 Expo Go: http://${localIp}:${env.PORT}`);
  console.log(`🩺 Health:  http://${localIp}:${env.PORT}/api/health`);
  console.log(`🚀 Mode:    ${env.NODE_ENV}`);
  console.log(`======================================================\n`);
});

// Last-resort net: a missed promise rejection must not take the API down for everyone
process.on("unhandledRejection", (reason) => {
  logJson("error", "unhandled_rejection", {
    message: reason instanceof Error ? reason.message : String(reason),
    stack: reason instanceof Error ? reason.stack : undefined,
  });
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("Shutting down gracefully...");
  server.close(() => {
    process.exit(0);
  });
});
