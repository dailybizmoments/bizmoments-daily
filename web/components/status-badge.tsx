import { Badge } from "@/components/ui/badge";
import type { Status } from "@/lib/mock";

const MAP: Record<Status, "secondary" | "warning" | "default" | "success"> = {
  Menunggu: "secondary", Diproses: "warning", "Siap ditinjau": "default", Selesai: "success",
};

export const StatusBadge = ({ status }: { status: Status }) => <Badge variant={MAP[status]}>{status}</Badge>;
