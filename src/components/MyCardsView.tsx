import React, { useState, useEffect } from 'react';
import { useGameStore } from '../store/useGameStore';
import { api } from '../services/api';
import { DeckBox3D } from './DeckBox3D';
import { DiamondIcon } from './DiamondIcon';
import {
  ArrowLeft,
  Star,
  Play,
  Lock,
  ShoppingBag,
  Layers,
  Box,
  X,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

interface DeckCardData {
  id: string;
  title: string;
  description: string;
  category: string;
  cardCount: number;
  explorationCount: number;
  accessType: 'FREE' | 'STANDARD' | 'PREMIUM';
  priceCurrency: 'NONE' | 'COINS' | 'DIAMONDS';
  priceAmount: number;
  isUnlocked: boolean;
  icon: string;
  gradient: string;
  rating: number;
  textureUrl?: string;
  badge?: string;
}

const FALLBACK_DECKS: DeckCardData[] = [
  {
    id: 'deck_first_spark',
    title: 'First Spark',
    description: 'Quick, playful prompts to kick off great conversations with anyone.',
    category: 'icebreaker',
    cardCount: 10,
    explorationCount: 0,
    accessType: 'FREE',
    priceCurrency: 'NONE',
    priceAmount: 0,
    isUnlocked: true,
    icon: '❄️',
    gradient: 'from-[#1D0936] via-[#0E7490] to-[#C026D3]',
    rating: 5.0,
    textureUrl: 'https://worker.aitherjamstudio.workers.dev/api/assets/textures/first_spark_ice_breaker.webp',
    badge: 'RECOMMENDED',
  },
  {
    id: 'deck_deep',
    title: 'Deep Conversations',
    description: 'Meaningful prompts on values, dreams, vulnerable truths, and core memories.',
    category: 'deep',
    cardCount: 30,
    explorationCount: 0,
    accessType: 'FREE',
    priceCurrency: 'NONE',
    priceAmount: 0,
    isUnlocked: true,
    icon: '🌅',
    gradient: 'from-[#330F47] to-[#5C1663]',
    rating: 4.9,
    badge: 'HOT',
  },
  {
    id: 'deck_relationships',
    title: 'Relationships',
    description: 'Heartfelt questions exploring romantic connections, trust, and closeness.',
    category: 'relationships',
    cardCount: 35,
    explorationCount: 0,
    accessType: 'FREE',
    priceCurrency: 'NONE',
    priceAmount: 0,
    isUnlocked: true,
    icon: '💖',
    gradient: 'from-[#4A0E47] to-[#7D1B77]',
    rating: 4.9,
  },
  {
    id: 'deck_mind',
    title: 'Mind & Psychology',
    description: 'Intriguing questions about thought patterns, habits, and perception.',
    category: 'psychology',
    cardCount: 30,
    explorationCount: 0,
    accessType: 'FREE',
    priceCurrency: 'NONE',
    priceAmount: 0,
    isUnlocked: true,
    icon: '🧠',
    gradient: 'from-[#2F144D] to-[#4B1E78]',
    rating: 4.8,
  },
  {
    id: 'deck_friends',
    title: 'Friends & Fun',
    description: 'Hilarious, engaging questions that spark instant laughs.',
    category: 'fun',
    cardCount: 25,
    explorationCount: 0,
    accessType: 'FREE',
    priceCurrency: 'NONE',
    priceAmount: 0,
    isUnlocked: true,
    icon: '🎉',
    gradient: 'from-[#4F2B14] to-[#7A4520]',
    rating: 4.9,
  },
  {
    id: 'deck_what_if',
    title: 'What If? Scenarios',
    description: 'Wild hypothetical quandaries, dilemmas, and alternate-universe choices.',
    category: 'fun',
    cardCount: 35,
    explorationCount: 0,
    accessType: 'STANDARD',
    priceCurrency: 'COINS',
    priceAmount: 200,
    isUnlocked: false,
    icon: '❓',
    gradient: 'from-[#2D163D] to-[#4A2464]',
    rating: 4.8,
    badge: 'POPULAR',
  },
  {
    id: 'deck_self_discovery',
    title: 'Self Discovery',
    description: 'Introspective prompts exploring boundaries, self-worth, and life purpose.',
    category: 'premium',
    cardCount: 40,
    explorationCount: 0,
    accessType: 'PREMIUM',
    priceCurrency: 'DIAMONDS',
    priceAmount: 20,
    isUnlocked: false,
    icon: '🧗',
    gradient: 'from-[#3A144F] to-[#5B0DAD]',
    rating: 5.0,
    badge: 'PREMIUM',
  },
  {
    id: 'deck_couples_talk',
    title: 'Couples Talk',
    description: 'Tender, honest prompts designed to deepen your romantic bond.',
    category: 'premium',
    cardCount: 50,
    explorationCount: 0,
    accessType: 'PREMIUM',
    priceCurrency: 'DIAMONDS',
    priceAmount: 25,
    isUnlocked: false,
    icon: '💑',
    gradient: 'from-[#54113D] to-[#8C1D66]',
    rating: 5.0,
    badge: 'PREMIUM',
  },
];

export const MyCardsView: React.FC = () => {
  const { setScreen, setSelectedDeckTitle, loadDeckCards, showToast, token } = useGameStore();
  const [decks, setDecks] = useState<DeckCardData[]>(FALLBACK_DECKS);
  const [filterMode, setFilterMode] = useState<'all' | 'owned'>('all');
  const [previewDeck, setPreviewDeck] = useState<DeckCardData | null>(null);

  useEffect(() => {
    Promise.all([api.getDecks(), api.getMyCards(token)]).then(([catalogRes, ownedRes]) => {
      const ownedMap = new Map<string, { isUnlocked: boolean; explorationCount: number }>();
      if (ownedRes && ownedRes.success && Array.isArray(ownedRes.decks)) {
        for (const d of ownedRes.decks) {
          ownedMap.set(d.id, {
            isUnlocked: d.is_unlocked === 1 || d.access_type === 'FREE',
            explorationCount: d.exploration_count || 0,
          });
        }
      }

      const sourceDecks =
        catalogRes && catalogRes.success && Array.isArray(catalogRes.decks) && catalogRes.decks.length > 0
          ? catalogRes.decks
          : ownedRes && ownedRes.success && Array.isArray(ownedRes.decks)
          ? ownedRes.decks
          : [];

      if (sourceDecks.length > 0) {
        const mapped: DeckCardData[] = sourceDecks.map((d: any) => {
          const ownership = ownedMap.get(d.id);
          const isUnlocked = ownership ? ownership.isUnlocked : d.access_type === 'FREE';
          const badge =
            d.category === 'icebreaker'
              ? 'RECOMMENDED'
              : d.access_type === 'PREMIUM'
              ? 'PREMIUM'
              : d.id === 'deck_deep'
              ? 'HOT'
              : undefined;

          return {
            id: d.id,
            title: d.title,
            description: d.description || 'Engaging prompts and conversation starters.',
            category: d.category || 'general',
            cardCount: d.card_count || 30,
            explorationCount: ownership?.explorationCount || 0,
            accessType: (d.access_type || 'FREE') as DeckCardData['accessType'],
            priceCurrency: (d.price_currency || 'NONE') as DeckCardData['priceCurrency'],
            priceAmount: d.price_amount || 0,
            isUnlocked,
            icon: d.icon || '🎴',
            gradient: d.gradient || 'from-[#3B156B] to-[#6B1FA2]',
            rating: Number(d.rating) || 4.9,
            textureUrl: d.texture_url || undefined,
            badge,
          };
        });
        setDecks(mapped);
      }
    });
  }, [token]);

  const ownedCount = decks.filter((d) => d.isUnlocked).length;
  const totalCount = decks.length || 1;
  const collectionPercent = Math.round((ownedCount / totalCount) * 100);

  const featuredDeck =
    decks.find((d) => d.id === 'deck_first_spark') ||
    decks.find((d) => Boolean(d.textureUrl)) ||
    decks[0];

  const visibleDecks = filterMode === 'owned' ? decks.filter((d) => d.isUnlocked) : decks;

  const handlePlayDeck = async (deck: DeckCardData) => {
    setPreviewDeck(null);
    setSelectedDeckTitle(deck.title);
    await loadDeckCards(deck.id || deck.title);
    setScreen('game');
    showToast(`Loaded Deck: ${deck.title}`);
  };

  const handleCardAction = (deck: DeckCardData) => {
    if (deck.isUnlocked) {
      handlePlayDeck(deck);
    } else {
      setPreviewDeck(null);
      setScreen('store');
      showToast(`Visit Store to unlock ${deck.title}`);
    }
  };

  const getFrameStyles = (deck: DeckCardData) => {
    if (deck.category === 'icebreaker') {
      return 'border-cyan-300/80 shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_6px_0_#0E4B68,0_12px_22px_rgba(10,4,28,0.65)]';
    }
    if (deck.accessType === 'PREMIUM') {
      return 'border-[#E7C666] shadow-[inset_0_2px_0_rgba(255,245,190,0.3),0_6px_0_#8A691E,0_12px_22px_rgba(10,4,28,0.65)]';
    }
    return 'border-purple-400/60 shadow-[inset_0_2px_0_rgba(255,255,255,0.22),0_6px_0_#240E4B,0_12px_22px_rgba(10,4,28,0.65)]';
  };

  return (
    <div className="w-full space-y-4 sm:space-y-5 pb-28 pt-1.5 select-none font-comfortaa">
      {/* Header Bar */}
      <div className="flex items-center justify-between py-1 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setScreen('dashboard')}
            className="w-9 h-9 rounded-full bg-white/5 border border-white/15 flex items-center justify-center text-purple-200 hover:bg-white/10 transition-all"
            aria-label="Back to Play"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h1 className="text-lg sm:text-xl font-black tracking-wide text-white uppercase">
            Cards
          </h1>
        </div>
        <button
          onClick={() => setFilterMode(filterMode === 'all' ? 'owned' : 'all')}
          className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-purple-100 transition-all"
        >
          {filterMode === 'all' ? `Showing All (${decks.length})` : `Owned Only (${ownedCount})`}
        </button>
      </div>

      {/* 1. Top Twin Hero Tiles: OWNED & SHOP */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {/* OWNED Tile */}
        <button
          type="button"
          onClick={() => setFilterMode((prev) => (prev === 'owned' ? 'all' : 'owned'))}
          className={`group relative overflow-hidden rounded-2xl p-3 sm:p-4 text-center bg-gradient-to-b from-[#2A1B66] via-[#1C1248] to-[#130B33] border-[3px] transition-all active:translate-y-1 ${
            filterMode === 'owned'
              ? 'border-cyan-300 shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_6px_0_#0E4D75,0_12px_24px_rgba(56,189,248,0.28)]'
              : 'border-[#67D4FF]/65 hover:border-cyan-300 shadow-[inset_0_2px_0_rgba(255,255,255,0.25),0_6px_0_#13224F,0_12px_22px_rgba(8,3,24,0.6)]'
          }`}
        >
          <div className="absolute inset-x-0 -top-6 h-20 bg-cyan-400/20 blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col items-center gap-1">
            <div className="w-11 h-11 rounded-2xl bg-cyan-400/15 border border-cyan-300/40 flex items-center justify-center text-cyan-200 shadow-inner group-hover:scale-105 transition-transform">
              <Layers className="w-6 h-6" />
            </div>
            <span className="text-base sm:text-lg font-black tracking-wide text-white mt-0.5">
              OWNED
            </span>
            <span className="text-[10px] sm:text-xs font-bold text-cyan-200/90">
              COLLECTION ({ownedCount}/{totalCount})
            </span>
            <div className="w-full max-w-[140px] h-2 rounded-full bg-black/40 border border-white/15 overflow-hidden mt-1 p-[1px]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#38E1FF] via-[#A855F7] to-[#EC4899] transition-all duration-500"
                style={{ width: `${collectionPercent}%` }}
              />
            </div>
          </div>
        </button>

        {/* SHOP Tile */}
        <button
          type="button"
          onClick={() => setScreen('store')}
          className="group relative overflow-hidden rounded-2xl p-3 sm:p-4 text-center bg-gradient-to-b from-[#4B1A6B] via-[#31104C] to-[#1E0833] border-[3px] border-[#E7C666]/85 hover:border-[#FDE68A] shadow-[inset_0_2px_0_rgba(255,245,190,0.3),0_6px_0_#7F5E1A,0_12px_22px_rgba(8,3,24,0.6)] transition-all active:translate-y-1"
        >
          <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-rose-500 border border-white shadow animate-pulse" />
          <div className="absolute inset-x-0 -top-6 h-20 bg-fuchsia-500/20 blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col items-center gap-1">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-300/45 flex items-center justify-center text-amber-300 shadow-inner group-hover:scale-105 transition-transform">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <span className="text-base sm:text-lg font-black tracking-wide text-amber-100 mt-0.5">
              SHOP
            </span>
            <span className="text-[10px] sm:text-xs font-bold text-purple-200/90">
              GET DECKS &amp; PACKS
            </span>
            <span className="mt-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#EC4899] to-[#C026D3] border border-white/25 text-[9px] font-black text-white tracking-wider uppercase shadow-sm">
              NEW DECK
            </span>
          </div>
        </button>
      </div>

      {/* 2. RECOMMENDED FOR YOU — Live 3D Spotlight Banner */}
      {featuredDeck && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-amber-400/20 border border-amber-300/40 flex items-center justify-center">
                <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
              </span>
              <div>
                <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white leading-tight">
                  Recommended For You
                </h2>
                <p className="text-[10px] text-purple-200/75 leading-tight">
                  Featured 3D Deck • Ready to play
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-cyan-400/15 border border-cyan-300/35 text-[9px] font-extrabold text-cyan-200 uppercase">
              3D Live
            </span>
          </div>

          <div className="relative overflow-hidden rounded-3xl p-3 sm:p-4 bg-gradient-to-r from-[#1F0B40] via-[#2F1360] to-[#1D0B3B] border-[3px] border-[#E7C666]/80 shadow-[inset_0_2px_0_rgba(255,245,190,0.28),0_7px_0_#140729,0_16px_30px_rgba(8,2,22,0.65)] flex items-center gap-3 sm:gap-5">
            {/* Corner ribbon */}
            <div className="absolute -right-7 top-3 rotate-45 bg-gradient-to-r from-cyan-400 to-fuchsia-500 text-white text-[8px] font-black uppercase tracking-widest px-8 py-0.5 shadow-md pointer-events-none">
              Top Pick
            </div>

            {/* Left: Live 3D Deck Box */}
            <div
              onClick={() => setPreviewDeck(featuredDeck)}
              className="w-24 h-28 sm:w-32 sm:h-36 shrink-0 rounded-2xl bg-[#110626]/80 border-2 border-cyan-300/45 overflow-hidden relative cursor-pointer shadow-inner"
              title="Tap to inspect in 3D"
            >
              <DeckBox3D
                className="w-full h-full"
                textureUrl={featuredDeck.textureUrl}
                autoRotate
                interactive={false}
              />
              <span className="absolute bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-black/60 border border-white/20 text-[8px] font-bold text-cyan-200 inline-flex items-center gap-0.5 whitespace-nowrap">
                <Box className="w-2.5 h-2.5" /> 3D View
              </span>
            </div>

            {/* Right: Featured Deck Info & Buttons */}
            <div className="flex-1 min-w-0 space-y-1.5 text-left">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/40 text-[9px] font-black text-emerald-200 uppercase">
                  Recommended
                </span>
                <span className="text-[10px] font-bold text-purple-200/80">
                  {featuredDeck.cardCount} Cards
                </span>
              </div>

              <h3 className="text-base sm:text-xl font-black text-white leading-tight truncate">
                {featuredDeck.title}
              </h3>

              <div className="flex items-center gap-0.5 text-amber-300">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className="w-3 h-3 fill-amber-300 text-amber-300" />
                ))}
                <span className="text-[10px] font-bold text-amber-100/80 ml-1">
                  {featuredDeck.rating.toFixed(1)}
                </span>
              </div>

              <p className="text-[10px] sm:text-xs text-purple-100/80 line-clamp-2 leading-snug">
                {featuredDeck.description}
              </p>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => handleCardAction(featuredDeck)}
                  className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-b from-[#34E058] to-[#1EB83D] border border-white/35 text-white text-xs font-black shadow-[0_3px_0_#14822B] hover:brightness-105 active:translate-y-0.5 transition-all flex items-center justify-center gap-1"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>{featuredDeck.isUnlocked ? 'PLAY DECK' : 'UNLOCK'}</span>
                </button>
                <button
                  onClick={() => setPreviewDeck(featuredDeck)}
                  className="py-2 px-3 rounded-xl bg-gradient-to-b from-[#8B2CE8] to-[#6B1CC4] border border-white/25 text-white text-xs font-black shadow-[0_3px_0_#461087] hover:brightness-110 active:translate-y-0.5 transition-all flex items-center justify-center gap-1 shrink-0"
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>3D</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Decks Card Grid (3 cols on sm+, 2 cols on compact mobile) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 pt-1">
        {visibleDecks.map((deck) => (
          <div
            key={deck.id}
            className={`group relative rounded-2xl p-1.5 bg-gradient-to-b from-[#2A1B52] to-[#150C2E] border-[3px] transition-all flex flex-col justify-between ${getFrameStyles(deck)}`}
          >
            {/* Card Art / Preview Area */}
            <div
              onClick={() => setPreviewDeck(deck)}
              className={`relative rounded-xl overflow-hidden aspect-[4/4.6] bg-gradient-to-br ${deck.gradient} border border-white/20 flex flex-col items-center justify-between p-2 text-center cursor-pointer`}
            >
              {/* Top Row: Card count badge + 3D chip */}
              <div className="w-full flex items-center justify-between gap-1 z-10">
                <span className="px-1.5 py-0.5 rounded-lg bg-black/45 border border-white/20 text-[9px] font-black text-white">
                  {deck.cardCount}
                </span>
                <span className="px-1.5 py-0.5 rounded-lg bg-black/45 border border-cyan-300/35 text-[8px] font-bold text-cyan-200 inline-flex items-center gap-0.5">
                  <Box className="w-2.5 h-2.5" /> 3D
                </span>
              </div>

              {/* Center visual */}
              {deck.textureUrl ? (
                <img
                  src={deck.textureUrl}
                  alt={deck.title}
                  className="absolute inset-0 w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform"
                  draggable={false}
                />
              ) : (
                <span className="text-4xl sm:text-5xl drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)] group-hover:scale-110 transition-transform">
                  {deck.icon}
                </span>
              )}

              {/* Bottom Title Overlay */}
              <div className="relative z-10 w-full rounded-lg bg-gradient-to-t from-black/85 via-black/60 to-transparent px-1.5 pt-4 pb-1 -mx-2 -mb-2">
                {deck.badge && (
                  <span
                    className={`inline-block mb-0.5 px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider text-white ${
                      deck.badge === 'HOT'
                        ? 'bg-rose-500'
                        : deck.badge === 'PREMIUM'
                        ? 'bg-amber-500 text-[#1F1726]'
                        : deck.badge === 'RECOMMENDED'
                        ? 'bg-emerald-500'
                        : 'bg-fuchsia-600'
                    }`}
                  >
                    {deck.badge}
                  </span>
                )}
                <h4 className="text-[11px] sm:text-xs font-black text-white leading-tight truncate drop-shadow">
                  {deck.title}
                </h4>
                <div className="flex items-center justify-center gap-0.5 mt-0.5">
                  <span className="text-[9px] font-bold uppercase text-purple-200/85">
                    {deck.category}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Action Button */}
            <button
              onClick={() => handleCardAction(deck)}
              className={`mt-2 w-full py-2 rounded-xl font-black text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-all active:translate-y-0.5 border ${
                deck.isUnlocked
                  ? 'bg-gradient-to-b from-[#34E058] to-[#1EB83D] border-white/30 text-white shadow-[0_3px_0_#14822B]'
                  : deck.priceCurrency === 'DIAMONDS'
                  ? 'bg-gradient-to-b from-[#38BDF8] to-[#0284C7] border-white/30 text-white shadow-[0_3px_0_#075985]'
                  : 'bg-gradient-to-b from-[#FCD34D] to-[#D97706] border-amber-100/60 text-[#221038] shadow-[0_3px_0_#92400E]'
              }`}
            >
              {deck.isUnlocked ? (
                <>
                  <Play className="w-3 h-3 fill-white" />
                  <span>PLAY</span>
                </>
              ) : deck.priceCurrency === 'DIAMONDS' ? (
                <>
                  <DiamondIcon className="w-3.5 h-3.5" />
                  <span>{deck.priceAmount}</span>
                </>
              ) : (
                <>
                  <Lock className="w-3 h-3" />
                  <span>{deck.priceAmount} COINS</span>
                </>
              )}
            </button>
          </div>
        ))}
      </div>

      {/* Interactive 3D Deck Box Preview Modal */}
      {previewDeck && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#2A1454] to-[#130624] border-[3px] border-cyan-300/60 p-5 shadow-2xl relative space-y-4 text-center">
            <button
              onClick={() => setPreviewDeck(null)}
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              aria-label="Close 3D preview"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-400/15 border border-cyan-300/35 text-[10px] font-extrabold text-cyan-200 uppercase">
                <Sparkles className="w-3 h-3" /> Drag to Rotate 3D Deck
              </span>
              <h3 className="text-lg font-black text-white">{previewDeck.title}</h3>
            </div>

            <div className="w-full h-64 rounded-2xl bg-[#0C041A]/80 border border-white/15 overflow-hidden">
              <DeckBox3D
                className="w-full h-full"
                textureUrl={previewDeck.textureUrl}
                autoRotate
                interactive
              />
            </div>

            <p className="text-xs text-purple-100/85 leading-relaxed">
              {previewDeck.description}
            </p>

            <div className="flex items-center justify-center gap-3 text-[11px] font-bold text-purple-200">
              <span>{previewDeck.cardCount} Cards</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                {previewDeck.isUnlocked ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Owned
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5 text-amber-300" /> Locked
                  </>
                )}
              </span>
            </div>

            <button
              onClick={() => handleCardAction(previewDeck)}
              className="w-full py-3 rounded-2xl bg-gradient-to-b from-[#34E058] to-[#1EB83D] border border-white/35 text-white font-black text-sm shadow-[0_4px_0_#14822B] active:translate-y-0.5 transition-all flex items-center justify-center gap-2"
            >
              {previewDeck.isUnlocked ? (
                <>
                  <Play className="w-4 h-4 fill-white" />
                  <span>Play {previewDeck.title}</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  <span>Unlock in Store</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
