import { cn } from "@/lib/utils";
import { AGENTS, type Agent } from "@/lib/agents";

const ZONES: Record<string, [number, number]> = {
  "Ruang Pimpinan": [22, 6], Riset: [72, 6], Produksi: [34, 36], "Tinjau & QA": [72, 36], "Tayang & Distribusi": [50, 64],
};
const SPREAD = 22;

const POS: Record<string, [number, number]> = {};
Object.keys(ZONES).forEach(z => {
  const list = AGENTS.filter(a => a.zone === z);
  list.forEach((a, i) => { POS[a.id] = [ZONES[z][0] + (i - (list.length - 1) / 2) * SPREAD, ZONES[z][1] + 17]; });
});

export function OfficeMap({ state, waiting, onPick }: { state: Record<string, string>; waiting: Set<string>; onPick: (a: Agent) => void }) {
  return (
    <div className="relative h-[400px] overflow-hidden rounded-lg border bg-[#10242c]">
      {Object.entries(ZONES).map(([name, [x, y]]) => (
        <div key={name} className="absolute -translate-x-1/2 whitespace-nowrap text-[10px] font-bold uppercase text-[#6f98a8] sm:text-xs" style={{ left: x + "%", top: y + "%" }}>{name}</div>
      ))}
      {AGENTS.map(a => {
        const [x, y] = POS[a.id], alert = waiting.has(a.id);
        return (
          <button key={a.id} onClick={() => onPick(a)} aria-label={`${a.name}: ${state[a.id]}`}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-center text-[10px] transition-all duration-1000 sm:text-xs" style={{ left: x + "%", top: y + "%" }}>
            {alert && <span className="absolute -left-3 -top-2 grid size-5 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">!</span>}
            <span className="mb-0.5 block whitespace-nowrap rounded-full bg-[#f2f4f6] px-2 text-[#222]">{state[a.id]}</span>
            <span className={cn("inline-block rounded-full bg-[#0b0f13] px-2.5", alert && "ring-1 ring-primary")}>{a.name}</span>
          </button>
        );
      })}
      <span className="absolute bottom-2.5 left-2.5 rounded-full bg-[#d8dde1] px-3 py-1 text-xs text-[#222]">Simulasi data contoh · klik agen untuk melihat prompt-nya</span>
    </div>
  );
}
