import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2, Plus, ArrowRight, Save, Trophy, History, AlertCircle, LogOut, Users } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function AdminLeaderboard() {
  const [, setLocation] = useLocation();
  const [authChecked, setAuthChecked] = useState(false);

  // --- التحقق من جلسة المستخدم عبر الخادم ---
  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (!data?.user) {
          setLocation("/");
          return;
        }
        setAuthChecked(true);
      })
      .catch(() => {
        if (!active) return;
        setLocation("/");
      });

    return () => {
      active = false;
    };
  }, [setLocation]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => {});
    setLocation("/");
  };

  // --- أسماء الفريقين الخاصة بالحساب ---
  const [teamAName, setTeamAName] = useState("الفريق الأول");
  const [teamBName, setTeamBName] = useState("الفريق الثاني");
  const [savingTeams, setSavingTeams] = useState(false);
  const [teamsMessage, setTeamsMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!authChecked) return;
    let active = true;
    fetch("/api/preferences/teams", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.teamAName) setTeamAName(data.teamAName);
        if (data.teamBName) setTeamBName(data.teamBName);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [authChecked]);

  const handleSaveTeams = async () => {
    if (savingTeams) return;
    setSavingTeams(true);
    setTeamsMessage(null);
    try {
      const res = await fetch("/api/preferences/teams", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          teamAName: teamAName.trim() || "الفريق الأول",
          teamBName: teamBName.trim() || "الفريق الثاني",
        }),
      });
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setTeamAName(data.teamAName);
      setTeamBName(data.teamBName);
      setTeamsMessage("تم حفظ أسماء الفريقين لحسابك بنجاح.");
      setTimeout(() => setTeamsMessage(null), 3000);
    } catch {
      setTeamsMessage("تعذر حفظ أسماء الفريقين، حاول مرة أخرى.");
    } finally {
      setSavingTeams(false);
    }
  };

  const [history, setHistory] = useState<any[]>([]);
  const [newEntry, setNewEntry] = useState({ title: "", scoreA: "", scoreB: "" });

  // حالات نافذة التأكيد
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [gameToDelete, setGameToDelete] = useState<any | null>(null);

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem("game_history") || "[]");
    setHistory(saved);
  }, []);

  const saveAndRefresh = (newData: any[]) => {
    setHistory(newData);
    localStorage.setItem("game_history", JSON.stringify(newData));
  };

  const handleAdd = () => {
    if (!newEntry.title || !newEntry.scoreA || !newEntry.scoreB) return alert("أكمل البيانات");
    const entry = {
      id: Date.now(),
      episodeTitle: newEntry.title,
      scoreA: parseInt(newEntry.scoreA),
      scoreB: parseInt(newEntry.scoreB),
      winner:
        parseInt(newEntry.scoreA) > parseInt(newEntry.scoreB)
          ? teamAName
          : parseInt(newEntry.scoreB) > parseInt(newEntry.scoreA)
            ? teamBName
            : "تعادل",
      date: new Date().toLocaleDateString("ar-YE"),
      time: new Date().toLocaleTimeString("ar-YE", { hour: "2-digit", minute: "2-digit" }),
    };
    saveAndRefresh([entry, ...history]);
    setNewEntry({ title: "", scoreA: "", scoreB: "" });
  };

  if (!authChecked) return null;

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-6" dir="rtl">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex justify-between items-center bg-slate-900 p-4 rounded-2xl border border-white/5">
          <Button onClick={() => setLocation("/edit")} variant="outline" className="text-xs">
            <ArrowRight className="ml-2 w-4 h-4" /> العودة لتعديل الأسئلة
          </Button>
          <h1 className="text-xl font-bold flex items-center gap-2 text-yellow-500">
            <Trophy className="w-6 h-6" /> إدارة الفرق وسجلات الفوز
          </h1>

          <Button
            onClick={handleLogout}
            variant="ghost"
            className="text-xs text-red-400 hover:text-red-500 hover:bg-red-500/10"
          >
            <LogOut className="ml-2 w-4 h-4" /> تسجيل الخروج
          </Button>
        </div>

        {/* قسم تغيير أسماء الفريقين */}
        <div className="bg-slate-900/50 p-6 rounded-3xl border border-white/10 space-y-4">
          <div className="flex items-center gap-2 text-primary font-bold" style={{ fontFamily: "Cairo" }}>
            <Users className="w-5 h-5" /> أسماء الفريقين (خاصة بحسابك)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 font-bold">الفريق الأول</label>
              <Input
                placeholder="الفريق الأول"
                value={teamAName}
                onChange={(e) => setTeamAName(e.target.value)}
                className="bg-slate-800 border-none h-12"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 font-bold">الفريق الثاني</label>
              <Input
                placeholder="الفريق الثاني"
                value={teamBName}
                onChange={(e) => setTeamBName(e.target.value)}
                className="bg-slate-800 border-none h-12"
              />
            </div>
            <Button
              onClick={handleSaveTeams}
              disabled={savingTeams}
              className="h-12 bg-primary hover:bg-primary/90 text-black font-bold gap-2"
            >
              <Save className="w-4 h-4" />
              {savingTeams ? "جارٍ الحفظ..." : "حفظ أسماء الفريقين"}
            </Button>
          </div>
          {teamsMessage && (
            <p className="text-xs text-green-400 font-medium" style={{ fontFamily: "Cairo" }}>
              {teamsMessage}
            </p>
          )}
        </div>

        {/* نموذج الإضافة */}
        <div className="bg-slate-900/50 p-6 rounded-3xl border border-white/10 grid grid-cols-1 md:grid-cols-4 gap-4">
          <Input
            placeholder="اسم الحلقة"
            value={newEntry.title}
            onChange={(e) => setNewEntry({ ...newEntry, title: e.target.value })}
            className="bg-slate-800 border-none h-12"
          />
          <Input
            type="number"
            placeholder={`نقاط ${teamAName}`}
            value={newEntry.scoreA}
            onChange={(e) => setNewEntry({ ...newEntry, scoreA: e.target.value })}
            className="bg-slate-800 border-none h-12"
          />
          <Input
            type="number"
            placeholder={`نقاط ${teamBName}`}
            value={newEntry.scoreB}
            onChange={(e) => setNewEntry({ ...newEntry, scoreB: e.target.value })}
            className="bg-slate-800 border-none h-12"
          />
          <Button
            onClick={handleAdd}
            className="h-12 bg-yellow-600 hover:bg-yellow-500 text-white font-bold"
          >
            <Plus className="ml-2" /> إضافة سجل
          </Button>
        </div>

        {/* قائمة السجلات */}
        <div className="bg-slate-900/30 rounded-3xl border border-white/5 overflow-hidden">
          <div className="p-4 bg-white/5 flex items-center gap-2 text-slate-400 text-sm">
            <History className="w-4 h-4" /> سجلات الحلقات الحالية
          </div>
          <div className="divide-y divide-white/5">
            {history.map((game) => (
              <div
                key={game.id}
                className="p-4 flex justify-between items-center hover:bg-white/5 transition-colors"
              >
                <div>
                  <div className="font-bold text-lg">{game.episodeTitle}</div>
                  <div className="text-xs text-slate-500">
                    {game.date} | {game.time}
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <div className="text-xl font-black font-mono text-yellow-500">
                    {game.scoreA} - {game.scoreB}
                  </div>
                  <Button
                    onClick={() => {
                      setGameToDelete(game);
                      setShowDeleteModal(true);
                    }}
                    variant="ghost"
                    className="text-red-500 hover:bg-red-500/10 rounded-full w-10 h-10 p-0"
                  >
                    <Trash2 className="w-5 h-5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* نافذة التأكيد المنبثقة */}
      <AnimatePresence>
        {showDeleteModal && gameToDelete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-slate-900 border border-red-500/30 p-8 rounded-[2.5rem] max-w-sm w-full text-center shadow-[0_20px_50px_rgba(239,68,68,0.2)]"
            >
              <div className="bg-red-500/20 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
                <AlertCircle className="w-10 h-10 text-red-500" />
              </div>
              <h2 className="text-2xl font-black mb-3 text-white" style={{ fontFamily: "Cairo" }}>
                حذف السجل؟
              </h2>
              <p className="text-slate-400 text-sm leading-relaxed mb-8">
                هل أنت متأكد من حذف نتيجة{" "}
                <span className="text-white font-bold">"{gameToDelete.episodeTitle}"</span>؟ لا يمكن
                التراجع عن هذا الإجراء.
              </p>
              <div className="flex gap-3">
                <Button
                  onClick={() => {
                    saveAndRefresh(history.filter((g) => g.id !== gameToDelete.id));
                    setShowDeleteModal(false);
                    setGameToDelete(null);
                  }}
                  variant="destructive"
                  className="flex-1 h-12 rounded-2xl font-bold"
                >
                  تأكيد الحذف
                </Button>
                <Button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setGameToDelete(null);
                  }}
                  variant="outline"
                  className="flex-1 h-12 rounded-2xl border-white/10"
                >
                  إلغاء
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}