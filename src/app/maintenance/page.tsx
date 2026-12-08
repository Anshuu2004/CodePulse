"use client";

import { motion } from "motion/react";
import { Wrench, Clock, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

function calculateTimeLeft(targetTime: number) {
  const difference = targetTime - Date.now();
  if (difference <= 0) {
    return { hours: 0, minutes: 0, seconds: 0 };
  }
  const hours = Math.floor(difference / (1000 * 60 * 60));
  const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((difference % (1000 * 60)) / 1000);
  return { hours, minutes, seconds };
}

export default function MaintenancePage() {
  const [targetTime] = useState(() => Date.now() + (2 * 60 + 30) * 60 * 1000);
  const [timeLeft, setTimeLeft] = useState(() => calculateTimeLeft(targetTime));

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft(targetTime));
    }, 1000);

    return () => clearInterval(timer);
  }, [targetTime]);

  const pad = (n: number) => n.toString().padStart(2, "0");

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0">
        <div className="absolute top-1/3 left-1/3 w-[500px] h-[500px] bg-amber-500/8 rounded-full blur-[160px]" />
        <div className="absolute bottom-1/3 right-1/3 w-[400px] h-[400px] bg-purple-500/8 rounded-full blur-[128px]" />
      </div>

      <div className="relative z-10 text-center px-4 max-w-lg mx-auto">
        {/* Animated icon */}
        <motion.div
          initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 200, damping: 15 }}
          className="mb-8 inline-flex"
        >
          <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/20 flex items-center justify-center">
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            >
              <Wrench className="w-12 h-12 text-amber-400" />
            </motion.div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <h1 className="text-3xl md:text-4xl font-bold mb-3">
            Under Maintenance
          </h1>
          <p className="text-muted-foreground text-lg mb-8">
            We&apos;re performing scheduled maintenance to improve your experience.
            We&apos;ll be back shortly.
          </p>
        </motion.div>

        {/* Countdown */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="flex items-center justify-center gap-3 mb-8"
          role="timer"
          aria-live="polite"
          aria-label={`Maintenance countdown: ${timeLeft.hours} hours, ${timeLeft.minutes} minutes, ${timeLeft.seconds} seconds remaining`}
        >
          {[
            { value: pad(timeLeft.hours), label: "Hours" },
            { value: pad(timeLeft.minutes), label: "Minutes" },
            { value: pad(timeLeft.seconds), label: "Seconds" },
          ].map((item, i) => (
            <div key={i} className="flex flex-col items-center">
              <div className="glass-card rounded-2xl w-20 h-20 flex items-center justify-center mb-2">
                <span className="text-3xl font-bold font-mono gradient-text">
                  <time dateTime={`PT${item.value}${item.label[0]}`}>{item.value}</time>
                </span>
              </div>
              <span className="text-xs text-muted-foreground">{item.label}</span>
            </div>
          ))}
        </motion.div>

        {/* Status updates */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          aria-label="Maintenance status updates"
          className="glass-card rounded-2xl p-4 mb-6 text-left"
        >
          <div className="flex items-center gap-2 mb-3">
            <Clock className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <h2 className="text-sm font-medium">Status Updates</h2>
          </div>
          <div className="space-y-2 text-sm" role="list">
            <div className="flex items-center gap-2" role="listitem">
              <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
              <span className="text-muted-foreground">Database migration completed</span>
            </div>
            <div className="flex items-center gap-2" role="listitem">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" aria-hidden="true" />
              <span className="text-muted-foreground">Updating API endpoints...</span>
            </div>
            <div className="flex items-center gap-2" role="listitem">
              <span className="w-2 h-2 rounded-full bg-white/20" aria-hidden="true" />
              <span className="text-muted-foreground">Cache invalidation pending</span>
            </div>
          </div>
        </motion.section>

        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          onClick={() => window.location.reload()}
          aria-label="Refresh maintenance status page"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/5 border border-white/10 text-sm font-medium hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500/50"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          Refresh Page
        </motion.button>
      </div>
    </div>
  );
}
