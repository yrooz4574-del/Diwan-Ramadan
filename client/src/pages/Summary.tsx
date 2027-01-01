import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { Trophy, Home, RotateCcw, ArrowRightCircle } from "lucide-react";
import { episodes } from "@/lib/data";
import { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";

export default function Summary() {
  const [, setLocation] = useLocation();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const searchParams = new URLSearchParams(window.location.search);
  const scoreA = parseInt(searchParams.get("a") || "0");
  const scoreB = parseInt(searchParams.get("b") || "0");
  const currentEpisodeId = parseInt(searchParams.get("id") || "0");

  const [teamAName, setTeamAName] = useState("الفريق الأول");
  const [teamBName, setTeamBName] = useState("الفريق الثاني");

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then(async (authData) => {
        if (!active || !authData?.user) return;
        const teamsRes = await fetch("/api/preferences/teams", {
          credentials: "include",
        });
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

  const winner =
    scoreA > scoreB ? teamAName : scoreA < scoreB ? teamBName : "تعادل";
  const isDraw = scoreA === scoreB;

  const nextEpisodeId = currentEpisodeId + 1;
  const hasNextEpisode = episodes.some((ep) => ep.id === nextEpisodeId);

  // التأثيرات عند ظهور الشاشة (الصوت والقصاصات)
  useEffect(() => {
    if (!isDraw) {
      const duration = 3 * 1000;
      const animationEnd = Date.now() + duration;
      const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };

      const randomInRange = (min: number, max: number) =>
        Math.random() * (max - min) + min;

      const interval: any = setInterval(function () {
        const timeLeft = animationEnd - Date.now();
        if (timeLeft <= 0) return clearInterval(interval);

        const particleCount = 50 * (timeLeft / duration);
        confetti({
          ...defaults,
          particleCount,
          origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 },
        });
        confetti({
          ...defaults,
          particleCount,
          origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 },
        });
      }, 250);
    }

    const audio = new Audio("/sounds/cheer.mp3");
    audioRef.current = audio;
    audio.volume = 0;

    const playAudio = async () => {
      try {
        await audio.play();
        let vol = 0;
        const fadeInterval = setInterval(() => {
          if (vol < 0.5) {
            vol += 0.05;
            audio.volume = Math.min(vol, 0.5);
          } else {
            clearInterval(fadeInterval);
          }
        }, 100);
      } catch {
        console.log("Autoplay blocked or file missing");
      }
    };

    playAudio();

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
    };
  }, [isDraw]);

  const handleNavigation = (path: string) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setLocation(path);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-900/40 via-background to-background animate-pulse" />

      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-panel p-12 rounded-2xl max-w-2xl w-full text-center relative z-10 border-primary/30 shadow-2xl"
      >
        <motion.div
          initial={{ y: -50 }}
          animate={{ y: 0 }}
          transition={{ type: "spring", bounce: 0.5 }}
          className="bg-gradient-to-br from-primary to-yellow-600 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-8 shadow-[0_0_40px_rgba(253,185,49,0.5)]"
        >
          <Trophy className="w-12 h-12 text-black" />
        </motion.div>

        <h1
          className="text-4xl font-bold text-white mb-2"
          style={{ fontFamily: "Cairo" }}
        >
          نتيجة المباراة
        </h1>

        {isDraw ? (
          <h2
            className="text-6xl font-black text-white mb-12 mt-4 text-glow"
            style={{ fontFamily: "Cairo" }}
          >
            تعادل!
          </h2>
        ) : (
          <div className="space-y-2 mb-12 mt-4">
            <p
              className="text-xl text-muted-foreground"
              style={{ fontFamily: "Cairo" }}
            >
              الفائز هو
            </p>
            <h2
              className="text-6xl font-black text-primary text-glow"
              style={{ fontFamily: "Cairo" }}
            >
              {winner}
            </h2>
          </div>
        )}

        <div className="grid grid-cols-2 gap-8 mb-12">
          <div className="p-6 rounded-lg bg-black/40 border border-white/10 shadow-inner">
            <div
              className="text-muted-foreground text-sm mb-2"
              style={{ fontFamily: "Cairo" }}
            >
              {teamAName}
            </div>
            <div className="text-4xl font-mono font-bold text-white">
              {scoreA}
            </div>
          </div>
          <div className="p-6 rounded-lg bg-black/40 border border-white/10 shadow-inner">
            <div
              className="text-muted-foreground text-sm mb-2"
              style={{ fontFamily: "Cairo" }}
            >
              {teamBName}
            </div>
            <div className="text-4xl font-mono font-bold text-white">
              {scoreB}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 w-full max-w-sm mx-auto">
          <Button
            onClick={() => handleNavigation("/")}
            size="lg"
            className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90 py-8 text-xl rounded-xl shadow-lg transition-transform hover:scale-105"
            style={{ fontFamily: "Cairo" }}
          >
            <Home className="w-6 h-6" />
            <span className="whitespace-nowrap">الرئيسية</span>
          </Button>

          <div
            className={`grid gap-4 w-full ${hasNextEpisode ? "grid-cols-2" : "grid-cols-1"}`}
          >
            {hasNextEpisode && (
              <Button
                onClick={() => handleNavigation(`/game/${nextEpisodeId}`)}
                size="lg"
                className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90 py-8 text-lg md:text-xl rounded-xl shadow-lg transition-transform hover:scale-105"
                style={{ fontFamily: "Cairo" }}
              >
                <span className="whitespace-nowrap">الحلقة {nextEpisodeId}</span>
                <ArrowRightCircle className="w-5 h-5" />
              </Button>
            )}

            <Button
              onClick={() => handleNavigation(`/game/${currentEpisodeId}`)}
              size="lg"
              className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90 py-8 text-lg md:text-xl rounded-xl shadow-lg transition-transform hover:scale-105"
              style={{ fontFamily: "Cairo" }}
            >
              <RotateCcw className="w-5 h-5" />
              <span className="whitespace-nowrap">إعادة الحلقة</span>
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
