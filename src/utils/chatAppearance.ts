export type ChatAppearanceCategory = 'cewe' | 'cowo';

export interface ChatThemePreset {
  id: string;
  name: string;
  tagline: string;
  category: ChatAppearanceCategory;
  mineBg: string;
  mineText: string;
  mineBorder: string;
  otherBg: string;
  otherText: string;
  otherBorder: string;
  accent: string;
  accentText: string;
  btnBg: string;
  btnText: string;
  quoteMineBg: string;
  quoteOtherBg: string;
  previewSwatches: [string, string, string];
}

export interface ChatWallpaperPreset {
  id: string;
  name: string;
  tagline: string;
  category: ChatAppearanceCategory;
  isLightBase: boolean;
  backgroundImage: string;
  backgroundColor: string;
  backgroundSize: string;
  backgroundRepeat: string;
  previewSwatch: string;
}

export interface ChatAppearanceConfig {
  chatThemeId: string | null;
  wallpaperId: string | null;
  customWallpaperUrl: string | null;
  wallpaperDim: boolean;
}

export const DEFAULT_CHAT_APPEARANCE: ChatAppearanceConfig = {
  chatThemeId: null,
  wallpaperId: null,
  customWallpaperUrl: null,
  wallpaperDim: true,
};

export const CHAT_THEMES: ChatThemePreset[] = [
  // 5 Tema Lucu Buat Cewe
  {
    id: 'cotton-candy',
    name: 'Cotton Candy',
    tagline: 'Pink gulali & ungu manis',
    category: 'cewe',
    mineBg: 'linear-gradient(135deg, #EC4899 0%, #A855F7 100%)',
    mineText: '#FFFFFF',
    mineBorder: 'rgba(255, 255, 255, 0.22)',
    otherBg: 'rgba(42, 22, 48, 0.92)',
    otherText: '#FDF2F8',
    otherBorder: 'rgba(244, 114, 182, 0.35)',
    accent: '#F472B6',
    accentText: '#F9A8D4',
    btnBg: '#EC4899',
    btnText: '#FFFFFF',
    quoteMineBg: 'rgba(0, 0, 0, 0.16)',
    quoteOtherBg: 'rgba(244, 114, 182, 0.14)',
    previewSwatches: ['#EC4899', '#A855F7', '#F9A8D4'],
  },
  {
    id: 'sakura-milk',
    name: 'Sakura Milk',
    tagline: 'Blush lembut ala susu stroberi',
    category: 'cewe',
    mineBg: 'linear-gradient(135deg, #FB7185 0%, #F43F5E 100%)',
    mineText: '#FFFFFF',
    mineBorder: 'rgba(255, 255, 255, 0.22)',
    otherBg: 'rgba(255, 241, 245, 0.96)',
    otherText: '#4C0519',
    otherBorder: 'rgba(251, 113, 133, 0.42)',
    accent: '#FB7185',
    accentText: '#FDA4AF',
    btnBg: '#F43F5E',
    btnText: '#FFFFFF',
    quoteMineBg: 'rgba(0, 0, 0, 0.14)',
    quoteOtherBg: 'rgba(244, 63, 94, 0.10)',
    previewSwatches: ['#FB7185', '#FFF1F5', '#FDA4AF'],
  },
  {
    id: 'peach-boba',
    name: 'Peach Boba',
    tagline: 'Persik hangat yang gemas',
    category: 'cewe',
    mineBg: 'linear-gradient(135deg, #FB923C 0%, #F472B6 100%)',
    mineText: '#FFFFFF',
    mineBorder: 'rgba(255, 255, 255, 0.22)',
    otherBg: 'rgba(255, 247, 237, 0.96)',
    otherText: '#431407',
    otherBorder: 'rgba(251, 146, 60, 0.4)',
    accent: '#FB923C',
    accentText: '#FDBA74',
    btnBg: '#F97316',
    btnText: '#FFFFFF',
    quoteMineBg: 'rgba(0, 0, 0, 0.14)',
    quoteOtherBg: 'rgba(249, 115, 22, 0.10)',
    previewSwatches: ['#FB923C', '#F472B6', '#FFEDD5'],
  },
  {
    id: 'lavender-cloud',
    name: 'Lavender Cloud',
    tagline: 'Awan lilac dreamy',
    category: 'cewe',
    mineBg: 'linear-gradient(135deg, #8B5CF6 0%, #EC4899 100%)',
    mineText: '#FFFFFF',
    mineBorder: 'rgba(255, 255, 255, 0.22)',
    otherBg: 'rgba(30, 22, 54, 0.92)',
    otherText: '#F5F3FF',
    otherBorder: 'rgba(167, 139, 250, 0.36)',
    accent: '#A78BFA',
    accentText: '#DDD6FE',
    btnBg: '#8B5CF6',
    btnText: '#FFFFFF',
    quoteMineBg: 'rgba(0, 0, 0, 0.16)',
    quoteOtherBg: 'rgba(167, 139, 250, 0.15)',
    previewSwatches: ['#8B5CF6', '#EC4899', '#DDD6FE'],
  },
  {
    id: 'matcha-berry',
    name: 'Matcha Berry',
    tagline: 'Segar mint berpadu pink',
    category: 'cewe',
    mineBg: 'linear-gradient(135deg, #34D399 0%, #059669 100%)',
    mineText: '#FFFFFF',
    mineBorder: 'rgba(255, 255, 255, 0.22)',
    otherBg: 'rgba(253, 242, 248, 0.96)',
    otherText: '#3B0726',
    otherBorder: 'rgba(244, 114, 182, 0.38)',
    accent: '#F472B6',
    accentText: '#6EE7B7',
    btnBg: '#10B981',
    btnText: '#FFFFFF',
    quoteMineBg: 'rgba(0, 0, 0, 0.14)',
    quoteOtherBg: 'rgba(236, 72, 153, 0.10)',
    previewSwatches: ['#34D399', '#F472B6', '#FDF2F8'],
  },

  // 5 Tema Keren Buat Cowo
  {
    id: 'midnight-cyber',
    name: 'Midnight Cyber',
    tagline: 'Cyan elektrik & biru malam',
    category: 'cowo',
    mineBg: 'linear-gradient(135deg, #06B6D4 0%, #2563EB 100%)',
    mineText: '#FFFFFF',
    mineBorder: 'rgba(125, 211, 252, 0.25)',
    otherBg: 'rgba(12, 20, 38, 0.93)',
    otherText: '#E0F2FE',
    otherBorder: 'rgba(56, 189, 248, 0.30)',
    accent: '#22D3EE',
    accentText: '#38BDF8',
    btnBg: '#0EA5E9',
    btnText: '#FFFFFF',
    quoteMineBg: 'rgba(0, 0, 0, 0.18)',
    quoteOtherBg: 'rgba(56, 189, 248, 0.12)',
    previewSwatches: ['#06B6D4', '#2563EB', '#0C1426'],
  },
  {
    id: 'emerald-tactical',
    name: 'Emerald Tactical',
    tagline: 'Hijau stealth elegan',
    category: 'cowo',
    mineBg: 'linear-gradient(135deg, #10B981 0%, #047857 100%)',
    mineText: '#FFFFFF',
    mineBorder: 'rgba(110, 231, 183, 0.24)',
    otherBg: 'rgba(11, 26, 20, 0.93)',
    otherText: '#ECFDF5',
    otherBorder: 'rgba(52, 211, 153, 0.30)',
    accent: '#34D399',
    accentText: '#6EE7B7',
    btnBg: '#10B981',
    btnText: '#FFFFFF',
    quoteMineBg: 'rgba(0, 0, 0, 0.18)',
    quoteOtherBg: 'rgba(52, 211, 153, 0.12)',
    previewSwatches: ['#10B981', '#047857', '#0B1A14'],
  },
  {
    id: 'crimson-carbon',
    name: 'Crimson Carbon',
    tagline: 'Merah racing bertenaga',
    category: 'cowo',
    mineBg: 'linear-gradient(135deg, #EF4444 0%, #B91C1C 100%)',
    mineText: '#FFFFFF',
    mineBorder: 'rgba(252, 165, 165, 0.24)',
    otherBg: 'rgba(24, 15, 19, 0.94)',
    otherText: '#FEF2F2',
    otherBorder: 'rgba(248, 113, 113, 0.34)',
    accent: '#F87171',
    accentText: '#FCA5A5',
    btnBg: '#DC2626',
    btnText: '#FFFFFF',
    quoteMineBg: 'rgba(0, 0, 0, 0.18)',
    quoteOtherBg: 'rgba(248, 113, 113, 0.12)',
    previewSwatches: ['#EF4444', '#B91C1C', '#180F13'],
  },
  {
    id: 'cobalt-storm',
    name: 'Cobalt Storm',
    tagline: 'Biru indigo tajam',
    category: 'cowo',
    mineBg: 'linear-gradient(135deg, #4F46E5 0%, #1D4ED8 100%)',
    mineText: '#FFFFFF',
    mineBorder: 'rgba(165, 180, 252, 0.25)',
    otherBg: 'rgba(15, 21, 44, 0.93)',
    otherText: '#EEF2FF',
    otherBorder: 'rgba(129, 140, 248, 0.34)',
    accent: '#818CF8',
    accentText: '#A5B4FC',
    btnBg: '#4F46E5',
    btnText: '#FFFFFF',
    quoteMineBg: 'rgba(0, 0, 0, 0.18)',
    quoteOtherBg: 'rgba(129, 140, 248, 0.13)',
    previewSwatches: ['#4F46E5', '#1D4ED8', '#0F152C'],
  },
  {
    id: 'noir-gold',
    name: 'Noir Gold',
    tagline: 'Hitam mewah aksen emas',
    category: 'cowo',
    mineBg: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
    mineText: '#111111',
    mineBorder: 'rgba(253, 230, 138, 0.32)',
    otherBg: 'rgba(20, 18, 14, 0.95)',
    otherText: '#FEF3C7',
    otherBorder: 'rgba(251, 191, 36, 0.34)',
    accent: '#FBBF24',
    accentText: '#FCD34D',
    btnBg: '#F59E0B',
    btnText: '#111111',
    quoteMineBg: 'rgba(0, 0, 0, 0.12)',
    quoteOtherBg: 'rgba(251, 191, 36, 0.13)',
    previewSwatches: ['#F59E0B', '#D97706', '#14120E'],
  },
];

function svgTileUrl(width: number, height: number, innerSvg: string): string {
  const full = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${innerSvg}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(full)}")`;
}

export const CHAT_WALLPAPERS: ChatWallpaperPreset[] = [
  // 5 Wallpaper Lucu Buat Cewe (organic flowing hand-crafted vector patterns)
  {
    id: 'wp-sweet-ribbon',
    name: 'Sweet Hearts & Ribbon',
    tagline: 'Pita lembut, hati & kilau manis',
    category: 'cewe',
    isLightBase: false,
    backgroundColor: '#231328',
    backgroundImage: `${svgTileUrl(
      140,
      140,
      `<path d="M22 28c0-5 7-8 10-3 3-5 10-2 10 3 0 6-10 12-10 12S22 34 22 28Z" fill="none" stroke="rgba(249,168,212,0.22)" stroke-width="1.6"/>
       <path d="M88 30c9-10 22-4 13 6 9 10-4 16-13 6-9 10-22 4-13-6-9-10 4-16 13-6Z" fill="none" stroke="rgba(244,114,182,0.2)" stroke-width="1.5"/>
       <circle cx="88" cy="30" r="2.6" fill="rgba(253,224,239,0.26)"/>
       <path d="M34 94l2.5 5.5 5.5 2.5-5.5 2.5-2.5 5.5-2.5-5.5-5.5-2.5 5.5-2.5Z" fill="rgba(251,207,232,0.22)"/>
       <path d="M98 92c0-4 5.5-6.5 8-2.5 2.5-4 8-1.5 8 2.5 0 4.8-8 9.6-8 9.6s-8-4.8-8-9.6Z" fill="rgba(244,114,182,0.16)"/>
       <path d="M12 66c18-12 34 10 52-2" fill="none" stroke="rgba(249,168,212,0.14)" stroke-width="1.4" stroke-linecap="round"/>`
    )}, radial-gradient(90% 60% at 15% 15%, rgba(236, 72, 153, 0.24) 0%, transparent 65%), radial-gradient(85% 65% at 88% 85%, rgba(168, 85, 247, 0.22) 0%, transparent 70%), linear-gradient(160deg, #2B132F 0%, #1B1024 55%, #27132D 100%)`,
    backgroundSize: '140px 140px, 100% 100%, 100% 100%, 100% 100%',
    backgroundRepeat: 'repeat, no-repeat, no-repeat, no-repeat',
    previewSwatch: 'linear-gradient(135deg, #EC4899 0%, #6B21A8 100%)',
  },
  {
    id: 'wp-fluffy-cloud',
    name: 'Fluffy Cloud & Moon',
    tagline: 'Awan empuk & bulan sabit',
    category: 'cewe',
    isLightBase: false,
    backgroundColor: '#1E1B3A',
    backgroundImage: `${svgTileUrl(
      150,
      150,
      `<path d="M22 46h32c6 0 10-4 10-9.5 0-5-4-9-9-9.4-1.5-5.8-6.8-10-13-10-7.2 0-13 5.5-13.5 12.5C22.5 30.5 18 34.8 18 40c0 3.5 2.5 6 4 6Z" fill="rgba(221,214,254,0.13)" stroke="rgba(221,214,254,0.22)" stroke-width="1.3"/>
       <path d="M112 32a11 11 0 1 0 12 14.5 9 9 0 1 1-12-14.5Z" fill="rgba(253,224,71,0.22)"/>
       <path d="M98 104h26c4.5 0 8-3.2 8-7.4 0-4-3.2-7.2-7.2-7.5-1.2-4.6-5.4-7.9-10.3-7.9-5.8 0-10.4 4.3-10.8 9.8-4.5.7-7.7 4.2-7.7 8.3 0 2.8 1.6 4.7 2 4.7Z" fill="rgba(249,168,212,0.12)" stroke="rgba(249,168,212,0.2)" stroke-width="1.2"/>
       <circle cx="44" cy="108" r="2" fill="rgba(255,255,255,0.28)"/>
       <circle cx="72" cy="72" r="1.6" fill="rgba(253,224,71,0.30)"/>
       <path d="M36 88l2 4 4 2-4 2-2 4-2-4-4-2 4-2Z" fill="rgba(221,214,254,0.24)"/>`
    )}, radial-gradient(85% 55% at 80% 10%, rgba(167, 139, 250, 0.28) 0%, transparent 65%), radial-gradient(80% 55% at 18% 90%, rgba(244, 114, 182, 0.22) 0%, transparent 65%), linear-gradient(170deg, #1E183D 0%, #2B1E4A 50%, #191532 100%)`,
    backgroundSize: '150px 150px, 100% 100%, 100% 100%, 100% 100%',
    backgroundRepeat: 'repeat, no-repeat, no-repeat, no-repeat',
    previewSwatch: 'linear-gradient(135deg, #8B5CF6 0%, #312E81 100%)',
  },
  {
    id: 'wp-sakura-breeze',
    name: 'Sakura Breeze',
    tagline: 'Kelopak bunga sakura melayang',
    category: 'cewe',
    isLightBase: true,
    backgroundColor: '#FFE8F0',
    backgroundImage: `${svgTileUrl(
      144,
      144,
      `<g transform="translate(36,36)">
         <path d="M0-14c5 4 6 10 0 14-6-4-5-10 0-14Z" fill="rgba(244,63,94,0.18)"/>
         <path d="M13-4c-1 6-6 9-13 4 5-5 10-7 13-4Z" fill="rgba(251,113,133,0.20)"/>
         <path d="M8 12c-6 0-10-4-8-12 7 3 10 7 8 12Z" fill="rgba(244,63,94,0.16)"/>
         <path d="M-8 12c-2-5 1-9 8-12 2 8-2 12-8 12Z" fill="rgba(251,113,133,0.18)"/>
         <path d="M-13-4c3-3 8-1 13 4-7 5-12 2-13-4Z" fill="rgba(244,63,94,0.15)"/>
         <circle cx="0" cy="0" r="2.3" fill="rgba(225,29,72,0.26)"/>
       </g>
       <path d="M98 28c6 1 9 6 4 11-5 3-10 0-9-6 1-3 3-5 5-5Z" fill="rgba(244,114,182,0.22)"/>
       <path d="M92 98c7-3 12 1 10 8-4 5-11 3-12-3 0-2 1-4 2-5Z" fill="rgba(251,113,133,0.22)"/>
       <path d="M16 112c22-14 42 8 64-6" fill="none" stroke="rgba(244,114,182,0.18)" stroke-width="1.3" stroke-linecap="round"/>`
    )}, radial-gradient(80% 55% at 15% 15%, rgba(255, 255, 255, 0.72) 0%, transparent 60%), radial-gradient(85% 65% at 85% 85%, rgba(253, 164, 175, 0.45) 0%, transparent 65%), linear-gradient(160deg, #FFF1F5 0%, #FFE4EC 55%, #FCE7F3 100%)`,
    backgroundSize: '144px 144px, 100% 100%, 100% 100%, 100% 100%',
    backgroundRepeat: 'repeat, no-repeat, no-repeat, no-repeat',
    previewSwatch: 'linear-gradient(135deg, #FDA4AF 0%, #FCE7F3 100%)',
  },
  {
    id: 'wp-strawberry-boba',
    name: 'Strawberry Cream',
    tagline: 'Stroberi lucu & swirl krim',
    category: 'cewe',
    isLightBase: true,
    backgroundColor: '#FFF0EC',
    backgroundImage: `${svgTileUrl(
      140,
      140,
      `<path d="M32 32c6-6 14 0 11 9-2 6-8 11-11 11s-9-5-11-11c-3-9 5-15 11-9Z" fill="rgba(244,63,94,0.17)" stroke="rgba(225,29,72,0.24)" stroke-width="1.3"/>
       <path d="M27 27l5 4 5-4" fill="none" stroke="rgba(16,185,129,0.32)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
       <circle cx="96" cy="40" r="7" fill="rgba(251,146,60,0.18)"/>
       <circle cx="110" cy="48" r="5" fill="rgba(244,114,182,0.20)"/>
       <circle cx="98" cy="54" r="4" fill="rgba(251,113,133,0.22)"/>
       <path d="M62 96c0-10 16-10 16 0 0 8-16 8-16 16 0 6 12 8 18 2" fill="none" stroke="rgba(251,146,60,0.22)" stroke-width="1.6" stroke-linecap="round"/>
       <circle cx="24" cy="104" r="3" fill="rgba(244,114,182,0.24)"/>`
    )}, radial-gradient(80% 55% at 85% 20%, rgba(254, 215, 170, 0.55) 0%, transparent 65%), radial-gradient(75% 60% at 20% 80%, rgba(254, 205, 211, 0.58) 0%, transparent 65%), linear-gradient(155deg, #FFF5F2 0%, #FFEAE6 50%, #FFF0F6 100%)`,
    backgroundSize: '140px 140px, 100% 100%, 100% 100%, 100% 100%',
    backgroundRepeat: 'repeat, no-repeat, no-repeat, no-repeat',
    previewSwatch: 'linear-gradient(135deg, #FB7185 0%, #FDBA74 100%)',
  },
  {
    id: 'wp-butterfly-garden',
    name: 'Butterfly Garden',
    tagline: 'Kupu-kupu pastel & sulur bunga',
    category: 'cewe',
    isLightBase: false,
    backgroundColor: '#1B1A2E',
    backgroundImage: `${svgTileUrl(
      148,
      148,
      `<g transform="translate(38,42)">
         <path d="M0 0c-10-12-20-6-14 5-6 6 2 14 14 2Z" fill="rgba(244,114,182,0.18)" stroke="rgba(249,168,212,0.26)" stroke-width="1.2"/>
         <path d="M0 0c10-12 20-6 14 5 6 6-2 14-14 2Z" fill="rgba(167,139,250,0.18)" stroke="rgba(221,214,254,0.26)" stroke-width="1.2"/>
         <line x1="0" y1="-6" x2="0" y2="8" stroke="rgba(255,255,255,0.28)" stroke-width="1.4" stroke-linecap="round"/>
       </g>
       <g transform="translate(108,104) rotate(-18)">
         <path d="M0 0c-8-10-16-4-11 4-5 5 2 11 11 2Z" fill="rgba(110,231,183,0.16)" stroke="rgba(110,231,183,0.24)" stroke-width="1.1"/>
         <path d="M0 0c8-10 16-4 11 4 5 5-2 11-11 2Z" fill="rgba(244,114,182,0.16)" stroke="rgba(249,168,212,0.24)" stroke-width="1.1"/>
       </g>
       <path d="M84 26c16 14 18 32 38 40" fill="none" stroke="rgba(167,139,250,0.17)" stroke-width="1.3" stroke-linecap="round"/>
       <circle cx="30" cy="112" r="2.2" fill="rgba(249,168,212,0.28)"/>`
    )}, radial-gradient(85% 60% at 20% 20%, rgba(192, 132, 252, 0.24) 0%, transparent 65%), radial-gradient(85% 60% at 85% 80%, rgba(52, 211, 153, 0.16) 0%, transparent 65%), linear-gradient(160deg, #1A162B 0%, #241934 55%, #161E29 100%)`,
    backgroundSize: '148px 148px, 100% 100%, 100% 100%, 100% 100%',
    backgroundRepeat: 'repeat, no-repeat, no-repeat, no-repeat',
    previewSwatch: 'linear-gradient(135deg, #C084FC 0%, #34D399 100%)',
  },

  // 5 Wallpaper Keren Buat Cowo (organic topographic contours, orbits, liquid waves, sleek circuit, aurora)
  {
    id: 'wp-topo-stealth',
    name: 'Topographic Stealth',
    tagline: 'Garis kontur peta gelap futuristik',
    category: 'cowo',
    isLightBase: false,
    backgroundColor: '#0A0F18',
    backgroundImage: `${svgTileUrl(
      180,
      180,
      `<path d="M-20 40c35-25 75 18 115-8s68-30 105 4" fill="none" stroke="rgba(56,189,248,0.14)" stroke-width="1.3"/>
       <path d="M-20 75c42-28 84 22 126-4s64-34 96 6" fill="none" stroke="rgba(56,189,248,0.10)" stroke-width="1.2"/>
       <path d="M-20 112c38-22 76 16 118-6s66-26 102 8" fill="none" stroke="rgba(56,189,248,0.14)" stroke-width="1.3"/>
       <path d="M-20 148c40-26 80 18 122-8s62-24 98 6" fill="none" stroke="rgba(56,189,248,0.09)" stroke-width="1.1"/>
       <ellipse cx="92" cy="86" rx="34" ry="20" transform="rotate(-14 92 86)" fill="none" stroke="rgba(34,211,238,0.15)" stroke-width="1.2"/>
       <ellipse cx="92" cy="86" rx="18" ry="10" transform="rotate(-14 92 86)" fill="none" stroke="rgba(34,211,238,0.18)" stroke-width="1.1"/>`
    )}, radial-gradient(80% 55% at 50% 0%, rgba(14, 165, 233, 0.16) 0%, transparent 70%), linear-gradient(170deg, #090D16 0%, #0F172A 55%, #070B12 100%)`,
    backgroundSize: '180px 180px, 100% 100%, 100% 100%',
    backgroundRepeat: 'repeat, no-repeat, no-repeat',
    previewSwatch: 'linear-gradient(135deg, #0EA5E9 0%, #090D16 100%)',
  },
  {
    id: 'wp-nebula-orbit',
    name: 'Deep Nebula Orbit',
    tagline: 'Orbit planet, rasi bintang & kosmos',
    category: 'cowo',
    isLightBase: false,
    backgroundColor: '#090915',
    backgroundImage: `${svgTileUrl(
      170,
      170,
      `<ellipse cx="85" cy="85" rx="58" ry="24" transform="rotate(-24 85 85)" fill="none" stroke="rgba(129,140,248,0.16)" stroke-width="1.2"/>
       <ellipse cx="85" cy="85" rx="36" ry="14" transform="rotate(18 85 85)" fill="none" stroke="rgba(56,189,248,0.14)" stroke-width="1.1"/>
       <circle cx="85" cy="85" r="7.5" fill="rgba(99,102,241,0.22)" stroke="rgba(165,180,252,0.28)" stroke-width="1.2"/>
       <circle cx="128" cy="48" r="2.2" fill="rgba(56,189,248,0.34)"/>
       <circle cx="34" cy="40" r="1.6" fill="rgba(255,255,255,0.26)"/>
       <circle cx="144" cy="132" r="1.8" fill="rgba(255,255,255,0.22)"/>
       <path d="M22 132l24-18 18 12" fill="none" stroke="rgba(129,140,248,0.14)" stroke-width="1" stroke-dasharray="3 4"/>`
    )}, radial-gradient(85% 60% at 85% 15%, rgba(79, 70, 229, 0.24) 0%, transparent 65%), radial-gradient(75% 60% at 15% 85%, rgba(6, 182, 212, 0.18) 0%, transparent 65%), linear-gradient(165deg, #070812 0%, #101430 52%, #080A14 100%)`,
    backgroundSize: '170px 170px, 100% 100%, 100% 100%, 100% 100%',
    backgroundRepeat: 'repeat, no-repeat, no-repeat, no-repeat',
    previewSwatch: 'linear-gradient(135deg, #4F46E5 0%, #090915 100%)',
  },
  {
    id: 'wp-ocean-waves',
    name: 'Midnight Ocean Waves',
    tagline: 'Ombak laut dalam berlapis',
    category: 'cowo',
    isLightBase: false,
    backgroundColor: '#06151C',
    backgroundImage: `${svgTileUrl(
      160,
      120,
      `<path d="M0 32c22-18 42 18 64 0s42-18 64 0 24 12 32 0" fill="none" stroke="rgba(52,211,153,0.16)" stroke-width="1.6" stroke-linecap="round"/>
       <path d="M0 64c22-18 42 18 64 0s42-18 64 0 24 12 32 0" fill="none" stroke="rgba(45,212,191,0.14)" stroke-width="1.4" stroke-linecap="round"/>
       <path d="M0 96c22-18 42 18 64 0s42-18 64 0 24 12 32 0" fill="none" stroke="rgba(56,189,248,0.13)" stroke-width="1.4" stroke-linecap="round"/>`
    )}, radial-gradient(90% 60% at 20% 10%, rgba(16, 185, 129, 0.18) 0%, transparent 65%), radial-gradient(80% 65% at 85% 90%, rgba(14, 165, 233, 0.20) 0%, transparent 65%), linear-gradient(175deg, #06141A 0%, #0A212C 55%, #061217 100%)`,
    backgroundSize: '160px 120px, 100% 100%, 100% 100%, 100% 100%',
    backgroundRepeat: 'repeat, no-repeat, no-repeat, no-repeat',
    previewSwatch: 'linear-gradient(135deg, #10B981 0%, #0A212C 100%)',
  },
  {
    id: 'wp-cyber-trace',
    name: 'Cyber Trace',
    tagline: 'Jalur sirkuit neon rapi & tajam',
    category: 'cowo',
    isLightBase: false,
    backgroundColor: '#120B12',
    backgroundImage: `${svgTileUrl(
      150,
      150,
      `<path d="M12 24h36l16 16h34" fill="none" stroke="rgba(248,113,113,0.16)" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
       <circle cx="98" cy="40" r="3" fill="rgba(248,113,113,0.28)"/>
       <path d="M138 110H98L82 94H42" fill="none" stroke="rgba(251,146,60,0.14)" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
       <circle cx="42" cy="94" r="3" fill="rgba(251,146,60,0.24)"/>
       <path d="M24 128l22-22" fill="none" stroke="rgba(248,113,113,0.13)" stroke-width="1.3" stroke-linecap="round"/>
       <circle cx="24" cy="128" r="2.2" fill="rgba(248,113,113,0.25)"/>`
    )}, radial-gradient(80% 55% at 85% 15%, rgba(239, 68, 68, 0.18) 0%, transparent 65%), radial-gradient(80% 55% at 15% 85%, rgba(245, 158, 11, 0.12) 0%, transparent 65%), linear-gradient(160deg, #130B0F 0%, #1C1016 50%, #0E0B10 100%)`,
    backgroundSize: '150px 150px, 100% 100%, 100% 100%, 100% 100%',
    backgroundRepeat: 'repeat, no-repeat, no-repeat, no-repeat',
    previewSwatch: 'linear-gradient(135deg, #EF4444 0%, #130B0F 100%)',
  },
  {
    id: 'wp-arctic-aurora',
    name: 'Arctic Aurora',
    tagline: 'Pita cahaya kutub utara & emas malam',
    category: 'cowo',
    isLightBase: false,
    backgroundColor: '#0A0E14',
    backgroundImage: `${svgTileUrl(
      180,
      180,
      `<path d="M-10 140C40 85 95 110 145 45c20-26 35-32 45-35" fill="none" stroke="rgba(251,191,36,0.14)" stroke-width="2.2" stroke-linecap="round"/>
       <path d="M-10 165C45 108 100 132 152 65c18-24 32-30 38-32" fill="none" stroke="rgba(52,211,153,0.13)" stroke-width="1.6" stroke-linecap="round"/>
       <path d="M25 22l12 20-22 4Z" fill="none" stroke="rgba(251,191,36,0.16)" stroke-width="1.2" stroke-linejoin="round"/>
       <circle cx="132" cy="136" r="2" fill="rgba(251,191,36,0.28)"/>`
    )}, radial-gradient(90% 60% at 15% 15%, rgba(16, 185, 129, 0.16) 0%, transparent 65%), radial-gradient(85% 60% at 85% 85%, rgba(245, 158, 11, 0.16) 0%, transparent 65%), linear-gradient(165deg, #090C12 0%, #101720 55%, #12100B 100%)`,
    backgroundSize: '180px 180px, 100% 100%, 100% 100%, 100% 100%',
    backgroundRepeat: 'repeat, no-repeat, no-repeat, no-repeat',
    previewSwatch: 'linear-gradient(135deg, #F59E0B 0%, #090C12 100%)',
  },
];

const STORAGE_PREFIX = 'nz_chat_appearance_v2_';

export function getChatThemeById(id?: string | null): ChatThemePreset | null {
  if (!id) return null;
  return CHAT_THEMES.find((t) => t.id === id) || null;
}

export function getChatWallpaperById(id?: string | null): ChatWallpaperPreset | null {
  if (!id) return null;
  return CHAT_WALLPAPERS.find((w) => w.id === id) || null;
}

export function getChatAppearanceRoomKey(
  myId: string,
  targetType: 'dm' | 'group',
  targetId: string
): string {
  if (targetType === 'group') return `group:${targetId}`;
  return `dm:${[myId, targetId].sort().join(':')}`;
}

export function normalizeChatAppearance(raw: unknown): ChatAppearanceConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawTheme = typeof obj.chatThemeId === 'string' ? obj.chatThemeId : null;
  const rawWallpaper = typeof obj.wallpaperId === 'string' ? obj.wallpaperId : null;
  const rawCustomUrl =
    typeof obj.customWallpaperUrl === 'string' ? obj.customWallpaperUrl.trim() : '';
  const validCustomUrl =
    rawCustomUrl.startsWith('data:image/') ||
    rawCustomUrl.startsWith('https://') ||
    rawCustomUrl.startsWith('http://') ||
    rawCustomUrl.startsWith('/uploads/')
      ? rawCustomUrl
      : null;

  return {
    chatThemeId: rawTheme && getChatThemeById(rawTheme) ? rawTheme : null,
    wallpaperId:
      !validCustomUrl && rawWallpaper && getChatWallpaperById(rawWallpaper) ? rawWallpaper : null,
    customWallpaperUrl: validCustomUrl,
    wallpaperDim: typeof obj.wallpaperDim === 'boolean' ? obj.wallpaperDim : true,
  };
}

export function loadChatAppearance(
  playerId?: string | null,
  roomKey?: string | null
): ChatAppearanceConfig {
  if (typeof window === 'undefined' || !playerId) return DEFAULT_CHAT_APPEARANCE;
  try {
    const suffix = roomKey ? `${playerId}_${roomKey}` : playerId;
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${suffix}`);
    if (!raw) return DEFAULT_CHAT_APPEARANCE;
    return normalizeChatAppearance(JSON.parse(raw));
  } catch {
    return DEFAULT_CHAT_APPEARANCE;
  }
}

export function saveChatAppearance(
  playerId: string | null | undefined,
  config: ChatAppearanceConfig,
  roomKey?: string | null
): { ok: boolean; error?: string } {
  if (typeof window === 'undefined' || !playerId) return { ok: true };
  try {
    const suffix = roomKey ? `${playerId}_${roomKey}` : playerId;
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${suffix}`,
      JSON.stringify(normalizeChatAppearance(config))
    );
    return { ok: true };
  } catch {
    return { ok: true };
  }
}

const PERSONAL_THEME_PREFIX = 'nz_personal_chat_theme_v1_';

export function loadPersonalChatTheme(
  playerId?: string | null,
  roomKey?: string | null
): string | null {
  if (typeof window === 'undefined' || !playerId) return null;
  try {
    const suffix = roomKey ? `${playerId}_${roomKey}` : playerId;
    const raw = window.localStorage.getItem(`${PERSONAL_THEME_PREFIX}${suffix}`);
    if (!raw) return null;
    return getChatThemeById(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function savePersonalChatTheme(
  playerId: string | null | undefined,
  themeId: string | null,
  roomKey?: string | null
) {
  if (typeof window === 'undefined' || !playerId) return;
  try {
    const suffix = roomKey ? `${playerId}_${roomKey}` : playerId;
    if (themeId && getChatThemeById(themeId)) {
      window.localStorage.setItem(`${PERSONAL_THEME_PREFIX}${suffix}`, themeId);
    } else {
      window.localStorage.removeItem(`${PERSONAL_THEME_PREFIX}${suffix}`);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function compressGalleryWallpaper(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca foto dari galeri'));
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid'));
      img.onload = () => {
        try {
          const maxEdge = 1280;
          const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          let out = canvas.toDataURL('image/jpeg', 0.84);
          if (out.length > 900_000) {
            out = canvas.toDataURL('image/jpeg', 0.68);
          }
          resolve(out);
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}
