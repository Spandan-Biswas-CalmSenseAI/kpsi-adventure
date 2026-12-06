import React, { useEffect, useState } from 'react';
import { ShieldCheck, ShieldAlert, AlertCircle, Lock, Trash2, X, CheckCircle2 } from 'lucide-react';
import {
  deletePlayerProfile,
  savePlayerIdentity,
  type PlayerProfile,
} from '../lib/leaderboardService';
import {
  FREE_ICON_OPTIONS,
  isIconUnlocked,
  mapIconToFirestoreEmblem,
  SHOP_ITEMS,
  type PlayerShopState,
  type ProfileIconId,
} from '../lib/shopCatalog';
import { DISPLAY_NAME_MAX_LENGTH, sanitizeAndCensorName } from '../lib/nameFilter';
import { EmblemIcon } from './EmblemIcon';

interface CallsignModalProps {
  open: boolean;
  player: PlayerProfile | null;
  shopState?: PlayerShopState | null;
  requireEntry?: boolean;
  initialConfirmDelete?: boolean;
  onClose: () => void;
  onSaved: (profile: PlayerProfile, chosenIcon: ProfileIconId) => void;
  onDeleted?: () => void;
}

export function CallsignModal({
  open,
  player,
  shopState = null,
  requireEntry = false,
  initialConfirmDelete = false,
  onClose,
  onSaved,
  onDeleted,
}: CallsignModalProps) {
  const initialIcon: ProfileIconId = shopState?.equipped.avatarIcon || player?.emblem || 'compass';
  const [nameInput, setNameInput] = useState(player?.displayName || '');
  const [selectedIcon, setSelectedIcon] = useState<ProfileIconId>(initialIcon);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setNameInput(player?.displayName || '');
      setSelectedIcon(shopState?.equipped.avatarIcon || player?.emblem || 'compass');
      setConfirmingDelete(Boolean(player && initialConfirmDelete));
      setDeleting(false);
      setErrorMsg(null);
    }
  }, [open, player, shopState, initialConfirmDelete]);

  if (!open) return null;

  const preview = nameInput.trim().length > 0 ? sanitizeAndCensorName(nameInput) : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const check = sanitizeAndCensorName(nameInput);
    if (!check.valid) {
      setErrorMsg(check.blockedReason || 'Please enter a valid player name.');
      return;
    }

    setSaving(true);
    try {
      const safeEmblem = mapIconToFirestoreEmblem(selectedIcon);
      const { profile } = await savePlayerIdentity(nameInput, safeEmblem, selectedIcon);
      onSaved(profile, selectedIcon);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save player profile right now.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProfile = async () => {
    if (!player) return;
    setErrorMsg(null);
    setDeleting(true);
    try {
      await deletePlayerProfile(player.playerId);
      onDeleted?.();
      setConfirmingDelete(false);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete account right now.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050914]/84 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="callsign-modal-title"
    >
      <div className="w-full max-w-md bg-[#121D33] border border-[#F8FAFC]/15 rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5 my-auto">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="callsign-modal-title"
              className="font-display text-2xl font-extrabold text-[#F8FAFC] tracking-tight"
            >
              {player ? 'Your Player Account' : 'Create Player Name'}
            </h2>
            <p className="text-sm text-[#CBD5E1]">
              Your name, icon, scores, and badges save automatically every time you play.
            </p>
          </div>
          {!requireEntry && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="arcade-btn-secondary p-2 text-[#94A3B8] hover:text-[#F8FAFC] border border-transparent rounded-xl cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="kpsi-player-name" className="block text-sm font-semibold text-[#F8FAFC]">
                Player Name
              </label>
              <span className="text-[11px] font-semibold text-[#38BDF8]">
                Roblox-Grade Chat Security
              </span>
            </div>

            <input
              id="kpsi-player-name"
              type="text"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                setErrorMsg(null);
              }}
              maxLength={DISPLAY_NAME_MAX_LENGTH}
              placeholder="e.g. KeluRunner, SachinPro"
              autoFocus
              autoComplete="nickname"
              className="w-full px-4 py-3 rounded-xl bg-[#0B1220] border border-[#F8FAFC]/16 text-[#F8FAFC] placeholder-[#94A3B8]/65 text-sm focus:outline-none focus:border-[#38BDF8] transition-colors"
            />

            {/* Live Name Security Feedback */}
            {preview && !preview.valid && (
              <div className="flex items-start gap-2 text-xs text-[#FCA5A5] bg-[#EF4444]/12 border border-[#EF4444]/35 rounded-xl p-3">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#F87171]" />
                <div className="space-y-1">
                  <div>{preview.blockedReason}</div>
                  {preview.wasCensored && preview.sanitized && (
                    <div className="text-[11px] text-[#CBD5E1]">
                      Filtered preview: <span className="font-mono font-bold text-[#F87171]">{preview.sanitized}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {preview && preview.valid && preview.wasCensored && (
              <div className="flex items-start gap-2 text-xs text-[#FDE047] bg-[#FACC15]/12 border border-[#FACC15]/35 rounded-xl p-3">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#FACC15]" />
                <span>
                  Auto-censored by Name Security: appears as{' '}
                  <strong className="font-mono text-[#FFFFFF]">{preview.sanitized}</strong>
                </span>
              </div>
            )}

            {preview && preview.valid && !preview.wasCensored && (
              <div className="flex items-center gap-1.5 text-xs text-[#34D399]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Clean player name — ready to save!</span>
              </div>
            )}

            {!preview && (
              <p className="text-xs text-[#94A3B8]">
                2–20 letters, numbers, spaces, hyphens, or underscores. Profanity, bypass spellings, links, and personal info are automatically blocked.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="block text-sm font-semibold text-[#F8FAFC]">Player Profile Icon</span>
              <span className="text-[11px] text-[#94A3B8]">More icons in Kuhh Shop</span>
            </div>
            <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-0.5">
              {FREE_ICON_OPTIONS.map((opt) => {
                const active = selectedIcon === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedIcon(opt.id)}
                    className={`arcade-btn-secondary flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      active
                        ? 'bg-[#38BDF8]/18 border-[#38BDF8] text-[#FFFFFF]'
                        : 'bg-[#0B1220] border-[#F8FAFC]/12 text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <EmblemIcon emblem={opt.id} className="w-4 h-4 shrink-0" />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}

              {SHOP_ITEMS.filter((i) => i.category === 'avatarIcon' && i.iconId).map((item) => {
                const iconId = item.iconId!;
                const unlocked = shopState ? isIconUnlocked(iconId, shopState) : false;
                const active = selectedIcon === iconId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => unlocked && setSelectedIcon(iconId)}
                    title={unlocked ? item.name : `Buy in Kuhh Shop (${item.price.toLocaleString()} ${item.currency.toUpperCase()})`}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-semibold border ${
                      active
                        ? 'bg-[#38BDF8]/18 border-[#38BDF8] text-[#FFFFFF] cursor-pointer'
                        : unlocked
                          ? 'arcade-btn-secondary bg-[#0B1220] border-[#FACC15]/35 text-[#FDE047] hover:text-[#FFFFFF] cursor-pointer'
                          : 'bg-[#080E1C]/60 border-[#F8FAFC]/8 text-[#64748B] cursor-not-allowed opacity-65'
                    }`}
                  >
                    <EmblemIcon emblem={iconId} className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.name.split(' ').pop()}</span>
                    {!unlocked && <Lock className="w-3 h-3 shrink-0 text-[#94A3B8]" />}
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 text-xs text-[#FCA5A5] bg-[#EF4444]/12 border border-[#EF4444]/30 rounded-xl p-3">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#F87171]" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            {!requireEntry && (
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2 text-sm font-semibold text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                {player ? 'Cancel' : 'Skip for Now'}
              </button>
            )}
            <button
              type="submit"
              disabled={saving || deleting || !preview?.valid}
              className="arcade-btn-primary px-5 py-2.5 rounded-xl bg-[#38BDF8] text-[#08101E] font-extrabold text-sm hover:bg-[#7DD3FC] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving ? 'Saving...' : player ? 'Save Account' : 'Save & Start Playing'}
            </button>
          </div>
        </form>

        {/* Dedicated Delete Account Section */}
        {player && (
          <div className="pt-4 border-t border-[#F8FAFC]/12 space-y-2.5">
            <div className="text-xs font-bold text-[#F87171] uppercase tracking-wider">
              Delete Account
            </div>
            {!confirmingDelete ? (
              <div className="flex items-center justify-between gap-3 bg-[#0B1220]/90 border border-[#EF4444]/25 rounded-xl p-3">
                <span className="text-xs text-[#CBD5E1]">
                  Delete <strong className="text-[#F8FAFC]">{player.displayName}</strong> from the leaderboard &amp; reset this device.
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EF4444]/16 border border-[#EF4444]/40 text-xs font-bold text-[#FCA5A5] hover:bg-[#EF4444] hover:text-[#08101E] transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Account</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3 bg-[#EF4444]/14 border border-[#EF4444]/45 rounded-xl p-3.5">
                <p className="text-xs text-[#FEE2E2] leading-relaxed">
                  Are you sure you want to permanently delete <strong>{player.displayName}</strong>? This removes your leaderboard profile, saved badges, and local progress.
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(false)}
                    disabled={deleting}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#CBD5E1] hover:text-[#FFFFFF] cursor-pointer"
                  >
                    Keep Account
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteProfile}
                    disabled={deleting}
                    className="px-3.5 py-1.5 rounded-lg bg-[#EF4444] text-[#FFFFFF] font-bold text-xs hover:bg-[#DC2626] disabled:opacity-50 cursor-pointer"
                  >
                    {deleting ? 'Deleting...' : 'Yes, Delete Permanently'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
