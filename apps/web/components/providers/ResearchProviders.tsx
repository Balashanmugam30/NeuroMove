"use client";
import type { ReactNode } from "react";
import { ModeProvider } from "./ModeProvider";
import { RealtimeProvider } from "./RealtimeProvider";

// Historical exercises have their own scripted events, completely outside the lab controller.
export default function ResearchProviders({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ModeProvider>
      <RealtimeProvider>{children}</RealtimeProvider>
    </ModeProvider>
  );
}
