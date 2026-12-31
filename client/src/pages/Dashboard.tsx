import { useState, useEffect, useRef, type ChangeEvent } from "react";
import * as XLSX from "xlsx";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { episodes as initialEpisodes } from "@/lib/data";
import { DashboardLayout, type DashboardTab } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Save,
  Undo2,
  Shuffle,
  AlertCircle,
  CheckCircle2,
  Eye,
  Upload,
  FileSpreadsheet,
  Download,
  RotateCcw,
  Users,
  Trophy,
  Type,
  History,
  Calendar,
  Clock,
  BarChart3,
  Trash2,
  Plus,
  Pencil,
} from "lucide-react";

interface QuestionOverride {
  episodeNumber: number;
  questionId: number;
  text: string | null;
  options: string[] | null;
  correctAnswer: number | null;
  category: string | null;
  isHidden: boolean;
}

interface CustomQuestionRow {
  id: number;
  episodeNumber: number;
  text: string;
  options: string[];
  correctAnswer: number;
  category: string;
}

interface SessionRow {
  id?: number;
  episodeNumber: number;
  teamAName: string;
  teamBName: string;
  teamAScore: number;
  teamBScore: number;
  winningTeam: string;
  completedAt?: string;
}

interface LeaderboardHistoryItem {
  id: number;
  episodeNumber: number;
  episodeTitle: string;
  scoreA: number;
  scoreB: number;
  winner: string;
  date: string;
  time: string;
}

interface TimerSettings {
  defaultSeconds: number;
  enabled: boolean;
}

interface DashboardProps {
  initialTab?: DashboardTab;
}

const DEFAULT_SITE_TITLE = " الديوان الرمضاني";

const DEFAULT_TIMER_SETTINGS: TimerSettings = {
  defaultSeconds: 60,
  enabled: true,
};

function getTimerStorageKey(user?: string | null) {
  return user ? `diwan_timer_settings_${user}` : "diwan_timer_settings_guest";
}

function readTimerSettings(user?: string | null): TimerSettings {
  if (typeof window === "undefined") return DEFAULT_TIMER_SETTINGS;
  const raw = localStorage.getItem(getTimerStorageKey(user));
  if (!raw) return DEFAULT_TIMER_SETTINGS;
  try {
    const parsed = JSON.parse(raw);
    return {
      defaultSeconds: Math.min(300, Math.max(5, Number(parsed?.defaultSeconds) || 60)),
      enabled: parsed?.enabled !== false,
    };
  } catch {
    return DEFAULT_TIMER_SETTINGS;
  }
}

export default function Dashboard({ initialTab = "questions" }: DashboardProps) {
  const [, setLocation] = useLocation();
  const [authChecked, setAuthChecked] = useState(false);
  const [username, setUsername] = useState("المستخدم");
  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showImportGuide, setShowImportGuide] = useState(false);

  const [episodes, setEpisodes] = useState<any[]>(initialEpisodes);
  const [selectedEpisodeIndex, setSelectedEpisodeIndex] = useState(0);

  // إعدادات الفرق
  const [teamAName, setTeamAName] = useState("الفريق الأول");
  const [teamBName, setTeamBName] = useState("الفريق الثاني");
  const [savingTeams, setSavingTeams] = useState(false);

  // عنوان الصفحة الرئيسية
  const [siteTitle, setSiteTitle] = useState(DEFAULT_SITE_TITLE);
  const [savingBranding, setSavingBranding] = useState(false);

  // إدارة الوقت
  const [timerSettings, setTimerSettings] = useState<TimerSettings>(DEFAULT_TIMER_SETTINGS);
  const [timerSavedMsg, setTimerSavedMsg] = useState<string | null>(null);

  // سجل الجلسات والصدارة
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  // إضافة / تعديل نتيجة في الصدارة
  const [showAddEntryModal, setShowAddEntryModal] = useState(false);
  const [editingEntry, setEditingEntry] = useState<LeaderboardHistoryItem | null>(null);
  const [entryForm, setEntryForm] = useState({
    episodeNumber: "1",
    scoreA: "0",
    scoreB: "0",
    winnerMode: "auto" as "auto" | "A" | "B" | "draw",
  });

  const [modalConfig, setModalConfig] = useState<{
    show: boolean;
    type: "success" | "confirm" | "info" | "preview";
    title: string;
    message: string;
    data?: any;
    onConfirm?: () => void;
  }>({ show: false, type: "info", title: "", message: "" });

  // التحقق من الجلسة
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
        const resolvedUsername = data.user.username || data.user.name || "المستخدم";
        setUsername(resolvedUsername);

        const savedTitle =
          typeof window !== "undefined"
            ? localStorage.getItem(`diwan_site_title_${resolvedUsername}`)
            : null;
        if (savedTitle) setSiteTitle(savedTitle);

        setTimerSettings(readTimerSettings(resolvedUsername));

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

  // تحميل الأسئلة، أسماء الفرق، العنوان، وسجل الجلسات
  useEffect(() => {
    if (!authChecked) return;
    let active = true;

    Promise.all([
      fetch("/api/questions/me", { credentials: "include" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/preferences/teams", { credentials: "include" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/sessions", { credentials: "include" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/preferences/branding", { credentials: "include" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(([qData, teamsData, sessionsData, brandingData]) => {
        if (!active) return;

        if (teamsData) {
          if (teamsData.teamAName) setTeamAName(teamsData.teamAName);
          if (teamsData.teamBName) setTeamBName(teamsData.teamBName);
        }

        if (brandingData?.siteTitle) {
          setSiteTitle(brandingData.siteTitle);
        }

        if (Array.isArray(sessionsData) && sessionsData.length > 0) {
          setSessions(sessionsData);
        } else if (
          Array.isArray(sessionsData?.sessions) &&
          sessionsData.sessions.length > 0
        ) {
          setSessions(sessionsData.sessions);
        } else if (typeof window !== "undefined") {
          const localHistory = JSON.parse(localStorage.getItem("game_history") || "[]");
          if (Array.isArray(localHistory) && localHistory.length > 0) {
            setSessions(
              localHistory.map((h: any, idx: number) => ({
                id: Number(h.id ?? idx + 1),
                episodeNumber: Number(h.episodeNumber ?? idx + 1),
                teamAName: teamsData?.teamAName || "الفريق الأول",
                teamBName: teamsData?.teamBName || "الفريق الثاني",
                teamAScore: Number(h.scoreA ?? 0),
                teamBScore: Number(h.scoreB ?? 0),
                winningTeam: String(h.winner ?? "تعادل"),
                completedAt: h.date ? `${h.date} ${h.time || ""}` : undefined,
              }))
            );
          }
        }

        if (qData) {
          const overrides: QuestionOverride[] = Array.isArray(qData.overrides)
            ? qData.overrides
            : [];
          const customQuestions: CustomQuestionRow[] = Array.isArray(
            qData.customQuestions
          )
            ? qData.customQuestions
            : [];

          const merged = initialEpisodes.map((staticEp) => {
            const epNumber = Number(staticEp.number ?? staticEp.id);
            const epCustoms = customQuestions
              .filter((cq) => Number(cq.episodeNumber) === epNumber)
              .map((cq) => ({
                id: cq.id,
                text: cq.text,
                options: cq.options,
                correctAnswer: cq.correctAnswer,
                category: cq.category,
                isEdited: true,
                isCustom: true,
              }));

            if (epCustoms.length > 0) {
              return { ...staticEp, questions: epCustoms };
            }

            const baseQuestions = staticEp.questions
              .map((staticQ: any) => {
                const ov = overrides.find(
                  (o) =>
                    Number(o.episodeNumber) === epNumber &&
                    Number(o.questionId) === staticQ.id
                );
                if (!ov) return staticQ;
                if (ov.isHidden) return null;
                return {
                  ...staticQ,
                  text: ov.text ?? staticQ.text,
                  options:
                    Array.isArray(ov.options) && ov.options.length > 0
                      ? ov.options
                      : staticQ.options,
                  correctAnswer: ov.correctAnswer ?? staticQ.correctAnswer,
                  category: ov.category ?? staticQ.category,
                  isEdited: true,
                };
              })
              .filter(Boolean);

            return { ...staticEp, questions: baseQuestions };
          });

          setEpisodes(merged);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [authChecked]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => {});
    setLocation("/");
  };

  const normalizeCorrectIndex = (raw: unknown, optionsLength: number): number => {
    const num = Number(raw);
    if (Number.isInteger(num)) {
      if (num >= 1 && num <= optionsLength) return num - 1;
      if (num >= 0 && num < optionsLength) return num;
    }
    return 0;
  };

  const normalizeHeaderKey = (key: string): string =>
    key
      .replace(/\(.*?\)/g, "")
      .replace(/[\r\n]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

  const handleDownloadTemplate = () => {
    const rows = [
      {
        text: "ما هي أول غزوة في الإسلام؟",
        option1: "بدر",
        option2: "أحد",
        option3: "الخندق",
        option4: "خيبر",
        correctAnswer: 1,
        category: "السيرة",
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet["!cols"] = [
      { wch: 32 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Questions");
    XLSX.writeFile(workbook, "diwan-questions-template.xlsx");
  };

  const handleImportExcel = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, any>>(firstSheet, {
        defval: "",
      });

      const parsedQuestions = rows
        .map((row) => {
          const normalizedRow: Record<string, any> = {};
          for (const [k, v] of Object.entries(row)) {
            const cleanKey = normalizeHeaderKey(k);
            if (cleanKey && normalizedRow[cleanKey] === undefined) {
              normalizedRow[cleanKey] = v;
            }
          }

          const text = String(
            row.text ??
              row["text (السؤال)"] ??
              row["السؤال"] ??
              normalizedRow["text"] ??
              normalizedRow["السؤال"] ??
              ""
          ).trim();

          const options = [
            row.option1 ?? normalizedRow["option1"] ?? row["الخيار 1"] ?? row["أ"] ?? "",
            row.option2 ?? normalizedRow["option2"] ?? row["الخيار 2"] ?? row["ب"] ?? "",
            row.option3 ?? normalizedRow["option3"] ?? row["الخيار 3"] ?? row["ج"] ?? "",
            row.option4 ?? normalizedRow["option4"] ?? row["الخيار 4"] ?? row["د"] ?? "",
          ]
            .map((o) => String(o).trim())
            .filter(Boolean);

          const rawCorrect =
            row.correctanswer ??
            row.correctAnswer ??
            normalizedRow["correctanswer"] ??
            row["الإجابة الصحيحة"] ??
            1;
          const correctAnswer = normalizeCorrectIndex(rawCorrect, options.length);
          const category =
            String(
              row.category ??
                normalizedRow["category"] ??
                row["التصنيف"] ??
                "عام"
            ).trim() || "عام";

          return { text, options, correctAnswer, category };
        })
        .filter((q) => q.text && q.options.length >= 2);

      if (parsedQuestions.length === 0) {
        setModalConfig({
          show: true,
          type: "info",
          title: "ملف فارغ أو غير مطابق",
          message:
            "تأكد من وجود أعمدة text وoption1..option4 وcorrectAnswer في الصف الأول أو حمّل القالب الجاهز.",
        });
        return;
      }

      const currentEp = episodes[selectedEpisodeIndex];
      const res = await fetch("/api/questions/custom/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          episodeNumber: currentEp.number,
          questions: parsedQuestions,
        }),
      });

      if (!res.ok) throw new Error("Import failed");
      const data = await res.json();
      const insertedRows: CustomQuestionRow[] = Array.isArray(data.questions)
        ? data.questions
        : [];

      setEpisodes((prev) =>
        prev.map((ep, idx) => {
          if (idx !== selectedEpisodeIndex) return ep;
          const mapped = parsedQuestions.map((q, i) => ({
            id: insertedRows[i]?.id ?? Date.now() + i,
            text: q.text,
            options: q.options,
            correctAnswer: q.correctAnswer,
            category: q.category,
            isEdited: true,
            isCustom: true,
          }));
          return { ...ep, questions: mapped };
        })
      );

      setModalConfig({
        show: true,
        type: "success",
        title: "تم استيراد الأسئلة",
        message: `تمت إضافة ${data.count ?? parsedQuestions.length} سؤالاً لتحل محل أسئلة "${currentEp.title}" في حسابك.`,
      });
    } catch {
      setModalConfig({
        show: true,
        type: "info",
        title: "تعذر الاستيراد",
        message: "تحقق من صيغة ملف الإكسل وتسجيل الدخول ثم أعد المحاولة.",
      });
    }
  };

  const handleSaveQuestions = async () => {
    try {
      const requests: Promise<Response>[] = [];
      episodes.forEach((ep) => {
        ep.questions.forEach((q: any) => {
          if (q.isEdited && !q.isCustom) {
            requests.push(
              fetch(`/api/questions/overrides/${ep.number}/${q.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                  text: q.text,
                  options: q.options,
                  correctAnswer: q.correctAnswer,
                  category: q.category,
                  isHidden: false,
                }),
              })
            );
          }
        });
      });

      const results = await Promise.all(requests);
      if (results.some((r) => !r.ok)) throw new Error("Save failed");

      setModalConfig({
        show: true,
        type: "success",
        title: "تم حفظ التعديلات",
        message: "تم تحديث كافة الأسئلة بنجاح في حسابك.",
      });
    } catch {
      setModalConfig({
        show: true,
        type: "info",
        title: "تعذر الحفظ",
        message: "حدث خطأ أثناء حفظ التعديلات. أعد المحاولة.",
      });
    }
  };

  const handleResetCurrentEpisode = () => {
    const epIndex = selectedEpisodeIndex;
    const ep = episodes[epIndex];
    if (!ep) return;
    const epNumber = Number(ep.number ?? ep.id);

    setModalConfig({
      show: true,
      type: "confirm",
      title: `إعادة ضبط "${ep.title}"؟`,
      message: `سيتم حذف الأسئلة المستوردة والتعديلات الخاصة بـ "${ep.title}" فقط والعودة لأسئلتها الافتراضية.`,
      onConfirm: async () => {
        try {
          const deletes: Promise<Response>[] = [];
          const meRes = await fetch("/api/questions/me", { credentials: "include" });
          if (meRes.ok) {
            const meData = await meRes.json();
            const customRows: CustomQuestionRow[] = Array.isArray(meData?.customQuestions)
              ? meData.customQuestions
              : [];
            const overrideRows: QuestionOverride[] = Array.isArray(meData?.overrides)
              ? meData.overrides
              : [];

            customRows
              .filter((cq) => Number(cq.episodeNumber) === epNumber)
              .forEach((cq) =>
                deletes.push(
                  fetch(`/api/questions/custom/${cq.id}`, {
                    method: "DELETE",
                    credentials: "include",
                  })
                )
              );

            overrideRows
              .filter((ov) => Number(ov.episodeNumber) === epNumber)
              .forEach((ov) =>
                deletes.push(
                  fetch(`/api/questions/overrides/${epNumber}/${ov.questionId}`, {
                    method: "DELETE",
                    credentials: "include",
                  })
                )
              );
          }

          await Promise.all(deletes);

          const fallbackEp =
            initialEpisodes.find((item) => Number(item.number ?? item.id) === epNumber) ??
            initialEpisodes[epIndex];

          setEpisodes((prev) =>
            prev.map((item, idx) => (idx === epIndex && fallbackEp ? fallbackEp : item))
          );

          setModalConfig({
            show: true,
            type: "success",
            title: "تمت إعادة الضبط",
            message: `تمت إعادة "${ep.title}" إلى أسئلتها الافتراضية.`,
          });
        } catch {
          setModalConfig({
            show: true,
            type: "info",
            title: "تعذر إعادة الضبط",
            message: "حدث خطأ أثناء حذف تعديلات هذه الحلقة.",
          });
        }
      },
    });
  };

  const handleResetAll = () => {
    setModalConfig({
      show: true,
      type: "confirm",
      title: "إعادة ضبط المصنع؟",
      message: "سيتم حذف كل تعديلاتك في جميع الحلقات والعودة للأسئلة الأصلية.",
      onConfirm: async () => {
        const deletes: Promise<Response>[] = [];
        episodes.forEach((ep) => {
          ep.questions.forEach((q: any) => {
            if (q.isCustom && q.id) {
              deletes.push(
                fetch(`/api/questions/custom/${q.id}`, {
                  method: "DELETE",
                  credentials: "include",
                })
              );
            } else if (q.isEdited) {
              deletes.push(
                fetch(`/api/questions/overrides/${ep.number}/${q.id}`, {
                  method: "DELETE",
                  credentials: "include",
                })
              );
            }
          });
        });

        await Promise.all(deletes).catch(() => {});
        setEpisodes(initialEpisodes);
        setModalConfig((prev) => ({ ...prev, show: false }));
      },
    });
  };

  const shuffleCurrentEpisodeOptions = () => {
    const updatedEpisodes = [...episodes];
    const currentEp = { ...updatedEpisodes[selectedEpisodeIndex] };

    currentEp.questions = currentEp.questions.map((q: any) => {
      const newOrder = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
      const shuffledOptions = newOrder.map((index) => q.options[index]);
      const newCorrectAnswer = newOrder.indexOf(q.correctAnswer);
      return {
        ...q,
        options: shuffledOptions,
        correctAnswer: newCorrectAnswer,
        isEdited: true,
      };
    });

    updatedEpisodes[selectedEpisodeIndex] = currentEp;
    setEpisodes(updatedEpisodes);
    setModalConfig({
      show: true,
      type: "info",
      title: "تمت عملية الخلط",
      message: `تم تغيير مواقع الإجابات في "${currentEp.title}" بشكل عشوائي.`,
    });
  };

  const handleSaveTeams = async () => {
    setSavingTeams(true);
    try {
      const res = await fetch("/api/preferences/teams", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          teamAName: teamAName.trim() || "الفريق الأول",
          teamBName: teamBName.trim() || "الفريق الثاني",
        }),
      });
      if (!res.ok) throw new Error("Save teams failed");
      setModalConfig({
        show: true,
        type: "success",
        title: "تم حفظ أسماء الفرق",
        message: "سيتم اعتماد الأسماء الجديدة في حسابك داخل المسابقة.",
      });
    } catch {
      setModalConfig({
        show: true,
        type: "info",
        title: "تعذر الحفظ",
        message: "تحقق من الاتصال بالخادم وأعد المحاولة.",
      });
    } finally {
      setSavingTeams(false);
    }
  };

  const handleSaveTimerSettings = () => {
    const seconds = Math.min(300, Math.max(5, Number(timerSettings.defaultSeconds) || 60));
    const next: TimerSettings = { ...timerSettings, defaultSeconds: seconds };
    setTimerSettings(next);

    if (typeof window !== "undefined") {
      localStorage.setItem(getTimerStorageKey(username), JSON.stringify(next));
      localStorage.setItem(getTimerStorageKey(null), JSON.stringify(next));
      window.dispatchEvent(new Event("storage"));
    }

    setTimerSavedMsg("تم حفظ إعدادات الوقت بنجاح.");
    setTimeout(() => setTimerSavedMsg(null), 2500);
  };

  const computeWinner = (
    scoreA: number,
    scoreB: number,
    mode: "auto" | "A" | "B" | "draw"
  ) => {
    if (mode === "A") return teamAName;
    if (mode === "B") return teamBName;
    if (mode === "draw") return "تعادل";
    if (scoreA > scoreB) return teamAName;
    if (scoreB > scoreA) return teamBName;
    return "تعادل";
  };

  const syncLocalHistory = (nextRows: SessionRow[]) => {
    if (typeof window === "undefined") return;
    const mapped = nextRows.map((row, idx) => {
      const dt = row.completedAt ? new Date(row.completedAt) : new Date();
      const validDate = Number.isNaN(dt.getTime()) ? new Date() : dt;
      return {
        id: Number(row.id ?? Date.now() + idx),
        episodeNumber: Number(row.episodeNumber ?? idx + 1),
        episodeTitle: row.episodeNumber ? `الحلقة ${row.episodeNumber}` : "حلقة",
        scoreA: Number(row.teamAScore ?? 0),
        scoreB: Number(row.teamBScore ?? 0),
        winner: row.winningTeam || "تعادل",
        date: validDate.toLocaleDateString("ar-EG"),
        time: validDate.toLocaleTimeString("ar-EG", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
    });
    localStorage.setItem("game_history", JSON.stringify(mapped));
  };

  const openAddResultModal = () => {
    setEditingEntry(null);
    setEntryForm({
      episodeNumber: "1",
      scoreA: "0",
      scoreB: "0",
      winnerMode: "auto",
    });
    setShowAddEntryModal(true);
  };

  const openEditResultModal = (item: LeaderboardHistoryItem) => {
    const epNum = item.episodeNumber || Number(item.episodeTitle.replace(/[^\d]/g, "")) || 1;
    const winnerMode: "auto" | "A" | "B" | "draw" =
      item.winner === "تعادل"
        ? "draw"
        : item.winner === teamAName
          ? "A"
          : item.winner === teamBName
            ? "B"
            : "auto";

    setEditingEntry(item);
    setEntryForm({
      episodeNumber: String(epNum),
      scoreA: String(item.scoreA),
      scoreB: String(item.scoreB),
      winnerMode,
    });
    setShowAddEntryModal(true);
  };

  const handleSaveResultEntry = async () => {
    const epNum = Math.max(1, Number(entryForm.episodeNumber) || 1);
    const sA = Math.max(0, Number(entryForm.scoreA) || 0);
    const sB = Math.max(0, Number(entryForm.scoreB) || 0);
    const winner = computeWinner(sA, sB, entryForm.winnerMode);

    if (editingEntry) {
      const updatedRow: SessionRow = {
        id: editingEntry.id,
        episodeNumber: epNum,
        teamAName,
        teamBName,
        teamAScore: sA,
        teamBScore: sB,
        winningTeam: winner,
        completedAt: new Date().toISOString(),
      };

      await fetch(`/api/sessions/${editingEntry.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(updatedRow),
      }).catch(() => {});

      setSessions((prev) => {
        const next = prev.map((row, idx) =>
          Number(row.id ?? idx + 1) === editingEntry.id
            ? { ...row, ...updatedRow }
            : row
        );
        syncLocalHistory(next);
        return next;
      });
    } else {
      const newPayload: SessionRow = {
        episodeNumber: epNum,
        teamAName,
        teamBName,
        teamAScore: sA,
        teamBScore: sB,
        winningTeam: winner,
        completedAt: new Date().toISOString(),
      };

      let createdId = Date.now();
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(newPayload),
      }).catch(() => null);

      if (res?.ok) {
        const created = await res.json().catch(() => null);
        if (created?.id) createdId = Number(created.id);
      }

      const rowWithId: SessionRow = { ...newPayload, id: createdId };
      setSessions((prev) => {
        const next = [rowWithId, ...prev];
        syncLocalHistory(next);
        return next;
      });
    }

    setShowAddEntryModal(false);
    setEditingEntry(null);
  };

  const handleDeleteSingleResult = (item: LeaderboardHistoryItem) => {
    setModalConfig({
      show: true,
      type: "confirm",
      title: `حذف نتيجة ${item.episodeTitle}؟`,
      message: "سيتم حذف هذا السجل وإعادة احتساب النقاط والانتصارات.",
      onConfirm: async () => {
        await fetch(`/api/sessions/${item.id}`, {
          method: "DELETE",
          credentials: "include",
        }).catch(() => {});

        setSessions((prev) => {
          const next = prev.filter(
            (row, idx) => Number(row.id ?? idx + 1) !== item.id
          );
          syncLocalHistory(next);
          return next;
        });
        setModalConfig((prev) => ({ ...prev, show: false }));
      },
    });
  };

  const handleClearAllSessions = () => {
    setModalConfig({
      show: true,
      type: "confirm",
      title: "حذف السجل بالكامل؟",
      message:
        "سيؤدي هذا الإجراء إلى مسح كافة نتائج الحلقات وإعادة تصفير عداد النقاط التاريخي. لا يمكن التراجع عن هذا الفعل.",
      onConfirm: async () => {
        if (typeof window !== "undefined") {
          localStorage.removeItem("game_history");
        }
        await fetch("/api/sessions", {
          method: "DELETE",
          credentials: "include",
        }).catch(() => {});
        setSessions([]);
        setModalConfig((prev) => ({ ...prev, show: false }));
      },
    });
  };

  const handleSaveBranding = async () => {
    const cleanTitle = siteTitle.trim() || DEFAULT_SITE_TITLE;
    setSiteTitle(cleanTitle);
    setSavingBranding(true);
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(`diwan_site_title_${username}`, cleanTitle);
      }

      const res = await fetch("/api/preferences/branding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ siteTitle: cleanTitle }),
      });

      setModalConfig({
        show: true,
        type: "success",
        title: "تم حفظ عنوان الرئيسية",
        message: res.ok
          ? "تم تحديث عنوان الديوان في حسابك والصفحة الرئيسية."
          : "تم حفظ العنوان لحسابك محلياً وسيظهر في الصفحة الرئيسية.",
      });
    } finally {
      setSavingBranding(false);
    }
  };

  if (!authChecked) return null;

  const currentEpisode = episodes[selectedEpisodeIndex];
  const isCustomEpisode = currentEpisode?.questions?.some((q: any) => q.isCustom);

  const leaderboardHistory: LeaderboardHistoryItem[] = sessions
    .map((row, idx) => {
      const dt = row.completedAt ? new Date(row.completedAt) : new Date();
      const validDate = Number.isNaN(dt.getTime()) ? new Date() : dt;
      const sA = Number(row.teamAScore ?? 0);
      const sB = Number(row.teamBScore ?? 0);
      const winner =
        row.winningTeam || (sA > sB ? teamAName : sB > sA ? teamBName : "تعادل");
      const epNum = Number(row.episodeNumber ?? idx + 1);

      return {
        id: Number(row.id ?? idx + 1),
        episodeNumber: epNum,
        episodeTitle: row.episodeNumber ? `الحلقة ${row.episodeNumber}` : "حلقة",
        scoreA: sA,
        scoreB: sB,
        winner,
        date: validDate.toLocaleDateString("ar-EG"),
        time: validDate.toLocaleTimeString("ar-EG", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
    })
    .sort((a, b) => a.episodeNumber - b.episodeNumber);

  const totalScoreA = leaderboardHistory.reduce((acc, curr) => acc + curr.scoreA, 0);
  const totalScoreB = leaderboardHistory.reduce((acc, curr) => acc + curr.scoreB, 0);
  const winsA = leaderboardHistory.filter((h) => h.scoreA > h.scoreB).length;
  const winsB = leaderboardHistory.filter((h) => h.scoreB > h.scoreA).length;

  return (
    <DashboardLayout
      username={username}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onBackHome={() => setLocation("/")}
      onLogout={handleLogout}
      headerActions={
        activeTab === "questions" ? (
          <Button
            onClick={handleSaveQuestions}
            className="bg-green-600 hover:bg-green-700 px-4 md:px-6 rounded-xl font-bold"
          >
            <Save className="w-4 h-4 ml-1.5" /> حفظ التعديلات
          </Button>
        ) : undefined
      }
    >
      {activeTab === "questions" && (
        <div className="space-y-6">
          <div className="flex gap-2 overflow-x-auto py-2 scrollbar-hide">
            {episodes.map((ep, idx) => (
              <Button
                key={ep.id}
                variant={selectedEpisodeIndex === idx ? "default" : "outline"}
                onClick={() => setSelectedEpisodeIndex(idx)}
                className={`whitespace-nowrap rounded-full ${
                  selectedEpisodeIndex === idx
                    ? "bg-primary scale-105 shadow-lg"
                    : "border-slate-700 text-slate-400 hover:text-white"
                }`}
              >
                {ep.title}
              </Button>
            ))}
          </div>

          <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 ">
            <div className="flex flex-wrap items-center gap-2.5 text-sm">
              <span className="font-bold text-white">{currentEpisode.title}</span>
              <span className="text-xs px-2.5 py-1 rounded-full bg-white/5 text-slate-300">
                {currentEpisode.questions.length} سؤال
              </span>
              <span
                className={`text-xs px-2.5 py-1 rounded-full border ${
                  isCustomEpisode
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                    : "bg-slate-800 text-slate-400 border-white/10"
                }`}
              >
                {isCustomEpisode ? "مخصصة من Excel" : "افتراضية"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              onClick={shuffleCurrentEpisodeOptions}
              variant="outline"
              className="gap-2 border-primary/40 text-primary hover:bg-primary/10 rounded-xl py-5 border-dashed"
            >
              <Shuffle className="w-4 h-4" /> خلط مواقع الإجابات
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleImportExcel}
              className="hidden"
            />
            <Button
              type="button"
              onClick={() => setShowImportGuide(true)}
              variant="outline"
              className="gap-2 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 rounded-xl py-5 border-dashed"
            >
              <Upload className="w-4 h-4" /> استيراد أسئلة من Excel
            </Button>
            <Button
              type="button"
              onClick={handleResetCurrentEpisode}
              variant="outline"
              className="gap-2 border-amber-500/40 text-amber-300 hover:bg-amber-500/10 rounded-xl py-5 border-dashed"
            >
              <RotateCcw className="w-4 h-4" /> إعادة ضبط هذه الحلقة للافتراضية
            </Button>
          </div>

          <div className="space-y-5">
            {currentEpisode.questions.map((q: any, qIdx: number) => (
              <Card
                key={qIdx}
                className={`bg-slate-900 border-slate-800 text-white ${
                  q.isEdited ? "border-primary/40" : ""
                }`}
              >
                <CardHeader className="bg-slate-800/40 border-b border-white/5 flex flex-row justify-between items-center px-6">
                  <CardTitle className="text-md font-medium text-primary">
                    السؤال {qIdx + 1}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setModalConfig({
                          show: true,
                          type: "preview",
                          title: "معاينة السؤال",
                          message: "",
                          data: q,
                        })
                      }
                      className="h-8 text-slate-400 hover:text-white gap-1.5"
                    >
                      <Eye className="w-4 h-4" /> معاينة
                    </Button>
                    {q.isCustom && (
                      <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-1 rounded-full border border-emerald-500/30">
                        إكسل
                      </span>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="pt-6 space-y-4 px-6 pb-7">
                  <div className="space-y-2">
                    <label className="text-xs text-slate-400 font-bold">نص السؤال</label>
                    <Input
                      value={q.text}
                      onChange={(e) => {
                        const updated = [...episodes];
                        updated[selectedEpisodeIndex].questions[qIdx].text =
                          e.target.value;
                        updated[selectedEpisodeIndex].questions[qIdx].isEdited = true;
                        setEpisodes(updated);
                      }}
                      className="bg-slate-950 border-slate-800 text-base py-6 rounded-xl"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {q.options.map((opt: string, optIdx: number) => (
                      <div key={optIdx} className="flex gap-2">
                        <Input
                          value={opt}
                          onChange={(e) => {
                            const updated = [...episodes];
                            updated[selectedEpisodeIndex].questions[qIdx].options[
                              optIdx
                            ] = e.target.value;
                            updated[selectedEpisodeIndex].questions[qIdx].isEdited =
                              true;
                            setEpisodes(updated);
                          }}
                          className={`bg-slate-950 border-slate-800 h-11 rounded-xl ${
                            q.correctAnswer === optIdx
                              ? "border-green-500 ring-1 ring-green-500/40"
                              : ""
                          }`}
                        />
                        <Button
                          variant={q.correctAnswer === optIdx ? "default" : "outline"}
                          onClick={() => {
                            const updated = [...episodes];
                            updated[selectedEpisodeIndex].questions[
                              qIdx
                            ].correctAnswer = optIdx;
                            updated[selectedEpisodeIndex].questions[qIdx].isEdited =
                              true;
                            setEpisodes(updated);
                          }}
                          className={`h-11 w-14 rounded-xl ${
                            q.correctAnswer === optIdx
                              ? "bg-green-600 hover:bg-green-500"
                              : "border-slate-800 text-slate-400"
                          }`}
                        >
                          صح
                        </Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="pt-8 border-t border-white/10 flex justify-center">
            <Button
              onClick={handleResetAll}
              variant="destructive"
              className="opacity-70 hover:opacity-100 rounded-full px-8 h-11"
            >
              <Undo2 className="w-4 h-4 ml-2" /> إعادة ضبط جميع الأسئلة للأصل
            </Button>
          </div>
        </div>
      )}

      {activeTab === "teams" && (
        <Card className="bg-slate-900 border-slate-800 text-white max-w-2xl">
          <CardHeader className="border-b border-white/10">
            <CardTitle className="flex items-center gap-2 text-lg" style={{ fontFamily: "Cairo" }}>
              <Users className="w-5 h-5 text-primary" /> إدارة أسماء الفرق
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-5">
            <div className="space-y-2">
              <label className="text-xs text-slate-400 font-bold">اسم الفريق الأول</label>
              <Input
                value={teamAName}
                onChange={(e) => setTeamAName(e.target.value)}
                className="bg-slate-950 border-slate-800 h-12 rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs text-slate-400 font-bold">اسم الفريق الثاني</label>
              <Input
                value={teamBName}
                onChange={(e) => setTeamBName(e.target.value)}
                className="bg-slate-950 border-slate-800 h-12 rounded-xl"
              />
            </div>
            <Button
              onClick={handleSaveTeams}
              disabled={savingTeams}
              className="bg-primary text-black hover:bg-primary/90 font-bold px-8 h-11 rounded-xl"
            >
              {savingTeams ? "جاري الحفظ..." : "حفظ أسماء الفرق"}
            </Button>
          </CardContent>
        </Card>
      )}

      {activeTab === "timing" && (
        <Card className="bg-slate-900 border-slate-800 text-white max-w-2xl">
          <CardHeader className="border-b border-white/10 flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg" style={{ fontFamily: "Cairo" }}>
              <Clock className="w-5 h-5 text-primary" /> إدارة الوقت
            </CardTitle>
            <label className="flex items-center gap-2 cursor-pointer text-sm font-bold">
              <input
                type="checkbox"
                checked={timerSettings.enabled}
                onChange={(e) =>
                  setTimerSettings((s) => ({ ...s, enabled: e.target.checked }))
                }
                className="accent-[hsl(var(--primary))] w-4 h-4"
              />
              تفعيل المؤقت
            </label>
          </CardHeader>
          <CardContent className="pt-6 space-y-5">
            <div className="space-y-2">
              <label className="text-xs text-slate-400 font-bold">
                مدة الإجابة لكل سؤال (بالثواني)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {[15, 20, 30, 45, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() =>
                      setTimerSettings((s) => ({ ...s, defaultSeconds: sec }))
                    }
                    className={`px-4 py-2 rounded-xl text-sm font-bold border transition ${
                      timerSettings.defaultSeconds === sec
                        ? "bg-primary text-black border-primary"
                        : "bg-slate-950 text-slate-200 border-white/10 hover:border-primary/40"
                    }`}
                  >
                    {sec} ثانية
                  </button>
                ))}
                <Input
                  type="number"
                  min={5}
                  max={300}
                  value={timerSettings.defaultSeconds}
                  onChange={(e) =>
                    setTimerSettings((s) => ({
                      ...s,
                      defaultSeconds: Number(e.target.value),
                    }))
                  }
                  className="w-28 bg-slate-950 border-slate-800 h-10 rounded-xl text-center font-bold"
                />
              </div>
            </div>

            <div className="flex items-center gap-4">
              <Button
                type="button"
                onClick={handleSaveTimerSettings}
                className="bg-primary text-black hover:bg-primary/90 font-bold px-8 h-11 rounded-xl"
              >
                حفظ إعدادات الوقت
              </Button>
              {timerSavedMsg && (
                <span className="text-sm text-emerald-400 font-bold">{timerSavedMsg}</span>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {(activeTab === "leaderboard" || activeTab === "history") && (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-6 h-6 text-yellow-400" />
              <div>
                <h2 className="text-xl font-black text-white" style={{ fontFamily: "Cairo" }}>
                  إدارة الصدارة
                </h2>
                <p className="text-xs text-slate-400">
                  إضافة وتعديل وحذف نتائج الحلقات ومتابعة الإحصائيات
                </p>
              </div>
            </div>
          </div>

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
                <h3 className="text-2xl font-bold mb-1 text-blue-100" style={{ fontFamily: "Cairo" }}>
                  {teamAName}
                </h3>
                <div className="text-5xl font-black text-white my-2">
                  {totalScoreA}{" "}
                  <span className="text-sm text-blue-400/60 tracking-tighter">نقطة</span>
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
                <h3 className="text-2xl font-bold mb-1 text-purple-100" style={{ fontFamily: "Cairo" }}>
                  {teamBName}
                </h3>
                <div className="text-5xl font-black text-white my-2">
                  {totalScoreB}{" "}
                  <span className="text-sm text-purple-400/60 tracking-tighter">نقطة</span>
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

          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="bg-slate-900/40 border border-white/5 rounded-[2.5rem] overflow-hidden backdrop-blur-md shadow-2xl"
          >
            <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/5">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <History className="text-primary w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold" style={{ fontFamily: "Cairo" }}>
                  سجل النتائج التفصيلي
                </h3>
              </div>
                          <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={openAddResultModal}
                className="bg-primary text-black hover:bg-primary/90 font-bold rounded-xl gap-1.5"
              >
                <Plus className="w-4 h-4" /> إضافة نتيجة
              </Button>
              {leaderboardHistory.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleClearAllSessions}
                  className="border-red-500/30 text-red-400 hover:bg-red-500/10 rounded-xl gap-2 h-10"
                >
                  <Trash2 className="w-4 h-4" /> مسح السجل
                </Button>
              )}
            </div>
            </div>

            <div className="overflow-x-auto">
              {leaderboardHistory.length > 0 ? (
                <table className="w-full text-right">
                  <thead className="text-slate-500 text-xs uppercase border-b border-white/5 bg-black/20">
                    <tr>
                      <th className="p-5 font-bold">الحلقة</th>
                      <th className="p-5 font-bold text-center">النتيجة</th>
                      <th className="p-5 font-bold">الفائز بالحلقة</th>
                      <th className="p-5 font-bold">التاريخ والوقت</th>
                      <th className="p-5 font-bold text-center">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {leaderboardHistory.map((game) => {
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
                              <Calendar className="w-3.5 h-3.5 opacity-50" /> {game.date}
                            </div>
                            <div className="flex items-center gap-2 mt-1.5">
                              <Clock className="w-3.5 h-3.5 opacity-50" /> {game.time}
                            </div>
                          </td>
                          <td className="p-5 text-center">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => openEditResultModal(game)}
                                className="text-amber-300 hover:bg-amber-500/10"
                                aria-label="تعديل النتيجة"
                              >
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteSingleResult(game)}
                                className="text-red-400 hover:bg-red-500/10"
                                aria-label="حذف النتيجة"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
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
                    يمكنك إضافة نتيجة يدوياً أو إنهاء أي حلقة لتظهر النتائج هنا تلقائياً.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {activeTab === "branding" && (
        <Card className="bg-slate-900 border-slate-800 text-white max-w-2xl">
          <CardHeader className="border-b border-white/10">
            <CardTitle className="flex items-center gap-2 text-lg" style={{ fontFamily: "Cairo" }}>
              <Type className="w-5 h-5 text-primary" /> تغيير عنوان الصفحة الرئيسية
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-5">
            <div className="space-y-2">
              <label className="text-xs text-slate-400 font-bold">
                عنوان الديوان في الصفحة الرئيسية
              </label>
              <Input
                value={siteTitle}
                onChange={(e) => setSiteTitle(e.target.value)}
                placeholder={DEFAULT_SITE_TITLE}
                className="bg-slate-950 border-slate-800 h-12 rounded-xl text-base"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                onClick={handleSaveBranding}
                disabled={savingBranding}
                className="bg-primary text-black hover:bg-primary/90 font-bold px-8 h-11 rounded-xl"
              >
                {savingBranding ? "جاري الحفظ..." : "حفظ العنوان"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSiteTitle(DEFAULT_SITE_TITLE)}
                className="border-white/15 text-slate-300 h-11 rounded-xl"
              >
                استعادة الافتراضي
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* نافذة إضافة / تعديل نتيجة */}
      <AnimatePresence>
        {showAddEntryModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[365] bg-black/90 backdrop-blur-xl flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-slate-900 border border-white/10 p-7 rounded-[2.5rem] max-w-md w-full text-right shadow-2xl space-y-4"
            >
              <h2 className="text-xl font-black text-white" style={{ fontFamily: "Cairo" }}>
                {editingEntry ? "تعديل نتيجة الحلقة" : "إضافة نتيجة جديدة"}
              </h2>

              <div className="space-y-2">
                <label className="text-xs text-slate-400 font-bold">رقم الحلقة</label>
                <Input
                  type="number"
                  min={1}
                  value={entryForm.episodeNumber}
                  onChange={(e) =>
                    setEntryForm((f) => ({ ...f, episodeNumber: e.target.value }))
                  }
                  className="bg-slate-950 border-slate-800 h-11 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <label className="text-xs text-blue-300 font-bold">{teamAName}</label>
                  <Input
                    type="number"
                    min={0}
                    value={entryForm.scoreA}
                    onChange={(e) =>
                      setEntryForm((f) => ({ ...f, scoreA: e.target.value }))
                    }
                    className="bg-slate-950 border-slate-800 h-11 rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs text-purple-300 font-bold">{teamBName}</label>
                  <Input
                    type="number"
                    min={0}
                    value={entryForm.scoreB}
                    onChange={(e) =>
                      setEntryForm((f) => ({ ...f, scoreB: e.target.value }))
                    }
                    className="bg-slate-950 border-slate-800 h-11 rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs text-slate-400 font-bold">تحديد الفائز</label>
                <select
                  value={entryForm.winnerMode}
                  onChange={(e) =>
                    setEntryForm((f) => ({
                      ...f,
                      winnerMode: e.target.value as "auto" | "A" | "B" | "draw",
                    }))
                  }
                  className="w-full bg-slate-950 border border-slate-800 h-11 rounded-xl px-3 text-sm text-white"
                >
                  <option value="auto">تلقائي حسب النقاط</option>
                  <option value="A">{teamAName}</option>
                  <option value="B">{teamBName}</option>
                  <option value="draw">تعادل</option>
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  onClick={handleSaveResultEntry}
                  className="flex-1 h-11 rounded-xl font-bold bg-primary text-black"
                >
                  حفظ
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowAddEntryModal(false);
                    setEditingEntry(null);
                  }}
                  className="flex-1 h-11 rounded-xl border-white/10"
                >
                  إلغاء
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* نافذة تعليمات Excel */}
      <AnimatePresence>
        {showImportGuide && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[360] bg-black/90 backdrop-blur-xl flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-slate-900 border border-emerald-500/30 p-7 rounded-[2.5rem] max-w-2xl w-full text-right shadow-2xl space-y-5"
            >
              <div className="flex items-center gap-3 border-b border-white/10 pb-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 flex items-center justify-center text-emerald-400">
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-white" style={{ fontFamily: "Cairo" }}>
                    تعليمات ملف Excel لاستيراد الأسئلة
                  </h2>
                  <p className="text-xs text-slate-400">
                    ستحل الأسئلة محل أسئلة:{" "}
                    <span className="text-emerald-400 font-bold">{currentEpisode.title}</span>
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/70">
                <table className="w-full text-xs text-right whitespace-nowrap">
                  <thead className="bg-white/5 text-emerald-400">
                    <tr>
                      <th className="p-3">text</th>
                      <th className="p-3">option1</th>
                      <th className="p-3">option2</th>
                      <th className="p-3">option3</th>
                      <th className="p-3">option4</th>
                      <th className="p-3">correctAnswer</th>
                      <th className="p-3">category</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-300">
                    <tr>
                      <td className="p-3">ما هي أول غزوة في الإسلام؟</td>
                      <td className="p-3">بدر</td>
                      <td className="p-3">أحد</td>
                      <td className="p-3">الخندق</td>
                      <td className="p-3">خيبر</td>
                      <td className="p-3 font-mono text-emerald-400">1</td>
                      <td className="p-3">السيرة</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <ul className="text-xs text-slate-300 space-y-1.5 pr-4 list-disc bg-slate-950/40 border border-white/5 rounded-2xl p-4">
                <li>يجب أن يكون الصف الأول هو صف العناوين بنفس الأسماء الموجودة في الجدول أعلاه.</li>
                <li>
                  عمود <span className="font-mono text-emerald-400">correctAnswer</span> يمثل رقم الخيار الصحيح (من 1 إلى 4، أو فهرسه من 0 إلى 3).
                </li>
                <li>يجب إدخال خيارين على الأقل لكل سؤال حتى يُقبل في الاستيراد.</li>
                <li>الاستيراد يحل محل أسئلة الحلقة المحددة حالياً في حسابك، ويمكنك التراجع عبر «إعادة ضبط هذه الحلقة للافتراضية».</li>
              </ul>

              <div className="flex flex-wrap gap-3 pt-2">
                <Button
                  type="button"
                  onClick={handleDownloadTemplate}
                  variant="outline"
                  className="h-12 px-5 rounded-2xl font-bold border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10 gap-2"
                >
                  <Download className="w-4 h-4" /> تحميل قالب Excel
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setShowImportGuide(false);
                    fileInputRef.current?.click();
                  }}
                  className="flex-1 h-12 rounded-2xl font-bold bg-emerald-600 hover:bg-emerald-500 text-white gap-2"
                >
                  <Upload className="w-4 h-4" /> فهمت، اختر ملف Excel
                </Button>
                <Button
                  type="button"
                  onClick={() => setShowImportGuide(false)}
                  variant="outline"
                  className="h-12 px-6 rounded-2xl border-white/10 text-slate-300"
                >
                  إلغاء
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* النافذة المنبثقة */}
      <AnimatePresence>
        {modalConfig.show && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[370] bg-black/90 backdrop-blur-xl flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-slate-900 border border-white/10 p-8 rounded-[2.5rem] max-w-md w-full text-center shadow-2xl"
            >
              {modalConfig.type !== "preview" ? (
                <>
                  <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5 bg-white/5">
                    {modalConfig.type === "success" && (
                      <CheckCircle2 className="w-9 h-9 text-green-500" />
                    )}
                    {modalConfig.type === "confirm" && (
                      <AlertCircle className="w-9 h-9 text-red-500" />
                    )}
                    {modalConfig.type === "info" && (
                      <Shuffle className="w-9 h-9 text-blue-500" />
                    )}
                  </div>
                  <h2 className="text-2xl font-black mb-2 text-white" style={{ fontFamily: "Cairo" }}>
                    {modalConfig.title}
                  </h2>
                  <p className="text-slate-400 text-sm mb-7">{modalConfig.message}</p>
                </>
              ) : (
                <div className="text-right space-y-4">
                  <h2 className="text-xl font-black text-primary" style={{ fontFamily: "Cairo" }}>
                    {modalConfig.title}
                  </h2>
                  <p className="text-base font-bold text-white">{modalConfig.data?.text}</p>
                  <div className="space-y-2">
                    {(modalConfig.data?.options || []).map((opt: string, i: number) => (
                      <div
                        key={i}
                        className={`p-3 rounded-xl border text-sm ${
                          modalConfig.data?.correctAnswer === i
                            ? "bg-green-500/10 border-green-500/50 text-green-400"
                            : "bg-slate-950 border-white/5 text-slate-400"
                        }`}
                      >
                        {opt} {modalConfig.data?.correctAnswer === i && "✓"}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-3 mt-6">
                {modalConfig.type === "confirm" ? (
                  <>
                    <Button
                      onClick={modalConfig.onConfirm}
                      variant="destructive"
                      className="flex-1 h-12 rounded-2xl font-bold"
                    >
                      تأكيد الحذف
                    </Button>
                    <Button
                      onClick={() => setModalConfig({ ...modalConfig, show: false })}
                      variant="outline"
                      className="flex-1 h-12 rounded-2xl border-white/10 text-white"
                    >
                      إلغاء
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={() => setModalConfig({ ...modalConfig, show: false })}
                    className="flex-1 h-12 rounded-2xl font-bold bg-primary text-black"
                  >
                    إغلاق
                  </Button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
}
