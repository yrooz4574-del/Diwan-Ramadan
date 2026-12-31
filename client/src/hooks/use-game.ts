import { useState, useEffect, useCallback, useRef } from "react";
import { episodes as originalEpisodes } from "@/lib/data";
import { useLocation } from "wouter";
import confetti from "canvas-confetti";

const gameSounds = {
  tick: typeof Audio !== "undefined" ? new Audio("/sounds/tick.mp3") : null,
  correct:
    typeof Audio !== "undefined" ? new Audio("/sounds/correct.mp3") : null,
  wrong: typeof Audio !== "undefined" ? new Audio("/sounds/wrong.mp3") : null,
  timeout:
    typeof Audio !== "undefined" ? new Audio("/sounds/timeout.mp3") : null,
};

type Team = "A" | "B";
type GameState = "waiting" | "playing" | "feedback" | "finished";

interface UseGameProps {
  episodeId: number;
  durationSeconds?: number;
}

interface TimerSettings {
  defaultSeconds: number;
  enabled: boolean;
  applyToCurrentEpisodeOnly?: boolean;
}

const DEFAULT_TIMER_SECONDS = 60;

function readStoredTimerSettings(username?: string | null): TimerSettings {
  if (typeof window === "undefined") {
    return { defaultSeconds: DEFAULT_TIMER_SECONDS, enabled: true };
  }

  const keys = username
    ? [`diwan_timer_settings_${username}`, "diwan_timer_settings_guest"]
    : ["diwan_timer_settings_guest"];

  for (const key of keys) {
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      return {
        defaultSeconds: Math.min(
          300,
          Math.max(5, Number(parsed?.defaultSeconds) || DEFAULT_TIMER_SECONDS)
        ),
        enabled: parsed?.enabled !== false,
        applyToCurrentEpisodeOnly: Boolean(parsed?.applyToCurrentEpisodeOnly),
      };
    } catch {
      // تجاهل القيم التالفة
    }
  }

  return { defaultSeconds: DEFAULT_TIMER_SECONDS, enabled: true };
}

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

function mergeEpisodesForUser(
  baseEpisodes: any[],
  overrides: QuestionOverride[],
  customQuestions: CustomQuestionRow[]
) {
  return baseEpisodes.map((ep: any) => {
    const epNumber = Number(ep.number ?? ep.id);

    const epCustoms = customQuestions
      .filter((cq) => Number(cq.episodeNumber) === epNumber)
      .map((cq) => ({
        id: `custom-${cq.id}`,
        text: cq.text,
        options: cq.options,
        correctAnswer: cq.correctAnswer,
        category: cq.category,
        isCustom: true,
        isEdited: true,
      }));

    if (epCustoms.length > 0) {
      return {
        ...ep,
        questions: epCustoms,
      };
    }

    const mergedQuestions = (ep.questions || [])
      .map((q: any) => {
        const ov = overrides.find(
          (o) => Number(o.episodeNumber) === epNumber && Number(o.questionId) === q.id
        );
        if (!ov) return q;
        if (ov.isHidden) return null;

        return {
          ...q,
          text: ov.text ?? q.text,
          options:
            Array.isArray(ov.options) && ov.options.length > 0
              ? ov.options
              : q.options,
          correctAnswer: ov.correctAnswer ?? q.correctAnswer,
          category: ov.category ?? q.category,
          isEdited: true,
        };
      })
      .filter(Boolean);

    return {
      ...ep,
      questions: mergedQuestions,
    };
  });
}

export function useGame({ episodeId, durationSeconds }: UseGameProps) {
  const [, setLocation] = useLocation();

  const [episodes, setEpisodes] = useState<any[]>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("my_quiz_data");
      return saved ? JSON.parse(saved) : originalEpisodes;
    }
    return originalEpisodes;
  });

  const [currentUsername, setCurrentUsername] = useState<string | null>(null);
  const [timerSettings, setTimerSettings] = useState<TimerSettings>(() => {
    const stored = readStoredTimerSettings(null);
    return {
      ...stored,
      defaultSeconds:
        typeof durationSeconds === "number" && durationSeconds > 0
          ? durationSeconds
          : stored.defaultSeconds,
    };
  });

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [currentTeam, setCurrentTeam] = useState<Team>("A");
  const [teamAScore, setTeamAScore] = useState(0);
  const [teamBScore, setTeamBScore] = useState(0);
  const [gameState, setGameState] = useState<GameState>("waiting");
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(timerSettings.defaultSeconds);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [isQuestionSpeaking, setIsQuestionSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  // مزامنة مدة المؤقت عند تغيرها من الخارج أو عند تحميل حساب المستخدم
  useEffect(() => {
    const syncTimer = () => {
      const stored = readStoredTimerSettings(currentUsername);
      const nextSeconds =
        typeof durationSeconds === "number" && durationSeconds > 0
          ? durationSeconds
          : stored.defaultSeconds;

      setTimerSettings({
        ...stored,
        defaultSeconds: nextSeconds,
      });
    };

    syncTimer();
    window.addEventListener("storage", syncTimer);
    return () => window.removeEventListener("storage", syncTimer);
  }, [currentUsername, durationSeconds]);

  // تحميل التعديلات والأسئلة المخصصة من قاعدة البيانات للمستخدم المسجل فقط
  useEffect(() => {
    let active = true;

    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then(async (authData) => {
        if (!active) return;

        const user = authData?.user ?? null;
        setCurrentUsername(user?.username || user?.name || null);

        if (!user) {
          setEpisodes(originalEpisodes);
          return;
        }

        const qRes = await fetch("/api/questions/me", {
          credentials: "include",
        });
        if (!active || !qRes.ok) return;

        const qData = await qRes.json();
        const overrides: QuestionOverride[] = Array.isArray(qData?.overrides)
          ? qData.overrides
          : [];
        const customQuestions: CustomQuestionRow[] = Array.isArray(
          qData?.customQuestions
        )
          ? qData.customQuestions
          : [];

        setEpisodes(mergeEpisodesForUser(originalEpisodes, overrides, customQuestions));
      })
      .catch(() => {
        if (active) setEpisodes(originalEpisodes);
      });

    return () => {
      active = false;
    };
  }, [episodeId]);

  const episode = episodes.find((e: any) => e.id === episodeId);
  const currentQuestion = episode?.questions[currentQuestionIndex];

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const lastPlayedTickRef = useRef<number | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined") {
      window.speechSynthesis.cancel();
      setIsQuestionSpeaking(false);
    }
  }, []);

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current.currentTime = 0;
      }
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [stopSpeaking]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const newMuted = !prev;
      if (newMuted) window.speechSynthesis.cancel();
      return newMuted;
    });
  }, []);

  const playSound = useCallback((audio: HTMLAudioElement | null) => {
    if (!audio) return;
    activeAudioRef.current = audio;
    audio.currentTime = 0;
    audio.play().catch((e) => console.log("Audio play blocked", e));
  }, []);

  useEffect(() => {
    if (
      timerSettings.enabled &&
      gameState === "playing" &&
      timeLeft <= 10 &&
      timeLeft > 0
    ) {
      if (lastPlayedTickRef.current !== timeLeft) {
        playSound(gameSounds.tick);
        lastPlayedTickRef.current = timeLeft;
      }
    }
  }, [timeLeft, gameState, playSound, timerSettings.enabled]);

  const speak = useCallback(
    (text: string, onEnd?: () => void) => {
      if (isMuted) return;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "ar-SA";
      utterance.rate = 0.9;
      if (onEnd) utterance.onend = onEnd;
      window.speechSynthesis.speak(utterance);
    },
    [isMuted]
  );

  const readQuestionOnly = useCallback(() => {
    if (!currentQuestion) return;
    stopSpeaking();
    setIsQuestionSpeaking(true);
    speak(currentQuestion.text, () => {
      setIsQuestionSpeaking(false);
    });
  }, [currentQuestion, speak, stopSpeaking]);

  const readOptionsOnly = useCallback(() => {
    if (!currentQuestion) return;
    stopSpeaking();
    const labels = ["A", "B", "C", "D"];
    currentQuestion.options.forEach((option: string, index: number) => {
      speak(`الخيار ${labels[index]}: ${option}`);
    });
  }, [currentQuestion, speak, stopSpeaking]);

  useEffect(() => {
    if (gameState === "playing" && currentQuestion) {
      readQuestionOnly();
    }
    if (gameState !== "playing") {
      stopSpeaking();
    }
  }, [
    currentQuestionIndex,
    gameState,
    currentQuestion,
    readQuestionOnly,
    stopSpeaking,
  ]);

  const resolveQuestionDuration = useCallback(() => {
    const stored = readStoredTimerSettings(currentUsername);
    return typeof durationSeconds === "number" && durationSeconds > 0
      ? durationSeconds
      : stored.defaultSeconds;
  }, [currentUsername, durationSeconds]);

  const startGame = (initialTeam: Team = "A") => {
    const nextDuration = resolveQuestionDuration();
    setCurrentTeam(initialTeam);
    setCurrentQuestionIndex(0);
    setSelectedOption(null);
    setFeedbackMessage(null);
    setGameState("playing");
    setTimeLeft(nextDuration);
    lastPlayedTickRef.current = null;
  };

  const handleTimeout = useCallback(() => {
    if (gameState !== "playing") return;
    playSound(gameSounds.timeout);
    setGameState("feedback");
    setFeedbackMessage("انتهى الوقت!");
    stopSpeaking();
    if (currentQuestion) setSelectedOption(currentQuestion.correctAnswer);
    if (timerRef.current) clearInterval(timerRef.current);
  }, [gameState, currentQuestion, stopSpeaking, playSound]);

  useEffect(() => {
    if (!timerSettings.enabled) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    if (gameState === "playing" && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && gameState === "playing") {
      handleTimeout();
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState, timeLeft, handleTimeout, timerSettings.enabled]);

  const handleAnswer = (optionIndex: number) => {
    if (gameState !== "playing") return;
    setSelectedOption(optionIndex);
    setGameState("feedback");
    stopSpeaking();
    if (timerRef.current) clearInterval(timerRef.current);

    const isCorrect = optionIndex === currentQuestion?.correctAnswer;
    if (isCorrect) {
      playSound(gameSounds.correct);
      setFeedbackMessage("إجابة صحيحة!");
      if (currentTeam === "A") setTeamAScore((s) => s + 5);
      else setTeamBScore((s) => s + 5);
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { x: 0.5, y: 0.5 },
        colors: ["#FFD700", "#FFFFFF"],
      });
    } else {
      playSound(gameSounds.wrong);
      setFeedbackMessage("إجابة خاطئة!");
    }
  };

  const nextTurn = () => {
    if (!episode) return;
    stopSpeaking();
    setIsQuestionSpeaking(false);
    lastPlayedTickRef.current = null;
    setIsMuted(false);

    if (currentQuestionIndex >= episode.questions.length - 1) {
      setGameState("finished");
    } else {
      const nextDuration = resolveQuestionDuration();
      setCurrentQuestionIndex((prev) => prev + 1);
      setCurrentTeam((prev) => (prev === "A" ? "B" : "A"));
      setTimeLeft(nextDuration);
      setGameState("playing");
      setSelectedOption(null);
      setFeedbackMessage(null);
    }
  };

  return {
    episode,
    currentQuestion,
    currentQuestionIndex,
    totalQuestions: episode?.questions.length || 0,
    currentTeam,
    scores: { A: teamAScore, B: teamBScore },
    timeLeft,
    gameState,
    selectedOption,
    feedbackMessage,
    handleAnswer,
    nextTurn,
    startGame,
    readQuestionOnly,
    readOptionsOnly,
    isQuestionSpeaking,
    isMuted,
    toggleMute,
  };
}