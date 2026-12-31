import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Calendar,
  Clock,
  Users,
  BarChart3,
  History,
} from "lucide-react";

interface GameHistory {
  id: number;
  episodeTitle: string;
  scoreA: number;
  scoreB: number;
  winner: string;
  date: string;
  time: string;
}

export default function Leaderboard() {
  const [, setLocation] = useLocation();
  const [history, setHistory] = useState<GameHistory[]>([]);
  const [teamAName, setTeamAName] = useState("الفريق الأول");
  const [teamBName, setTeamBName] = useState("الفريق الثاني");

  // تحميل البيانات وأسماء الفريقين عند فتح الصفحة
  useEffect(() => {
    let active = true;
    const savedHistory: GameHistory[] = JSON.parse(
      localStorage.getItem("game_history") || "[]"
    );

    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then(async (authData) => {
        if (!active) return;

        if (!authData?.user) {
          setHistory(savedHistory);
          return;
        }

        const [teamsRes, sessionsRes] = await Promise.all([
          fetch("/api/preferences/teams", { credentials: "include" }),
          fetch("/api/sessions", { credentials: "include" }),
        ]);

        if (!active) return;

        let resolvedA = "الفريق الأول";
        let resolvedB = "الفريق الثاني";

        if (teamsRes.ok) {
          const teams = await teamsRes.json();
          if (teams?.teamAName) resolvedA = teams.teamAName;
          if (teams?.teamBName) resolvedB = teams.teamBName;
          setTeamAName(resolvedA);
          setTeamBName(resolvedB);
        }

        if (sessionsRes.ok) {
          const rows = await sessionsRes.json();
          if (Array.isArray(rows) && rows.length > 0) {
            const mapped: GameHistory[] = rows.map((row: any) => {
              const dt = row.completedAt ? new Date(row.completedAt) : new Date();
              const validDate = Number.isNaN(dt.getTime()) ? new Date() : dt;
              const sA = Number(row.teamAScore ?? 0);
              const sB = Number(row.teamBScore ?? 0);
              const winner =
                row.winningTeam ||
                (sA > sB ? resolvedA : sB > sA ? resolvedB : "تعادل");

              return {
                id: Number(row.id),
                episodeTitle: row.episodeNumber
                  ? `الحلقة ${row.episodeNumber}`
                  : "حلقة",
                scoreA: sA,
                scoreB: sB,
                winner,
                date: validDate.toLocaleDateString("ar-EG"),
                time: validDate.toLocaleTimeString("ar-EG", {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              };
            });
            setHistory(mapped);
            return;
          }
        }

        setHistory(savedHistory);
      })
      .catch(() => {
        if (active) setHistory(savedHistory);
      });

    return () => {
      active = false;
    };
  }, []);

  // حساب الإحصائيات العامة
  const totalScoreA = history.reduce((acc, curr) => acc + curr.scoreA, 0);
  const totalScoreB = history.reduce((acc, curr) => acc + curr.scoreB, 0);
  const winsA = history.filter((h) => h.scoreA > h.scoreB).length;
  const winsB = history.filter((h) => h.scoreB > h.scoreA).length;

  return (
    <div className="min-h-screen bg-background text-white p-4 md:p-8 pb-20" dir="rtl">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* الرأس */}
        <div className="flex flex-wrap justify-between items-center gap-4">
          <Button
            onClick={() => setLocation("/")}
            variant="ghost"
            className="text-slate-400 hover:text-white transition-colors"
          >
            <ArrowRight className="ml-2 w-5 h-5" /> العودة للرئيسية
          </Button>
          <div className="text-right">
            <h1
              className="text-3xl md:text-4xl font-black text-primary"
              style={{ fontFamily: "Cairo" }}
            >
              لوحة الصدارة
            </h1>
            <p className="text-slate-500 text-sm">
              الإحصائيات التراكمية ونتائج الحلقات
            </p>
          </div>
        </div>

        {/* كروت الإحصائيات العامة */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <motion.div
            initial={{ x: 30, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            className="bg-blue-600/10 border border-blue-500/20 p-8 rounded-[2.5rem] text-center relative overflow-hidden group"
          >
            <div className="relative z-10">
              <div className="bg-blue-500/20 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                <Users className="w-8 h-8 text-blue-400" />
              </div>
              <h2
                className="text-2xl font-bold mb-1 text-blue-100"
                style={{ fontFamily: "Cairo" }}
              >
                {teamAName}
              </h2>
              <div className="text-5xl font-black text-white my-2">
                {totalScoreA}{" "}
                <span className="text-sm text-blue-400/60 tracking-tighter">
                  نقطة
                </span>
              </div>
              <div className="inline-block px-4 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-300 text-sm">
                عدد مرات الفوز: {winsA}
              </div>
            </div>
            <div className="absolute -bottom-6 -right-6 text-blue-500/5 text-9xl font-black italic select-none">
              A
            </div>
          </motion.div>

          <motion.div
            initial={{ x: -30, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            className="bg-purple-600/10 border border-purple-500/20 p-8 rounded-[2.5rem] text-center relative overflow-hidden group"
          >
            <div className="relative z-10">
              <div className="bg-purple-500/20 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                <Users className="w-8 h-8 text-purple-400" />
              </div>
              <h2
                className="text-2xl font-bold mb-1 text-purple-100"
                style={{ fontFamily: "Cairo" }}
              >
                {teamBName}
              </h2>
              <div className="text-5xl font-black text-white my-2">
                {totalScoreB}{" "}
                <span className="text-sm text-purple-400/60 tracking-tighter">
                  نقطة
                </span>
              </div>
              <div className="inline-block px-4 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-sm">
                عدد مرات الفوز: {winsB}
              </div>
            </div>
            <div className="absolute -bottom-6 -left-6 text-purple-500/5 text-9xl font-black italic select-none">
              B
            </div>
          </motion.div>
        </div>

        {/* جدول تاريخ الحلقات */}
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-slate-900/40 border border-white/5 rounded-[2.5rem] overflow-hidden backdrop-blur-md shadow-2xl"
        >
          <div className="p-6 border-b border-white/5 flex flex-wrap justify-between items-center gap-3 bg-white/5">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <History className="text-primary w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold" style={{ fontFamily: "Cairo" }}>
                سجل النتائج التفصيلي
              </h3>
            </div>
          </div>

          <div className="overflow-x-auto">
            {history.length > 0 ? (
              <table className="w-full text-right">
                <thead className="text-slate-500 text-xs uppercase border-b border-white/5 bg-black/20">
                  <tr>
                    <th className="p-5 font-bold">الحلقة</th>
                    <th className="p-5 font-bold text-center">النتيجة</th>
                    <th className="p-5 font-bold">الفائز بالحلقة</th>
                    <th className="p-5 font-bold">التاريخ والوقت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {history.map((game) => {
                    const isTeamAWinner = game.winner === teamAName;
                    return (
                      <tr
                        key={game.id}
                        className="hover:bg-white/5 transition-colors group"
                      >
                        <td className="p-5">
                          <span className="font-bold text-lg text-slate-200 block">
                            {game.episodeTitle}
                          </span>
                          <span className="text-[10px] text-slate-600 font-mono tracking-tighter">
                            REF: #{game.id.toString().slice(-6)}
                          </span>
                        </td>
                        <td className="p-5 text-center">
                          <div className="inline-flex items-center gap-2 bg-black/40 px-4 py-2 rounded-2xl border border-white/5 shadow-inner">
                            <span className="text-blue-400 font-black text-xl">
                              {game.scoreA}
                            </span>
                            <span className="text-slate-700 text-xs">:</span>
                            <span className="text-purple-400 font-black text-xl">
                              {game.scoreB}
                            </span>
                          </div>
                        </td>
                        <td className="p-5 font-bold">
                          {game.winner === "تعادل" ? (
                            <div className="flex items-center gap-2 text-slate-400 italic bg-slate-400/5 px-3 py-1 rounded-full w-fit">
                              🤝 تعادل
                            </div>
                          ) : (
                            <div
                              className={`flex items-center gap-2 px-3 py-1 rounded-full w-fit border ${
                                isTeamAWinner
                                  ? "text-blue-400 border-blue-400/20 bg-blue-400/5"
                                  : "text-purple-400 border-purple-400/20 bg-purple-400/5"
                              }`}
                            >
                              🏆 فوز {game.winner}
                            </div>
                          )}
                        </td>
                        <td className="p-5 text-xs text-slate-500">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-3.5 h-3.5 opacity-50" />{" "}
                            {game.date}
                          </div>
                          <div className="flex items-center gap-2 mt-1.5">
                            <Clock className="w-3.5 h-3.5 opacity-50" />{" "}
                            {game.time}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div className="p-24 text-center">
                <div className="bg-slate-800/20 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <BarChart3 className="w-10 h-10 text-slate-700" />
                </div>
                <h3 className="text-xl font-bold text-slate-500 mb-2">
                  لا يوجد تاريخ مسجل
                </h3>
                <p className="text-slate-600 text-sm max-w-xs mx-auto">
                  عندما يتم إنهاء أي حلقة، ستظهر النتائج والإحصائيات هنا
                  تلقائياً.
                </p>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}