import { useRoute, useLocation } from "wouter";
import { useGame } from "@/hooks/use-game";
import { ScoreBoard } from "@/components/ScoreBoard";
import { Timer } from "@/components/Timer";
import { QuestionCard } from "@/components/QuestionCard";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, PlayCircle, ArrowRightCircle, LogOut, Volume2, VolumeX, Eye, Trophy, Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// --- تعريف ملف الصوت المدمج (طبول + نجاح) ---
const lotterySound = typeof Audio !== 'undefined' ? new Audio('/sounds/lottery.mp3') : null;

interface TimerSettings {
  defaultSeconds: number;
  enabled: boolean;
  applyToCurrentEpisodeOnly?: boolean;
}

const DEFAULT_TIMER_SETTINGS: TimerSettings = {
  defaultSeconds: 60,
  enabled: true,
  applyToCurrentEpisodeOnly: false,
};

function getTimerStorageKey(username?: string | null) {
  return username ? `diwan_timer_settings_${username}` : "diwan_timer_settings_guest";
}

function readTimerSettings(username?: string | null): TimerSettings {
  if (typeof window === "undefined") return DEFAULT_TIMER_SETTINGS;
  const keys = username
    ? [getTimerStorageKey(username), "diwan_timer_settings_guest"]
    : ["diwan_timer_settings_guest"];

  for (const key of keys) {
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      return {
        defaultSeconds: Math.min(300, Math.max(5, Number(parsed?.defaultSeconds) || 60)),
        enabled: parsed?.enabled !== false,
        applyToCurrentEpisodeOnly: Boolean(parsed?.applyToCurrentEpisodeOnly),
      };
    } catch {
      // تجاهل القيم التالفة
    }
  }
  return DEFAULT_TIMER_SETTINGS;
}

export default function Game() {
  const [match, params] = useRoute("/game/:id");
  const [, setLocation] = useLocation();
  const episodeId = parseInt(params?.id || "0");

  const [showOptions, setShowOptions] = useState(false);

  // --- أسماء الفريقين (افتراضية للزوار، ومعزولة للحساب المسجل) ---
  const [teamAName, setTeamAName] = useState("الفريق الأول");
  const [teamBName, setTeamBName] = useState("الفريق الثاني");
  const [currentUsername, setCurrentUsername] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [timerSettings, setTimerSettings] = useState<TimerSettings>(() => readTimerSettings(null));
  const savedResultRef = useRef(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then(async (authData) => {
        if (!active || !authData?.user) return;
        setIsAuthenticated(true);
        setCurrentUsername(authData.user.username);
        setTimerSettings(readTimerSettings(authData.user.username));

        const teamsRes = await fetch("/api/preferences/teams", { credentials: "include" });
        if (!active || !teamsRes.ok) return;
        const teams = await teamsRes.json();
        if (teams?.teamAName) setTeamAName(teams.teamAName);
        if (teams?.teamBName) setTeamBName(teams.teamBName);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onStorage = () => setTimerSettings(readTimerSettings(currentUsername));
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [currentUsername]);

  // --- منطق القرعة المطور مع الصوت ---
  const [startingTeam, setStartingTeam] = useState<"A" | "B" | null>(null);
  const [isRolling, setIsRolling] = useState(false);

  const drawLottery = () => {
    if (lotterySound) {
      lotterySound.currentTime = 0;
      lotterySound.play().catch(e => console.log("Audio play blocked", e));
    }

    setIsRolling(true);
    setStartingTeam(null);

    setTimeout(() => {
      const winner = Math.random() > 0.5 ? "A" : "B";
      setStartingTeam(winner);
      setIsRolling(false);
    }, 2500);
  };

  const {
    episode,
    currentQuestion,
    currentQuestionIndex,
    totalQuestions,
    currentTeam,
    scores,
    timeLeft,
    gameState,
    selectedOption,
    feedbackMessage,
    handleAnswer,
    startGame,
    nextTurn,
    readOptionsOnly,
    isMuted,
    toggleMute
  } = useGame({
    episodeId,
    ...(timerSettings.enabled ? { durationSeconds: timerSettings.defaultSeconds } : {}),
  } as any);

  const handleStartWithLottery = () => {
    if (startingTeam) {
      (startGame as any)(startingTeam);
    } else {
      startGame();
    }
  };

  // --- منطق حفظ النتيجة تاريخياً ---
  useEffect(() => {
    if (gameState === 'finished' && episode && !savedResultRef.current) {
      savedResultRef.current = true;

      const winnerLabel =
        scores.A > scores.B ? teamAName : scores.B > scores.A ? teamBName : "تعادل";

      const matchResult = {
        id: Date.now(),
        episodeTitle: episode.title,
        scoreA: scores.A,
        scoreB: scores.B,
        winner: winnerLabel,
        date: new Date().toLocaleDateString('ar-EG'),
        time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
      };

      const existingHistory = JSON.parse(localStorage.getItem("game_history") || "[]");
      localStorage.setItem("game_history", JSON.stringify([matchResult, ...existingHistory]));

      if (isAuthenticated) {
        fetch("/api/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            episodeNumber: episode.number ?? episodeId,
            teamAName,
            teamBName,
            teamAScore: scores.A,
            teamBScore: scores.B,
            winningTeam: winnerLabel,
            completedAt: new Date().toISOString(),
          }),
        }).catch(() => {});
      }

      setLocation(`/summary?a=${scores.A}&b=${scores.B}&id=${episodeId}`);
    }
  }, [gameState, episode, scores, episodeId, setLocation, teamAName, teamBName, isAuthenticated]);

  useEffect(() => {
    setShowOptions(false);
  }, [currentQuestionIndex]);

  if (!match) {
    return null;
  }

  if (!episode) {
    return (
      <div className="min-h-screen flex items-center justify-center text-white">
        <div className="text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
          <p>الحلقة غير موجودة</p>
          <Button onClick={() => setLocation("/")} variant="outline">العودة للرئيسية</Button>
        </div>
      </div>
    );
  }

  const timerTotal = timerSettings.defaultSeconds || 60;

  return (
    <div className="min-h-screen flex flex-col bg-background relative overflow-hidden">
      <AnimatePresence>
        {gameState === 'waiting' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-background/95 backdrop-blur-xl flex items-center justify-center"
          >
            <div className="text-center space-y-6 p-6 w-full max-w-xl">
              <motion.h1
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="text-5xl md:text-6xl font-black text-primary drop-shadow-2xl mb-4"
                style={{ fontFamily: 'Cairo' }}
              >
                {episode.title}
              </motion.h1>

              <motion.div
                className="bg-[#06201a]/80 border border-primary/25 p-8 rounded-[2.5rem] mb-8 backdrop-blur-md shadow-2xl relative overflow-hidden"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
              >
                <h3 className="text-xl text-foreground/75 mb-6 font-bold flex items-center justify-center gap-2" style={{ fontFamily: 'Cairo' }}>
                  <Trophy className="w-5 h-5 text-primary" />
                  سحب قرعة البداية
                </h3>

                <div className="h-28 flex items-center justify-center">
                  {isRolling ? (
                    <div className="flex flex-col items-center gap-3">
                      <motion.div animate={{ x: [-2, 2, -2] }} transition={{ repeat: Infinity, duration: 0.1 }} className="text-6xl">🥁</motion.div>
                      <div className="flex gap-2">
                        <motion.div animate={{ scale: [1, 1.5, 1] }} transition={{ repeat: Infinity, duration: 0.6 }} className="w-4 h-4 bg-primary rounded-full shadow-[0_0_10px_rgba(var(--primary),0.5)]" />
                        <motion.div animate={{ scale: [1, 1.5, 1] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0.2 }} className="w-4 h-4 bg-primary rounded-full shadow-[0_0_10px_rgba(var(--primary),0.5)]" />
                        <motion.div animate={{ scale: [1, 1.5, 1] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0.4 }} className="w-4 h-4 bg-primary rounded-full shadow-[0_0_10px_rgba(var(--primary),0.5)]" />
                      </div>
                    </div>
                  ) : startingTeam ? (
                    <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center">
                      <span className="text-sm text-foreground/60 block mb-1">الفريق الذي سيبدأ:</span>
                      <div className="text-4xl md:text-5xl font-black text-white animate-pulse">
                        {startingTeam === "A" ? teamAName : teamBName}
                      </div>
                    </motion.div>
                  ) : (
                    <p className="text-foreground/60 italic">اضغط لإجراء القرعة قبل البدء</p>
                  )}
                </div>

                <Button onClick={drawLottery} disabled={isRolling} variant="outline" className="mt-6 rounded-full px-10 border-primary/30 text-primary hover:bg-primary/10 font-bold" style={{ fontFamily: 'Cairo' }}>
                  {startingTeam ? "إعادة السحب 🔄" : "سحب القرعة 🎲"}
                </Button>

              </motion.div>

              <div className="flex flex-col gap-3 pt-4">
                <Button onClick={handleStartWithLottery} size="lg" className="text-2xl px-12 py-8 rounded-2xl shadow-xl hover:scale-105 transition-all font-bold bg-primary text-primary-foreground" style={{ fontFamily: 'Cairo' }}>
                  <PlayCircle className="ml-3 w-8 h-8" />
                  ابدأ المسابقة
                </Button>

                <Button onClick={() => setLocation("/")} variant="ghost" className="text-foreground/60 hover:text-white" style={{ fontFamily: 'Cairo' }}>
                  خروج
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[500px] bg-emerald-900/25 blur-[100px]" />
        <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-primary/10 blur-[80px]" />
      </div>

      <div className="p-4 flex justify-between items-center border-b border-primary/15 bg-black/20 backdrop-blur-sm z-10">
        <Button onClick={() => setLocation("/")} variant="ghost" className="flex items-center gap-2 text-white/60 hover:text-white px-4 py-2 group">
          <LogOut className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
          <span className="font-bold" style={{ fontFamily: 'Cairo' }}>خروج</span>
        </Button>
        <div className="flex items-center gap-4">
          {gameState === 'playing' && (
            <Button onClick={toggleMute} variant="outline" size="sm" className={`rounded-full border-primary/40 ${isMuted ? "bg-destructive/20 text-destructive" : "bg-primary/10 text-primary"}`}>
              {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </Button>
          )}
          <div className="text-primary font-bold text-lg md:text-xl" style={{ fontFamily: 'Cairo' }}>
            {episode.title} - سؤال {currentQuestionIndex + 1} / {totalQuestions}
          </div>
        </div>
        <div className="w-20" />
      </div>

      <main className="flex-1 container mx-auto px-4 py-8 flex flex-col justify-center relative z-10">
        <ScoreBoard
          scoreA={scores.A}
          scoreB={scores.B}
          activeTeam={currentTeam}
          teamAName={teamAName}
          teamBName={teamBName}
        />

        <div className="relative mt-4 flex flex-col items-center">
          {timerSettings.enabled && <Timer seconds={timeLeft} total={timerTotal} />}

          <QuestionCard
            question={currentQuestion?.text || ""}
            options={(showOptions || gameState === 'feedback') ? (currentQuestion?.options || []) : []}
            correctOption={currentQuestion?.correctAnswer || 0}
            selectedOption={selectedOption}
            onSelect={handleAnswer}
            showResult={gameState === 'feedback'}
          />

          <AnimatePresence mode="wait">
            {!showOptions && gameState === 'playing' && (
              <motion.div key="show-options-btn" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }} className="mt-8">
                <Button
                  onClick={() => { setShowOptions(true); readOptionsOnly(); }}
                  className="bg-primary text-primary-foreground text-2xl px-12 py-9 rounded-3xl shadow-[0_15px_40px_rgba(var(--primary),0.4)] hover:scale-105 active:scale-95 transition-all flex items-center gap-4 font-black border-b-8 border-primary-foreground/20"
                  style={{ fontFamily: 'Cairo' }}
                >
                  <Eye className="w-10 h-10" />
                  إظهار الخيارات
                </Button>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {feedbackMessage && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 flex items-center justify-center z-[9999] bg-black/20 p-2">
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className={`relative w-full max-w-[400px] h-auto p-5 rounded-[2rem] border-[3px] shadow-2xl flex flex-col items-center gap-4 text-white
                    ${feedbackMessage === 'إجابة صحيحة!' ? 'bg-green-600 border-green-400' : ''}
                    ${feedbackMessage === 'إجابة خاطئة!' ? 'bg-red-600 border-red-400' : ''}
                    ${feedbackMessage === 'انتهى الوقت!' ? 'bg-amber-600 border-amber-400' : ''}
                  `}
                >
                  <div className="bg-white/20 p-1 rounded-full flex-shrink-0">
                    <span className="animate-bounce text-5xl block">
                      {feedbackMessage === 'إجابة صحيحة!' && '✅'}
                      {feedbackMessage === 'إجابة خاطئة!' && '❌'}
                      {feedbackMessage === 'انتهى الوقت!' && '⏳'}
                    </span>
                  </div>
                  <div className="text-center w-full space-y-3">
                    <h2 className="text-2xl md:text-4xl font-black drop-shadow-md" style={{ fontFamily: 'Cairo' }}>{feedbackMessage}</h2>
                    {(feedbackMessage === 'إجابة خاطئة!' || feedbackMessage === 'انتهى الوقت!') && (
                      <div className="bg-black/20 backdrop-blur-sm p-3 rounded-xl border border-white/10">
                        <p className="text-white/80 text-xs font-bold" style={{ fontFamily: 'Cairo' }}>الإجابة الصحيحة هي:</p>
                        <p className="text-lg md:text-2xl font-black text-white">{currentQuestion?.options[currentQuestion.correctAnswer]}</p>
                      </div>
                    )}
                  </div>
                  <Button onClick={nextTurn} className="w-full bg-white text-black hover:bg-gray-100 py-5 rounded-xl flex items-center justify-center gap-2 text-lg font-black mt-2" style={{ fontFamily: 'Cairo' }}>
                    <span>{currentQuestionIndex + 1 < totalQuestions ? `السؤال ${currentQuestionIndex + 2}` : "النتيجة النهائية"}</span>
                    <ArrowRightCircle className="w-5 h-5" />
                  </Button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}