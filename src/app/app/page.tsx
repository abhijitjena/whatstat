import type { Metadata } from "next";
import { WrappedApp } from "@/components/wrapped/WrappedApp";

export const metadata: Metadata = {
  title: "Your Wrapped studio | Whatstat",
  description:
    "Drop your exported WhatsApp chat and get a shareable year in review, computed entirely on your device.",
};

export default function AppPage() {
  return <WrappedApp />;
}
