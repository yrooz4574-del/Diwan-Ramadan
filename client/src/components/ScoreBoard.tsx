import { cn } from "@/lib/utils";
import { Trophy } from "lucide-react";

interface ScoreBoardProps {
  scoreA: number;
  scoreB: number;
  activeTeam: "A" | "B";
  teamAName?: string;
  teamBName?: string;
}

export function ScoreBoard({
  scoreA,
  scoreB,
  activeTeam,
  teamAName = "الفريق الأول",
  teamBName = "الفريق الثاني",
}: ScoreBoardProps) {
  return (
    <div className="flex justify-between items-center w-full max-w-4xl mx-auto mb-0 px-4">
      {/* Team A */}
      <div
        className={cn(
          "relative p-6 rounded-xl border-2 transition-all duration-300 w-1/3 text-center glass-panel",
          activeTeam === "A"
            ? "border-primary shadow-[0_0_30px_rgba(253,185,49,0.3)] bg-primary/10 scale-105"
            : "border-white/10 opacity-70",
        )}
      >
        <div className="absolute -top-4 md:-top-5 left-1/2 -translate-x-1/2 bg-background px-3 md:px-3 text-primary text-lg md:text-2xl font-black uppercase whitespace-nowrap border-x-2 border-primary/20">
          {teamAName}
        </div>
        <div className="text-5xl font-black text-white mb-1 font-mono">
          {scoreA}
        </div>
        <div className="text-xs text-muted-foreground">نقطة</div>
        {activeTeam === "A" && (
          <div className="absolute -right-2 -top-2 text-primary animate-pulse">
            <Trophy className="w-6 h-6" />
          </div>
        )}
      </div>

      {/* VS Badge */}
      <div className="text-5xl font-black text-primary/50 italic px-4">VS</div>

      {/* Team B */}
      <div
        className={cn(
          "relative p-6 rounded-xl border-2 transition-all duration-300 w-1/3 text-center glass-panel",
          activeTeam === "B"
            ? "border-primary shadow-[0_0_30px_rgba(253,185,49,0.3)] bg-primary/10 scale-105"
            : "border-white/10 opacity-70",
        )}
      >
        <div className="absolute -top-4 md:-top-5 left-1/2 -translate-x-1/2 bg-background px-2 md:px-2 text-primary text-lg md:text-2xl font-black uppercase whitespace-nowrap border-x-2 border-primary/20">
          {teamBName}
        </div>
        <div className="text-5xl font-black text-white mb-1 font-mono">
          {scoreB}
        </div>
        <div className="text-xs text-muted-foreground">نقطة</div>
        {activeTeam === "B" && (
          <div className="absolute -left-2 -top-2 text-primary animate-pulse">
            <Trophy className="w-6 h-6" />
          </div>
        )}
      </div>
    </div>
  );
}