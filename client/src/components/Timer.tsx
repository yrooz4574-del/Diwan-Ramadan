import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface TimerProps {
  seconds: number;
  total: number;
}

export function Timer({ seconds, total }: TimerProps) {
  const percentage = (seconds / total) * 100;
  
  let colorClass = "bg-green-500 shadow-[0_0_20px_rgba(34,197,94,0.6)]";
  if (seconds <= 20) colorClass = "bg-yellow-500 shadow-[0_0_20px_rgba(234,179,8,0.6)]";
  if (seconds <= 10) colorClass = "bg-red-500 shadow-[0_0_20px_rgba(239,68,68,0.6)] animate-pulse";

  return (
    <div className="w-full max-w-2xl mx-auto my-6">
      <div className="flex justify-between text-lg text-muted-foreground mb-2 px-1">
        <span>الوقت المتبقي</span>
        <span className="font-mono text-lg md:text-2xl font-bold text-white">{seconds}</span>
      </div>
      <div className="h-4 w-full bg-black/50 rounded-full overflow-hidden border border-white/10">
        <div 
          className={cn("h-full transition-all duration-1000 ease-linear", colorClass)}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
