import React, { useEffect, useState } from 'react';
import { Award, Check, Clock, Coins, Gift, Megaphone, X } from 'lucide-react';
import type { Giveaway, OwnerBroadcast } from '../types';
import { useBorders } from '../context/BordersContext';
import { GIFT_BY_ID } from '../data/storeCatalog';
import { resolveBorderVisual } from '../utils/borderStyles';
import { formatNumber } from '../utils/format';
import { formatCountdown, formatWibTimeLabel } from '../utils/wib';
import { GiftVisual } from './GiftVisual';
import { RichCaption } from './RichCaption';

interface HomeOwnerBannersProps {
  broadcasts: OwnerBroadcast[];
  giveaways: Giveaway[];
  isOwner: boolean;
  onClaimGiveaway: (giveawayId: string) => Promise<void>;
  onOpenOwnerPanel?: () => void;
}

export const HomeOwnerBanners: React.FC<HomeOwnerBannersProps> = ({
  broadcasts,
  giveaways,
  isOwner,
  onClaimGiveaway,
  onOpenOwnerPanel,
}) => {
  const { refreshBorders } = useBorders();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [claimErrors, setClaimErrors] = useState<Record<string, string>>({});

  const hasTimedContent = broadcasts.length > 0 || giveaways.length > 0;
  useEffect(() => {
    if (!hasTimedContent) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasTimedContent]);

  const activeBroadcasts = broadcasts.filter((b) => {
    if (dismissedIds[b.id]) return false;
    if (!b.is_active) return false;
    const schedMs = new Date(b.scheduled_at).getTime();
    return Number.isFinite(schedMs) && schedMs <= nowMs;
  });

  const visibleGiveaways = giveaways
    .filter((g) => {
      if (g.status === 'cancelled' || g.status === 'ended') return false;
      const rem = Math.max(0, Number(g.max_winners || 0) - Number(g.claimed_count || 0));
      return rem > 0;
    })
    .sort((a, b) => {
      const rank = (gw: Giveaway) => {
        const startMs = new Date(gw.scheduled_at).getTime();
        if (Number.isFinite(startMs) && nowMs < startMs) return 1;
        return 0; // live first
      };
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      const ta = new Date(a.scheduled_at).getTime() || 0;
      const tb = new Date(b.scheduled_at).getTime() || 0;
      return ra === 1 ? ta - tb : tb - ta;
    });

  if (activeBroadcasts.length === 0 && visibleGiveaways.length === 0) {
    return null;
  }

  return (
    <div className="mx-3 mt-2 flex flex-col gap-1.5">
      {/* Slim Dismissible Broadcast Bars */}
      {activeBroadcasts.map((bc) => (
        <div
          key={bc.id}
          className="px-3.5 py-2.5 rounded-[22px] nz-surface-card flex items-center justify-between gap-2.5"
          style={{
            background: 'color-mix(in srgb, var(--nz-accent) 10%, var(--nz-card))',
            borderColor: 'color-mix(in srgb, var(--nz-accent) 36%, var(--nz-border))',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
              style={{
                background: 'color-mix(in srgb, var(--nz-accent) 16%, var(--nz-elevated))',
                color: 'var(--nz-accent-text)',
              }}
            >
              <Megaphone className="w-3.5 h-3.5" strokeWidth={2} />
            </span>
            <p
              className="text-[12px] leading-snug line-clamp-2 break-words min-w-0"
              style={{ color: 'var(--nz-text)' }}
            >
              <span
                className="font-bold uppercase tracking-wider text-[10px] mr-1.5"
                style={{ color: 'var(--nz-accent-text)' }}
              >
                {bc.title || 'Broadcast'}
              </span>
              <RichCaption
                text={bc.message}
                inline
                parseMentions={false}
                textStyle={{ color: 'var(--nz-text)' }}
              />
            </p>
          </div>

          <button
            type="button"
            onClick={() => setDismissedIds((prev) => ({ ...prev, [bc.id]: true }))}
            className="w-7 h-7 rounded-full nz-card-soft flex items-center justify-center shrink-0 opacity-75 hover:opacity-100 nz-press"
            style={{ color: 'var(--nz-text-muted)' }}
            aria-label="Tutup broadcast"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}

      {/* Slim Bagi-Bagi Coin (BBC), Border & Gift WIB Cards */}
      {visibleGiveaways.map((gw) => {
        const startMs = new Date(gw.scheduled_at).getTime();
        const remaining = Math.max(0, gw.max_winners - gw.claimed_count);
        const isFull = gw.status === 'ended' || remaining === 0;
        const isWaiting = !isFull && Number.isFinite(startMs) && nowMs < startMs;
        const err = claimErrors[gw.id];
        const isBorder = gw.reward_type === 'border' && Boolean(gw.border_id);
        const isGift = gw.reward_type === 'gift' && Boolean(gw.gift_id);
        const borderVisual = isBorder && gw.border ? resolveBorderVisual(gw.border) : null;
        const giftObj = isGift
          ? gw.gift || (gw.gift_id ? GIFT_BY_ID.get(gw.gift_id) || null : null)
          : null;
        const alreadyOwnedBorder = Boolean(isBorder && gw.already_owned && !gw.claimed_by_me);

        return (
          <div
            key={gw.id}
            className="px-3.5 py-2.5 rounded-[22px] nz-surface-card flex flex-col gap-1"
            style={{
              borderColor: !isWaiting && !isFull
                ? 'color-mix(in srgb, var(--nz-accent) 40%, var(--nz-border))'
                : 'var(--nz-border)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {isBorder && borderVisual ? (
                  <div
                    className="w-7 h-7 rounded-full p-[2px] flex items-center justify-center shrink-0"
                    style={{
                      background: borderVisual.conicGradient,
                      boxShadow: borderVisual.ringShadow,
                    }}
                  >
                    <div
                      className="w-full h-full rounded-full flex items-center justify-center"
                      style={{ background: 'var(--nz-elevated)' }}
                    >
                      <Award className="w-3 h-3" style={{ color: borderVisual.primaryColor }} strokeWidth={2} />
                    </div>
                  </div>
                ) : isGift && giftObj ? (
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 p-0.5"
                    style={{ background: 'var(--nz-elevated)' }}
                  >
                    <GiftVisual giftId={giftObj.id} size={22} animate />
                  </div>
                ) : (
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                    style={{ background: 'var(--nz-elevated)' }}
                  >
                    <Gift className="w-3.5 h-3.5 text-[#FACC15]" strokeWidth={2} />
                  </div>
                )}

                <div className="min-w-0 flex-1 leading-tight">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-display text-[12px] font-bold truncate">
                      {isBorder
                        ? `Bagi-Bagi Border: ${gw.border?.name || 'Border'}`
                        : isGift
                          ? `Bagi-Bagi Gift: ${giftObj?.name || 'Gift'}`
                          : `Bagi-Bagi Coin ${formatWibTimeLabel(gw.scheduled_at)}`}
                    </span>
                    {isWaiting ? (
                      <span
                        className="text-[9.5px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-0.5 tabular-nums shrink-0 whitespace-nowrap"
                        style={{ background: 'var(--nz-elevated)', color: '#FACC15' }}
                      >
                        <Clock className="w-2.5 h-2.5" strokeWidth={2} />
                        {formatCountdown(gw.scheduled_at, nowMs)}
                      </span>
                    ) : !isFull ? (
                      <span
                        className="text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase shrink-0 whitespace-nowrap"
                        style={{ background: 'rgba(48,209,88,0.14)', color: '#30D158' }}
                      >
                        LIVE
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1 text-[10.5px] mt-0.5 truncate" style={{ color: 'var(--nz-text-muted)' }}>
                    {isBorder ? (
                      <span className="inline-flex items-center gap-0.5 font-semibold shrink-0" style={{ color: borderVisual?.primaryColor || '#30D158' }}>
                        <Award className="w-2.5 h-2.5" strokeWidth={1.8} />
                        Gratis
                      </span>
                    ) : isGift ? (
                      <span className="inline-flex items-center gap-0.5 font-semibold shrink-0" style={{ color: giftObj?.accent_color || '#F472B6' }}>
                        <Gift className="w-2.5 h-2.5" strokeWidth={1.8} />
                        Gratis
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 text-[#FACC15] font-semibold tabular-nums shrink-0">
                        <Coins className="w-2.5 h-2.5" strokeWidth={1.8} />
                        +{formatNumber(gw.amount_per_user)}
                      </span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums truncate">
                      {isFull
                        ? 'Slot Habis'
                        : `Sisa ${formatNumber(remaining)}/${formatNumber(gw.max_winners)}`}
                    </span>
                  </div>
                </div>
              </div>

              {isOwner ? (
                <button
                  type="button"
                  onClick={onOpenOwnerPanel}
                  className="h-7.5 px-3 rounded-full nz-btn-3d-soft text-[10.5px] font-bold shrink-0 whitespace-nowrap tabular-nums"
                  style={{ color: 'var(--nz-accent-text)' }}
                >
                  {gw.claimed_count}/{gw.max_winners} Klaim
                </button>
              ) : gw.claimed_by_me ? (
                <span className="h-7 px-2.5 rounded-full bg-[#30D158]/15 text-[#30D158] text-[10.5px] font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                  <Check className="w-3 h-3" strokeWidth={2.4} />
                  <span>Diklaim</span>
                </span>
              ) : alreadyOwnedBorder ? (
                <span
                  className="h-7 px-2.5 rounded-full text-[10.5px] font-semibold inline-flex items-center shrink-0 whitespace-nowrap"
                  style={{ background: 'var(--nz-elevated)', color: 'var(--nz-text-muted)' }}
                >
                  Dimiliki
                </span>
              ) : isFull ? (
                <span
                  className="h-7 px-2.5 rounded-full text-[10.5px] font-semibold inline-flex items-center shrink-0 whitespace-nowrap"
                  style={{ background: 'var(--nz-elevated)', color: 'var(--nz-text-muted)' }}
                >
                  Habis
                </span>
              ) : isWaiting ? (
                <span
                  className="h-7 px-2.5 rounded-full text-[10.5px] font-semibold inline-flex items-center shrink-0 tabular-nums whitespace-nowrap"
                  style={{ background: 'var(--nz-elevated)', color: 'var(--nz-text-muted)' }}
                >
                  Tunggu
                </span>
              ) : (
                <button
                  type="button"
                  disabled={claimingId === gw.id}
                  onClick={async () => {
                    setClaimingId(gw.id);
                    setClaimErrors((prev) => {
                      const next = { ...prev };
                      delete next[gw.id];
                      return next;
                    });
                    try {
                      await onClaimGiveaway(gw.id);
                      if (isBorder) {
                        await refreshBorders();
                      }
                    } catch (e: any) {
                      setClaimErrors((prev) => ({
                        ...prev,
                        [gw.id]:
                          e?.message ||
                          (isBorder
                            ? 'Gagal klaim border'
                            : isGift
                              ? 'Gagal klaim gift'
                              : 'Gagal klaim coin'),
                      }));
                    } finally {
                      setClaimingId(null);
                    }
                  }}
                  className="h-7.5 px-3.5 rounded-full nz-btn-3d text-[10.5px] font-extrabold inline-flex items-center gap-1 shrink-0 whitespace-nowrap disabled:opacity-50"
                >
                  <span>
                    {claimingId === gw.id
                      ? '...'
                      : isBorder
                        ? 'Klaim'
                        : isGift
                          ? 'Klaim'
                          : 'Klaim'}
                  </span>
                </button>
              )}
            </div>

            {err && <p className="text-[10.5px] text-[#FF453A] font-medium">{err}</p>}
          </div>
        );
      })}
    </div>
  );
};
