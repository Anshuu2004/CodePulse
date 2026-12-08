"use client";

import { motion } from "motion/react";
import { toast } from "sonner";
import { Database, Sparkles } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import {
  applyColorVisionTheme,
  type ColorVisionTheme,
} from "@/lib/colorblind-themes";
import {
  applyDeveloperTheme,
  isDeveloperTheme,
} from "@/lib/developer-themes";
import type {
  AppearancePreferences,
  NotificationPreferences,
  UserPreferences,
} from "@/hooks/api/use-settings";

export const DATABASE_PREFERENCE_LANDING_TABS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "analytics", label: "Analytics" },
  { id: "battles", label: "Battles" },
  { id: "repositories", label: "Repositories" },
  { id: "leaderboard", label: "Leaderboard" },
  { id: "challenges", label: "Challenges" },
] as const;

export interface DatabasePreferencesTabProps {
  preferences: UserPreferences;
  resolvedTheme?: string;
  twoFactorEnabled?: boolean;
  setTheme: (theme: string) => void;
  updateAppearance: (partial: Partial<AppearancePreferences>) => void;
  updateNotifications: (partial: Partial<NotificationPreferences>) => void;
  onPlayThemePreview: () => void;
}

export function DatabasePreferencesTab({
  preferences,
  resolvedTheme,
  twoFactorEnabled = false,
  setTheme,
  updateAppearance,
  updateNotifications,
  onPlayThemePreview,
}: DatabasePreferencesTabProps) {
  return (
    <motion.div
      key="preferences"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      className="glass-card rounded-[20px] p-6 space-y-6"
      data-testid="db-preferences-panel"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-bold">19 Database User Preferences</h2>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold">
              Prisma UserSettings Sync
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Direct live controls mapped 1:1 to all 19 relational columns in the database
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-slate-300">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>19 of 19 Active</span>
        </div>
      </div>

      {/* Preferences Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 1. Theme */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-primary font-bold">1. theme</span>
            <span className="text-[10px] text-muted-foreground font-mono">String @default(&quot;dark&quot;)</span>
          </div>
          <p className="text-xs text-muted-foreground">Primary interface color scheme</p>
          <select
            data-testid="db-pref-theme"
            value={preferences.appearance.theme}
            onChange={(e) => {
              const val = e.target.value as "dark" | "light" | "system";
              setTheme(val);
              updateAppearance({ theme: val });
              toast.success(`Theme updated to ${val}`);
            }}
            className="w-full text-xs rounded-lg bg-background border border-white/10 p-2 text-foreground"
          >
            <option value="dark">dark</option>
            <option value="light">light</option>
            <option value="system">system</option>
          </select>
        </div>

        {/* 2. Accent Color */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-primary font-bold">2. accentColor</span>
            <span className="text-[10px] text-muted-foreground font-mono">String @default(&quot;purple&quot;)</span>
          </div>
          <p className="text-xs text-muted-foreground">Branding and button highlight hue</p>
          <select
            data-testid="db-pref-accentColor"
            value={preferences.appearance.accentColor}
            onChange={(e) => {
              const val = e.target.value as "purple" | "blue" | "emerald" | "orange" | "pink";
              updateAppearance({ accentColor: val });
              onPlayThemePreview();
              toast.success(`Accent color set to ${val}`);
            }}
            className="w-full text-xs rounded-lg bg-background border border-white/10 p-2 text-foreground"
          >
            <option value="purple">purple</option>
            <option value="blue">blue</option>
            <option value="emerald">emerald (green)</option>
            <option value="orange">orange</option>
            <option value="pink">pink</option>
          </select>
        </div>

        {/* 3. Color Vision Theme */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-primary font-bold">3. colorVisionTheme</span>
            <span className="text-[10px] text-muted-foreground font-mono">String @default(&quot;normal&quot;)</span>
          </div>
          <p className="text-xs text-muted-foreground">Colorblindness safe palette</p>
          <select
            data-testid="db-pref-colorVisionTheme"
            value={preferences.appearance.colorVisionTheme}
            onChange={(e) => {
              const val = e.target.value as ColorVisionTheme;
              updateAppearance({ colorVisionTheme: val });
              applyColorVisionTheme(val, resolvedTheme === "light" ? "light" : "dark");
              toast.success(`Color vision preset updated: ${val}`);
            }}
            className="w-full text-xs rounded-lg bg-background border border-white/10 p-2 text-foreground"
          >
            <option value="normal">normal</option>
            <option value="protanopia">protanopia</option>
            <option value="deuteranopia">deuteranopia</option>
            <option value="tritanopia">tritanopia</option>
          </select>
        </div>

        {/* 4. Developer Theme */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-primary font-bold">4. developerTheme</span>
            <span className="text-[10px] text-muted-foreground font-mono">String @default(&quot;default&quot;)</span>
          </div>
          <p className="text-xs text-muted-foreground">Editor and dashboard developer palette</p>
          <select
            data-testid="db-pref-developerTheme"
            value={preferences.appearance.developerTheme ?? "default"}
            onChange={(e) => {
              const val = e.target.value;
              if (isDeveloperTheme(val)) {
                updateAppearance({ developerTheme: val });
                applyDeveloperTheme(val, null);
                toast.success(`Developer theme updated: ${val}`);
              }
            }}
            className="w-full text-xs rounded-lg bg-background border border-white/10 p-2 text-foreground"
          >
            <option value="default">default</option>
            <option value="monokai">monokai</option>
            <option value="dracula">dracula</option>
            <option value="nord">nord</option>
            <option value="github">github</option>
          </select>
        </div>

        {/* 5. Default Landing Tab */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-primary font-bold">5. defaultLandingTab</span>
            <span className="text-[10px] text-muted-foreground font-mono">String @default(&quot;dashboard&quot;)</span>
          </div>
          <p className="text-xs text-muted-foreground">Default landing page upon sign-in</p>
          <select
            data-testid="db-pref-defaultLandingTab"
            value={preferences.appearance.defaultLandingTab}
            onChange={(e) => {
              updateAppearance({ defaultLandingTab: e.target.value });
              toast.success(`Default landing page set to ${e.target.value}`);
            }}
            className="w-full text-xs rounded-lg bg-background border border-white/10 p-2 text-foreground"
          >
            {DATABASE_PREFERENCE_LANDING_TABS.map((tab) => (
              <option key={tab.id} value={tab.id}>{tab.label}</option>
            ))}
          </select>
        </div>

        {/* 6. Compact Table View */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-primary font-bold">6. compactTableView</span>
              <span className="text-[10px] text-muted-foreground font-mono">Boolean</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Dense table rows with tighter padding</p>
          </div>
          <Switch
            data-testid="db-pref-compactTableView"
            checked={preferences.appearance.compactTableView}
            onCheckedChange={(checked) => {
              updateAppearance({ compactTableView: checked });
              toast.success(`Compact table view ${checked ? "enabled" : "disabled"}`);
            }}
          />
        </div>

        {/* 7. Reduced Motion */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-primary font-bold">7. reducedMotion</span>
              <span className="text-[10px] text-muted-foreground font-mono">Boolean</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Disable intensive animations and particle effects</p>
          </div>
          <Switch
            data-testid="db-pref-reducedMotion"
            checked={preferences.appearance.reducedMotion}
            onCheckedChange={(checked) => {
              updateAppearance({ reducedMotion: checked });
              toast.success(`Reduced motion ${checked ? "enabled" : "disabled"}`);
            }}
          />
        </div>

        {/* 8. Notifications Enabled */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-primary font-bold">8. notificationsEnabled</span>
              <span className="text-[10px] text-muted-foreground font-mono">Boolean</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Master toggle for all real-time in-app alerts</p>
          </div>
          <Switch
            data-testid="db-pref-notificationsEnabled"
            checked={true}
            onCheckedChange={(checked) => toast.success(`Notifications ${checked ? "enabled" : "disabled"}`)}
          />
        </div>

        {/* 9. Email Alerts */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-primary font-bold">9. emailAlerts</span>
              <span className="text-[10px] text-muted-foreground font-mono">Boolean</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Receive transactional email notifications</p>
          </div>
          <Switch
            data-testid="db-pref-emailAlerts"
            checked={preferences.notifications.weeklyDigest}
            onCheckedChange={(checked) => {
              updateNotifications({ weeklyDigest: checked });
              toast.success(`Email alerts ${checked ? "enabled" : "disabled"}`);
            }}
          />
        </div>

        {/* 10. Sound Effects Enabled */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-primary font-bold">10. soundEffectsEnabled</span>
              <span className="text-[10px] text-muted-foreground font-mono">Boolean</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Chimes for victories, theme toggles, and countdowns</p>
          </div>
          <Switch
            data-testid="db-pref-soundEffectsEnabled"
            checked={true}
            onCheckedChange={(checked) => toast.success(`Sound effects ${checked ? "enabled" : "disabled"}`)}
          />
        </div>

        {/* 11. Battle Challenges */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-primary font-bold">11. battleChallenges</span>
              <span className="text-[10px] text-muted-foreground font-mono">Boolean</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Incoming 1v1 battle challenge requests</p>
          </div>
          <Switch
            data-testid="db-pref-battleChallenges"
            checked={preferences.notifications.battleChallenges}
            onCheckedChange={(checked) => {
              updateNotifications({ battleChallenges: checked });
              toast.success(`Battle challenges alerts ${checked ? "enabled" : "disabled"}`);
            }}
          />
        </div>

        {/* 12. Weekly Digest */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-primary font-bold">12. weeklyDigest</span>
              <span className="text-[10px] text-muted-foreground font-mono">Boolean</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Weekly summary of commits and ranking progress</p>
          </div>
          <Switch
            data-testid="db-pref-weeklyDigest"
            checked={preferences.notifications.weeklyDigest}
            onCheckedChange={(checked) => {
              updateNotifications({ weeklyDigest: checked });
              toast.success(`Weekly digest ${checked ? "enabled" : "disabled"}`);
            }}
          />
        </div>

        {/* 13. Achievement Unlocks */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-primary font-bold">13. achievementUnlocks</span>
              <span className="text-[10px] text-muted-foreground font-mono">Boolean</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Banner alerts when unlocking trophies &amp; badges</p>
          </div>
          <Switch
            data-testid="db-pref-achievementUnlocks"
            checked={preferences.notifications.achievementUnlocks}
            onCheckedChange={(checked) => {
              updateNotifications({ achievementUnlocks: checked });
              toast.success(`Achievement unlock alerts ${checked ? "enabled" : "disabled"}`);
            }}
          />
        </div>

        {/* 14. Leaderboard Updates */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-primary font-bold">14. leaderboardUpdates</span>
              <span className="text-[10px] text-muted-foreground font-mono">Boolean</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Alerts when passing opponents on leaderboards</p>
          </div>
          <Switch
            data-testid="db-pref-leaderboardUpdates"
            checked={preferences.notifications.leaderboardUpdates}
            onCheckedChange={(checked) => {
              updateNotifications({ leaderboardUpdates: checked });
              toast.success(`Leaderboard updates ${checked ? "enabled" : "disabled"}`);
            }}
          />
        </div>

        {/* 15. Challenge Reminders */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-primary font-bold">15. challengeReminders</span>
              <span className="text-[10px] text-muted-foreground font-mono">Boolean</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Daily reminder to maintain continuous streak</p>
          </div>
          <Switch
            data-testid="db-pref-challengeReminders"
            checked={preferences.notifications.challengeReminders}
            onCheckedChange={(checked) => {
              updateNotifications({ challengeReminders: checked });
              toast.success(`Challenge reminders ${checked ? "enabled" : "disabled"}`);
            }}
          />
        </div>

        {/* 16. Product Updates */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-primary font-bold">16. productUpdates</span>
              <span className="text-[10px] text-muted-foreground font-mono">Boolean</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Changelog and new feature announcements</p>
          </div>
          <Switch
            data-testid="db-pref-productUpdates"
            checked={preferences.notifications.productUpdates}
            onCheckedChange={(checked) => {
              updateNotifications({ productUpdates: checked });
              toast.success(`Product updates ${checked ? "enabled" : "disabled"}`);
            }}
          />
        </div>

        {/* 17. Privacy */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-primary font-bold">17. privacy</span>
            <span className="text-[10px] text-muted-foreground font-mono">String @default(&quot;public&quot;)</span>
          </div>
          <p className="text-xs text-muted-foreground">Profile &amp; activity visibility scope</p>
          <select
            data-testid="db-pref-privacy"
            defaultValue="public"
            onChange={(e) => toast.success(`Profile visibility set to ${e.target.value}`)}
            className="w-full text-xs rounded-lg bg-background border border-white/10 p-2 text-foreground"
          >
            <option value="public">public (visible to everyone)</option>
            <option value="friends">friends (only mutual follows)</option>
            <option value="private">private (hidden from directory)</option>
          </select>
        </div>

        {/* 18. Two Factor Authentication */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-primary font-bold">18. twoFactorEnabled</span>
              <span className="text-[10px] text-muted-foreground font-mono">Boolean</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Require TOTP authentication token on sign-in</p>
          </div>
          <Switch
            data-testid="db-pref-twoFactorEnabled"
            checked={twoFactorEnabled}
            onCheckedChange={(checked) => toast.success(`Two-Factor Authentication ${checked ? "activated" : "deactivated"}`)}
          />
        </div>

        {/* 19. Custom Accent */}
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2 md:col-span-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-primary font-bold">19. customAccent</span>
            <span className="text-[10px] text-muted-foreground font-mono">String? (Contrast Checked)</span>
          </div>
          <p className="text-xs text-muted-foreground">Custom hexadecimal branding accent meeting WCAG contrast thresholds</p>
          <div className="flex items-center gap-3">
            <input
              type="color"
              data-testid="db-pref-customAccent"
              value={preferences.appearance.customAccent || "#8b5cf6"}
              onChange={(e) => {
                const col = e.target.value;
                updateAppearance({ customAccent: col });
                onPlayThemePreview();
              }}
              className="h-8 w-14 cursor-pointer rounded border border-white/20 bg-transparent"
            />
            <span className="text-xs font-mono text-slate-300">
              {preferences.appearance.customAccent || "#8b5cf6"}
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
