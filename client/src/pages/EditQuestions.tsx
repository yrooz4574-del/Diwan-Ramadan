import { useState, useEffect, useRef, type ChangeEvent } from "react";
import * as XLSX from "xlsx";
import { episodes as initialEpisodes } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Save, Undo2, ArrowRight, Shuffle, Trophy, AlertCircle, CheckCircle2, Eye, LogOut, Upload, FileSpreadsheet, Download, RotateCcw } from "lucide-react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";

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

export default function EditQuestions() {
  const [, setLocation] = useLocation();
  const [authChecked, setAuthChecked] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showImportGuide, setShowImportGuide] = useState(false);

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

  const handleBackToHome = () => {
    setLocation("/");
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => {});
    setLocation("/");
  };

  const [episodes, setEpisodes] = useState<any[]>(initialEpisodes);
  const [selectedEpisodeIndex, setSelectedEpisodeIndex] = useState(0);

  // حالات النوافذ المنبثقة
  const [modalConfig, setModalConfig] = useState<{
    show: boolean;
    type: 'success' | 'confirm' | 'info' | 'preview';
    title: string;
    message: string;
    data?: any;
    onConfirm?: () => void;
  }>({ show: false, type: 'info', title: '', message: '' });

  // تحميل التعديلات والأسئلة المخصصة المعزولة لحساب المستخدم من قاعدة البيانات
  useEffect(() => {
    if (!authChecked) return;
    let active = true;

    fetch("/api/questions/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const overrides: QuestionOverride[] = Array.isArray(data.overrides)
          ? data.overrides
          : [];
        const customQuestions: CustomQuestionRow[] = Array.isArray(data.customQuestions)
          ? data.customQuestions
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
            return {
              ...staticEp,
              questions: epCustoms,
            };
          }

          const baseQuestions = staticEp.questions
            .map((staticQ: any) => {
              const ov = overrides.find(
                (o) => Number(o.episodeNumber) === epNumber && Number(o.questionId) === staticQ.id
              );
              if (!ov) return staticQ;
              if (ov.isHidden) return null;

              return {
                ...staticQ,
                text: ov.text ?? staticQ.text,
                options: Array.isArray(ov.options) && ov.options.length > 0 ? ov.options : staticQ.options,
                correctAnswer: ov.correctAnswer ?? staticQ.correctAnswer,
                category: ov.category ?? staticQ.category,
                isEdited: true,
              };
            })
            .filter(Boolean);

          return {
            ...staticEp,
            questions: baseQuestions,
          };
        });

        setEpisodes(merged);
      })
      .catch(() => {
        if (active) setEpisodes(initialEpisodes);
      });

    return () => {
      active = false;
    };
  }, [authChecked]);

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

  const handleSave = async () => {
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
      if (results.some((r) => !r.ok)) {
        throw new Error("Save failed");
      }

      setModalConfig({
        show: true,
        type: 'success',
        title: "تم حفظ التغييرات",
        message: "تم تحديث كافة الأسئلة بنجاح في حسابك على قاعدة البيانات."
      });
    } catch {
      setModalConfig({
        show: true,
        type: 'info',
        title: "تعذر الحفظ",
        message: "حدث خطأ أثناء حفظ التعديلات. تأكد من تسجيل الدخول وإعادة المحاولة."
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
      type: 'confirm',
      title: `إعادة ضبط "${ep.title}"؟`,
      message: `سيتم حذف الأسئلة المستوردة والتعديلات الخاصة بـ "${ep.title}" فقط والعودة لأسئلتها الافتراضية. هل أنت متأكد؟`,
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
              .forEach((cq) => {
                deletes.push(
                  fetch(`/api/questions/custom/${cq.id}`, {
                    method: "DELETE",
                    credentials: "include",
                  })
                );
              });

            overrideRows
              .filter((ov) => Number(ov.episodeNumber) === epNumber)
              .forEach((ov) => {
                deletes.push(
                  fetch(`/api/questions/overrides/${epNumber}/${ov.questionId}`, {
                    method: "DELETE",
                    credentials: "include",
                  })
                );
              });
          } else {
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
                  fetch(`/api/questions/overrides/${epNumber}/${q.id}`, {
                    method: "DELETE",
                    credentials: "include",
                  })
                );
              }
            });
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
            type: 'success',
            title: "تمت إعادة الضبط",
            message: `تمت إعادة "${ep.title}" إلى أسئلتها الافتراضية بنجاح.`
          });
        } catch {
          setModalConfig({
            show: true,
            type: 'info',
            title: "تعذر إعادة الضبط",
            message: "حدث خطأ أثناء حذف تعديلات هذه الحلقة. حاول مرة أخرى."
          });
        }
      }
    });
  };

  const handleReset = () => {
    setModalConfig({
      show: true,
      type: 'confirm',
      title: "إعادة ضبط المصنع؟",
      message: "سيتم حذف كل تعديلاتك والعودة للأسئلة الأصلية. هل أنت متأكد؟",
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
      }
    });
  };

  const shuffleCurrentEpisodeOptions = () => {
    const updatedEpisodes = [...episodes];
    const currentEp = { ...updatedEpisodes[selectedEpisodeIndex] };

    currentEp.questions = currentEp.questions.map((q: any) => {
      const newOrder = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
      const shuffledOptions = newOrder.map(index => q.options[index]);
      const newCorrectAnswer = newOrder.indexOf(q.correctAnswer);

      return { ...q, options: shuffledOptions, correctAnswer: newCorrectAnswer, isEdited: true };
    });

    updatedEpisodes[selectedEpisodeIndex] = currentEp;
    setEpisodes(updatedEpisodes);
    setModalConfig({
      show: true,
      type: 'info',
      title: "تمت عملية الخلط",
      message: `تم تغيير مواقع الإجابات في "${currentEp.title}" بشكل عشوائي.`
    });
  };

  const openPreview = (question: any) => {
    setModalConfig({
      show: true,
      type: 'preview',
      title: "معاينة السؤال",
      message: "",
      data: question
    });
  };

  const updateQuestionText = (qIndex: number, newText: string) => {
    const updated = [...episodes];
    (updated[selectedEpisodeIndex].questions[qIndex] as any).text = newText;
    (updated[selectedEpisodeIndex].questions[qIndex] as any).isEdited = true;
    setEpisodes(updated);
  };

  const updateOptionText = (qIndex: number, optIndex: number, newText: string) => {
    const updated = [...episodes];
    (updated[selectedEpisodeIndex].questions[qIndex] as any).options[optIndex] = newText;
    (updated[selectedEpisodeIndex].questions[qIndex] as any).isEdited = true;
    setEpisodes(updated);
  };

  const setCorrectAnswer = (qIndex: number, optIndex: number) => {
    const updated = [...episodes];
    (updated[selectedEpisodeIndex].questions[qIndex] as any).correctAnswer = optIndex;
    (updated[selectedEpisodeIndex].questions[qIndex] as any).isEdited = true;
    setEpisodes(updated);
  };

  if (!authChecked) return null;

  const currentEpisode = episodes[selectedEpisodeIndex];

  return (
    <div className="min-h-screen bg-slate-900 text-white p-6 pb-20" dir="rtl">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* الهيدر */}
        <div className="flex flex-wrap justify-between items-center gap-4 bg-slate-800/50 p-4 rounded-2xl border border-white/5 shadow-lg">
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={handleBackToHome}
              variant="ghost"
              className="gap-2 text-slate-200 hover:text-primary hover:bg-primary/10 transition-colors"
            >
              <ArrowRight className="w-4 h-4" /> الرئيسية
            </Button>
            <Button
              onClick={handleLogout}
              variant="ghost"
              className="gap-2 text-red-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
            >
              <LogOut className="w-4 h-4" /> تسجيل الخروج
            </Button>
          </div>
          <h1 className="text-xl font-bold hidden md:block" style={{ fontFamily: 'Cairo' }}>تعديل الأسئلة</h1>
          <Button
            onClick={() => setLocation("/admin-leaderboard")}
            variant="outline"
            className="gap-2 border-yellow-500/20 text-yellow-500 hover:bg-yellow-500/10"
          >
            <Trophy className="w-4 h-4" /> إدارة الفرق
          </Button>
          <Button onClick={handleSave} className="bg-green-600 hover:bg-green-700 px-6 rounded-xl font-bold shadow-lg shadow-green-900/20">
            <Save className="w-5 h-5 ml-2" /> حفظ التعديلات
          </Button>
        </div>

        {/* اختيار الحلقة + زر الخلط + استيراد إكسل + إعادة ضبط الحلقة */}
        <div className="flex flex-col gap-4">
          <div className="flex gap-2 overflow-x-auto py-2 scrollbar-hide">
            {episodes.map((ep, idx) => (
              <Button
                key={ep.id}
                variant={selectedEpisodeIndex === idx ? "default" : "outline"}
                onClick={() => setSelectedEpisodeIndex(idx)}
                className={`whitespace-nowrap rounded-full transition-all ${selectedEpisodeIndex === idx ? 'bg-primary scale-105 shadow-lg' : 'border-slate-700 text-slate-500 hover:text-white'}`}
              >
                {ep.title}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={shuffleCurrentEpisodeOptions}
              variant="outline"
              className="w-full md:w-fit gap-2 border-primary/40 text-primary hover:bg-primary/10 rounded-xl py-6 border-dashed"
            >
              <Shuffle className="w-4 h-4" /> خلط مواقع الإجابات في هذه الحلقة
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
              className="w-full md:w-fit gap-2 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 rounded-xl py-6 border-dashed"
            >
              <Upload className="w-4 h-4" /> استيراد أسئلة من Excel
            </Button>
            <Button
              type="button"
              onClick={handleResetCurrentEpisode}
              variant="outline"
              className="w-full md:w-fit gap-2 border-amber-500/40 text-amber-300 hover:bg-amber-500/10 rounded-xl py-6 border-dashed"
            >
              <RotateCcw className="w-4 h-4" /> إعادة ضبط هذه الحلقة للافتراضية
            </Button>
          </div>
        </div>

        {/* قائمة الأسئلة */}
        <div className="space-y-6">
          {currentEpisode.questions.map((q: any, qIdx: number) => (
            <Card key={qIdx} className={`bg-slate-800 border-slate-700 text-white shadow-xl overflow-hidden transition-all ${q.isEdited ? 'border-primary/40 ring-1 ring-primary/10' : ''}`}>
              <CardHeader className="bg-slate-700/30 border-b border-white/5 flex flex-row justify-between items-center px-6">
                <CardTitle className="text-md font-medium text-primary flex items-center gap-2">
                  <span className="bg-primary/10 px-3 py-1 rounded-lg">السؤال {qIdx + 1}</span>
                </CardTitle>
                <div className="flex items-center gap-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openPreview(q)}
                    className="h-8 text-slate-400 hover:text-white gap-2"
                  >
                    <Eye className="w-4 h-4" /> معاينة
                  </Button>
                  {q.isCustom && (
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-1 rounded-full border border-emerald-500/30">
                      إكسل
                    </span>
                  )}
                  {q.isEdited && <span className="text-[10px] bg-primary/20 text-primary px-2 py-1 rounded-full border border-primary/30">معدل</span>}
                </div>
              </CardHeader>
              <CardContent className="pt-6 space-y-4 px-6 pb-8">
                <div className="space-y-2">
                  <label className="text-xs text-slate-400 font-bold">نص السؤال</label>
                  <Input
                    value={q.text}
                    onChange={(e) => updateQuestionText(qIdx, e.target.value)}
                    className="bg-slate-900 border-slate-700 text-lg py-7 rounded-xl focus:ring-primary focus:border-primary"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {q.options.map((opt: string, optIdx: number) => (
                    <div key={optIdx} className="flex gap-2 group">
                      <Input
                        value={opt}
                        onChange={(e) => updateOptionText(qIdx, optIdx, e.target.value)}
                        className={`bg-slate-900 border-slate-700 h-12 rounded-xl transition-all ${q.correctAnswer === optIdx ? 'border-green-500 ring-1 ring-green-500/50' : 'group-hover:border-slate-500'}`}
                      />
                      <Button
                        variant={q.correctAnswer === optIdx ? "default" : "outline"}
                        onClick={() => setCorrectAnswer(qIdx, optIdx)}
                        className={`h-12 w-16 rounded-xl transition-all ${q.correctAnswer === optIdx ? "bg-green-600 hover:bg-green-500 shadow-lg shadow-green-900/20" : "text-slate-500 border-slate-700"}`}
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

        <div className="mt-20 pt-10 border-t border-white/5 flex flex-col items-center gap-4">
          <Button onClick={handleReset} variant="destructive" className="opacity-40 hover:opacity-100 transition-opacity rounded-full px-10 h-12">
            <Undo2 className="w-4 h-4 ml-2" /> إعادة ضبط جميع الأسئلة للأصل
          </Button>
        </div>
      </div>

      {/* نافذة تعليمات ملف الإكسل قبل الاختيار */}
      <AnimatePresence>
        {showImportGuide && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[310] bg-black/90 backdrop-blur-xl flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }}
              className="bg-slate-900 border border-emerald-500/30 p-7 rounded-[2.5rem] max-w-2xl w-full text-right shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 flex items-center justify-center text-emerald-400">
                    <FileSpreadsheet className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-white" style={{ fontFamily: 'Cairo' }}>
                      تعليمات ملف Excel لاستيراد الأسئلة
                    </h2>
                    <p className="text-xs text-slate-400">
                      ستُضاف الأسئلة إلى: <span className="text-emerald-400 font-bold">{currentEpisode.title}</span>
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <p>• الأسهل: اضغط <span className="text-emerald-400 font-bold">تحميل قالب Excel</span> ثم عبّئ أسئلتك مباشرة تحت العناوين الجاهزة.</p>
                <p>• يجب أن يحتوي كل سؤال على نص وخيارين على الأقل (حتى 4 خيارات).</p>
                <p>• عمود <span className="text-emerald-400 font-mono">correctAnswer</span> يقبل رقم الإجابة الصحيحة من <span className="font-mono">1</span> إلى <span className="font-mono">4</span> (أو <span className="font-mono">0</span> إلى <span className="font-mono">3</span>).</p>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/70">
                <table className="w-full text-xs text-right whitespace-nowrap">
                  <thead className="bg-white/5 text-emerald-400">
                    <tr>
                      <th className="p-3 font-bold">text</th>
                      <th className="p-3 font-bold">option1</th>
                      <th className="p-3 font-bold">option2</th>
                      <th className="p-3 font-bold">option3</th>
                      <th className="p-3 font-bold">option4</th>
                      <th className="p-3 font-bold">correctAnswer</th>
                      <th className="p-3 font-bold">category</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-slate-300">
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

      {/* النافذة المنبثقة الشاملة (للحفظ، الخلط، والمعاينة) */}
      <AnimatePresence>
        {modalConfig.show && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] bg-black/90 backdrop-blur-xl flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
              className={`bg-slate-900 border ${modalConfig.type === 'confirm' ? 'border-red-500/30' : 'border-white/10'} p-8 rounded-[2.5rem] max-w-md w-full text-center shadow-2xl relative overflow-hidden`}
            >
              {modalConfig.type !== 'preview' ? (
                <>
                  <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 ${
                    modalConfig.type === 'success' ? 'bg-green-500/20' :
                    modalConfig.type === 'confirm' ? 'bg-red-500/20' : 'bg-blue-500/20'
                  }`}>
                    {modalConfig.type === 'success' && <CheckCircle2 className="w-10 h-10 text-green-500" />}
                    {modalConfig.type === 'confirm' && <AlertCircle className="w-10 h-10 text-red-500" />}
                    {modalConfig.type === 'info' && <Shuffle className="w-10 h-10 text-blue-500" />}
                  </div>
                  <h2 className="text-2xl font-black mb-3 text-white" style={{ fontFamily: 'Cairo' }}>{modalConfig.title}</h2>
                  <p className="text-slate-400 text-sm leading-relaxed mb-8">{modalConfig.message}</p>
                </>
              ) : (
                <div className="text-right space-y-6">
                  <div className="flex justify-between items-center border-b border-white/5 pb-4 mb-4">
                    <h2 className="text-xl font-black text-primary" style={{ fontFamily: 'Cairo' }}>{modalConfig.title}</h2>
                    <Eye className="w-6 h-6 text-primary/50" />
                  </div>
                  <div className="bg-slate-800 p-6 rounded-2xl border border-white/5">
                    <p className="text-lg font-bold mb-6 text-white leading-relaxed">{modalConfig.data.text}</p>
                    <div className="grid grid-cols-1 gap-3">
                      {modalConfig.data.options.map((opt: string, i: number) => (
                        <div key={i} className={`p-4 rounded-xl border text-sm font-medium ${modalConfig.data.correctAnswer === i ? 'bg-green-500/10 border-green-500/50 text-green-400' : 'bg-slate-900/50 border-white/5 text-slate-400'}`}>
                          {opt} {modalConfig.data.correctAnswer === i && "✓"}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex gap-3 mt-8">
                {modalConfig.type === 'confirm' ? (
                  <>
                    <Button onClick={modalConfig.onConfirm} variant="destructive" className="flex-1 h-12 rounded-2xl font-bold text-white">تأكيد الحذف</Button>
                    <Button onClick={() => setModalConfig({ ...modalConfig, show: false })} variant="outline" className="flex-1 h-12 rounded-2xl border-white/10 text-white">إلغاء</Button>
                  </>
                ) : (
                  <Button onClick={() => setModalConfig({ ...modalConfig, show: false })} className="flex-1 h-12 rounded-2xl font-bold bg-primary text-black hover:bg-primary/90">إغلاق</Button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}