import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { Award, Lock, Play, Search, X } from 'lucide-react';
import type { GameId } from '../games/markingSchemes';
import {
  ACHIEVEMENT_TABS,
  TIER_META,
  getAchievementsForTab,
  type AchievementTab,
  type EvaluatedAchievement,
} from '../lib/achievements';
import { AchievementIcon } from './AchievementIcon';

interface AchievementsVaultModalProps {
  open: boolean;
  initialTab: AchievementTab;
  achievements: EvaluatedAchievement[];
  onClose: () => void;
  onLaunchGame: (gameId: GameId) => void;
}

type StatusFilter = 'all' | 'unlocked' | 'locked';

export function AchievementsVaultModal({
  open,
  initialTab,
  achievements,
  onClose,
  onLaunchGame,
}: AchievementsVaultModalProps) {
  const [activeTab, setActiveTab] = useState<AchievementTab>(initialTab);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setStatusFilter('all');
      setSearchTerm('');
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const tabStats = useMemo(() => {
    const map: Record<AchievementTab, { unlocked: number; total: number }> = {
      all: { unlocked: 0, total: 0 },
      'kelu-adventure': { unlocked: 0, total: 0 },
      'sachins-drive': { unlocked: 0, total: 0 },
      'hanish-trees': { unlocked: 0, total: 0 },
      'atharva-mendhak': { unlocked: 0, total: 0 },
      'rudra-maid': { unlocked: 0, total: 0 },
      'modi-chaiwala': { unlocked: 0, total: 0 },
      'vivek-exercise': { unlocked: 0, total: 0 },
      'tanishq-andhbhakt': { unlocked: 0, total: 0 },
      'spandan-coder': { unlocked: 0, total: 0 },
    };
    for (const a of achievements) {
      map.all.total += 1;
      if (a.unlocked) map.all.unlocked += 1;
      if (a.category !== 'general') {
        map[a.category].total += 1;
        if (a.unlocked) map[a.category].unlocked += 1;
      }
    }
    return map;
  }, [achievements]);

  const tabBadges = useMemo(
    () => getAchievementsForTab(achievements, activeTab),
    [achievements, activeTab],
  );

  const visibleBadges = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return tabBadges.filter((b) => {
      if (statusFilter === 'unlocked' && !b.unlocked) return false;
      if (statusFilter === 'locked' && b.unlocked) return false;
      if (q) {
        return (
          b.title.toLowerCase().includes(q) ||
          b.description.toLowerCase().includes(q) ||
          b.tier.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tabBadges, statusFilter, searchTerm]);

  if (!open || typeof document === 'undefined') return null;

  const activeTabMeta = ACHIEVEMENT_TABS.find((t) => t.id === activeTab) ?? ACHIEVEMENT_TABS[0];
  const currentTabStat = tabStats[activeTab];
  const pct = Math.round((currentTabStat.unlocked / Math.max(1, currentTabStat.total)) * 100);

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-[#050911]/86 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Achievements Vault"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-5xl max-h-[88vh] bg-[#111A29] border border-[#F8FAFC]/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-[#F8FAFC]/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: `${activeTabMeta.accentHex}1F`,
                borderColor: `${activeTabMeta.accentHex}55`,
                color: activeTabMeta.accentHex,
              }}
            >
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#F8FAFC] tracking-tight truncate">
                Achievements Vault
              </h2>
              <p className="text-xs text-[#94A3B8] tabular-nums">
                {currentTabStat.unlocked} / {currentTabStat.total} unlocked in{' '}
                <span className="text-[#F8FAFC] font-semibold">{activeTabMeta.label}</span> ({pct}%)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close achievements vault"
            className="expedition-btn-brass h-9 w-9 rounded-xl bg-[#0B111C] border border-[#F8FAFC]/12 flex items-center justify-center text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs & Filters */}
        <div className="px-5 py-3.5 sm:px-6 border-b border-[#F8FAFC]/10 bg-[#0B111C]/55 space-y-3 shrink-0">
          <div className="flex items-center gap-1.5 p-1 bg-[#0B111C] border border-[#F8FAFC]/10 rounded-xl overflow-x-auto">
            {ACHIEVEMENT_TABS.map((tab) => {
              const active = activeTab === tab.id;
              const stat = tabStats[tab.id];
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`expedition-tab relative py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                    active ? 'text-[#0B111C] font-bold' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="vault-achievement-tab-pill"
                      transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                      style={{ backgroundColor: tab.accentHex }}
                      className="absolute inset-0 rounded-lg"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                  <span
                    className={`relative z-10 font-mono text-[10px] tabular-nums ${
                      active ? 'text-[#0B111C]/80' : 'text-[#64748B]'
                    }`}
                  >
                    {stat.unlocked}/{stat.total}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-1 p-1 bg-[#0B111C] border border-[#F8FAFC]/10 rounded-xl self-start">
              {(['all', 'unlocked', 'locked'] as StatusFilter[]).map((mode) => {
                const active = statusFilter === mode;
                const label =
                  mode === 'all'
                    ? `All (${tabBadges.length})`
                    : mode === 'unlocked'
                      ? `Unlocked (${currentTabStat.unlocked})`
                      : `Locked (${currentTabStat.total - currentTabStat.unlocked})`;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setStatusFilter(mode)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#1B273B] text-[#F8FAFC]'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="relative sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search badges or tiers..."
                aria-label="Search badges"
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#0B111C] border border-[#F8FAFC]/10 text-xs text-[#F8FAFC] placeholder-[#94A3B8]/70 focus:outline-none focus:border-[#F5B73B]"
              />
            </div>
          </div>

          {/* Progress Bar */}
          <div className="h-1.5 rounded-full bg-[#0B111C] overflow-hidden border border-[#F8FAFC]/8">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 20 }}
              style={{ backgroundColor: activeTabMeta.accentHex }}
              className="h-full rounded-full"
            />
          </div>
        </div>

        {/* Badge Grid */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {visibleBadges.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <div className="text-sm font-semibold text-[#F8FAFC]">No badges match this filter</div>
              <p className="text-xs text-[#94A3B8]">
                Try switching status filters or clearing your search query.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {visibleBadges.map((badge) => {
                const tierInfo = TIER_META[badge.tier];
                return (
                  <div
                    key={badge.id}
                    style={{
                      borderColor: badge.unlocked
                        ? tierInfo.ringHex
                        : 'rgba(248, 250, 252, 0.09)',
                    }}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                      badge.unlocked
                        ? 'bg-[#162235]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                        : 'bg-[#0B111C]/75'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: badge.unlocked
                            ? `${badge.accentHex}20`
                            : 'rgba(148, 163, 184, 0.08)',
                          borderColor: badge.unlocked
                            ? `${badge.accentHex}55`
                            : 'rgba(248, 250, 252, 0.08)',
                          color: badge.unlocked ? badge.accentHex : '#64748B',
                        }}
                      >
                        {badge.unlocked ? (
                          <AchievementIcon icon={badge.icon} className="w-5 h-5" />
                        ) : (
                          <Lock className="w-4 h-4" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3
                            className={`text-xs font-bold truncate ${
                              badge.unlocked ? 'text-[#F8FAFC]' : 'text-[#CBD5E1]'
                            }`}
                          >
                            {badge.title}
                          </h3>
                          <span
                            style={{ color: tierInfo.colorHex }}
                            className="text-[10px] font-bold uppercase tracking-wider shrink-0"
                          >
                            {tierInfo.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8] leading-snug">
                          {badge.description}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                        <span
                          className={
                            badge.unlocked ? 'text-[#34D399] font-bold' : 'text-[#F5B73B]'
                          }
                        >
                          {badge.unlocked ? 'UNLOCKED' : badge.progressLabel}
                        </span>
                        {badge.unlocked && badge.progressLabel !== 'Unlocked' ? (
                          <span className="text-[#94A3B8] truncate">{badge.progressLabel}</span>
                        ) : !badge.unlocked && badge.relatedGame ? (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onLaunchGame(badge.relatedGame!);
                            }}
                            className="inline-flex items-center gap-1 text-[#F5B73B] hover:text-[#FDE047] font-sans font-semibold cursor-pointer"
                          >
                            <Play className="w-2.5 h-2.5 fill-current" />
                            <span>Play</span>
                          </button>
                        ) : (
                          <span className="text-[#64748B]">{badge.progressPct}%</span>
                        )}
                      </div>
                      <div className="h-1.5 rounded-full bg-[#070B12] overflow-hidden">
                        <div
                          style={{
                            width: `${badge.progressPct}%`,
                            backgroundColor: badge.unlocked ? '#34D399' : badge.accentHex,
                          }}
                          className="h-full rounded-full transition-all duration-300"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}
