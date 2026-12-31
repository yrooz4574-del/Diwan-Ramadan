import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { episodes } from "@/lib/data";
import { motion, AnimatePresence } from "framer-motion";
import { Settings, Trophy, Lock, UserPlus, LogIn, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface AuthUser {
  id: number;
  username: string;
}

const DEFAULT_SITE_TITLE = "الديوان الرمضاني";

export default function Home() {
  const [, setLocation] = useLocation();

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [siteTitle, setSiteTitle] = useState(DEFAULT_SITE_TITLE);

  const [authModalMode, setAuthModalMode] = useState<"login" | "register" | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [shakeError, setShakeError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then(async (data) => {
        if (!active) return;
        const user: AuthUser | null = data?.user ?? null;
        setCurrentUser(user);

        if (!user) {
          setSiteTitle(DEFAULT_SITE_TITLE);
          return;
        }

        const localTitle =
          typeof window !== "undefined"
            ? localStorage.getItem(`diwan_site_title_${user.username}`)
            : null;
        if (localTitle) setSiteTitle(localTitle);

        const brandingRes = await fetch("/api/preferences/branding", {
          credentials: "include",
        }).catch(() => null);
        if (!active || !brandingRes?.ok) return;

        const branding = await brandingRes.json().catch(() => null);
        if (branding?.siteTitle) {
          setSiteTitle(branding.siteTitle);
        }
      })
      .catch(() => {
        if (!active) return;
        setCurrentUser(null);
        setSiteTitle(DEFAULT_SITE_TITLE);
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const triggerShake = (message: string) => {
    setAuthError(message);
    setShakeError(true);
    setTimeout(() => setShakeError(false), 500);
  };

  const openAuthModal = (mode: "login" | "register") => {
    setAuthError(null);
    setUsername("");
    setPassword("");
    setConfirmPassword("");
    setAuthModalMode(mode);
  };

  const closeAuthModal = () => {
    setAuthModalMode(null);
    setAuthError(null);
    setPassword("");
    setConfirmPassword("");
  };

  const handleAuthSubmit = async () => {
    if (!authModalMode || submitting) return;

    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      triggerShake("يرجى إدخال اسم المستخدم وكلمة المرور.");
      return;
    }

    if (authModalMode === "register" && password !== confirmPassword) {
      triggerShake("كلمتا المرور غير متطابقتين.");
      return;
    }

    setSubmitting(true);
    setAuthError(null);

    try {
      const endpoint =
        authModalMode === "register" ? "/api/auth/register" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username: cleanUsername, password }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        triggerShake(
          data?.message ||
            (authModalMode === "register"
              ? "تعذر إنشاء الحساب، تحقق من البيانات."
              : "بيانات تسجيل الدخول غير صحيحة.")
        );
        return;
      }

      const loggedUser: AuthUser = data?.user ?? { id: 0, username: cleanUsername };
      setCurrentUser(loggedUser);

      const savedTitle =
        typeof window !== "undefined"
          ? localStorage.getItem(`diwan_site_title_${loggedUser.username}`)
          : null;
      setSiteTitle(savedTitle || DEFAULT_SITE_TITLE);

      closeAuthModal();
    } catch {
      triggerShake("تعذر الاتصال بالخادم، حاول مرة أخرى.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => {});
    setCurrentUser(null);
    setSiteTitle(DEFAULT_SITE_TITLE);
  };

  return (
    <div className="min-h-screen p-6 md:p-12 flex flex-col items-center islamic-bg">
      {/* Header */}
      <header className="text-center mb-16 space-y-4">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-block"
        >
          <h1
            className="text-5xl md:text-7xl font-black text-transparent bg-clip-text bg-gradient-to-b from-primary to-yellow-600 drop-shadow-sm mb-2 pb-8 leading-relaxed"
            style={{ fontFamily: "Cairo" }}
          >
            {siteTitle}
          </h1>
          <div className="h-1 w-full bg-gradient-to-r from-transparent via-primary to-transparent opacity-50" />
        </motion.div>
        <p className="text-xl text-primary/80 font-light tracking-wide" style={{ fontFamily: "Cairo" }}>
          مسابقة رمضان الثقافية الكبرى
        </p>
      </header>

      {/* Grid */}
      <div className="w-full max-w-7xl flex-1">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 md:gap-6">
          {episodes.map((episode, idx) => (
            <Link key={episode.id} href={`/game/${episode.id}`} className="group">
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: idx * 0.05 }}
                className="relative ramadan-episode-card rounded-xl p-6 cursor-pointer overflow-hidden aspect-square flex flex-col items-center justify-center group"
              >
                <div className="relative z-10 flex flex-col items-center gap-2">
                  <span className="text-4xl font-black text-white/90 group-hover:text-primary transition-colors font-mono">
                    {episode.number}
                  </span>
                  <span className="text-xs text-white/55 uppercase tracking-widest group-hover:text-white/85" style={{ fontFamily: "Cairo" }}>
                    حلقة
                  </span>
                </div>

                <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-primary to-transparent transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500" />
              </motion.div>
            </Link>
          ))}
        </div>
      </div>

      {/* Footer Area with Leaderboard and Auth/Dashboard Controls */}
      <footer className="mt-20 w-full flex flex-col items-center gap-10 border-t border-primary/15 pt-10">
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="flex flex-col items-center gap-3"
        >
          <Button
            onClick={() => setLocation("/leaderboard")}
            variant="ghost"
            className="group relative px-10 py-10 h-auto rounded-[2.5rem] bg-gradient-to-b from-primary/15 to-transparent border border-primary/25 hover:border-primary/60 transition-all duration-500 overflow-hidden shadow-2xl"
          >
            <div className="absolute inset-0 bg-primary/5 blur-2xl group-hover:bg-primary/15 transition-colors" />

            <div className="relative z-10 flex flex-col items-center gap-3">
              <div className="relative">
                <Trophy className="w-12 h-12 text-primary group-hover:scale-110 group-hover:rotate-12 transition-transform duration-300" />
                <motion.div
                  animate={{ opacity: [0, 1, 0], scale: [0.5, 1.2, 0.5] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                  className="absolute -top-1 -right-1 w-4 h-4 bg-yellow-200 rounded-full blur-sm"
                />
              </div>
              <div className="text-center">
                <span className="block text-2xl font-black text-primary drop-shadow-sm" style={{ fontFamily: "Cairo" }}>
                  لوحة الصدارة
                </span>
                <span className="text-[10px] text-primary/60 uppercase tracking-[0.3em] font-bold">
                  Leaderboard & History
                </span>
              </div>
            </div>

            <motion.div
              animate={{ x: ["-100%", "200%"] }}
              transition={{ repeat: Infinity, duration: 3, ease: "linear" }}
              className="absolute inset-0 bg-gradient-to-r from-transparent via-primary/15 to-transparent -skew-x-12"
            />
          </Button>

          {authChecked && currentUser && (
            <p
              className="text-sm md:text-base font-bold text-primary/90"
              style={{ fontFamily: "Cairo" }}
            >
              مرحباً بك، <span className="text-white">{currentUser.username}</span>
            </p>
          )}
        </motion.div>

        {/* أزرار الحساب / لوحة التحكم وحقوق الملكية */}
        <div className="flex flex-col items-center gap-4">
          {authChecked && (
            currentUser ? (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button
                  onClick={() => setLocation("/dashboard")}
                  variant="ghost"
                  className="gap-2 text-primary hover:bg-primary/10 transition-all duration-300 rounded-full px-8 py-6 border border-primary/25"
                  style={{ fontFamily: "Cairo" }}
                >
                  <Settings className="w-4 h-4" />
                  <span className="font-bold tracking-wider">لوحة تحكم</span>
                </Button>
                <Button
                  onClick={handleLogout}
                  variant="ghost"
                  className="gap-2 text-white/65 border border-white/10 rounded-full px-6 py-6 transition-all duration-200 hover:text-red-400 hover:bg-red-500/15 hover:border-red-500/40 active:text-red-300 active:bg-red-500/25 active:border-red-500/60 active:scale-95"
                  style={{ fontFamily: "Cairo" }}
                >
                  <LogOut className="w-4 h-4" />
                  <span className="font-bold">تسجيل الخروج</span>
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button
                  onClick={() => openAuthModal("login")}
                  variant="ghost"
                  className="gap-2 text-white/75 hover:text-primary hover:bg-primary/10 transition-all duration-300 rounded-full px-6 py-6 border border-white/10"
                  style={{ fontFamily: "Cairo" }}
                >
                  <LogIn className="w-4 h-4" />
                  <span className="font-bold">تسجيل الدخول</span>
                </Button>
                <Button
                  onClick={() => openAuthModal("register")}
                  variant="ghost"
                  className="gap-2 text-primary hover:bg-primary/10 transition-all duration-300 rounded-full px-6 py-6 border border-primary/25"
                  style={{ fontFamily: "Cairo" }}
                >
                  <UserPlus className="w-4 h-4" />
                  <span className="font-bold">إنشاء حساب</span>
                </Button>
              </div>
            )
          )}

          <p className="text-white/20 text-xs tracking-[0.2em]" style={{ fontFamily: "Cairo" }}>
            © 2027 جميع الحقوق محفوظة - مسابقة رمضان
          </p>
        </div>
      </footer>

      {/* نافذة تسجيل الدخول / إنشاء الحساب */}
      <AnimatePresence>
        {authModalMode && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[500] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{
                scale: 1,
                y: 0,
                x: shakeError ? [0, -10, 10, -10, 10, 0] : 0,
              }}
              className="bg-[#06201a]/95 border border-primary/30 p-8 rounded-[2.5rem] max-w-sm w-full text-center shadow-2xl"
            >
              <div className="bg-primary/20 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
                {authModalMode === "login" ? (
                  <Lock className="w-10 h-10 text-primary" />
                ) : (
                  <UserPlus className="w-10 h-10 text-primary" />
                )}
              </div>

              <h2 className="text-2xl font-black mb-2 text-white" style={{ fontFamily: "Cairo" }}>
                {authModalMode === "login" ? "تسجيل الدخول" : "إنشاء حساب جديد"}
              </h2>
              <p className="text-foreground/70 text-sm leading-relaxed mb-6">
                {authModalMode === "login"
                  ? "سجّل دخولك للوصول إلى لوحة التحكم وتخصيص أسماء الفريقين والأسئلة."
                  : "أنشئ حساباً لحفظ أسماء الفريقين وتعديلات الأسئلة بشكل مستقل عن الآخرين."}
              </p>

              <div className="space-y-3">
                <Input
                  type="text"
                  placeholder="اسم المستخدم"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="bg-[#0f3d32]/70 border-primary/20 h-12 text-right rounded-2xl focus:ring-primary"
                  autoFocus
                />

                <Input
                  type="password"
                  placeholder="كلمة المرور"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" && authModalMode === "login" && handleAuthSubmit()
                  }
                  className={`bg-[#0f3d32]/70 border-primary/20 h-12 text-right rounded-2xl focus:ring-primary ${
                    authError ? "border-red-500 ring-1 ring-red-500" : ""
                  }`}
                />

                {authModalMode === "register" && (
                  <Input
                    type="password"
                    placeholder="تأكيد كلمة المرور"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAuthSubmit()}
                    className={`bg-[#0f3d32]/70 border-primary/20 h-12 text-right rounded-2xl focus:ring-primary ${
                      authError ? "border-red-500 ring-1 ring-red-500" : ""
                    }`}
                  />
                )}

                {authError && (
                  <p className="text-red-400 text-xs font-medium" style={{ fontFamily: "Cairo" }}>
                    {authError}
                  </p>
                )}

                <div className="flex gap-3 pt-2">
                  <Button
                    onClick={handleAuthSubmit}
                    disabled={submitting}
                    className="flex-1 h-12 rounded-2xl font-bold bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    {submitting
                      ? "جارٍ الحفظ..."
                      : authModalMode === "login"
                        ? "دخول"
                        : "إنشاء الحساب"}
                  </Button>
                  <Button
                    onClick={closeAuthModal}
                    variant="outline"
                    className="flex-1 h-12 rounded-2xl border-primary/25"
                  >
                    إلغاء
                  </Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}