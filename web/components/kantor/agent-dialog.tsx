"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Agent } from "@/lib/agents";

export function AgentDialog({ agent, onClose, onUse }: { agent: Agent | null; onClose: () => void; onUse: (a: Agent) => void }) {
  useEffect(() => {
    if (!agent) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [agent, onClose]);
  if (!agent) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={agent.name}>
      <div className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-lg border bg-card p-5" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-full font-bold text-white" style={{ background: agent.color }}>{agent.initial}</span>
            <div><h2 className="text-lg font-bold">{agent.name}</h2><p className="text-sm text-[#5fc7e6]">{agent.role}</p></div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Tutup"><X /></Button>
        </div>
        <p className="mt-3 text-sm">{agent.desc}</p>
        <p className="mt-2 text-sm"><b>Output wajib:</b> {agent.output}</p>
        <p className="mt-1 text-sm"><b>Standar kerja:</b> {agent.standard}</p>
        <p className="mb-1 mt-4 text-sm font-semibold">Prompt agen</p>
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md border bg-background p-3 text-xs">{agent.prompt}</pre>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => navigator.clipboard.writeText(agent.prompt).catch(() => {})}>Salin prompt</Button>
          <Button onClick={() => onUse(agent)}>Pakai di ruang perintah</Button>
        </div>
      </div>
    </div>
  );
}
