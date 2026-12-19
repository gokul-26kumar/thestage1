"use client";

import { useEffect } from "react";
import { registerStage1WebMcpTools } from "@/lib/webmcp/tools";

declare global {
  interface Window {
    __stage1WebMcpRegistered?: boolean;
  }
}

export function WebMcpProvider() {
  useEffect(() => {
    registerStage1WebMcpTools();
  }, []);

  return null;
}
