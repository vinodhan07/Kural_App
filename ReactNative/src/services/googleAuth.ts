import { Platform } from "react-native";
import { GoogleAuthService } from "./googleAuth.types";

export * from "./googleAuth.types";

let service: GoogleAuthService;

if (Platform.OS === "web") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  service = require("./googleAuth.web").googleAuth;
} else {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  service = require("./googleAuth.native").googleAuth;
}

export const googleAuth: GoogleAuthService = service;
