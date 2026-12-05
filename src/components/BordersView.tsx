import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Archive, ArrowLeft, Check, Coins, Crown, Eye, Lock, Trash2, X } from 'lucide-react';
import type { BorderItem, OwnerCatalogBorderItem, Player } from '../types';
import { api } from '../services/api';
import { useBorders } from '../context/BordersContext';
import { resolveBorderVisual } from '../utils/borderStyles';
import { formatNumber } from '../utils/format';
import { Avatar } from './Avatar';
import { BorderEffectStage } from './BorderEffectStage';
import { CoinDisplay } from './PlayerBadges';

type VisibilityListener = (visible: boolean) => void;
const observerListeners = new WeakMap<Element, VisibilityListener>();
let sharedCardObserver: IntersectionObserver | null = null;

function getSharedCardObserver(): IntersectionObserver | null {
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
    return null;
  }
  if (!sharedCardObserver) {
    sharedCardObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const cb = observerListeners.get(entry.target);
          if (cb) {
            cb(entry.isIntersecting);
          }
        }
      },
      { rootMargin: '180px 0px', threshold: 0.01 }
    );
  }
  return sharedCardObserver;
}

interface BordersViewProps {
  currentUser: Player;
  onBack?: () => void;
  onPlayerUpdated: (updated: Player) => void;
  embedded?: boolean;
}

const CATEGORIES = [
  'Semua',
  'Elegant',
  'Aesthetic',
  'Lucu',
  'Couple Cowo',
  'Couple Cewe',
  'Kpopers',
  'Gamers',
  'Musik',
  'Toko 3D',
  'Nonton',
  'Prestasi',
  'Hari Besar',
  'Olahraga',
  'Game',
  'Superhero',
  'OWNER',
] as const;

const TAP_BURST_VECTORS = [
  { tx: '-30px', ty: '-26px' },
  { tx: '0px', ty: '-36px' },
  { tx: '30px', ty: '-26px' },
  { tx: '36px', ty: '0px' },
  { tx: '30px', ty: '26px' },
  { tx: '0px', ty: '36px' },
  { tx: '-30px', ty: '26px' },
  { tx: '-36px', ty: '0px' },
];

interface BorderCard3DProps {
  border: BorderItem;
  index: number;
  activeTab: 'koleksi' | 'toko';
  currentUser: Player;
  owned: boolean;
  equipped: boolean;
  isBusy: boolean;
  onEquip: (b: BorderItem) => void;
  onBuy: (b: BorderItem) => void;
  onInspectOwner?: (b: BorderItem) => void;
}

const BorderCard3D: React.FC<BorderCard3DProps> = React.memo(({
  border,
  index,
  activeTab,
  currentUser,
  owned,
  equipped,
  isBusy,
  onEquip,
  onBuy,
  onInspectOwner,
}) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [isInView, setIsInView] = useState(() => index < 6);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; active: boolean }>({
    rx: 0,
    ry: 0,
    active: false,
  });
  const [tapBurstKey, setTapBurstKey] = useState(0);
  const [isBouncing, setIsBouncing] = useState(false);

  const visual = useMemo(() => resolveBorderVisual(border), [border]);
  const isOwnerBorder = visual.isOwnerBadge;

  useEffect(() => {
    const el = outerRef.current;
    const observer = getSharedCardObserver();
    if (!el || !observer) {
      setIsInView(true);
      return;
    }
    observerListeners.set(el, setIsInView);
    observer.observe(el);
    return () => {
      observer.unobserve(el);
      observerListeners.delete(el);
    };
  }, []);

  const updateTiltFromClientPoint = (clientX: number, clientY: number) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const normX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const normY = ((clientY - rect.top) / rect.height) * 2 - 1;
    const clampedX = Math.max(-1, Math.min(1, normX));
    const clampedY = Math.max(-1, Math.min(1, normY));
    setTilt({
      rx: Number((-clampedY * 8).toFixed(2)),
      ry: Number((clampedX * 8).toFixed(2)),
      active: true,
    });
  };

  const resetTilt = () => {
    setTilt((prev) => (prev.active ? { rx: 0, ry: 0, active: false } : prev));
  };

  const triggerTapFeedback = () => {
    setTapBurstKey((prev) => prev + 1);
    setIsBouncing(true);
    setTimeout(() => setIsBouncing(false), 220);
  };

  const scaleVal = isBouncing ? 1.04 : tilt.active ? 1.02 : 1;
  const paused = !isInView;

  return (
    <div
      ref={outerRef}
      className={`nz-border-card nz-card-enter ${paused ? 'nz-paused' : ''}`}
      style={{
        perspective: tilt.active ? '1000px' : undefined,
        animationDelay: `${Math.min(index, 5) * 35}ms`,
      }}
    >
      <div
        ref={cardRef}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse') {
            updateTiltFromClientPoint(e.clientX, e.clientY);
          }
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') {
            resetTilt();
          }
        }}
        onClick={() => {
          triggerTapFeedback();
          if (currentUser.is_owner && onInspectOwner) {
            onInspectOwner(border);
          }
        }}
        style={{
          background: visual.cardBgGradient,
          transform:
            tilt.active || isBouncing
              ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${scaleVal})`
              : undefined,
          transition: tilt.active
            ? 'transform 60ms linear, box-shadow 220ms ease'
            : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms ease',
          boxShadow:
            tilt.active || equipped
              ? visual.cardHoverShadow
              : `0 6px 16px rgba(0,0,0,0.26), 0 0 10px ${visual.primaryColor}20`,
        }}
        className={`relative text-[#111113] rounded-2xl p-4 flex flex-col items-center text-center gap-2.5 overflow-hidden select-none ${
          equipped ? 'ring-2 ring-[#8B5CF6]' : 'border border-black/10'
        }`}
      >
        {/* Subtle Soft Bokeh Circles (pre-feathered radial gradients — zero Gaussian blur cost) */}
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
          <span
            className="absolute -top-8 -right-8 w-28 h-28 rounded-full"
            style={{ background: `radial-gradient(circle, ${visual.bokehTint} 0%, transparent 70%)` }}
          />
          <span
            className="absolute -bottom-8 -left-8 w-32 h-32 rounded-full"
            style={{ background: `radial-gradient(circle, ${visual.bokehTint} 0%, transparent 70%)` }}
          />
        </div>

        {/* Diagonal Glass Reflection Shine on Equipped or Hovered Card */}
        {(equipped || tilt.active) && isInView && (
          <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden z-[1]">
            <div
              className="w-16 h-[160%] -top-[30%] bg-gradient-to-r from-transparent via-white/70 to-transparent nz-glass-sweep"
              style={{ position: 'absolute', left: 0 }}
            />
          </div>
        )}

        {/* Mini Tap Particle Burst */}
        {tapBurstKey > 0 && (
          <div
            key={tapBurstKey}
            aria-hidden="true"
            className="absolute top-[42%] left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-40"
          >
            {TAP_BURST_VECTORS.map((vec, i) => (
              <span
                key={i}
                className="absolute w-2 h-2 rounded-full"
                style={
                  {
                    backgroundColor: i % 2 === 0 ? visual.primaryColor : visual.secondaryColor,
                    boxShadow: `0 0 6px ${visual.primaryColor}`,
                    '--tx': vec.tx,
                    '--ty': vec.ty,
                    animation: 'tap-burst 0.45s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {/* 3D Animated Avatar Preview Stage */}
        <BorderEffectStage visual={visual} paused={paused}>
          <Avatar player={currentUser} size={72} overrideBorder={border} use3dFloat paused={paused} />
        </BorderEffectStage>

        <div className="relative z-10 min-w-0 w-full">
          {(() => {
            const catLower = String(border.category || '').toLowerCase();
            const idUpper = String(border.id || '').toUpperCase();
            const isCowo = catLower === 'couple cowo' || idUpper === 'COUPLE_KING' || idUpper === 'COUPLE_MOON_COWO';
            const isCewe = catLower === 'couple cewe' || idUpper === 'COUPLE_QUEEN' || idUpper === 'COUPLE_MOON_CEWE';
            return (
              <>
                <div className="flex items-center justify-center gap-1 flex-wrap">
                  <span className="font-display text-[13px] font-bold tracking-[-0.3px] text-[#111113] leading-tight">
                    {border.name}
                  </span>
                  {isOwnerBorder && (
                    <span className="nz-shimmer-badge text-[9px] font-bold uppercase tracking-wider text-[#78350F] bg-gradient-to-r from-[#FDE68A] via-[#FFD60A] to-[#F59E0B] px-1.5 py-0.5 rounded shadow-xs">
                      OWNER
                    </span>
                  )}
                  {isCowo && (
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#1D4ED8] bg-[#DBEAFE] border border-[#93C5FD] px-1.5 py-0.5 rounded">
                      COWO
                    </span>
                  )}
                  {isCewe && (
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#BE185D] bg-[#FCE7F3] border border-[#F9A8D4] px-1.5 py-0.5 rounded">
                      CEWE
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">
                  {isCowo ? (
                    <span className="font-semibold text-[#1D4ED8]">UNTUK COWO</span>
                  ) : isCewe ? (
                    <span className="font-semibold text-[#BE185D]">UNTUK CEWE</span>
                  ) : (
                    border.category
                  )}
                </div>
              </>
            );
          })()}
        </div>

        <div className="relative z-10 w-full mt-auto pt-1">
          {equipped ? (
            <div className="w-full h-8 rounded-xl bg-[#EEF2FF] text-[#6D28D9] text-[12px] font-semibold flex items-center justify-center gap-1">
              <Check className="w-3.5 h-3.5" strokeWidth={2} />
              <span>Dipakai</span>
            </div>
          ) : currentUser.is_owner ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={(e) => {
                e.stopPropagation();
                triggerTapFeedback();
                onEquip(border);
              }}
              className="w-full h-8 rounded-xl text-[11.5px] font-bold hover:opacity-90 active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-1"
              style={{
                background: 'var(--nz-border-btn-bg)',
                color: 'var(--nz-border-btn-text)',
              }}
            >
              <Crown className="w-3.5 h-3.5 text-[#FFD60A] shrink-0" strokeWidth={2} />
              <span>
                {isBusy
                  ? 'Memakai...'
                  : activeTab === 'toko'
                    ? 'GRATIS - OWNER'
                    : 'PAKAI'}
              </span>
            </button>
          ) : isOwnerBorder ? (
            <button
              type="button"
              disabled
              className="w-full h-8 px-2 rounded-xl bg-[#E5E7EB] text-[#6B7280] text-[11px] font-bold flex items-center justify-center gap-1 cursor-not-allowed"
            >
              <Lock className="w-3 h-3 shrink-0" strokeWidth={2} />
              <span>KHUSUS OWNER</span>
            </button>
          ) : owned ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={(e) => {
                e.stopPropagation();
                triggerTapFeedback();
                onEquip(border);
              }}
              className="w-full h-8 rounded-xl text-[12px] font-semibold hover:opacity-90 active:scale-95 disabled:opacity-50 transition-all"
              style={{
                background: 'var(--nz-border-btn-bg)',
                color: 'var(--nz-border-btn-text)',
              }}
            >
              {isBusy ? 'Memakai...' : 'Pakai'}
            </button>
          ) : Number(currentUser.coins || 0) < Number(border.price_coins || 0) ? (
            <div className="flex flex-col gap-1">
              <div className="text-[10.5px] font-semibold text-[#9CA3AF] tabular-nums">
                {formatNumber(border.price_coins)} Coin
              </div>
              <button
                type="button"
                disabled
                className="w-full h-8 px-2 rounded-xl bg-[#E5E7EB] text-[#6B7280] text-[11.5px] font-semibold flex items-center justify-center gap-1 cursor-not-allowed"
              >
                <span>Coin Kurang</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={(e) => {
                e.stopPropagation();
                triggerTapFeedback();
                onBuy(border);
              }}
              className="w-full h-8 px-2 rounded-xl bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#111113] text-[12px] font-semibold flex items-center justify-center gap-1.5 tabular-nums active:scale-95 disabled:opacity-50 transition-all"
            >
              <Coins className="w-3.5 h-3.5 text-[#D97706] shrink-0" strokeWidth={1.75} />
              <span>
                {isBusy ? 'Membeli...' : `Beli - ${formatNumber(border.price_coins)} Coin`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

export const BordersView: React.FC<BordersViewProps> = ({
  currentUser,
  onBack,
  onPlayerUpdated,
  embedded = false,
}) => {
  const { allBorders, collectionBorders, ownedIds, loading, error, rlsHint, refreshBorders } =
    useBorders();
  const [activeTab, setActiveTab] = useState<'koleksi' | 'toko' | 'arsip'>('toko');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [inspectedBorder, setInspectedBorder] = useState<BorderItem | null>(null);
  const [archivedBorders, setArchivedBorders] = useState<OwnerCatalogBorderItem[]>([]);
  const [loadingArchive, setLoadingArchive] = useState(false);
  const [archiveBusyId, setArchiveBusyId] = useState<string | null>(null);
  const [confirmWipeId, setConfirmWipeId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  useEffect(() => {
    if (allBorders.length === 0 && !loading && !error) {
      refreshBorders();
    }
  }, [allBorders.length, loading, error, refreshBorders]);

  const loadArchivedBorders = useCallback(async () => {
    if (!currentUser.is_owner) return;
    setLoadingArchive(true);
    try {
      const res = await api.getOwnerCatalog();
      setArchivedBorders(Array.isArray(res.archivedBorders) ? res.archivedBorders : []);
    } catch {
      // Keep existing archive list on transient failure
    } finally {
      setLoadingArchive(false);
    }
  }, [currentUser.is_owner]);

  useEffect(() => {
    if (currentUser.is_owner && activeTab === 'arsip') {
      void loadArchivedBorders();
    }
  }, [currentUser.is_owner, activeTab, loadArchivedBorders]);

  const showToast = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 2800);
  }, []);

  const handleArchiveBorder = useCallback(
    async (border: BorderItem) => {
      if (!currentUser.is_owner || archiveBusyId) return;
      setArchiveBusyId(border.id);
      try {
        await api.archiveCatalogItem('border', border.id);
        setInspectedBorder(null);
        await Promise.all([refreshBorders(), loadArchivedBorders()]);
        showToast(`${border.name} dihapus & masuk ke arsip`, 'ok');
      } catch (err: any) {
        showToast(err?.message || 'Gagal memindahkan border ke arsip', 'err');
      } finally {
        setArchiveBusyId(null);
      }
    },
    [currentUser.is_owner, archiveBusyId, refreshBorders, loadArchivedBorders, showToast]
  );

  const handleRestoreBorder = useCallback(
    async (border: OwnerCatalogBorderItem) => {
      if (!currentUser.is_owner || archiveBusyId) return;
      setArchiveBusyId(border.id);
      try {
        await api.restoreCatalogItem('border', border.id);
        await Promise.all([refreshBorders(), loadArchivedBorders()]);
        showToast(`${border.name} dimunculkan lagi`, 'ok');
      } catch (err: any) {
        showToast(err?.message || 'Gagal memunculkan border', 'err');
      } finally {
        setArchiveBusyId(null);
      }
    },
    [currentUser.is_owner, archiveBusyId, refreshBorders, loadArchivedBorders, showToast]
  );

  const handleWipeBorderForever = useCallback(
    async (border: OwnerCatalogBorderItem) => {
      if (!currentUser.is_owner || archiveBusyId) return;
      setArchiveBusyId(border.id);
      try {
        await api.deleteCatalogItemPermanently('border', border.id);
        setConfirmWipeId(null);
        await Promise.all([refreshBorders(), loadArchivedBorders()]);
        showToast(`${border.name} dihapus selamanya`, 'ok');
      } catch (err: any) {
        showToast(err?.message || 'Gagal menghapus border', 'err');
      } finally {
        setArchiveBusyId(null);
      }
    },
    [currentUser.is_owner, archiveBusyId, refreshBorders, loadArchivedBorders, showToast]
  );

  const isBorderOwned = (b: BorderItem) => {
    return Boolean(currentUser.is_owner || b.owned || ownedIds.has(String(b.id)));
  };

  const isBorderEquipped = (b: BorderItem) => {
    if (currentUser.is_owner) {
      return (
        currentUser.border_id === b.id ||
        (!currentUser.border_id && (b.is_owner_only || b.id === 'FAIZ_OWNER'))
      );
    }
    return currentUser.border_id === b.id;
  };

  const filteredBorders = useMemo(() => {
    const sourceList =
      activeTab === 'toko' || currentUser.is_owner ? allBorders : collectionBorders;

    return sourceList.filter((b) => {
      const upperName = String(b.name || '').trim().toUpperCase();
      const upperId = String(b.id || '').trim().toUpperCase();
      const isOwnerBorder = Boolean(
        b.is_owner_only ||
          upperId === 'FAIZ_OWNER' ||
          upperId === 'FAIZ_SPIDERMAN' ||
          upperName === 'FAIZ GANTENG' ||
          upperName === 'FAIZ SPIDERMAN'
      );

      if (activeTab === 'toko') {
        if (!currentUser.is_owner) {
          const isFaizGanteng = upperId === 'FAIZ_OWNER' || upperName === 'FAIZ GANTENG';
          if (isFaizGanteng) return false;
          // FAIZ SPIDERMAN stays visible in Toko with "KHUSUS OWNER" disabled button
        }
      } else {
        if (isOwnerBorder && !currentUser.is_owner) return false;
        if (!isBorderOwned(b)) return false;
      }

      if (selectedCategory !== 'Semua') {
        if (b.category !== selectedCategory) return false;
      }
      return true;
    });
  }, [allBorders, collectionBorders, activeTab, selectedCategory, ownedIds, currentUser.is_owner]);

  const handleEquip = useCallback(
    async (border: BorderItem) => {
      if (busyId) return;
      setBusyId(border.id);
      try {
        const res = await api.equipBorder(border.id);
        onPlayerUpdated(res.player);
        await refreshBorders();
        showToast(`Border ${border.name} dipakai`, 'ok');
      } catch (err: any) {
        showToast(err?.message || 'Gagal memakai border', 'err');
      } finally {
        setBusyId(null);
      }
    },
    [busyId, onPlayerUpdated, refreshBorders, showToast]
  );

  const handleBuy = useCallback(
    async (border: BorderItem) => {
      if (busyId) return;
      if (currentUser.is_owner) {
        await handleEquip(border);
        return;
      }
      if (Number(currentUser.coins || 0) < Number(border.price_coins || 0)) {
        showToast('Coin tidak cukup', 'err');
        return;
      }

      setBusyId(border.id);
      try {
        const res = await api.buyBorder(border.id);
        onPlayerUpdated({ ...currentUser, coins: res.coins });
        await refreshBorders();
        showToast(`Berhasil membeli ${border.name}`, 'ok');
      } catch (err: any) {
        showToast(err?.message || 'Coin tidak cukup', 'err');
      } finally {
        setBusyId(null);
      }
    },
    [busyId, currentUser, handleEquip, onPlayerUpdated, refreshBorders, showToast]
  );

  return (
    <div className={embedded ? 'w-full pb-4' : 'w-full pb-20'}>
      {/* Sub-header */}
      {!embedded && (
        <div
          className="px-4 py-3 border-b flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <div className="flex items-center gap-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center"
                style={{ color: 'var(--nz-text)' }}
                aria-label="Kembali"
              >
                <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
              </button>
            )}
            <h1
              className="font-display text-[16px] font-bold tracking-[-0.5px]"
              style={{ color: 'var(--nz-text)' }}
            >
              Border Avatar
            </h1>
          </div>

          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[12px] font-semibold tabular-nums"
            style={{
              background: 'var(--nz-card)',
              borderColor: 'var(--nz-border)',
              color: 'var(--nz-text)',
            }}
          >
            <span>Coin Kamu:</span>
            <CoinDisplay coins={currentUser.coins} isOwner={currentUser.is_owner} />
          </div>
        </div>
      )}

      {/* Tabs: Koleksi Border (+ small 'arsip' on right for Owner Faiz) | Toko Border */}
      <div
        className="px-4 pt-3 pb-2 border-b flex items-center gap-2"
        style={{ borderColor: 'var(--nz-border)' }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('koleksi')}
          className="flex-1 h-9 rounded-[10px] text-[12.5px] font-semibold transition-colors border"
          style={
            activeTab === 'koleksi'
              ? {
                  background: 'var(--nz-btn-bg)',
                  color: 'var(--nz-btn-text)',
                  borderColor: 'transparent',
                }
              : {
                  background: 'var(--nz-card)',
                  color: 'var(--nz-text-muted)',
                  borderColor: 'var(--nz-border)',
                }
          }
        >
          Koleksi Border
        </button>

        {currentUser.is_owner && (
          <button
            type="button"
            onClick={() => {
              setActiveTab('arsip');
              setConfirmWipeId(null);
            }}
            className="h-9 px-2.5 rounded-[10px] text-[11px] font-medium transition-colors border inline-flex items-center gap-1 shrink-0"
            style={
              activeTab === 'arsip'
                ? {
                    background: 'var(--nz-elevated)',
                    color: 'var(--nz-text)',
                    borderColor: 'var(--nz-accent)',
                  }
                : {
                    background: 'var(--nz-card)',
                    color: 'var(--nz-text-muted)',
                    borderColor: 'var(--nz-border)',
                  }
            }
          >
            <Archive className="w-3 h-3" strokeWidth={1.8} />
            <span>arsip</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setActiveTab('toko');
            if (selectedCategory === 'OWNER') {
              setSelectedCategory('Semua');
            }
          }}
          className="flex-1 h-9 rounded-[10px] text-[12.5px] font-semibold transition-colors border"
          style={
            activeTab === 'toko'
              ? {
                  background: 'var(--nz-btn-bg)',
                  color: 'var(--nz-btn-text)',
                  borderColor: 'transparent',
                }
              : {
                  background: 'var(--nz-card)',
                  color: 'var(--nz-text-muted)',
                  borderColor: 'var(--nz-border)',
                }
          }
        >
          Toko Border
        </button>
      </div>

      {/* Category Filter Strip (hidden inside Owner archive tab) */}
      {activeTab !== 'arsip' && (
        <div
          className="px-4 py-2.5 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          {CATEGORIES.map((cat) => {
            if (cat === 'OWNER' && !currentUser.is_owner) return null;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className="h-7 px-3 rounded-full text-[11.5px] font-semibold whitespace-nowrap shrink-0 transition-colors border"
                style={
                  active
                    ? {
                        background: 'var(--nz-btn-bg)',
                        color: 'var(--nz-btn-text)',
                        borderColor: 'transparent',
                      }
                    : {
                        background: 'var(--nz-card)',
                        color: 'var(--nz-text-muted)',
                        borderColor: 'var(--nz-border)',
                      }
                }
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}

      {/* Content */}
      <div className="p-4">
        {activeTab === 'arsip' && currentUser.is_owner ? (
          loadingArchive && archivedBorders.length === 0 ? (
            <div className="py-12 text-center text-[12.5px]" style={{ color: 'var(--nz-text-muted)' }}>
              Memuat arsip border...
            </div>
          ) : archivedBorders.length === 0 ? (
            <div className="py-12 px-4 text-center text-[12.5px]" style={{ color: 'var(--nz-text-muted)' }}>
              Belum ada border di arsip
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {archivedBorders.map((b) => {
                const visual = resolveBorderVisual(b);
                const isBusyArch = archiveBusyId === b.id;
                const confirming = confirmWipeId === b.id;
                return (
                  <div
                    key={b.id}
                    className="p-3 rounded-2xl border flex items-center justify-between gap-2.5"
                    style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <BorderEffectStage visual={visual} paused>
                        <Avatar player={currentUser} size={44} overrideBorder={b} paused />
                      </BorderEffectStage>
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-[13px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                          {b.name}
                        </div>
                        <div className="text-[11px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                          {b.category} · {formatNumber(b.price_coins)} Coin
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBusyArch}
                        onClick={() => void handleRestoreBorder(b)}
                        className="h-8 px-2.5 rounded-xl text-[11px] font-bold flex items-center gap-1 disabled:opacity-50"
                        style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Munculkan</span>
                      </button>
                      {confirming ? (
                        <button
                          type="button"
                          disabled={isBusyArch}
                          onClick={() => void handleWipeBorderForever(b)}
                          className="h-8 px-2.5 rounded-xl bg-[#FF453A] text-white text-[11px] font-bold disabled:opacity-50"
                        >
                          Yakin?
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusyArch}
                          onClick={() => setConfirmWipeId(b.id)}
                          className="w-8 h-8 rounded-xl border border-[#FF453A]/35 bg-[#FF453A]/10 text-[#FF453A] flex items-center justify-center disabled:opacity-50"
                          aria-label={`Hapus selamanya ${b.name}`}
                          title="Hapus Selamanya"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : loading && allBorders.length === 0 ? (
          <div className="py-16 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
            Memuat border...
          </div>
        ) : error ? (
          <div
            className="p-4 rounded-xl border border-[#FF453A]/40 text-[12.5px] text-[#FF453A] flex flex-col items-start gap-2.5"
            style={{ background: 'var(--nz-card)' }}
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => refreshBorders()}
              className="h-8 px-3.5 rounded-full text-[12px] font-semibold"
              style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
            >
              Coba Lagi
            </button>
          </div>
        ) : filteredBorders.length === 0 ? (
          <div className="py-12 px-4 text-center flex flex-col items-center gap-2">
            <span className="text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
              {allBorders.length === 0
                ? 'Belum ada border'
                : 'Belum ada border di kategori ini'}
            </span>
            {allBorders.length === 0 && rlsHint && (
              <p className="text-[12px] text-[#FF9F0A] max-w-xs leading-relaxed">{rlsHint}</p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredBorders.map((border, index) => (
              <BorderCard3D
                key={border.id}
                border={border}
                index={index}
                activeTab={activeTab === 'koleksi' ? 'koleksi' : 'toko'}
                currentUser={currentUser}
                owned={isBorderOwned(border)}
                equipped={isBorderEquipped(border)}
                isBusy={busyId === border.id}
                onEquip={handleEquip}
                onBuy={handleBuy}
                onInspectOwner={currentUser.is_owner ? setInspectedBorder : undefined}
              />
            ))}
          </div>
        )}
      </div>

      {/* Owner-Only Border Action Sheet on Card Tap */}
      {currentUser.is_owner && inspectedBorder && (() => {
        const visual = resolveBorderVisual(inspectedBorder);
        const equippedNow = isBorderEquipped(inspectedBorder);
        const isArchiving = archiveBusyId === inspectedBorder.id;
        return (
          <div
            className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setInspectedBorder(null)}
          >
            <div
              className="w-full max-w-[400px] rounded-t-[24px] sm:rounded-[24px] border p-5 flex flex-col items-center text-center gap-4 nz-sheet-enter"
              style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-full flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--nz-text-muted)' }}>
                  Kelola Border · Owner
                </span>
                <button
                  type="button"
                  onClick={() => setInspectedBorder(null)}
                  className="w-8 h-8 rounded-full flex items-center justify-center"
                  style={{ background: 'var(--nz-elevated)', color: 'var(--nz-text-muted)' }}
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <BorderEffectStage visual={visual}>
                <Avatar player={currentUser} size={80} overrideBorder={inspectedBorder} use3dFloat />
              </BorderEffectStage>

              <div>
                <div className="font-display text-[16px] font-bold" style={{ color: 'var(--nz-text)' }}>
                  {inspectedBorder.name}
                </div>
                <div className="text-[12px] mt-0.5" style={{ color: 'var(--nz-text-muted)' }}>
                  {inspectedBorder.category} · {formatNumber(inspectedBorder.price_coins)} Coin
                </div>
              </div>

              <div className="w-full grid grid-cols-1 gap-2 pt-1">
                {!equippedNow && (
                  <button
                    type="button"
                    disabled={busyId === inspectedBorder.id || isArchiving}
                    onClick={async () => {
                      await handleEquip(inspectedBorder);
                      setInspectedBorder(null);
                    }}
                    className="w-full h-11 rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 nz-press disabled:opacity-50"
                    style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                  >
                    <Crown className="w-4 h-4 text-[#FFD60A]" />
                    <span>{busyId === inspectedBorder.id ? 'Memakai...' : 'Pakai Border'}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isArchiving}
                  onClick={() => void handleArchiveBorder(inspectedBorder)}
                  className="w-full h-11 rounded-xl border border-[#FF453A]/45 bg-[#FF453A]/12 text-[#FF453A] text-[13px] font-bold flex items-center justify-center gap-1.5 nz-press disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isArchiving ? 'Menghapus...' : 'Hapus Permanen'}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Toast Notification */}
      {toast && (
        <div
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl border text-[12.5px] font-medium shadow-lg"
          style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
        >
          <span style={{ color: toast.type === 'err' ? '#FF453A' : 'var(--nz-text)' }}>
            {toast.text}
          </span>
        </div>
      )}
    </div>
  );
};
