import type { Metadata } from "next";
import { Overpass } from "next/font/google";
import { DashboardMenu } from "@/components/dashboard/menu";

const overpass = Overpass({ variable: "--font-overpass", subsets: ["latin"], weight: ["700", "900"] });
export const metadata: Metadata = { title: "Dashboard — Studio Klip" };

export default function DashboardPage() {
  return <div className={overpass.variable}><DashboardMenu /></div>;
}
