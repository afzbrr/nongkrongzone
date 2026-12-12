// server.ts
import "dotenv/config";
import express from "express";
import http from "http";
import path2 from "path";
import fs2 from "fs";
import os from "os";
import crypto2 from "crypto";
import zlib from "zlib";
import { spawn } from "child_process";
import { Readable } from "stream";
import { WebSocketServer, WebSocket } from "ws";

// src/db/sqliteCompat.ts
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";
import { createClient } from "@supabase/supabase-js";

// src/db/bordersSeed.ts
var DEFAULT_BORDERS_CATALOG = [
  // OWNER
  {
    id: "FAIZ_OWNER",
    name: "FAIZ GANTENG",
    category: "OWNER",
    price_coins: 0,
    is_owner_only: true,
    css_ring: "conic-gradient(from 0deg, #D4AF37, #FF9F0A, #FEF08A, #8B5CF6, #FF9F0A, #D4AF37)",
    icon_emoji: "\u{1F451}"
  },
  {
    id: "FAIZ_SPIDERMAN",
    name: "FAIZ SPIDERMAN",
    category: "OWNER",
    price_coins: 99999,
    is_owner_only: true,
    css_ring: "conic-gradient(from 0deg, #DC2626 0deg 172deg, #2563EB 180deg 352deg, #DC2626 360deg)",
    icon_emoji: "\u{1F577}\uFE0F"
  },
  // Prestasi
  {
    id: "PEMULA",
    name: "PEMULA",
    category: "Prestasi",
    price_coins: 100,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #52525B, #E4E4E7, #FFFFFF, #71717A, #D4D4D8, #52525B)",
    icon_emoji: "\u2728"
  },
  {
    id: "RAJIN_NONGKRONG",
    name: "RAJIN NONGKRONG",
    category: "Prestasi",
    price_coins: 250,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #15803D, #30D158, #DCFCE7, #22C55E, #15803D)",
    icon_emoji: "\u2615"
  },
  {
    id: "SEMANGAT_BARA",
    name: "SEMANGAT BARA",
    category: "Prestasi",
    price_coins: 400,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #EA580C, #FF9F0A, #FEF08A, #FF453A, #EA580C)",
    icon_emoji: "\u{1F525}"
  },
  {
    id: "SETIA_NONGKRONG",
    name: "SETIA NONGKRONG",
    category: "Prestasi",
    price_coins: 650,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #0A84FF, #64D2FF, #1D4ED8, #38BDF8, #0A84FF)",
    icon_emoji: "\u{1F499}"
  },
  {
    id: "GARUDA_NUSANTARA",
    name: "GARUDA NUSANTARA",
    category: "Prestasi",
    price_coins: 900,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FF453A 0deg 90deg, #FFFFFF 90deg 180deg, #DC2626 180deg 270deg, #FFFFFF 270deg 360deg)",
    icon_emoji: "\u{1F985}"
  },
  {
    id: "LEGENDA_NONGKRONG",
    name: "LEGENDA NONGKRONG",
    category: "Prestasi",
    price_coins: 2500,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #92400E, #FFD60A, #FEF08A, #F59E0B, #92400E)",
    icon_emoji: "\u{1F3C6}"
  },
  // Hari Besar
  {
    id: "LEBARAN",
    name: "LEBARAN",
    category: "Hari Besar",
    price_coins: 500,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #15803D, #30D158, #FFD60A, #4ADE80, #FFD60A, #15803D)",
    icon_emoji: "\u{1F319}"
  },
  {
    id: "TAHUN_BARU",
    name: "TAHUN BARU",
    category: "Hari Besar",
    price_coins: 500,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #B45309, #FFD60A, #FEF08A, #F59E0B, #B45309)",
    icon_emoji: "\u{1F386}"
  },
  {
    id: "NATAL",
    name: "NATAL",
    category: "Hari Besar",
    price_coins: 500,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FF453A 0deg 60deg, #30D158 60deg 120deg, #FFFFFF 120deg 180deg, #FF453A 180deg 240deg, #30D158 240deg 300deg, #FFD60A 300deg 360deg)",
    icon_emoji: "\u{1F384}"
  },
  {
    id: "HALLOWEEN",
    name: "HALLOWEEN",
    category: "Hari Besar",
    price_coins: 600,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FF9F0A, #EA580C, #BF5AF2, #6B21A8, #FF9F0A)",
    icon_emoji: "\u{1F383}"
  },
  {
    id: "VALENTINE",
    name: "VALENTINE",
    category: "Hari Besar",
    price_coins: 650,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FF375F, #FDA4AF, #E11D48, #FF85A1, #FF375F)",
    icon_emoji: "\u{1F49D}"
  },
  {
    id: "KEMERDEKAAN",
    name: "KEMERDEKAAN",
    category: "Hari Besar",
    price_coins: 500,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FF453A, #FFFFFF, #DC2626, #FFFFFF, #FF453A)",
    icon_emoji: "\u{1F1EE}\u{1F1E9}"
  },
  // Lucu
  {
    id: "PINKY_CANDY",
    name: "PINKY CANDY",
    category: "Lucu",
    price_coins: 450,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FF375F, #FBCFE8, #FF6B9D, #FFFFFF, #FF375F)",
    icon_emoji: "\u{1F36C}"
  },
  {
    id: "UNGU_KAWAII",
    name: "UNGU KAWAII",
    category: "Lucu",
    price_coins: 450,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #A855F7, #F5D0FE, #C084FC, #EDE9FE, #A855F7)",
    icon_emoji: "\u{1F47E}"
  },
  {
    id: "LUCU_BEAR",
    name: "LUCU BEAR",
    category: "Lucu",
    price_coins: 650,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #A47148, #D4A373, #FAEDCD, #C68B59, #A47148)",
    icon_emoji: "\u{1F9F8}"
  },
  {
    id: "LUCU_CAT",
    name: "LUCU CAT",
    category: "Lucu",
    price_coins: 750,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #EC4899, #FBCFE8, #FFFFFF, #F472B6, #EC4899)",
    icon_emoji: "\u{1F431}"
  },
  {
    id: "LUCU_BUNNY",
    name: "LUCU BUNNY",
    category: "Lucu",
    price_coins: 750,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FFFFFF, #FCE7F3, #E5E7EB, #FFFFFF, #FDE68A, #FFFFFF)",
    icon_emoji: "\u{1F430}"
  },
  {
    id: "SAKURA_PINK",
    name: "SAKURA PINK",
    category: "Lucu",
    price_coins: 3800,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FFF1F2, #FBCFE8, #F472B6, #FDA4AF, #FFF1F2)",
    icon_emoji: "\u{1F338}"
  },
  {
    id: "KUCING_PITA_PINK",
    name: "KUCING PITA PINK",
    category: "Lucu",
    price_coins: 3800,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FDF2F8, #F472B6, #EC4899, #FBCFE8, #F9A8D4)",
    icon_emoji: "\u{1F380}"
  },
  // Aesthetic
  {
    id: "AESTHETIC_PINK",
    name: "AESTHETIC PINK",
    category: "Aesthetic",
    price_coins: 800,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #F9A8D4, #FCE7F3, #F472B6, #FFF1F2, #F9A8D4)",
    icon_emoji: "\u{1F337}"
  },
  {
    id: "AESTHETIC_BLUE",
    name: "AESTHETIC BLUE",
    category: "Aesthetic",
    price_coins: 800,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #93C5FD, #E0F2FE, #60A5FA, #F0F9FF, #93C5FD)",
    icon_emoji: "\u{1FA75}"
  },
  {
    id: "AESTHETIC_SAGE",
    name: "AESTHETIC SAGE",
    category: "Aesthetic",
    price_coins: 850,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #6B9080, #A4C3B2, #EAF4F4, #84A98C, #6B9080)",
    icon_emoji: "\u{1F33F}"
  },
  {
    id: "AURORA_BOREALIS",
    name: "AURORA BOREALIS",
    category: "Aesthetic",
    price_coins: 1200,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #64D2FF, #34D399, #BF5AF2, #FF375F, #64D2FF)",
    icon_emoji: "\u{1F30C}"
  },
  {
    id: "KRISTAL_ES",
    name: "KRISTAL ES",
    category: "Aesthetic",
    price_coins: 1400,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #38BDF8, #E0F2FE, #5E5CE6, #BAE6FD, #38BDF8)",
    icon_emoji: "\u2744\uFE0F"
  },
  {
    id: "LUAR_ANGKASA",
    name: "LUAR ANGKASA",
    category: "Aesthetic",
    price_coins: 1600,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #312E81, #5E5CE6, #0A84FF, #BF5AF2, #312E81)",
    icon_emoji: "\u{1FA90}"
  },
  {
    id: "GALAXY",
    name: "GALAXY",
    category: "Aesthetic",
    price_coins: 1900,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #6D28D9, #BF5AF2, #EC4899, #3B82F6, #6D28D9)",
    icon_emoji: "\u{1F320}"
  },
  // Elegant
  {
    id: "ELEGANT_GOLD",
    name: "ELEGANT GOLD",
    category: "Elegant",
    price_coins: 2200,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #92400E, #FDE68A, #D4AF37, #FFFBEB, #B45309, #FDE68A, #92400E)",
    icon_emoji: "\u2728"
  },
  {
    id: "ELEGANT_BLACK",
    name: "ELEGANT BLACK",
    category: "Elegant",
    price_coins: 2e3,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #09090B, #27272A, #E4E4E7, #18181B, #A1A1AA, #09090B)",
    icon_emoji: "\u{1F5A4}"
  },
  {
    id: "SULTAN",
    name: "SULTAN",
    category: "Elegant",
    price_coins: 5e3,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #78350F, #FFD60A, #FFFBEB, #F59E0B, #D4AF37, #78350F)",
    icon_emoji: "\u{1F48E}"
  },
  // Toko 3D
  {
    id: "CYBER_BLUE",
    name: "CYBER BLUE",
    category: "Toko 3D",
    price_coins: 1800,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #0A84FF, #00F0FF, #1D4ED8, #64D2FF, #0A84FF)",
    icon_emoji: "\u{1F4A0}"
  },
  {
    id: "API_PHOENIX",
    name: "API PHOENIX",
    category: "Toko 3D",
    price_coins: 2600,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #DC2626, #FF453A, #FF9F0A, #FDE047, #DC2626)",
    icon_emoji: "\u{1F525}"
  },
  {
    id: "NAGA",
    name: "NAGA",
    category: "Toko 3D",
    price_coins: 3200,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #065F46, #30D158, #A3E635, #10B981, #065F46)",
    icon_emoji: "\u{1F409}"
  },
  {
    id: "PETIR_COOL",
    name: "PETIR STORM",
    category: "Toko 3D",
    price_coins: 4200,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #090D16, #38BDF8, #00F0FF, #2563EB, #E0F2FE, #090D16)",
    icon_emoji: "\u26A1"
  },
  {
    id: "SAMURAI_COOL",
    name: "SAMURAI SHOGUN",
    category: "Toko 3D",
    price_coins: 4600,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #09090B, #DC2626, #FACC15, #991B1B, #FDE047, #09090B)",
    icon_emoji: "\u2694\uFE0F"
  },
  {
    id: "ELANG_EMAS",
    name: "ELANG EMAS",
    category: "Toko 3D",
    price_coins: 4800,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #1C1917, #D4AF37, #FEF08A, #F59E0B, #B45309, #1C1917)",
    icon_emoji: "\u{1F985}"
  },
  // Superhero
  {
    id: "IRONMAN",
    name: "IRONMAN",
    category: "Superhero",
    price_coins: 2400,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #B91C1C, #FFD60A, #DC2626, #38BDF8, #FFD60A, #B91C1C)",
    icon_emoji: "\u{1F9BE}"
  },
  {
    id: "BATMAN",
    name: "BATMAN",
    category: "Superhero",
    price_coins: 2400,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #111113, #FACC15, #27272A, #EAB308, #111113)",
    icon_emoji: "\u{1F987}"
  },
  // Olahraga
  {
    id: "BOLA",
    name: "BOLA",
    category: "Olahraga",
    price_coins: 700,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FFFFFF 0deg 60deg, #111113 60deg 120deg, #FFFFFF 120deg 180deg, #111113 180deg 240deg, #FFFFFF 240deg 300deg, #111113 300deg 360deg)",
    icon_emoji: "\u26BD"
  },
  {
    id: "BASKET",
    name: "BASKET",
    category: "Olahraga",
    price_coins: 700,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #EA580C, #FB923C, #18181B, #F97316, #EA580C)",
    icon_emoji: "\u{1F3C0}"
  },
  {
    id: "VOLI",
    name: "VOLI",
    category: "Olahraga",
    price_coins: 700,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FFFFFF 0deg 120deg, #FACC15 120deg 240deg, #2563EB 240deg 360deg)",
    icon_emoji: "\u{1F3D0}"
  },
  {
    id: "BADMINTON",
    name: "BADMINTON",
    category: "Olahraga",
    price_coins: 700,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FFFFFF, #22C55E, #DCFCE7, #16A34A, #FFFFFF)",
    icon_emoji: "\u{1F3F8}"
  },
  {
    id: "TENIS",
    name: "TENIS",
    category: "Olahraga",
    price_coins: 700,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #65A30D, #BEF264, #FFFFFF, #A3E635, #65A30D)",
    icon_emoji: "\u{1F3BE}"
  },
  {
    id: "RENANG",
    name: "RENANG",
    category: "Olahraga",
    price_coins: 700,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #0369A1, #38BDF8, #BAE6FD, #0284C7, #0369A1)",
    icon_emoji: "\u{1F3CA}"
  },
  // Game & Gamers
  {
    id: "ESPORT",
    name: "E-SPORT",
    category: "Game",
    price_coins: 1200,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #7C3AED, #EC4899, #C084FC, #F472B6, #7C3AED)",
    icon_emoji: "\u{1F3AE}"
  },
  {
    id: "ML",
    name: "ML",
    category: "Game",
    price_coins: 1500,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #1E3A8A, #FFD60A, #1D4ED8, #F59E0B, #1E3A8A)",
    icon_emoji: "\u2694\uFE0F"
  },
  {
    id: "FF",
    name: "FF",
    category: "Game",
    price_coins: 1500,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #DC2626, #FF9F0A, #FACC15, #FF453A, #DC2626)",
    icon_emoji: "\u{1F525}"
  },
  {
    id: "GAMERS_NEON",
    name: "GAMERS NEON",
    category: "Gamers",
    price_coins: 1800,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FF0055, #FF9F0A, #00FF88, #00AAFF, #BF5AF2, #FF0055)",
    icon_emoji: "\u{1F579}\uFE0F"
  },
  {
    id: "GAMERS_PRO",
    name: "GAMERS PRO",
    category: "Gamers",
    price_coins: 2200,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #111113, #DC2626, #FF453A, #18181B, #FF9F0A, #DC2626, #111113)",
    icon_emoji: "\u{1F3AF}"
  },
  // Couple Cowo / Cewe
  {
    id: "COUPLE_KING",
    name: "COUPLE KING",
    category: "Couple Cowo",
    price_coins: 1600,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #1E3A8A, #2563EB, #FFD60A, #3B82F6, #1E40AF, #1E3A8A)",
    icon_emoji: "\u{1F934}"
  },
  {
    id: "COUPLE_MOON_COWO",
    name: "COUPLE MOON COWO",
    category: "Couple Cowo",
    price_coins: 1600,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #0F172A, #1E3A8A, #38BDF8, #1D4ED8, #0F172A)",
    icon_emoji: "\u{1F311}"
  },
  {
    id: "COUPLE_QUEEN",
    name: "COUPLE QUEEN",
    category: "Couple Cewe",
    price_coins: 1600,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #DB2777, #F472B6, #FFD60A, #F9A8D4, #EC4899, #DB2777)",
    icon_emoji: "\u{1F478}"
  },
  {
    id: "COUPLE_MOON_CEWE",
    name: "COUPLE MOON CEWE",
    category: "Couple Cewe",
    price_coins: 1600,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #9333EA, #D8B4FE, #F5D0FE, #A855F7, #9333EA)",
    icon_emoji: "\u{1F319}"
  },
  // Kpopers
  {
    id: "KPOP_LIGHTSTICK",
    name: "KPOP LIGHTSTICK",
    category: "Kpopers",
    price_coins: 1500,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FFFFFF, #F472B6, #38BDF8, #A855F7, #FFFFFF, #EC4899)",
    icon_emoji: "\u{1F3A4}"
  },
  {
    id: "KPOP_PINK",
    name: "KPOP PINK",
    category: "Kpopers",
    price_coins: 1500,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #EC4899, #A855F7, #F9A8D4, #C084FC, #EC4899)",
    icon_emoji: "\u{1F496}"
  },
  // Musik
  {
    id: "ROCKSTAR",
    name: "ROCKSTAR GUITAR",
    category: "Musik",
    price_coins: 4500,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #09090B, #EF4444, #FACC15, #F97316)",
    icon_emoji: "\u{1F3B8}"
  },
  {
    id: "ROCKSTAR_PINK",
    name: "PINK ROCKSTAR",
    category: "Musik",
    price_coins: 4500,
    is_owner_only: false,
    css_ring: "conic-gradient(from 0deg, #FDF2F8, #F472B6, #EC4899, #FBCFE8, #FB7185)",
    icon_emoji: "\u{1F3B8}"
  }
];

// src/db/sqliteCompat.ts
var IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.VERCEL_URL || process.env.NOW_REGION || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.IS_SERVERLESS === "true"
);
var DB_DIR = IS_SERVERLESS ? path.resolve("/tmp", "nz-data") : path.resolve(process.cwd(), "data");
var DB_PATH = path.resolve(DB_DIR, "nongkrong.db");
var UPLOADS_DIR = IS_SERVERLESS ? path.resolve("/tmp", "nz-uploads") : path.resolve(process.cwd(), "uploads");
var OWNER_TELEGRAM_ID = 6189849073;
var OWNER_DEFAULT_USERNAME = "istamina";
var OWNER_NAME = "Faiz Ganteng";
var OWNER_COINS = 999999999;
var OWNER_BORDER = "FAIZ_OWNER";
var TABLE_COLUMNS = {
  players: /* @__PURE__ */ new Set([
    "id",
    "telegram_id",
    "name",
    "full_name",
    "username",
    "avatar_url",
    "telegram_avatar_url",
    "bio",
    "coins",
    "balance",
    "role",
    "is_owner",
    "is_banned",
    "border_id",
    "has_followed_owner",
    "auth_source",
    "created_at",
    "updated_at"
  ]),
  profiles: /* @__PURE__ */ new Set([
    "id",
    "telegram_id",
    "username",
    "full_name",
    "bio",
    "avatar_url",
    "telegram_avatar_url",
    "is_owner",
    "coins",
    "created_at",
    "updated_at"
  ]),
  borders: /* @__PURE__ */ new Set([
    "id",
    "name",
    "category",
    "price_coins",
    "is_owner_only",
    "css_ring",
    "icon_emoji",
    "created_at"
  ]),
  player_borders: /* @__PURE__ */ new Set(["id", "player_id", "border_id", "created_at"]),
  posts: /* @__PURE__ */ new Set([
    "id",
    "player_id",
    "telegram_id",
    "username",
    "full_name",
    "avatar_url",
    "caption",
    "media_url",
    "media_urls",
    "media_type",
    "tagged_usernames",
    "original_post_id",
    "repost_caption",
    "likes",
    "likes_count",
    "comments_count",
    "views_count",
    "is_deleted",
    "created_at"
  ]),
  post_likes: /* @__PURE__ */ new Set(["id", "post_id", "player_id", "telegram_id", "created_at"]),
  post_views: /* @__PURE__ */ new Set(["id", "post_id", "player_id", "telegram_id", "created_at"]),
  post_comments: /* @__PURE__ */ new Set([
    "id",
    "post_id",
    "player_id",
    "telegram_id",
    "username",
    "full_name",
    "avatar_url",
    "parent_comment_id",
    "text",
    "comment",
    "likes_count",
    "is_deleted",
    "created_at"
  ]),
  comment_likes: /* @__PURE__ */ new Set(["id", "comment_id", "player_id", "created_at"]),
  stories: /* @__PURE__ */ new Set([
    "id",
    "player_id",
    "telegram_id",
    "username",
    "full_name",
    "avatar_url",
    "media_url",
    "media_type",
    "text",
    "caption",
    "bg_color",
    "duration_hours",
    "song_title",
    "song_artist",
    "song_url",
    "is_deleted",
    "expires_at",
    "created_at"
  ]),
  story_views: /* @__PURE__ */ new Set(["id", "story_id", "player_id", "created_at"]),
  story_reacts: /* @__PURE__ */ new Set(["id", "story_id", "player_id", "emoji", "created_at"]),
  chat_groups: /* @__PURE__ */ new Set(["id", "name", "avatar_url", "created_by", "created_at"]),
  group_members: /* @__PURE__ */ new Set(["id", "group_id", "player_id", "created_at"]),
  messages: /* @__PURE__ */ new Set([
    "id",
    "sender_id",
    "receiver_id",
    "group_id",
    "reply_to_id",
    "text",
    "media_url",
    "media_type",
    "react_emoji",
    "react_by",
    "is_deleted_for_all",
    "deleted_for_user_ids",
    "is_read",
    "read_at",
    "created_at"
  ]),
  notifications: /* @__PURE__ */ new Set([
    "id",
    "user_id",
    "to_player_id",
    "from_player_id",
    "type",
    "title",
    "message",
    "post_id",
    "is_read",
    "created_at"
  ]),
  follows: /* @__PURE__ */ new Set(["id", "follower_id", "following_id", "created_at"]),
  blocks: /* @__PURE__ */ new Set(["id", "blocker_id", "blocked_id", "created_at"]),
  broadcasts: /* @__PURE__ */ new Set(["id", "title", "message", "scheduled_at", "is_active", "created_by", "created_at"]),
  giveaways: /* @__PURE__ */ new Set([
    "id",
    "amount_per_user",
    "max_winners",
    "claimed_count",
    "scheduled_at",
    "status",
    "created_by",
    "created_at"
  ]),
  giveaway_claims: /* @__PURE__ */ new Set(["id", "giveaway_id", "user_id", "player_id", "amount", "claimed_at", "created_at"]),
  transactions: /* @__PURE__ */ new Set([
    "id",
    "sender_id",
    "receiver_id",
    "from_player_id",
    "to_player_id",
    "amount",
    "tx_type",
    "type",
    "note",
    "created_at"
  ]),
  media: /* @__PURE__ */ new Set(["id", "filename", "mime_type", "data_base64", "url", "created_at"]),
  username_assets: /* @__PURE__ */ new Set([
    "id",
    "username",
    "owner_id",
    "is_listed",
    "price_coins",
    "is_primary_active",
    "original_creator_id",
    "listed_at",
    "last_sold_at",
    "last_sold_price",
    "created_at"
  ]),
  app_meta: /* @__PURE__ */ new Set(["key", "value", "updated_at"])
};
var BOOL_COLUMNS = /* @__PURE__ */ new Set([
  "is_owner",
  "is_banned",
  "is_deleted",
  "is_read",
  "is_deleted_for_all",
  "is_owner_only",
  "is_active",
  "has_followed_owner",
  "is_listed",
  "is_primary_active"
]);
var JSON_ARRAY_COLUMNS = /* @__PURE__ */ new Set(["media_urls", "tagged_usernames", "deleted_for_user_ids"]);
var singletonDb = null;
var initialized = false;
function getSqliteDb() {
  if (!singletonDb) {
    fs.mkdirSync(DB_DIR, { recursive: true });
    singletonDb = new DatabaseSync(DB_PATH);
    singletonDb.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA foreign_keys = OFF;
      PRAGMA busy_timeout = 5000;
    `);
  }
  if (!initialized) {
    initialized = true;
    bootstrapSchema(singletonDb);
  }
  return singletonDb;
}
function bootstrapSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      telegram_id INTEGER UNIQUE,
      name TEXT NOT NULL DEFAULT '',
      full_name TEXT,
      username TEXT COLLATE NOCASE,
      avatar_url TEXT,
      telegram_avatar_url TEXT,
      bio TEXT DEFAULT '',
      coins INTEGER NOT NULL DEFAULT 500,
      balance INTEGER NOT NULL DEFAULT 500,
      role TEXT NOT NULL DEFAULT 'user',
      is_owner INTEGER NOT NULL DEFAULT 0,
      is_banned INTEGER NOT NULL DEFAULT 0,
      border_id TEXT,
      has_followed_owner INTEGER NOT NULL DEFAULT 0,
      auth_source TEXT NOT NULL DEFAULT 'telegram',
      created_at TEXT NOT NULL,
      updated_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_players_username ON players(LOWER(username));
    CREATE INDEX IF NOT EXISTS idx_players_tg_id ON players(telegram_id);

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      telegram_id INTEGER UNIQUE,
      username TEXT COLLATE NOCASE,
      full_name TEXT,
      bio TEXT DEFAULT '',
      avatar_url TEXT,
      telegram_avatar_url TEXT,
      is_owner INTEGER NOT NULL DEFAULT 0,
      coins INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS borders (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Umum',
      price_coins INTEGER NOT NULL DEFAULT 0,
      is_owner_only INTEGER NOT NULL DEFAULT 0,
      css_ring TEXT,
      icon_emoji TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS player_borders (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      border_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(player_id, border_id)
    );
    CREATE INDEX IF NOT EXISTS idx_player_borders_pid ON player_borders(player_id);

    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      telegram_id INTEGER,
      username TEXT,
      full_name TEXT,
      avatar_url TEXT,
      caption TEXT,
      media_url TEXT,
      media_urls TEXT,
      media_type TEXT NOT NULL DEFAULT 'text',
      tagged_usernames TEXT,
      original_post_id TEXT,
      repost_caption TEXT,
      likes INTEGER NOT NULL DEFAULT 0,
      likes_count INTEGER NOT NULL DEFAULT 0,
      comments_count INTEGER NOT NULL DEFAULT 0,
      views_count INTEGER NOT NULL DEFAULT 0,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_posts_pid ON posts(player_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at);

    CREATE TABLE IF NOT EXISTS post_likes (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      telegram_id INTEGER,
      created_at TEXT NOT NULL,
      UNIQUE(post_id, player_id)
    );
    CREATE INDEX IF NOT EXISTS idx_post_likes_post ON post_likes(post_id);

    CREATE TABLE IF NOT EXISTS post_views (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      telegram_id INTEGER,
      created_at TEXT NOT NULL,
      UNIQUE(post_id, player_id)
    );
    CREATE INDEX IF NOT EXISTS idx_post_views_post ON post_views(post_id);

    CREATE TABLE IF NOT EXISTS post_comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      telegram_id INTEGER,
      username TEXT,
      full_name TEXT,
      avatar_url TEXT,
      parent_comment_id TEXT,
      text TEXT,
      comment TEXT,
      likes_count INTEGER NOT NULL DEFAULT 0,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_post_comments_post ON post_comments(post_id, created_at);

    CREATE TABLE IF NOT EXISTS comment_likes (
      id TEXT PRIMARY KEY,
      comment_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(comment_id, player_id)
    );

    CREATE TABLE IF NOT EXISTS stories (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      telegram_id INTEGER,
      username TEXT,
      full_name TEXT,
      avatar_url TEXT,
      media_url TEXT,
      media_type TEXT NOT NULL DEFAULT 'image',
      text TEXT,
      caption TEXT,
      bg_color TEXT,
      duration_hours INTEGER NOT NULL DEFAULT 24,
      song_title TEXT,
      song_artist TEXT,
      song_url TEXT,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_stories_exp ON stories(expires_at);

    CREATE TABLE IF NOT EXISTS story_views (
      id TEXT PRIMARY KEY,
      story_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(story_id, player_id)
    );

    CREATE TABLE IF NOT EXISTS story_reacts (
      id TEXT PRIMARY KEY,
      story_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      emoji TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(story_id, player_id)
    );

    CREATE TABLE IF NOT EXISTS chat_groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      avatar_url TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_members (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(group_id, player_id)
    );
    CREATE INDEX IF NOT EXISTS idx_group_members_pid ON group_members(player_id);

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      sender_id TEXT NOT NULL,
      receiver_id TEXT,
      group_id TEXT,
      reply_to_id TEXT,
      text TEXT,
      media_url TEXT,
      media_type TEXT NOT NULL DEFAULT 'text',
      react_emoji TEXT,
      react_by TEXT,
      is_deleted_for_all INTEGER NOT NULL DEFAULT 0,
      deleted_for_user_ids TEXT NOT NULL DEFAULT '[]',
      is_read INTEGER NOT NULL DEFAULT 0,
      read_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_messages_dm ON messages(sender_id, receiver_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_messages_grp ON messages(group_id, created_at);

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      to_player_id TEXT,
      from_player_id TEXT,
      type TEXT,
      title TEXT,
      message TEXT,
      post_id TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_notif_type ON notifications(type, created_at);
    CREATE INDEX IF NOT EXISTS idx_notif_to ON notifications(to_player_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_notif_from ON notifications(from_player_id, type);

    CREATE TABLE IF NOT EXISTS follows (
      id TEXT PRIMARY KEY,
      follower_id TEXT NOT NULL,
      following_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(follower_id, following_id)
    );
    CREATE INDEX IF NOT EXISTS idx_follows_follower ON follows(follower_id);
    CREATE INDEX IF NOT EXISTS idx_follows_following ON follows(following_id);

    CREATE TABLE IF NOT EXISTS blocks (
      id TEXT PRIMARY KEY,
      blocker_id TEXT NOT NULL,
      blocked_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(blocker_id, blocked_id)
    );

    CREATE TABLE IF NOT EXISTS broadcasts (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      scheduled_at TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS giveaways (
      id TEXT PRIMARY KEY,
      amount_per_user INTEGER NOT NULL,
      max_winners INTEGER NOT NULL,
      claimed_count INTEGER NOT NULL DEFAULT 0,
      scheduled_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'live',
      created_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS giveaway_claims (
      id TEXT PRIMARY KEY,
      giveaway_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      player_id TEXT,
      amount INTEGER NOT NULL DEFAULT 0,
      claimed_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(giveaway_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      sender_id TEXT,
      receiver_id TEXT,
      from_player_id TEXT,
      to_player_id TEXT,
      amount INTEGER NOT NULL,
      tx_type TEXT,
      type TEXT,
      note TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY,
      filename TEXT,
      mime_type TEXT,
      data_base64 TEXT,
      url TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS username_assets (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      owner_id TEXT NOT NULL,
      is_listed INTEGER NOT NULL DEFAULT 0,
      price_coins INTEGER NOT NULL DEFAULT 0,
      is_primary_active INTEGER NOT NULL DEFAULT 0,
      original_creator_id TEXT,
      listed_at TEXT,
      last_sold_at TEXT,
      last_sold_price INTEGER,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ua_owner ON username_assets(owner_id);
    CREATE INDEX IF NOT EXISTS idx_ua_listed ON username_assets(is_listed, price_coins);

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TEXT NOT NULL
    );
  `);
  const playerCols = new Set(
    db.prepare("PRAGMA table_info(players)").all().map((c) => c.name)
  );
  if (!playerCols.has("auth_source")) {
    db.exec(`ALTER TABLE players ADD COLUMN auth_source TEXT NOT NULL DEFAULT 'telegram';`);
  }
  const insertBorder = db.prepare(`
    INSERT OR IGNORE INTO borders (id, name, category, price_coins, is_owner_only, css_ring, icon_emoji, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  for (const b of DEFAULT_BORDERS_CATALOG) {
    insertBorder.run(
      b.id,
      b.name,
      b.category,
      b.price_coins,
      b.is_owner_only ? 1 : 0,
      b.css_ring,
      b.icon_emoji,
      nowIso
    );
  }
  const existingOwner = db.prepare("SELECT id FROM players WHERE telegram_id = ? LIMIT 1").get(OWNER_TELEGRAM_ID);
  if (!existingOwner) {
    const ownerId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO players (
        id, telegram_id, name, full_name, username, coins, balance, role,
        is_owner, is_banned, border_id, has_followed_owner, auth_source, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'owner', 1, 0, ?, 1, 'telegram', ?)`
    ).run(
      ownerId,
      OWNER_TELEGRAM_ID,
      OWNER_NAME,
      OWNER_NAME,
      OWNER_DEFAULT_USERNAME,
      OWNER_COINS,
      OWNER_COINS,
      OWNER_BORDER,
      nowIso
    );
  }
  syncActivePlayerUsernamesToAssets(db);
}
function syncActivePlayerUsernamesToAssets(db) {
  const players = db.prepare("SELECT id, username, is_banned, created_at FROM players WHERE username IS NOT NULL AND TRIM(username) != ''").all();
  const insertAsset = db.prepare(`
    INSERT OR IGNORE INTO username_assets (
      id, username, owner_id, is_listed, price_coins, is_primary_active, original_creator_id, created_at
    ) VALUES (?, ?, ?, 0, 0, 1, ?, ?)
  `);
  for (const p of players) {
    const clean = String(p.username || "").trim().toLowerCase();
    if (!clean || clean === "-" || clean === "user" || clean === "guest" || /^tg_\d+$/.test(clean)) {
      continue;
    }
    insertAsset.run(
      crypto.randomUUID(),
      clean,
      p.id,
      p.id,
      p.created_at || (/* @__PURE__ */ new Date()).toISOString()
    );
  }
}
function coerceWriteValue(col, val) {
  if (val === void 0 || val === null) return null;
  if (JSON_ARRAY_COLUMNS.has(col)) {
    return Array.isArray(val) ? JSON.stringify(val) : typeof val === "string" ? val : "[]";
  }
  if (BOOL_COLUMNS.has(col)) {
    return val === true || val === 1 || val === "1" || val === "true" ? 1 : 0;
  }
  if (typeof val === "boolean") return val ? 1 : 0;
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}
function coerceFilterScalar(col, val) {
  if (val === void 0 || val === null) return null;
  if (BOOL_COLUMNS.has(col)) {
    return val === true || val === 1 || val === "1" || val === "true" ? 1 : 0;
  }
  if (typeof val === "boolean") return val ? 1 : 0;
  if (typeof val === "number") return val;
  return String(val);
}
function normalizeRowFromDb(table, row) {
  if (!row) return null;
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    if (BOOL_COLUMNS.has(k)) {
      out[k] = Boolean(v);
    } else if (JSON_ARRAY_COLUMNS.has(k)) {
      if (Array.isArray(v)) {
        out[k] = v;
      } else if (typeof v === "string" && v.trim()) {
        try {
          const parsed = JSON.parse(v);
          out[k] = Array.isArray(parsed) ? parsed : [];
        } catch {
          out[k] = [];
        }
      } else {
        out[k] = [];
      }
    } else {
      out[k] = v;
    }
  }
  if (table === "players" && out.full_name === void 0) {
    out.full_name = out.name || "";
  }
  return out;
}
function assertValidCol(table, col) {
  const allowed = TABLE_COLUMNS[table];
  if (!allowed || !allowed.has(col)) {
    throw new Error(`Invalid column "${col}" for table "${table}"`);
  }
  return col;
}
function splitTopLevelCommas(expr) {
  const parts = [];
  let depth = 0;
  let current = "";
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}
function parseOrClause(table, clause, params) {
  const trimmed = clause.trim();
  if (trimmed.startsWith("and(") && trimmed.endsWith(")")) {
    const inner = trimmed.slice(4, -1);
    const subParts = splitTopLevelCommas(inner).map((sub) => parseOrClause(table, sub, params));
    return `(${subParts.join(" AND ")})`;
  }
  if (trimmed.startsWith("or(") && trimmed.endsWith(")")) {
    const inner = trimmed.slice(3, -1);
    const subParts = splitTopLevelCommas(inner).map((sub) => parseOrClause(table, sub, params));
    return `(${subParts.join(" OR ")})`;
  }
  const notInMatch = trimmed.match(/^([a-zA-Z0-9_]+)\.not\.in\.\((.*)\)$/);
  if (notInMatch) {
    const col2 = assertValidCol(table, notInMatch[1]);
    const rawItems = splitTopLevelCommas(notInMatch[2]).map(
      (s) => s.replace(/^["']|["']$/g, "").trim()
    );
    if (rawItems.length === 0) return "1=1";
    const placeholders = rawItems.map(() => "?").join(", ");
    for (const item of rawItems) params.push(coerceFilterScalar(col2, item));
    return `("${col2}" IS NOT NULL AND "${col2}" NOT IN (${placeholders}))`;
  }
  const inMatch = trimmed.match(/^([a-zA-Z0-9_]+)\.in\.\((.*)\)$/);
  if (inMatch) {
    const col2 = assertValidCol(table, inMatch[1]);
    const rawItems = splitTopLevelCommas(inMatch[2]).map(
      (s) => s.replace(/^["']|["']$/g, "").trim()
    );
    if (rawItems.length === 0) return "1=0";
    const placeholders = rawItems.map(() => "?").join(", ");
    for (const item of rawItems) params.push(coerceFilterScalar(col2, item));
    return `"${col2}" IN (${placeholders})`;
  }
  const firstDot = trimmed.indexOf(".");
  if (firstDot <= 0) return "1=1";
  const col = assertValidCol(table, trimmed.slice(0, firstDot));
  const rest = trimmed.slice(firstDot + 1);
  const secondDot = rest.indexOf(".");
  if (secondDot <= 0) return "1=1";
  const op = rest.slice(0, secondDot);
  const val = rest.slice(secondDot + 1);
  if (op === "is") {
    if (val === "null") return `"${col}" IS NULL`;
    if (val === "true") return `"${col}" = 1`;
    if (val === "false") return `"${col}" = 0`;
  }
  if (op === "eq") {
    params.push(coerceFilterScalar(col, val));
    return `"${col}" = ?`;
  }
  if (op === "neq") {
    params.push(coerceFilterScalar(col, val));
    return `("${col}" IS NULL OR "${col}" != ?)`;
  }
  if (op === "ilike" || op === "like") {
    if (!val.includes("%")) {
      params.push(val);
      return `LOWER(CAST("${col}" AS TEXT)) = LOWER(?)`;
    }
    params.push(val);
    return `LOWER(CAST("${col}" AS TEXT)) LIKE LOWER(?)`;
  }
  if (op === "gt") {
    params.push(coerceFilterScalar(col, val));
    return `"${col}" > ?`;
  }
  if (op === "gte") {
    params.push(coerceFilterScalar(col, val));
    return `"${col}" >= ?`;
  }
  if (op === "lt") {
    params.push(coerceFilterScalar(col, val));
    return `"${col}" < ?`;
  }
  if (op === "lte") {
    params.push(coerceFilterScalar(col, val));
    return `"${col}" <= ?`;
  }
  return "1=1";
}
var SqliteQueryBuilder = class {
  constructor(db, table) {
    this.db = db;
    this.table = table;
    this.op = "select";
    this.selectCols = "*";
    this.selectCountExact = false;
    this.selectHeadOnly = false;
    this.returnAfterWrite = false;
    this.writePayload = null;
    this.upsertOnConflict = "id";
    this.filters = [];
    this.orders = [];
    this.limitVal = null;
    this.singleMode = "none";
    this.joinsBorders = false;
    if (!TABLE_COLUMNS[table]) {
      throw new Error(`Unknown table "${table}"`);
    }
  }
  select(cols = "*", opts) {
    if (this.op !== "select") {
      this.returnAfterWrite = true;
    }
    this.selectCols = cols;
    if (cols.includes("borders(*)")) {
      this.joinsBorders = true;
    }
    if (opts?.count === "exact") this.selectCountExact = true;
    if (opts?.head) this.selectHeadOnly = true;
    return this;
  }
  insert(payload) {
    this.op = "insert";
    this.writePayload = payload;
    return this;
  }
  upsert(payload, opts) {
    this.op = "upsert";
    this.writePayload = payload;
    this.upsertOnConflict = opts?.onConflict || "id";
    return this;
  }
  update(payload) {
    this.op = "update";
    this.writePayload = payload;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  eq(col, val) {
    assertValidCol(this.table, col);
    if (val === null || val === void 0) {
      this.filters.push({ sql: `"${col}" IS NULL`, params: [] });
    } else {
      this.filters.push({ sql: `"${col}" = ?`, params: [coerceFilterScalar(col, val)] });
    }
    return this;
  }
  neq(col, val) {
    assertValidCol(this.table, col);
    if (val === null || val === void 0) {
      this.filters.push({ sql: `"${col}" IS NOT NULL`, params: [] });
    } else {
      this.filters.push({
        sql: `("${col}" IS NULL OR "${col}" != ?)`,
        params: [coerceFilterScalar(col, val)]
      });
    }
    return this;
  }
  gt(col, val) {
    assertValidCol(this.table, col);
    this.filters.push({ sql: `"${col}" > ?`, params: [coerceFilterScalar(col, val)] });
    return this;
  }
  gte(col, val) {
    assertValidCol(this.table, col);
    this.filters.push({ sql: `"${col}" >= ?`, params: [coerceFilterScalar(col, val)] });
    return this;
  }
  lt(col, val) {
    assertValidCol(this.table, col);
    this.filters.push({ sql: `"${col}" < ?`, params: [coerceFilterScalar(col, val)] });
    return this;
  }
  lte(col, val) {
    assertValidCol(this.table, col);
    this.filters.push({ sql: `"${col}" <= ?`, params: [coerceFilterScalar(col, val)] });
    return this;
  }
  ilike(col, pattern) {
    assertValidCol(this.table, col);
    const str = String(pattern || "");
    if (!str.includes("%")) {
      this.filters.push({ sql: `LOWER(CAST("${col}" AS TEXT)) = LOWER(?)`, params: [str] });
    } else {
      this.filters.push({ sql: `LOWER(CAST("${col}" AS TEXT)) LIKE LOWER(?)`, params: [str] });
    }
    return this;
  }
  like(col, pattern) {
    assertValidCol(this.table, col);
    this.filters.push({ sql: `CAST("${col}" AS TEXT) LIKE ?`, params: [String(pattern || "")] });
    return this;
  }
  in(col, values) {
    assertValidCol(this.table, col);
    if (!Array.isArray(values) || values.length === 0) {
      this.filters.push({ sql: "1=0", params: [] });
      return this;
    }
    const placeholders = values.map(() => "?").join(", ");
    this.filters.push({
      sql: `"${col}" IN (${placeholders})`,
      params: values.map((v) => coerceFilterScalar(col, v))
    });
    return this;
  }
  is(col, val) {
    assertValidCol(this.table, col);
    if (val === null) {
      this.filters.push({ sql: `"${col}" IS NULL`, params: [] });
    } else if (val === true) {
      this.filters.push({ sql: `"${col}" = 1`, params: [] });
    } else {
      this.filters.push({ sql: `"${col}" = 0`, params: [] });
    }
    return this;
  }
  or(expr) {
    const clauses = splitTopLevelCommas(expr);
    if (clauses.length === 0) return this;
    const params = [];
    const sqlParts = clauses.map((c) => parseOrClause(this.table, c, params));
    this.filters.push({ sql: `(${sqlParts.join(" OR ")})`, params });
    return this;
  }
  order(col, opts) {
    assertValidCol(this.table, col);
    this.orders.push({ col, ascending: opts?.ascending !== false });
    return this;
  }
  limit(n) {
    if (Number.isFinite(n) && n >= 0) {
      this.limitVal = Math.trunc(n);
    }
    return this;
  }
  single() {
    this.singleMode = "single";
    return this;
  }
  maybeSingle() {
    this.singleMode = "maybeSingle";
    return this;
  }
  buildWhere() {
    if (this.filters.length === 0) return { whereSql: "", params: [] };
    const params = [];
    const parts = this.filters.map((f) => {
      params.push(...f.params);
      return f.sql;
    });
    return { whereSql: ` WHERE ${parts.join(" AND ")}`, params };
  }
  buildSelectList() {
    const raw = this.selectCols.trim();
    if (!raw || raw === "*") return "*";
    const cleaned = raw.split(",").map((s) => s.trim()).filter((s) => s && s !== "borders(*)" && !s.includes("("));
    if (cleaned.length === 0 || cleaned.includes("*")) return "*";
    return cleaned.map((c) => `"${assertValidCol(this.table, c)}"`).join(", ");
  }
  attachJoins(rows) {
    if (!this.joinsBorders || this.table !== "player_borders" || rows.length === 0) return rows;
    const borderIds = Array.from(new Set(rows.map((r) => r.border_id).filter(Boolean)));
    if (borderIds.length === 0) return rows;
    const placeholders = borderIds.map(() => "?").join(", ");
    const borderRows = this.db.prepare(`SELECT * FROM borders WHERE id IN (${placeholders})`).all(...borderIds);
    const borderMap = new Map(borderRows.map((b) => [b.id, normalizeRowFromDb("borders", b)]));
    return rows.map((r) => ({ ...r, borders: borderMap.get(r.border_id) || null }));
  }
  finalizeRows(rows) {
    const normalized = this.attachJoins(rows.map((r) => normalizeRowFromDb(this.table, r)));
    if (this.singleMode === "single") {
      if (normalized.length === 0) {
        return { data: null, error: { message: "Row not found", code: "PGRST116" } };
      }
      return { data: normalized[0], error: null };
    }
    if (this.singleMode === "maybeSingle") {
      return { data: normalized[0] ?? null, error: null };
    }
    return { data: normalized, error: null };
  }
  prepareRowForWrite(input, isInsert) {
    const allowed = TABLE_COLUMNS[this.table];
    const clean = {};
    for (const [k, v] of Object.entries(input || {})) {
      if (v === void 0 || !allowed.has(k)) continue;
      clean[k] = coerceWriteValue(k, v);
    }
    if (isInsert) {
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      if (allowed.has("id") && !clean.id) {
        clean.id = crypto.randomUUID();
      }
      if (allowed.has("created_at") && !clean.created_at) {
        clean.created_at = nowIso;
      }
      if (this.table === "giveaway_claims" && allowed.has("claimed_at") && !clean.claimed_at) {
        clean.claimed_at = nowIso;
      }
      if (this.table === "players") {
        if (!clean.full_name && clean.name) clean.full_name = clean.name;
        if (!clean.name && clean.full_name) clean.name = clean.full_name;
      }
    } else if (this.table === "players") {
      if (clean.name !== void 0 && clean.full_name === void 0) {
        clean.full_name = clean.name;
      }
      if (allowed.has("updated_at")) {
        clean.updated_at = (/* @__PURE__ */ new Date()).toISOString();
      }
    }
    return clean;
  }
  execute() {
    try {
      if (this.op === "select") {
        const { whereSql, params } = this.buildWhere();
        if (this.selectHeadOnly && this.selectCountExact) {
          const cntRow = this.db.prepare(`SELECT COUNT(*) as cnt FROM "${this.table}"${whereSql}`).get(...params);
          return { data: null, count: Number(cntRow?.cnt || 0), error: null };
        }
        const selectList = this.buildSelectList();
        let sql = `SELECT ${selectList} FROM "${this.table}"${whereSql}`;
        if (this.orders.length > 0) {
          sql += " ORDER BY " + this.orders.map((o) => `"${o.col}" ${o.ascending ? "ASC" : "DESC"}`).join(", ");
        }
        if (this.limitVal !== null) {
          sql += ` LIMIT ${this.limitVal}`;
        }
        const rows = this.db.prepare(sql).all(...params);
        const result = this.finalizeRows(rows);
        if (this.selectCountExact) {
          result.count = rows.length;
        }
        return result;
      }
      if (this.op === "insert") {
        const list = Array.isArray(this.writePayload) ? this.writePayload : this.writePayload ? [this.writePayload] : [];
        if (list.length === 0) {
          return this.singleMode === "none" ? { data: [], error: null } : { data: null, error: null };
        }
        const insertedRows = [];
        for (const item of list) {
          const clean = this.prepareRowForWrite(item, true);
          const cols = Object.keys(clean);
          const placeholders = cols.map(() => "?").join(", ");
          const sql = `INSERT INTO "${this.table}" (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${placeholders}) RETURNING *`;
          const row = this.db.prepare(sql).get(...cols.map((c) => clean[c]));
          if (row) insertedRows.push(row);
        }
        if (this.table === "players") syncActivePlayerUsernamesToAssets(this.db);
        return this.finalizeRows(insertedRows);
      }
      if (this.op === "upsert") {
        const list = Array.isArray(this.writePayload) ? this.writePayload : this.writePayload ? [this.writePayload] : [];
        if (list.length === 0) {
          return this.singleMode === "none" ? { data: [], error: null } : { data: null, error: null };
        }
        const conflictCols = this.upsertOnConflict.split(",").map((s) => assertValidCol(this.table, s.trim())).filter(Boolean);
        const upsertedRows = [];
        for (const item of list) {
          const hadExplicitId = item && item.id !== void 0 && item.id !== null;
          const clean = this.prepareRowForWrite(item, true);
          const cols = Object.keys(clean);
          const placeholders = cols.map(() => "?").join(", ");
          const updateCols = cols.filter(
            (c) => !conflictCols.includes(c) && c !== "created_at" && (c !== "id" || hadExplicitId)
          );
          const conflictTarget = conflictCols.map((c) => `"${c}"`).join(", ");
          const updateClause = updateCols.length > 0 ? updateCols.map((c) => `"${c}" = excluded."${c}"`).join(", ") : `"${conflictCols[0]}" = excluded."${conflictCols[0]}"`;
          const sql = `INSERT INTO "${this.table}" (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${placeholders}) ON CONFLICT(${conflictTarget}) DO UPDATE SET ${updateClause} RETURNING *`;
          const row = this.db.prepare(sql).get(...cols.map((c) => clean[c]));
          if (row) upsertedRows.push(row);
        }
        if (this.table === "players") syncActivePlayerUsernamesToAssets(this.db);
        return this.finalizeRows(upsertedRows);
      }
      if (this.op === "update") {
        const clean = this.prepareRowForWrite(this.writePayload || {}, false);
        const cols = Object.keys(clean);
        if (cols.length === 0) {
          return this.finalizeRows([]);
        }
        const { whereSql, params } = this.buildWhere();
        const setSql = cols.map((c) => `"${c}" = ?`).join(", ");
        const sql = `UPDATE "${this.table}" SET ${setSql}${whereSql} RETURNING *`;
        const rows = this.db.prepare(sql).all(...cols.map((c) => clean[c]), ...params);
        if (this.table === "players") syncActivePlayerUsernamesToAssets(this.db);
        return this.finalizeRows(rows);
      }
      if (this.op === "delete") {
        const { whereSql, params } = this.buildWhere();
        const sql = `DELETE FROM "${this.table}"${whereSql} RETURNING *`;
        const rows = this.db.prepare(sql).all(...params);
        return this.finalizeRows(rows);
      }
      return { data: [], error: null };
    } catch (err) {
      return {
        data: null,
        error: {
          message: err?.message || "SQLite query failed",
          code: err?.code || "SQLITE_ERROR"
        }
      };
    }
  }
  then(onfulfilled, onrejected) {
    return Promise.resolve().then(() => this.execute()).then(onfulfilled, onrejected);
  }
};
function createSqliteCompatClient() {
  const db = getSqliteDb();
  const compat = {
    from(table) {
      return new SqliteQueryBuilder(db, table);
    },
    storage: {
      from(_bucket) {
        return {
          async upload(filePath, buffer, opts) {
            try {
              const safeName = path.basename(filePath);
              fs.mkdirSync(UPLOADS_DIR, { recursive: true });
              const target = path.resolve(UPLOADS_DIR, safeName);
              if (!target.startsWith(UPLOADS_DIR + path.sep)) {
                return { data: null, error: { message: "Invalid path" } };
              }
              fs.writeFileSync(target, buffer);
              if (IS_SERVERLESS) {
                const b64 = `data:${opts?.contentType || "application/octet-stream"};base64,${buffer.toString("base64")}`;
                db.prepare(
                  "INSERT OR REPLACE INTO media (id, filename, mime_type, data_base64, url, created_at) VALUES (?, ?, ?, ?, ?, ?)"
                ).run(
                  safeName,
                  safeName,
                  opts?.contentType || "application/octet-stream",
                  b64,
                  `/uploads/${safeName}`,
                  (/* @__PURE__ */ new Date()).toISOString()
                );
              }
              return { data: { path: safeName }, error: null };
            } catch (err) {
              return { data: null, error: { message: err?.message || "Storage write failed" } };
            }
          },
          getPublicUrl(filePath) {
            const safeName = path.basename(filePath);
            return { data: { publicUrl: `/uploads/${safeName}` } };
          }
        };
      }
    },
    channel(_name) {
      const ch = {
        on() {
          return ch;
        },
        subscribe() {
          return ch;
        }
      };
      return ch;
    },
    removeChannel() {
      return Promise.resolve("ok");
    }
  };
  return compat;
}
var MIGRATION_TABLES_ORDER = [
  "borders",
  "players",
  "profiles",
  "player_borders",
  "posts",
  "post_likes",
  "post_views",
  "post_comments",
  "comment_likes",
  "stories",
  "story_views",
  "story_reacts",
  "chat_groups",
  "group_members",
  "messages",
  "notifications",
  "follows",
  "blocks",
  "broadcasts",
  "giveaways",
  "giveaway_claims",
  "transactions"
];
var migrationStarted = false;
async function migrateFromSupabaseIfConfigured() {
  if (migrationStarted) return;
  migrationStarted = true;
  const db = getSqliteDb();
  const alreadyDone = db.prepare("SELECT value FROM app_meta WHERE key = ?").get("supabase_migrated_v1");
  if (alreadyDone) return;
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_KEY || process.env.VITE_SUPABASE_ANON_KEY || "").trim();
  if (!url || !key) return;
  try {
    const legacySb = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const compat = createSqliteCompatClient();
    let totalImported = 0;
    for (const table of MIGRATION_TABLES_ORDER) {
      try {
        const { data, error } = await Promise.race([
          legacySb.from(table).select("*").limit(5e3),
          new Promise(
            (resolve) => setTimeout(() => resolve({ data: null, error: { message: "timeout" } }), 4e3)
          )
        ]);
        if (error || !Array.isArray(data) || data.length === 0) continue;
        const conflictCol = table === "player_borders" ? "player_id,border_id" : table === "follows" ? "follower_id,following_id" : table === "blocks" ? "blocker_id,blocked_id" : table === "post_likes" || table === "post_views" ? "post_id,player_id" : table === "comment_likes" ? "comment_id,player_id" : table === "group_members" ? "group_id,player_id" : table === "story_views" || table === "story_reacts" ? "story_id,player_id" : table === "giveaway_claims" ? "giveaway_id,user_id" : "id";
        await compat.from(table).upsert(data, { onConflict: conflictCol });
        totalImported += data.length;
      } catch {
      }
    }
    syncActivePlayerUsernamesToAssets(db);
    db.prepare(
      "INSERT OR REPLACE INTO app_meta (key, value, updated_at) VALUES (?, ?, ?)"
    ).run("supabase_migrated_v1", String(totalImported), (/* @__PURE__ */ new Date()).toISOString());
    if (totalImported > 0) {
      console.log(`[db] Migrated ${totalImported} records from Supabase into SQLite.`);
    }
  } catch (err) {
    console.warn("[db] Supabase legacy import skipped/warning:", err?.message || err);
  }
}

// server.ts
import { fileURLToPath } from "url";
function resolveCliPortArg() {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--port" && args[i + 1]) {
      const p = Number(args[i + 1]);
      if (Number.isFinite(p) && p > 0) return p;
    } else if (arg.startsWith("--port=")) {
      const p = Number(arg.slice("--port=".length));
      if (Number.isFinite(p) && p > 0) return p;
    }
  }
  return null;
}
var CLI_PORT_ARG = resolveCliPortArg();
var PORT = CLI_PORT_ARG ?? (Number(process.env.PORT) || 3e3);
var IS_SERVERLESS2 = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.VERCEL_URL || process.env.NOW_REGION || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.IS_SERVERLESS === "true"
);
var OWNER_TELEGRAM_ID2 = 6189849073;
var OWNER_DEFAULT_USERNAME2 = "istamina";
var OWNER_NAME2 = "Faiz Ganteng";
var OWNER_COINS2 = 999999999;
var OWNER_BORDER2 = "FAIZ_OWNER";
function getTelegramBotToken() {
  const raw = process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN || process.env.TG_BOT_TOKEN || process.env.TELEGRAM_TOKEN || "";
  return String(raw).replace(/^['"]|['"]$/g, "").trim();
}
var runtimeSecretSeed = (process.env.SESSION_SECRET || getTelegramBotToken() || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
var SESSION_SECRET = runtimeSecretSeed ? crypto2.createHmac("sha256", runtimeSecretSeed).update("nongkrong-zone-session-v1").digest("hex") : crypto2.randomBytes(32).toString("hex");
var telegramAvatarMemoryCache = /* @__PURE__ */ new Map();
var telegramHasUsernameCache = /* @__PURE__ */ new Map();
var REQUIRED_CHANNEL_USERNAME = "@infonongkrongzone";
var REQUIRED_CHANNEL_URL = "https://t.me/infonongkrongzone";
var channelMemberCache = /* @__PURE__ */ new Map();
var gateStatusCache = /* @__PURE__ */ new Map();
var bordersCatalogCache = null;
var catalogStateCache = null;
var globalStickersCache = null;
var playerSongCache = /* @__PURE__ */ new Map();
var ownerRowCache = null;
var playerAuthRowCache = /* @__PURE__ */ new Map();
var blockedSetCache = /* @__PURE__ */ new Map();
var homeFeedRawCache = null;
var storiesRawCache = null;
function invalidatePlayerAuthCache(playerId) {
  if (playerId) {
    playerAuthRowCache.delete(String(playerId));
  } else {
    playerAuthRowCache.clear();
  }
}
function invalidateCatalogStateCache() {
  catalogStateCache = null;
  bordersCatalogCache = null;
}
function invalidateGlobalStickersCache() {
  globalStickersCache = null;
}
function invalidateFeedCache() {
  homeFeedRawCache = null;
}
function invalidateStoriesCache() {
  storiesRawCache = null;
}
function invalidateBlockedCache(a, b) {
  if (a) blockedSetCache.delete(String(a));
  if (b) blockedSetCache.delete(String(b));
  if (!a && !b) blockedSetCache.clear();
}
var schemaCaps = {
  checked: false,
  hasTelegramAvatarCol: false,
  hasProfilesTable: false,
  hasPostViewsTable: false,
  // posts columns
  postsPlayerId: true,
  postsTelegramId: false,
  postsUsername: false,
  postsFullName: false,
  postsAvatarUrl: false,
  postsMediaUrl: false,
  postsMediaUrls: true,
  postsLikes: false,
  postsLikesCount: true,
  postsCommentsCount: true,
  postsViewsCount: false,
  postsIsDeleted: true,
  postsTaggedUsernames: true,
  postsOriginalPostId: true,
  // post_likes columns
  likesId: true,
  likesPlayerId: true,
  likesTelegramId: false,
  // post_comments columns
  commentsPlayerId: true,
  commentsTelegramId: false,
  commentsUsername: false,
  commentsFullName: false,
  commentsAvatarUrl: false,
  commentsText: true,
  commentsComment: false,
  commentsParentId: true,
  commentsIsDeleted: true,
  commentsLikesCount: true,
  // stories columns
  storiesPlayerId: true,
  storiesTelegramId: false,
  storiesUsername: false,
  storiesFullName: false,
  storiesAvatarUrl: false,
  storiesText: false,
  storiesCaption: true,
  storiesBgColor: false,
  storiesDurationHours: false,
  storiesIsDeleted: true,
  storiesSongTitle: true
};
var schemaCapsPromise = null;
var authCapsChecked = false;
var authCapsPromise = null;
function isColumnMissingError(err) {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || "");
  return code === "42703" || code === "PGRST204" || /column .* does not exist|Could not find the .* column/i.test(msg);
}
async function detectAuthSchemaCaps(sb) {
  if (schemaCaps.checked || authCapsChecked) return schemaCaps;
  if (authCapsPromise) {
    await authCapsPromise;
    return schemaCaps;
  }
  authCapsPromise = (async () => {
    let anyTimedOut = false;
    try {
      const quickColProbe = (table, col, fallback = true) => Promise.race([
        sb.from(table).select(col).limit(1).then(
          (r) => {
            if (!r.error) return true;
            if (isColumnMissingError(r.error) || isMissingRelationError(r.error)) return false;
            return fallback;
          },
          () => fallback
        ),
        new Promise(
          (resolve) => setTimeout(() => {
            anyTimedOut = true;
            resolve(fallback);
          }, 3500)
        )
      ]);
      const quickTableProbe = (table, fallback = true) => Promise.race([
        sb.from(table).select("id").limit(1).then(
          (r) => {
            if (!r.error) return true;
            if (isMissingRelationError(r.error)) return false;
            return fallback;
          },
          () => fallback
        ),
        new Promise(
          (resolve) => setTimeout(() => {
            anyTimedOut = true;
            resolve(fallback);
          }, 3500)
        )
      ]);
      const [hasTgAv, hasProf] = await Promise.all([
        quickColProbe("players", "telegram_avatar_url", false),
        quickTableProbe("profiles", false)
      ]);
      schemaCaps.hasTelegramAvatarCol = hasTgAv;
      schemaCaps.hasProfilesTable = hasProf;
      if (!anyTimedOut) {
        authCapsChecked = true;
      }
    } catch {
    } finally {
      authCapsPromise = null;
    }
  })();
  await authCapsPromise;
  return schemaCaps;
}
async function detectSchemaCaps(sb) {
  if (schemaCaps.checked) return schemaCaps;
  if (schemaCapsPromise) return schemaCapsPromise;
  schemaCapsPromise = (async () => {
    let coreOk = true;
    try {
      const fetchRowKeys = (table) => Promise.race([
        sb.from(table).select("*").limit(1).then(
          (r) => ({
            ok: !r.error,
            timedOut: false,
            missingTable: isMissingRelationError(r.error),
            keys: !r.error && r.data?.[0] ? new Set(Object.keys(r.data[0])) : null
          }),
          () => ({ ok: false, timedOut: false, missingTable: false, keys: null })
        ),
        new Promise(
          (resolve) => setTimeout(() => resolve({ ok: false, timedOut: true, missingTable: false, keys: null }), 3500)
        )
      ]);
      const colProbe = (table, col, fallback = true) => Promise.race([
        sb.from(table).select(col).limit(1).then(
          (r) => {
            if (!r.error) return true;
            if (isColumnMissingError(r.error) || isMissingRelationError(r.error)) return false;
            return fallback;
          },
          () => fallback
        ),
        new Promise(
          (resolve) => setTimeout(() => {
            coreOk = false;
            resolve(fallback);
          }, 3500)
        )
      ]);
      const [playersRow, profilesRow, postsRow, likesRow, commentsRow, storiesRow, postViewsRow] = await Promise.all([
        fetchRowKeys("players"),
        fetchRowKeys("profiles"),
        fetchRowKeys("posts"),
        fetchRowKeys("post_likes"),
        fetchRowKeys("post_comments"),
        fetchRowKeys("stories"),
        fetchRowKeys("post_views")
      ]);
      if (playersRow.timedOut || postsRow.timedOut || commentsRow.timedOut || storiesRow.timedOut) {
        coreOk = false;
      }
      if (!profilesRow.timedOut) {
        schemaCaps.hasProfilesTable = profilesRow.ok;
      }
      if (!postViewsRow.timedOut) {
        schemaCaps.hasPostViewsTable = postViewsRow.ok;
      }
      if (playersRow.keys) {
        schemaCaps.hasTelegramAvatarCol = playersRow.keys.has("telegram_avatar_url");
      } else if (playersRow.ok) {
        schemaCaps.hasTelegramAvatarCol = await colProbe("players", "telegram_avatar_url", false);
      }
      if (postsRow.keys) {
        const k = postsRow.keys;
        schemaCaps.postsPlayerId = k.has("player_id");
        schemaCaps.postsTelegramId = k.has("telegram_id");
        schemaCaps.postsUsername = k.has("username");
        schemaCaps.postsFullName = k.has("full_name");
        schemaCaps.postsAvatarUrl = k.has("avatar_url");
        schemaCaps.postsMediaUrl = k.has("media_url");
        schemaCaps.postsMediaUrls = k.has("media_urls");
        schemaCaps.postsLikes = k.has("likes");
        schemaCaps.postsLikesCount = k.has("likes_count");
        schemaCaps.postsCommentsCount = k.has("comments_count");
        schemaCaps.postsViewsCount = k.has("views_count");
        schemaCaps.postsIsDeleted = k.has("is_deleted");
        schemaCaps.postsTaggedUsernames = k.has("tagged_usernames");
        schemaCaps.postsOriginalPostId = k.has("original_post_id");
      } else if (postsRow.ok) {
        const [pPid, pMUrls, pLikesC, pCommsC, pViewsC, pIsDel, pTag, pOrig] = await Promise.all([
          colProbe("posts", "player_id", true),
          colProbe("posts", "media_urls", true),
          colProbe("posts", "likes_count", true),
          colProbe("posts", "comments_count", true),
          colProbe("posts", "views_count", true),
          colProbe("posts", "is_deleted", true),
          colProbe("posts", "tagged_usernames", true),
          colProbe("posts", "original_post_id", true)
        ]);
        schemaCaps.postsPlayerId = pPid;
        schemaCaps.postsMediaUrls = pMUrls;
        schemaCaps.postsLikesCount = pLikesC;
        schemaCaps.postsCommentsCount = pCommsC;
        schemaCaps.postsViewsCount = pViewsC;
        schemaCaps.postsIsDeleted = pIsDel;
        schemaCaps.postsTaggedUsernames = pTag;
        schemaCaps.postsOriginalPostId = pOrig;
      }
      if (likesRow.keys) {
        const k = likesRow.keys;
        schemaCaps.likesId = k.has("id");
        schemaCaps.likesPlayerId = k.has("player_id");
        schemaCaps.likesTelegramId = k.has("telegram_id");
      } else if (likesRow.ok) {
        const [lId, lPid, lTgId] = await Promise.all([
          colProbe("post_likes", "id", true),
          colProbe("post_likes", "player_id", true),
          colProbe("post_likes", "telegram_id", true)
        ]);
        schemaCaps.likesId = lId;
        schemaCaps.likesPlayerId = lPid;
        schemaCaps.likesTelegramId = lTgId;
      }
      if (commentsRow.keys) {
        const k = commentsRow.keys;
        schemaCaps.commentsPlayerId = k.has("player_id");
        schemaCaps.commentsTelegramId = k.has("telegram_id");
        schemaCaps.commentsUsername = k.has("username");
        schemaCaps.commentsFullName = k.has("full_name");
        schemaCaps.commentsAvatarUrl = k.has("avatar_url");
        schemaCaps.commentsText = k.has("text");
        schemaCaps.commentsComment = k.has("comment");
        schemaCaps.commentsParentId = k.has("parent_comment_id");
        schemaCaps.commentsIsDeleted = k.has("is_deleted");
        schemaCaps.commentsLikesCount = k.has("likes_count");
      } else if (commentsRow.ok) {
        const [cPid, cText, cParent, cIsDel, cLikesC] = await Promise.all([
          colProbe("post_comments", "player_id", true),
          colProbe("post_comments", "text", true),
          colProbe("post_comments", "parent_comment_id", true),
          colProbe("post_comments", "is_deleted", true),
          colProbe("post_comments", "likes_count", true)
        ]);
        schemaCaps.commentsPlayerId = cPid;
        schemaCaps.commentsText = cText;
        schemaCaps.commentsParentId = cParent;
        schemaCaps.commentsIsDeleted = cIsDel;
        schemaCaps.commentsLikesCount = cLikesC;
      }
      if (storiesRow.keys) {
        const k = storiesRow.keys;
        schemaCaps.storiesPlayerId = k.has("player_id");
        schemaCaps.storiesTelegramId = k.has("telegram_id");
        schemaCaps.storiesUsername = k.has("username");
        schemaCaps.storiesFullName = k.has("full_name");
        schemaCaps.storiesAvatarUrl = k.has("avatar_url");
        schemaCaps.storiesText = k.has("text");
        schemaCaps.storiesCaption = k.has("caption");
        schemaCaps.storiesBgColor = k.has("bg_color");
        schemaCaps.storiesDurationHours = k.has("duration_hours");
        schemaCaps.storiesIsDeleted = k.has("is_deleted");
        schemaCaps.storiesSongTitle = k.has("song_title");
      } else if (storiesRow.ok) {
        const [sPid, sCap, sIsDel, sSong] = await Promise.all([
          colProbe("stories", "player_id", true),
          colProbe("stories", "caption", true),
          colProbe("stories", "is_deleted", true),
          colProbe("stories", "song_title", true)
        ]);
        schemaCaps.storiesPlayerId = sPid;
        schemaCaps.storiesCaption = sCap;
        schemaCaps.storiesIsDeleted = sIsDel;
        schemaCaps.storiesSongTitle = sSong;
      }
      schemaCaps.postsPlayerId = true;
      schemaCaps.commentsPlayerId = true;
      schemaCaps.storiesPlayerId = true;
      if (coreOk) {
        authCapsChecked = true;
        schemaCaps.checked = true;
      }
    } catch {
    } finally {
      schemaCapsPromise = null;
    }
    return schemaCaps;
  })();
  return schemaCapsPromise;
}
function isOwnerByTelegramId(telegramId) {
  return Number(telegramId) === OWNER_TELEGRAM_ID2;
}
function isUnlimitedOwner(row) {
  if (!row) return false;
  return Boolean(
    isOwnerByTelegramId(row.telegram_id) || row.is_owner === true || String(row.role || "").trim().toLowerCase() === "owner"
  );
}
function resolveRowBalance(row) {
  if (!row) return 0;
  if (isUnlimitedOwner(row)) return OWNER_COINS2;
  const hasBal = row.balance !== void 0 && row.balance !== null;
  const hasCoins = row.coins !== void 0 && row.coins !== null;
  if (hasBal && hasCoins) {
    const b = Number(row.balance || 0);
    const c = Number(row.coins || 0);
    return b === 0 && c > 0 ? c : b;
  }
  return Number(hasBal ? row.balance : row.coins || 0);
}
function formatCoinsId(val) {
  return Math.trunc(val).toLocaleString("id-ID");
}
function getWibTodayStartIso() {
  const now = /* @__PURE__ */ new Date();
  const wibStr = now.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  return (/* @__PURE__ */ new Date(`${wibStr}T00:00:00+07:00`)).toISOString();
}
async function updatePlayerCoinsAndBalance(sb, playerId, nextAmount, extraUpdates = {}) {
  const safeVal = Math.max(0, Math.trunc(nextAmount));
  const payload = { ...extraUpdates, coins: safeVal, balance: safeVal };
  let { data, error } = await sb.from("players").update(payload).eq("id", playerId).select("*").maybeSingle();
  if (error && /column|schema cache|PGRST204/i.test(String(error.message || ""))) {
    const fallbackPayload = { ...extraUpdates, coins: safeVal };
    const retry = await sb.from("players").update(fallbackPayload).eq("id", playerId).select("*").maybeSingle();
    data = retry.data;
    error = retry.error;
  }
  if (error) throw error;
  invalidatePlayerAuthCache(playerId);
  return data;
}
async function insertNotificationSafe(sb, opts) {
  const payloads = [
    {
      user_id: opts.toPlayerId,
      to_player_id: opts.toPlayerId,
      from_player_id: opts.fromPlayerId ?? null,
      type: opts.type || "transfer",
      title: opts.title,
      message: opts.message ?? opts.title,
      post_id: opts.postId ?? null,
      is_read: false
    },
    {
      user_id: opts.toPlayerId,
      to_player_id: opts.toPlayerId,
      from_player_id: opts.fromPlayerId ?? null,
      type: "transfer",
      title: opts.title,
      message: opts.message ?? opts.title,
      post_id: opts.postId ?? null,
      is_read: false
    },
    {
      user_id: opts.toPlayerId,
      title: opts.title,
      message: opts.message ?? opts.title,
      is_read: false
    },
    {
      to_player_id: opts.toPlayerId,
      from_player_id: opts.fromPlayerId ?? null,
      type: "transfer",
      title: opts.message || opts.title,
      post_id: opts.postId ?? null,
      is_read: false
    }
  ];
  for (const payload of payloads) {
    const { data, error } = await sb.from("notifications").insert(payload).select("*").maybeSingle();
    if (!error && data) return data;
    const msg = String(error?.message || "");
    if (!/column|schema cache|PGRST204|null value|check constraint|violates|23514|enum|invalid input/i.test(msg)) {
      console.warn("[notifications] Insert warning:", msg);
      return null;
    }
  }
  return null;
}
async function notifyOwnerGiveawayClaim(sb, opts) {
  const targetOwnerIds = /* @__PURE__ */ new Set();
  if (opts.ownerPlayerRow?.id && isUuid(opts.ownerPlayerRow.id)) {
    targetOwnerIds.add(String(opts.ownerPlayerRow.id));
  }
  if (opts.giveawayCreatedBy && isUuid(opts.giveawayCreatedBy)) {
    targetOwnerIds.add(String(opts.giveawayCreatedBy));
  }
  try {
    const { data: ownerRows } = await sb.from("players").select("id").or("is_owner.eq.true,role.eq.owner").limit(10);
    for (const r of ownerRows || []) {
      if (r?.id && isUuid(r.id)) {
        targetOwnerIds.add(String(r.id));
      }
    }
  } catch {
  }
  const compactClaimer = compactPlayerForClient(normalizePlayer(opts.claimer));
  const claimerId = String(opts.claimer?.id || "");
  const tasks = [];
  for (const ownerId of targetOwnerIds) {
    if (!ownerId || ownerId === claimerId) continue;
    tasks.push(
      insertNotificationSafe(sb, {
        toPlayerId: ownerId,
        fromPlayerId: claimerId || null,
        type: "giveaway_claim",
        title: opts.title,
        message: opts.message
      }).catch(() => null).then((ownerNotif) => {
        const payload = ownerNotif ? {
          ...ownerNotif,
          type: "giveaway_claim",
          title: ownerNotif.title || opts.title,
          message: ownerNotif.message || opts.message,
          from_player: compactClaimer
        } : {
          id: crypto2.randomUUID(),
          user_id: ownerId,
          to_player_id: ownerId,
          from_player_id: claimerId || null,
          type: "giveaway_claim",
          title: opts.title,
          message: opts.message,
          is_read: false,
          created_at: (/* @__PURE__ */ new Date()).toISOString(),
          from_player: compactClaimer
        };
        broadcastToPlayer(ownerId, "notification:new", payload);
      })
    );
  }
  await Promise.allSettled(tasks);
}
async function recordTransferTransaction(sb, opts) {
  const txType = opts.txType || "transfer";
  const noteText = opts.note || `Transfer ke @${opts.recipientUsername}`;
  const payloads = [
    {
      sender_id: opts.senderId,
      receiver_id: opts.recipientId,
      amount: opts.amount,
      tx_type: txType,
      note: noteText
    },
    {
      sender_id: opts.senderId,
      receiver_id: opts.recipientId,
      amount: opts.amount,
      type: txType,
      note: noteText
    },
    {
      from_player_id: opts.senderId,
      to_player_id: opts.recipientId,
      amount: opts.amount,
      type: txType,
      note: noteText
    }
  ];
  for (const payload of payloads) {
    const { error } = await sb.from("transactions").insert(payload);
    if (!error) return true;
    const msg = String(error.message || "");
    if (/relation .*transactions.* does not exist|Could not find the table/i.test(msg)) {
      console.warn("[transactions] Table `transactions` not found in Supabase:", msg);
      return false;
    }
    if (!/column|schema cache|PGRST204/i.test(msg)) {
      console.warn("[transactions] Insert warning:", msg);
      return false;
    }
  }
  return false;
}
var OWNER_PANEL_DATA_DIR = IS_SERVERLESS2 ? path2.resolve("/tmp", "nz-data") : path2.resolve(process.cwd(), "data");
var OWNER_PANEL_STORE_PATH = path2.resolve(OWNER_PANEL_DATA_DIR, "owner-panel.json");
function isMissingRelationError(err) {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || "");
  return code === "PGRST205" || code === "42P01" || /relation .* does not exist|Could not find the table/i.test(msg);
}
function readOwnerPanelFallback() {
  try {
    if (!fs2.existsSync(OWNER_PANEL_STORE_PATH)) {
      return { broadcasts: [], giveaways: [], claims: [], borderMeta: {}, giftMeta: {} };
    }
    const raw = fs2.readFileSync(OWNER_PANEL_STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return {
      broadcasts: Array.isArray(parsed?.broadcasts) ? parsed.broadcasts : [],
      giveaways: Array.isArray(parsed?.giveaways) ? parsed.giveaways : [],
      claims: Array.isArray(parsed?.claims) ? parsed.claims : [],
      borderMeta: parsed?.borderMeta && typeof parsed.borderMeta === "object" ? parsed.borderMeta : {},
      giftMeta: parsed?.giftMeta && typeof parsed.giftMeta === "object" ? parsed.giftMeta : {}
    };
  } catch {
    return { broadcasts: [], giveaways: [], claims: [], borderMeta: {}, giftMeta: {} };
  }
}
function writeOwnerPanelFallback(data) {
  try {
    fs2.mkdirSync(OWNER_PANEL_DATA_DIR, { recursive: true });
    const tmpPath = `${OWNER_PANEL_STORE_PATH}.tmp`;
    fs2.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
    fs2.renameSync(tmpPath, OWNER_PANEL_STORE_PATH);
  } catch {
  }
}
var dropLockQueues = /* @__PURE__ */ new Map();
function withDropLock(dropId, fn) {
  const prev = dropLockQueues.get(dropId) || Promise.resolve();
  const next = prev.then(fn, fn);
  dropLockQueues.set(
    dropId,
    next.catch(() => {
    })
  );
  return next;
}
function isMissingLocalUpload(url) {
  if (typeof url !== "string" || !url.startsWith("/uploads/")) return false;
  const filename = path2.basename(url);
  if (!filename) return true;
  const resolved = path2.resolve(UPLOADS_DIR2, filename);
  if (!resolved.startsWith(UPLOADS_DIR2 + path2.sep)) return true;
  return !fs2.existsSync(resolved);
}
function isValidRealTelegramPlayerRow(row) {
  if (!row || !isUuid(row.id)) return false;
  if (isLegacyDuplicateOwnerRow(row)) return false;
  const tgId = row.telegram_id !== null && row.telegram_id !== void 0 ? Number(row.telegram_id) : null;
  const isWebAccount = row.auth_source === "web" || tgId === null || Number.isSafeInteger(tgId) && tgId > 0;
  if (!isWebAccount) return false;
  if (tgId !== null && (!Number.isSafeInteger(tgId) || tgId <= 0)) return false;
  const username = String(row.username || "").trim().toLowerCase();
  const displayName = String(row.full_name || row.name || "").trim().toLowerCase();
  if (!username || username === "user" || username === "-" || username === "guest") return false;
  if (!displayName || displayName === "pengguna" || displayName === "user" || displayName === "guest" || displayName === "anonymous" || displayName === "anonim") {
    return false;
  }
  return true;
}
function normalizePlayer(row) {
  if (!row) return row;
  const isOwner = isUnlimitedOwner(row);
  const fullName = String(row.full_name || row.name || row.username || "").trim();
  const rawTgAvatar = row.telegram_avatar_url !== void 0 ? row.telegram_avatar_url : telegramAvatarMemoryCache.get(String(row.id)) ?? null;
  const tgAvatar = isMissingLocalUpload(rawTgAvatar) ? null : rawTgAvatar;
  if (tgAvatar && row.id) {
    telegramAvatarMemoryCache.set(String(row.id), tgAvatar);
  }
  const cleanAvatarUrl = isMissingLocalUpload(row.avatar_url) ? tgAvatar || null : row.avatar_url;
  const cachedHasTgUsername = row.id ? telegramHasUsernameCache.get(String(row.id)) : void 0;
  const hasTelegramUsername = cachedHasTgUsername !== void 0 ? cachedHasTgUsername : isOwner ? true : !/^tg_\d+/.test(String(row.username || ""));
  const resolvedBalance = resolveRowBalance(row);
  return {
    ...row,
    avatar_url: cleanAvatarUrl,
    name: fullName,
    full_name: fullName,
    telegram_avatar_url: tgAvatar,
    is_owner: isOwner,
    role: isOwner ? "owner" : String(row.role || "user"),
    has_telegram_username: hasTelegramUsername,
    coins: resolvedBalance,
    balance: resolvedBalance
  };
}
function compactHash(input) {
  return crypto2.createHash("sha1").update(input).digest("hex").slice(0, 10);
}
function toCompactMediaRef(rawUrl, fallbackPath) {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:") && trimmed.length > 1024) {
    return `${fallbackPath}?v=${trimmed.length}_${compactHash(trimmed.slice(0, 256) + trimmed.slice(-128))}`;
  }
  return trimmed;
}
function parseDataUrlBuffer(dataUrl) {
  if (typeof dataUrl !== "string") return null;
  const trimmed = dataUrl.trim();
  const match = trimmed.match(/^data:([^;,]+)(?:;[^,]+)*;base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  try {
    const mime = match[1].trim().toLowerCase();
    const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
    if (buffer.byteLength === 0) return null;
    return { mime, buffer };
  } catch {
    return null;
  }
}
function compactPlayerForClient(player, opts) {
  if (!player) return player;
  const compactAvatar = isUuid(player.id) ? toCompactMediaRef(player.avatar_url, `/api/media/avatar/${player.id}`) : player.avatar_url || null;
  if (opts?.includePrivate) {
    const { telegram_avatar_url: _omitTgAv, ...rest } = player;
    return {
      ...rest,
      avatar_url: compactAvatar
    };
  }
  return {
    id: player.id,
    telegram_id: player.telegram_id ?? null,
    auth_source: player.auth_source || (player.telegram_id ? "telegram" : "web"),
    name: player.name,
    full_name: player.full_name || player.name,
    username: player.username,
    avatar_url: compactAvatar,
    bio: player.bio || "",
    coins: player.coins ?? 0,
    balance: player.balance ?? player.coins ?? 0,
    role: player.role || (player.is_owner ? "owner" : "user"),
    is_owner: Boolean(player.is_owner),
    is_banned: Boolean(player.is_banned),
    border_id: player.border_id ?? null,
    created_at: player.created_at,
    has_telegram_username: player.has_telegram_username,
    ...player.is_online !== void 0 ? { is_online: player.is_online } : {},
    ...player.last_seen_at !== void 0 ? { last_seen_at: player.last_seen_at } : {},
    ...player.show_online_status !== void 0 ? { show_online_status: player.show_online_status } : {},
    ...player.online_status_hidden !== void 0 ? { online_status_hidden: player.online_status_hidden } : {},
    ...player.followers_count !== void 0 ? { followers_count: player.followers_count } : {},
    ...player.following_count !== void 0 ? { following_count: player.following_count } : {},
    ...player.posts_count !== void 0 ? { posts_count: player.posts_count } : {},
    ...player.is_following !== void 0 ? { is_following: player.is_following } : {},
    ...player.follows_me !== void 0 ? { follows_me: player.follows_me } : {},
    ...player.is_blocked_by_me !== void 0 ? { is_blocked_by_me: player.is_blocked_by_me } : {},
    ...player.has_blocked_me !== void 0 ? { has_blocked_me: player.has_blocked_me } : {},
    ...player.follows_owner !== void 0 ? { follows_owner: player.follows_owner } : {},
    ...player.joined_channel !== void 0 ? { joined_channel: player.joined_channel } : {},
    ...player.channel_check_reason !== void 0 ? { channel_check_reason: player.channel_check_reason } : {},
    ...player.channel_check_error !== void 0 ? { channel_check_error: player.channel_check_error } : {},
    ...player.profile_song !== void 0 ? { profile_song: player.profile_song } : {}
  };
}
var SYNTHETIC_ROCKSTAR_BORDER = {
  id: "ROCKSTAR",
  name: "ROCKSTAR GUITAR",
  category: "Musik",
  price_coins: 4500,
  is_owner_only: false,
  css_ring: "conic-gradient(from 0deg, #09090B, #EF4444, #FACC15, #F97316)",
  icon_emoji: "\u{1F3B8}"
};
var SYNTHETIC_ROCKSTAR_PINK_BORDER = {
  id: "ROCKSTAR_PINK",
  name: "PINK ROCKSTAR",
  category: "Musik",
  price_coins: 4500,
  is_owner_only: false,
  css_ring: "conic-gradient(from 0deg, #FDF2F8, #F472B6, #EC4899, #FBCFE8, #FB7185)",
  icon_emoji: "\u{1F3B8}"
};
var SYNTHETIC_SAKURA_PINK_BORDER = {
  id: "SAKURA_PINK",
  name: "SAKURA PINK",
  category: "Lucu",
  price_coins: 3800,
  is_owner_only: false,
  css_ring: "conic-gradient(from 0deg, #FFF1F2, #FBCFE8, #F472B6, #FDA4AF, #FFF1F2)",
  icon_emoji: "\u{1F338}"
};
var SYNTHETIC_KUCING_PITA_PINK_BORDER = {
  id: "KUCING_PITA_PINK",
  name: "KUCING PITA PINK",
  category: "Lucu",
  price_coins: 3800,
  is_owner_only: false,
  css_ring: "conic-gradient(from 0deg, #FDF2F8, #F472B6, #EC4899, #FBCFE8, #F9A8D4)",
  icon_emoji: "\u{1F380}"
};
var SYNTHETIC_PETIR_COOL_BORDER = {
  id: "PETIR_COOL",
  name: "PETIR STORM",
  category: "Toko 3D",
  price_coins: 4200,
  is_owner_only: false,
  css_ring: "conic-gradient(from 0deg, #090D16, #38BDF8, #00F0FF, #2563EB, #E0F2FE, #090D16)",
  icon_emoji: "\u26A1"
};
var SYNTHETIC_SAMURAI_COOL_BORDER = {
  id: "SAMURAI_COOL",
  name: "SAMURAI SHOGUN",
  category: "Toko 3D",
  price_coins: 4600,
  is_owner_only: false,
  css_ring: "conic-gradient(from 0deg, #09090B, #DC2626, #FACC15, #991B1B, #FDE047, #09090B)",
  icon_emoji: "\u2694\uFE0F"
};
var SYNTHETIC_ELANG_EMAS_BORDER = {
  id: "ELANG_EMAS",
  name: "ELANG EMAS",
  category: "Toko 3D",
  price_coins: 4800,
  is_owner_only: false,
  css_ring: "conic-gradient(from 0deg, #1C1917, #D4AF37, #FEF08A, #F59E0B, #B45309, #1C1917)",
  icon_emoji: "\u{1F985}"
};
function findSyntheticBorderById(borderId) {
  const upper = String(borderId || "").trim().toUpperCase();
  if (upper === "ROCKSTAR") return SYNTHETIC_ROCKSTAR_BORDER;
  if (upper === "ROCKSTAR_PINK") return SYNTHETIC_ROCKSTAR_PINK_BORDER;
  if (upper === "SAKURA_PINK") return SYNTHETIC_SAKURA_PINK_BORDER;
  if (upper === "KUCING_PITA_PINK") return SYNTHETIC_KUCING_PITA_PINK_BORDER;
  if (upper === "PETIR_COOL") return SYNTHETIC_PETIR_COOL_BORDER;
  if (upper === "SAMURAI_COOL") return SYNTHETIC_SAMURAI_COOL_BORDER;
  if (upper === "ELANG_EMAS") return SYNTHETIC_ELANG_EMAS_BORDER;
  return null;
}
async function fetchCatalogStateMap(sb) {
  if (catalogStateCache && Date.now() - catalogStateCache.ts < 3e4) {
    return catalogStateCache.states;
  }
  const { data: rows } = await sb.from("notifications").select("title, message, created_at").eq("type", "catalog_item_state").order("created_at", { ascending: false }).limit(500);
  const states = /* @__PURE__ */ new Map();
  for (const r of rows || []) {
    const key = typeof r.title === "string" ? r.title.trim() : "";
    const val = typeof r.message === "string" ? r.message.trim() : "";
    if (!key || states.has(key)) continue;
    if (val === "archived" || val === "deleted") {
      states.set(key, val);
    }
  }
  catalogStateCache = { ts: Date.now(), states };
  return states;
}
async function setCatalogItemState(sb, ownerId, kind, itemId, state) {
  const key = `${kind}:${itemId}`;
  await sb.from("notifications").delete().eq("type", "catalog_item_state").eq("title", key);
  const { error } = await sb.from("notifications").insert({
    user_id: null,
    to_player_id: null,
    from_player_id: ownerId,
    type: "catalog_item_state",
    title: key,
    message: state,
    post_id: null,
    is_read: true
  });
  if (error) throw error;
  invalidateCatalogStateCache();
}
async function clearCatalogItemState(sb, kind, itemId) {
  const key = `${kind}:${itemId}`;
  await sb.from("notifications").delete().eq("type", "catalog_item_state").eq("title", key);
  invalidateCatalogStateCache();
}
function parseStickerRow(row, fallbackScope = "personal") {
  if (!row || typeof row.message !== "string") return null;
  try {
    const parsed = JSON.parse(row.message);
    const imageUrl = sanitizeUrl(parsed?.image_url);
    if (!imageUrl) return null;
    const id = typeof parsed?.id === "string" && parsed.id.trim() ? parsed.id.trim() : typeof row.title === "string" && row.title.trim() ? row.title.trim() : String(row.id || crypto2.randomUUID());
    const resolvedScope = parsed?.scope === "global" || fallbackScope === "global" ? "global" : "personal";
    const rawCategory = typeof parsed?.category === "string" && parsed.category.trim() ? parsed.category.trim().slice(0, 36) : "";
    const category = rawCategory || (resolvedScope === "global" ? "Stiker Bawaan" : "Stiker Buatan Kamu");
    return {
      id,
      name: typeof parsed?.name === "string" && parsed.name.trim() ? parsed.name.trim().slice(0, 48) : "Stiker",
      image_url: imageUrl,
      emoji: typeof parsed?.emoji === "string" && parsed.emoji.trim() ? parsed.emoji.trim().slice(0, 16) : "\u2728",
      category,
      scope: resolvedScope,
      created_by: typeof parsed?.created_by === "string" && parsed.created_by.trim() ? parsed.created_by.trim() : row.from_player_id || null,
      created_by_username: typeof parsed?.created_by_username === "string" && parsed.created_by_username.trim() ? parsed.created_by_username.trim() : null,
      created_at: typeof parsed?.created_at === "string" && parsed.created_at ? parsed.created_at : row.created_at || (/* @__PURE__ */ new Date()).toISOString()
    };
  } catch {
    return null;
  }
}
async function fetchGlobalStickers(sb) {
  if (globalStickersCache && Date.now() - globalStickersCache.ts < 3e4) {
    return globalStickersCache.stickers;
  }
  const { data: rows } = await sb.from("notifications").select("id, title, message, from_player_id, created_at").eq("type", "sticker_global").order("created_at", { ascending: false }).limit(300);
  const list = [];
  const seen = /* @__PURE__ */ new Set();
  for (const r of rows || []) {
    const parsed = parseStickerRow(r, "global");
    if (!parsed || seen.has(parsed.id)) continue;
    seen.add(parsed.id);
    list.push(parsed);
  }
  globalStickersCache = { ts: Date.now(), stickers: list };
  return list;
}
async function fetchUserStickers(sb, playerId) {
  const { data: rows } = await sb.from("notifications").select("id, title, message, from_player_id, created_at").eq("type", "sticker_user").eq("from_player_id", playerId).order("created_at", { ascending: false }).limit(200);
  const list = [];
  const seen = /* @__PURE__ */ new Set();
  for (const r of rows || []) {
    const parsed = parseStickerRow(r, "personal");
    if (!parsed || seen.has(parsed.id)) continue;
    seen.add(parsed.id);
    list.push(parsed);
  }
  return list;
}
async function fetchSavedStickers(sb, playerId) {
  const { data: rows } = await sb.from("notifications").select("id, title, message, from_player_id, created_at").eq("type", "sticker_saved").eq("from_player_id", playerId).order("created_at", { ascending: false }).limit(250);
  const list = [];
  const seenUrls = /* @__PURE__ */ new Set();
  for (const r of rows || []) {
    const parsed = parseStickerRow(r, "personal");
    if (!parsed || seenUrls.has(parsed.image_url)) continue;
    seenUrls.add(parsed.image_url);
    list.push(parsed);
  }
  return list;
}
function sanitizeProfileSongPayload(raw) {
  if (!raw || typeof raw !== "object") return null;
  const url = sanitizeUrl(raw.song_url);
  if (!url) return null;
  const title = typeof raw.song_title === "string" && raw.song_title.trim() ? raw.song_title.trim().slice(0, 120) : "Lagu Pilihan";
  const artist = typeof raw.song_artist === "string" && raw.song_artist.trim() ? raw.song_artist.trim().slice(0, 100) : "Nongkrong Zone";
  const cover = sanitizeUrl(raw.song_cover_url);
  return {
    song_title: title,
    song_artist: artist,
    song_url: url,
    song_cover_url: cover
  };
}
async function fetchPlayerSong(sb, playerId) {
  const cached = playerSongCache.get(playerId);
  if (cached && Date.now() - cached.ts < 6e4) {
    return cached.song;
  }
  const { data: row } = await sb.from("notifications").select("message, created_at").eq("type", "player_song").eq("from_player_id", playerId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  let parsedSong = null;
  if (row && typeof row.message === "string") {
    try {
      parsedSong = sanitizeProfileSongPayload(JSON.parse(row.message));
    } catch {
      parsedSong = null;
    }
  }
  playerSongCache.set(playerId, { ts: Date.now(), song: parsedSong });
  return parsedSong;
}
async function getRawBorders(sb) {
  if (bordersCatalogCache && Date.now() - bordersCatalogCache.ts < 6e4) {
    return { data: bordersCatalogCache.rows, error: null };
  }
  const [res, catalogStates] = await Promise.all([
    sb.from("borders").select("*").order("price_coins", { ascending: true }),
    fetchCatalogStateMap(sb)
  ]);
  let rows = Array.isArray(res.data) ? [...res.data] : [];
  if (!res.error) {
    const ensureSyntheticBorder = async (synth) => {
      if (catalogStates.get(`border:${synth.id}`) === "deleted") {
        return;
      }
      const exists = rows.some(
        (b) => String(b?.id || "").toUpperCase() === synth.id || String(b?.name || "").toUpperCase() === synth.name
      );
      if (!exists) {
        try {
          const up = await sb.from("borders").upsert(synth, { onConflict: "id" }).select("*").maybeSingle();
          if (up.data) {
            rows.push(up.data);
          } else {
            rows.push(synth);
          }
        } catch {
          rows.push(synth);
        }
      }
    };
    await ensureSyntheticBorder(SYNTHETIC_ROCKSTAR_BORDER);
    await ensureSyntheticBorder(SYNTHETIC_ROCKSTAR_PINK_BORDER);
    await ensureSyntheticBorder(SYNTHETIC_SAKURA_PINK_BORDER);
    await ensureSyntheticBorder(SYNTHETIC_KUCING_PITA_PINK_BORDER);
    await ensureSyntheticBorder(SYNTHETIC_PETIR_COOL_BORDER);
    await ensureSyntheticBorder(SYNTHETIC_SAMURAI_COOL_BORDER);
    await ensureSyntheticBorder(SYNTHETIC_ELANG_EMAS_BORDER);
    bordersCatalogCache = { ts: Date.now(), rows };
  }
  return { data: rows, error: res.error };
}
async function getCachedBorders(sb) {
  const [rawRes, catalogStates] = await Promise.all([getRawBorders(sb), fetchCatalogStateMap(sb)]);
  const filtered = (rawRes.data || []).filter((b) => {
    const bid = String(b?.id || "").trim();
    const st = catalogStates.get(`border:${bid}`);
    return st !== "archived" && st !== "deleted";
  });
  return { data: filtered, error: rawRes.error };
}
async function getCachedOwnerRow(sb) {
  if (ownerRowCache && Date.now() - ownerRowCache.ts < 6e4 && ownerRowCache.row) {
    return ownerRowCache.row;
  }
  const { data: ownerRow } = await sb.from("players").select("*").eq("telegram_id", OWNER_TELEGRAM_ID2).maybeSingle();
  if (ownerRow) {
    ownerRowCache = { ts: Date.now(), row: ownerRow };
  }
  return ownerRow || null;
}
async function syncProfilesTable(sb, playerRow) {
  const caps = await detectAuthSchemaCaps(sb);
  if (!caps.hasProfilesTable || !playerRow) return;
  try {
    const norm = normalizePlayer(playerRow);
    await sb.from("profiles").upsert(
      {
        id: norm.id,
        telegram_id: norm.telegram_id,
        username: norm.username,
        full_name: norm.full_name,
        bio: norm.bio || "",
        avatar_url: norm.avatar_url || null,
        telegram_avatar_url: norm.telegram_avatar_url || null,
        is_owner: norm.is_owner,
        coins: norm.coins
      },
      { onConflict: "telegram_id" }
    );
  } catch {
  }
}
function signSessionToken(playerId, hasTgUser, authMode = "telegram") {
  const payloadObj = { pid: playerId, iat: Date.now(), authMode };
  if (typeof hasTgUser === "boolean") {
    payloadObj.hasTgUser = hasTgUser;
  }
  const payload = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
  const sig = crypto2.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifySessionToken(token) {
  try {
    const [payload, sig] = token.split(".");
    if (!payload || !sig) return null;
    const expectedSig = crypto2.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !crypto2.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!isUuid(decoded?.pid)) return null;
    return {
      pid: decoded.pid,
      hasTgUser: typeof decoded.hasTgUser === "boolean" ? decoded.hasTgUser : void 0,
      authMode: decoded.authMode === "web" ? "web" : "telegram"
    };
  } catch {
    return null;
  }
}
var SESSION_COOKIE_NAME = "nz_session";
function parseSessionCookie(req) {
  const raw = req.header("cookie") || "";
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;
    const k = part.slice(0, eqIdx).trim();
    if (k === SESSION_COOKIE_NAME) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}
function setSessionCookie(req, res, token) {
  const isHttps = req.secure || String(req.header("x-forwarded-proto") || "").toLowerCase().includes("https");
  const attrs = isHttps ? "HttpOnly; Path=/; Max-Age=2592000; SameSite=None; Secure; Partitioned" : "HttpOnly; Path=/; Max-Age=2592000; SameSite=Lax";
  res.setHeader("Set-Cookie", `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; ${attrs}`);
}
function clearSessionCookie(req, res) {
  const isHttps = req.secure || String(req.header("x-forwarded-proto") || "").toLowerCase().includes("https");
  const attrs = isHttps ? "HttpOnly; Path=/; Max-Age=0; SameSite=None; Secure; Partitioned" : "HttpOnly; Path=/; Max-Age=0; SameSite=Lax";
  res.setHeader("Set-Cookie", `${SESSION_COOKIE_NAME}=; ${attrs}`);
}
var RESERVED_USERNAMES = /* @__PURE__ */ new Set([
  "afz",
  "istamina",
  "admin",
  "administrator",
  "owner",
  "system",
  "guest",
  "user",
  "nongkrongzone",
  "infonongkrongzone",
  "support",
  "official",
  "moderator",
  "bot"
]);
function sanitizeHandleInput(raw) {
  if (typeof raw !== "string") return "";
  return raw.trim().replace(/^@+/, "").replace(/[^a-zA-Z0-9_]/g, "").toLowerCase().slice(0, 20);
}
function parseTelegramUserFromInitData(initData) {
  try {
    const params = new URLSearchParams(initData);
    const rawUser = params.get("user");
    return rawUser ? JSON.parse(rawUser) : void 0;
  } catch {
    return void 0;
  }
}
function verifyTelegramInitData(initData, rawBotToken) {
  try {
    const botToken = rawBotToken.replace(/^['"]|['"]$/g, "").trim();
    if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(botToken)) {
      return { ok: false, user: parseTelegramUserFromInitData(initData) };
    }
    const params = new URLSearchParams(initData);
    const hash = (params.get("hash") || "").trim().toLowerCase();
    if (!hash) return { ok: false };
    const entries = [];
    params.forEach((value, key) => {
      if (key !== "hash") entries.push([key, value]);
    });
    entries.sort((a2, b2) => a2[0] < b2[0] ? -1 : a2[0] > b2[0] ? 1 : 0);
    const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join("\n");
    const secretKey = crypto2.createHmac("sha256", "WebAppData").update(botToken).digest();
    const computedHash = crypto2.createHmac("sha256", secretKey).update(dataCheckString).digest("hex").toLowerCase();
    const a = Buffer.from(hash, "utf8");
    const b = Buffer.from(computedHash, "utf8");
    if (a.length !== b.length || !crypto2.timingSafeEqual(a, b)) {
      return { ok: false, user: parseTelegramUserFromInitData(initData) };
    }
    return { ok: true, user: parseTelegramUserFromInitData(initData) };
  } catch {
    return { ok: false };
  }
}
var UPLOADS_DIR2 = IS_SERVERLESS2 ? path2.resolve("/tmp", "nz-uploads") : path2.resolve(process.cwd(), "uploads");
try {
  if (!fs2.existsSync(UPLOADS_DIR2)) {
    fs2.mkdirSync(UPLOADS_DIR2, { recursive: true });
  }
} catch {
}
var tgAvatarFetchCache = /* @__PURE__ */ new Map();
async function fetchTelegramAvatarFromBotApi(sb, tgId) {
  if (!Number.isSafeInteger(tgId) || tgId <= 0) return null;
  const cached = tgAvatarFetchCache.get(tgId);
  if (cached && Date.now() - cached.ts < 10 * 60 * 1e3) {
    return cached.url;
  }
  const rawBotToken = getTelegramBotToken();
  if (!/^\d+:[A-Za-z0-9_-]{16,}$/.test(rawBotToken)) {
    return null;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2800);
  try {
    const photosRes = await fetch(
      `https://api.telegram.org/bot${rawBotToken}/getUserProfilePhotos?user_id=${tgId}&limit=1`,
      { signal: controller.signal }
    );
    if (!photosRes.ok) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }
    const photosData = await photosRes.json().catch(() => null);
    const sizes = photosData?.result?.photos?.[0];
    if (!Array.isArray(sizes) || sizes.length === 0) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }
    const bestPhoto = sizes[sizes.length - 1];
    const fileId = bestPhoto?.file_id;
    if (typeof fileId !== "string" || !fileId) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }
    const fileRes = await fetch(
      `https://api.telegram.org/bot${rawBotToken}/getFile?file_id=${encodeURIComponent(fileId)}`,
      { signal: controller.signal }
    );
    if (!fileRes.ok) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }
    const fileData = await fileRes.json().catch(() => null);
    const filePath = fileData?.result?.file_path;
    if (typeof filePath !== "string" || !filePath || filePath.includes("..")) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }
    const imgRes = await fetch(
      `https://api.telegram.org/file/bot${rawBotToken}/${filePath.replace(/^\/+/, "")}`,
      { signal: controller.signal }
    );
    if (!imgRes.ok) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }
    const arrayBuf = await imgRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    if (buffer.byteLength === 0 || buffer.byteLength > 5 * 1024 * 1024) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }
    const filename = `tg_avatar_${tgId}.jpg`;
    let publicUrl = null;
    try {
      const storagePath = `avatars/${filename}`;
      const { error: upErr } = await sb.storage.from("media").upload(storagePath, buffer, { contentType: "image/jpeg", upsert: true });
      if (!upErr) {
        const { data: pubData } = sb.storage.from("media").getPublicUrl(storagePath);
        if (pubData?.publicUrl) {
          publicUrl = pubData.publicUrl;
        }
      }
    } catch {
    }
    if (!publicUrl && !IS_SERVERLESS2) {
      try {
        const targetPath = path2.resolve(UPLOADS_DIR2, filename);
        if (targetPath.startsWith(UPLOADS_DIR2 + path2.sep)) {
          fs2.writeFileSync(targetPath, buffer);
          publicUrl = `/uploads/${filename}`;
        }
      } catch {
      }
    }
    tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: publicUrl });
    return publicUrl;
  } catch {
    tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
    return null;
  } finally {
    clearTimeout(timer);
  }
}
var cachedClient = null;
function getSupabase() {
  if (!cachedClient) {
    cachedClient = createSqliteCompatClient();
  }
  return cachedClient;
}
var UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(val) {
  return typeof val === "string" && UUID_REGEX.test(val);
}
function sanitizeUrl(val) {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/uploads/") || trimmed.startsWith("/src/assets/") || trimmed.startsWith("/api/media/") || trimmed.startsWith("/api/music/stream/")) {
    return trimmed;
  }
  if (trimmed.length <= 14e5 && /^data:(image\/(png|jpe?g|webp|gif)|audio\/(webm|ogg|mp4|mpeg|mp3|wav|aac|x-m4a|flac)(;[^;,]+)?);base64,[A-Za-z0-9+/=]+$/i.test(
    trimmed
  )) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
function extractMentions(text) {
  const matches = text.match(/@([a-zA-Z0-9_]+)/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase())));
}
var wsClients = /* @__PURE__ */ new Map();
var playerLastSeenMap = /* @__PURE__ */ new Map();
var playerHideOnlineCache = /* @__PURE__ */ new Map();
var presenceCachesLoadedAt = 0;
function safeWsSend(ws, data) {
  if (ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(data, (err) => {
      if (err) {
      }
    });
  } catch {
  }
}
function broadcastToPlayer(playerId, event, payload) {
  const sockets = wsClients.get(playerId);
  if (!sockets) return;
  const msg = JSON.stringify({ event, payload });
  for (const ws of sockets) {
    safeWsSend(ws, msg);
  }
}
function broadcastToAll(event, payload) {
  const msg = JSON.stringify({ event, payload });
  for (const sockets of wsClients.values()) {
    for (const ws of sockets) {
      safeWsSend(ws, msg);
    }
  }
}
function isPlayerOnline(playerId) {
  const sockets = wsClients.get(playerId);
  if (!sockets || sockets.size === 0) return false;
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) return true;
  }
  return false;
}
var nobarRooms = /* @__PURE__ */ new Map();
var nobarCodeToRoomId = /* @__PURE__ */ new Map();
var nobarMessagesByRoom = /* @__PURE__ */ new Map();
var nobarReactionsByMsg = /* @__PURE__ */ new Map();
var nobarRoomViewers = /* @__PURE__ */ new Map();
var nobarRoomSockets = /* @__PURE__ */ new Map();
var nobarAuthorizedPrivateAccess = /* @__PURE__ */ new Map();
var nobarHeartbeatLastPersist = /* @__PURE__ */ new Map();
var nobarRecentlyDeletedMsgIds = /* @__PURE__ */ new Map();
var nobarRecentLocalReactMs = /* @__PURE__ */ new Map();
var NOBAR_VIEWER_TTL_MS = 35e3;
var nobarHydrated = false;
var nobarLastSyncMs = 0;
var nobarHydratingPromise = null;
function parseYouTubeVideoUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed || trimmed.length > 500) return null;
  let candidate = trimmed;
  if (/^(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  const host = parsed.hostname.toLowerCase();
  const allowedHosts = /* @__PURE__ */ new Set([
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "music.youtube.com",
    "youtu.be",
    "www.youtu.be"
  ]);
  if (!allowedHosts.has(host)) return null;
  const idRegex = /^[a-zA-Z0-9_-]{11}$/;
  let videoId = "";
  if (host === "youtu.be" || host === "www.youtu.be") {
    const seg = parsed.pathname.split("/").filter(Boolean)[0] || "";
    if (idRegex.test(seg)) videoId = seg;
  } else {
    const vParam = parsed.searchParams.get("v") || "";
    if (idRegex.test(vParam)) {
      videoId = vParam;
    } else {
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (parts.length >= 2 && ["shorts", "live", "embed", "v"].includes(parts[0].toLowerCase()) && idRegex.test(parts[1])) {
        videoId = parts[1];
      }
    }
  }
  if (!videoId) return null;
  return {
    videoId,
    canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`
  };
}
function generateNobarRoomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 25; attempt++) {
    let code = "";
    for (let i = 0; i < 6; i++) {
      code += alphabet[crypto2.randomInt(0, alphabet.length)];
    }
    if (!nobarCodeToRoomId.has(code)) return code;
  }
  return `NZ${Date.now().toString(36).slice(-4).toUpperCase()}`;
}
function computeNobarPositionSec(room, nowMs = Date.now()) {
  const base = Number.isFinite(room.anchor_position_sec) ? room.anchor_position_sec : 0;
  if (room.playback_state !== "playing") return Math.max(0, Math.round(base * 1e3) / 1e3);
  const elapsedSec = Math.max(0, (nowMs - room.anchor_server_ms) / 1e3);
  const rate = Number.isFinite(room.playback_rate) && room.playback_rate > 0 ? room.playback_rate : 1;
  return Math.max(0, Math.round((base + elapsedSec * rate) * 1e3) / 1e3);
}
function getEffectiveNobarViewerIds(room, nowMs = Date.now()) {
  const merged = /* @__PURE__ */ new Set();
  const wsSet = nobarRoomViewers.get(room.id);
  if (wsSet) {
    for (const vid of wsSet) {
      if (isUuid(vid)) merged.add(vid);
    }
  }
  if (room.active_viewers && typeof room.active_viewers === "object") {
    for (const [vid, ts] of Object.entries(room.active_viewers)) {
      if (!isUuid(vid) || typeof ts !== "number") continue;
      if (nowMs - ts <= NOBAR_VIEWER_TTL_MS) {
        merged.add(vid);
      } else {
        delete room.active_viewers[vid];
      }
    }
  }
  if (merged.size === 0 && isUuid(room.host_player_id)) {
    merged.add(room.host_player_id);
  }
  return Array.from(merged);
}
function markNobarViewerActive(room, playerId, nowMs = Date.now()) {
  if (!isUuid(playerId)) return false;
  const before = getEffectiveNobarViewerIds(room, nowMs);
  if (!nobarRoomViewers.has(room.id)) nobarRoomViewers.set(room.id, /* @__PURE__ */ new Set());
  nobarRoomViewers.get(room.id).add(playerId);
  if (!room.active_viewers || typeof room.active_viewers !== "object") {
    room.active_viewers = {};
  }
  room.active_viewers[playerId] = nowMs;
  const after = getEffectiveNobarViewerIds(room, nowMs);
  return before.length !== after.length || !before.includes(playerId);
}
function removeNobarViewerActive(room, playerId) {
  let changed = false;
  if (nobarRoomViewers.get(room.id)?.delete(playerId)) changed = true;
  if (room.active_viewers && playerId in room.active_viewers) {
    delete room.active_viewers[playerId];
    changed = true;
  }
  return changed;
}
async function syncNobarFromDb(sb, maxAgeMs = 1500) {
  if (nobarHydrated && Date.now() - nobarLastSyncMs < maxAgeMs) return;
  if (nobarHydratingPromise) return nobarHydratingPromise;
  nobarHydratingPromise = (async () => {
    try {
      const { data: rows, error } = await sb.from("notifications").select("id, type, title, message, from_player_id, created_at").in("type", ["nobar_room", "nobar_msg", "nobar_msg_react"]).order("created_at", { ascending: true }).limit(2500);
      if (error) return;
      const nowMs = Date.now();
      for (const [delId, delTs] of nobarRecentlyDeletedMsgIds.entries()) {
        if (nowMs - delTs > 2e4) nobarRecentlyDeletedMsgIds.delete(delId);
      }
      const dbMsgsByRoom = /* @__PURE__ */ new Map();
      const dbReactsByMsg = /* @__PURE__ */ new Map();
      for (const r of rows || []) {
        const type = String(r.type || "");
        if (type === "nobar_room") {
          try {
            const parsed = JSON.parse(String(r.message || "{}"));
            if (!parsed || !parsed.id || !parsed.video_id) continue;
            if (parsed.is_closed) {
              nobarRooms.delete(parsed.id);
              if (parsed.code) nobarCodeToRoomId.delete(parsed.code.toUpperCase());
              continue;
            }
            const existing = nobarRooms.get(parsed.id);
            let mergedRoom = parsed;
            if (existing) {
              const existingUpd = new Date(existing.updated_at || 0).getTime();
              const parsedUpd = new Date(parsed.updated_at || 0).getTime();
              mergedRoom = existingUpd > parsedUpd ? { ...existing } : { ...parsed };
              const authUnion = /* @__PURE__ */ new Set([
                ...Array.isArray(existing.authorized_player_ids) ? existing.authorized_player_ids : [],
                ...Array.isArray(parsed.authorized_player_ids) ? parsed.authorized_player_ids : []
              ]);
              if (authUnion.size > 0) {
                mergedRoom.authorized_player_ids = Array.from(authUnion).slice(-250);
              }
              const mergedViewers = {};
              for (const [vid, ts] of Object.entries(existing.active_viewers || {})) {
                if (typeof ts === "number" && nowMs - ts <= NOBAR_VIEWER_TTL_MS) {
                  mergedViewers[vid] = ts;
                }
              }
              for (const [vid, ts] of Object.entries(parsed.active_viewers || {})) {
                if (typeof ts === "number" && nowMs - ts <= NOBAR_VIEWER_TTL_MS) {
                  mergedViewers[vid] = Math.max(mergedViewers[vid] || 0, ts);
                }
              }
              mergedRoom.active_viewers = mergedViewers;
            }
            if (Array.isArray(mergedRoom.authorized_player_ids)) {
              if (!nobarAuthorizedPrivateAccess.has(mergedRoom.id)) {
                nobarAuthorizedPrivateAccess.set(mergedRoom.id, /* @__PURE__ */ new Set());
              }
              const authSet = nobarAuthorizedPrivateAccess.get(mergedRoom.id);
              for (const pid of mergedRoom.authorized_player_ids) {
                if (pid) authSet.add(pid);
              }
            }
            nobarRooms.set(mergedRoom.id, mergedRoom);
            if (mergedRoom.code) nobarCodeToRoomId.set(mergedRoom.code.toUpperCase(), mergedRoom.id);
          } catch {
          }
        } else if (type === "nobar_msg") {
          try {
            const parsed = JSON.parse(String(r.message || "{}"));
            if (!parsed || !parsed.id || !parsed.room_id || parsed.is_deleted) continue;
            if (nobarRecentlyDeletedMsgIds.has(parsed.id)) continue;
            if (parsed.sticker_url) {
              parsed.sticker_url = sanitizeUrl(parsed.sticker_url);
            }
            const arr = dbMsgsByRoom.get(parsed.room_id) || [];
            if (!arr.some((m) => m.id === parsed.id)) {
              arr.push(parsed);
              if (arr.length > 250) arr.shift();
              dbMsgsByRoom.set(parsed.room_id, arr);
            }
          } catch {
          }
        } else if (type === "nobar_msg_react") {
          try {
            const msgId = String(r.title || "").trim();
            const parsed = JSON.parse(String(r.message || "{}"));
            if (!msgId || !parsed?.reactions) continue;
            const emojiMap = /* @__PURE__ */ new Map();
            for (const [emoji, pids] of Object.entries(parsed.reactions)) {
              if (Array.isArray(pids) && pids.length > 0) {
                emojiMap.set(emoji, new Set(pids.map(String)));
              }
            }
            if (emojiMap.size > 0) {
              dbReactsByMsg.set(msgId, emojiMap);
            }
          } catch {
          }
        }
      }
      for (const roomId of nobarRooms.keys()) {
        const dbList = dbMsgsByRoom.get(roomId) || [];
        const localList = nobarMessagesByRoom.get(roomId) || [];
        const dbIds = new Set(dbList.map((m) => m.id));
        const merged = [...dbList];
        for (const lm of localList) {
          if (!dbIds.has(lm.id)) {
            const age = nowMs - new Date(lm.created_at || 0).getTime();
            if (age < 6e3) merged.push(lm);
          }
        }
        merged.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        nobarMessagesByRoom.set(roomId, merged.slice(-250));
      }
      for (const [msgId, reactMap] of dbReactsByMsg.entries()) {
        const recentTs = nobarRecentLocalReactMs.get(msgId) || 0;
        if (nowMs - recentTs > 4e3) {
          nobarReactionsByMsg.set(msgId, reactMap);
        }
      }
      for (const msgId of Array.from(nobarReactionsByMsg.keys())) {
        if (!dbReactsByMsg.has(msgId)) {
          const recentTs = nobarRecentLocalReactMs.get(msgId) || 0;
          if (nowMs - recentTs > 4e3) {
            nobarReactionsByMsg.delete(msgId);
          }
        }
      }
      nobarLastSyncMs = Date.now();
      nobarHydrated = true;
    } finally {
      nobarHydratingPromise = null;
    }
  })();
  return nobarHydratingPromise;
}
async function ensureNobarLoaded(sb) {
  return syncNobarFromDb(sb, Infinity);
}
async function persistNobarRoom(sb, room) {
  try {
    const serialized = JSON.stringify(room);
    const { data: updated } = await sb.from("notifications").update({ message: serialized }).eq("type", "nobar_room").eq("title", room.id).select("id");
    if (!updated || updated.length === 0) {
      await sb.from("notifications").insert({
        user_id: null,
        to_player_id: null,
        from_player_id: isUuid(room.host_player_id) ? room.host_player_id : null,
        type: "nobar_room",
        title: room.id,
        message: serialized,
        post_id: null,
        is_read: true
      });
    }
  } catch {
  }
}
async function persistNobarMessage(sb, msg) {
  try {
    await sb.from("notifications").insert({
      user_id: null,
      to_player_id: null,
      from_player_id: isUuid(msg.player_id) ? msg.player_id : null,
      type: "nobar_msg",
      title: msg.id,
      message: JSON.stringify(msg),
      post_id: null,
      is_read: true
    });
  } catch {
  }
}
async function deletePersistedNobarMessage(sb, msgId) {
  try {
    await Promise.all([
      sb.from("notifications").delete().eq("type", "nobar_msg").eq("title", msgId),
      sb.from("notifications").delete().eq("type", "nobar_msg_react").eq("title", msgId)
    ]);
  } catch {
  }
}
async function persistNobarMsgReactionState(sb, msgId, roomId) {
  try {
    const map = nobarReactionsByMsg.get(msgId);
    const reactionsObj = {};
    if (map) {
      for (const [emoji, set] of map.entries()) {
        if (set.size > 0) reactionsObj[emoji] = Array.from(set);
      }
    }
    await sb.from("notifications").delete().eq("type", "nobar_msg_react").eq("title", msgId);
    if (Object.keys(reactionsObj).length > 0) {
      await sb.from("notifications").insert({
        user_id: null,
        to_player_id: null,
        from_player_id: null,
        type: "nobar_msg_react",
        title: msgId,
        message: JSON.stringify({ room_id: roomId, reactions: reactionsObj }),
        post_id: null,
        is_read: true
      });
    }
  } catch {
  }
}
function broadcastToNobarRoom(roomId, event, payload) {
  const msg = JSON.stringify({ event, payload });
  const targetSockets = /* @__PURE__ */ new Set();
  const roomSockets = nobarRoomSockets.get(roomId);
  if (roomSockets) {
    for (const ws of roomSockets) targetSockets.add(ws);
  }
  const viewers = nobarRoomViewers.get(roomId);
  if (viewers) {
    for (const pid of viewers) {
      const pSockets = wsClients.get(pid);
      if (pSockets) {
        for (const ws of pSockets) targetSockets.add(ws);
      }
    }
  }
  for (const ws of targetSockets) {
    safeWsSend(ws, msg);
  }
}
async function fetchNobarPlayerMap(sb, playerIds, viewer) {
  const uniqueIds = Array.from(new Set(playerIds.filter((id) => isUuid(id))));
  const map = /* @__PURE__ */ new Map();
  if (uniqueIds.length === 0) return map;
  try {
    const [{ data: rows }] = await Promise.all([
      sb.from("players").select("*").in("id", uniqueIds),
      ensurePresenceCaches(sb)
    ]);
    for (const row of rows || []) {
      const compact = compactPlayerForClient(normalizePlayer(row));
      map.set(row.id, attachPresenceToPlayer(compact, viewer));
    }
  } catch {
  }
  return map;
}
async function serializeNobarRooms(sb, rooms, viewer, includeViewerList = false) {
  const nowMs = Date.now();
  const ids = [];
  const effectiveMap = /* @__PURE__ */ new Map();
  for (const room of rooms) {
    ids.push(room.host_player_id);
    const effIds = getEffectiveNobarViewerIds(room, nowMs);
    effectiveMap.set(room.id, effIds);
    if (includeViewerList) {
      for (const vid of effIds) ids.push(vid);
    }
  }
  const playerMap = await fetchNobarPlayerMap(sb, ids, viewer);
  return rooms.map((room) => {
    const effIds = effectiveMap.get(room.id) || [];
    const viewerList = includeViewerList ? effIds.map((vid) => playerMap.get(vid)).filter(Boolean) : void 0;
    const isHostOrOwner = Boolean(
      viewer && (viewer.id === room.host_player_id || viewer.is_owner)
    );
    const exposeCode = room.visibility === "public" || isHostOrOwner || Boolean(viewer?.id && nobarAuthorizedPrivateAccess.get(room.id)?.has(String(viewer.id))) || Boolean(viewer?.id && room.authorized_player_ids?.includes(String(viewer.id)));
    return {
      id: room.id,
      code: exposeCode ? room.code : "",
      title: room.title,
      host_player_id: room.host_player_id,
      host: playerMap.get(room.host_player_id) || null,
      visibility: room.visibility,
      video_id: room.video_id,
      youtube_url: room.youtube_url,
      playback_state: room.playback_state,
      anchor_position_sec: room.anchor_position_sec,
      anchor_server_ms: room.anchor_server_ms,
      current_position_sec: computeNobarPositionSec(room, nowMs),
      playback_rate: room.playback_rate,
      viewer_count: Math.max(effIds.length, 1),
      ...includeViewerList ? { viewers: viewerList } : {},
      created_at: room.created_at,
      updated_at: room.updated_at
    };
  });
}
async function serializeNobarMessages(sb, roomId, viewer) {
  const rawMsgs = nobarMessagesByRoom.get(roomId) || [];
  const pIds = [];
  for (const m of rawMsgs) {
    pIds.push(m.player_id);
    const reacts = nobarReactionsByMsg.get(m.id);
    if (reacts) {
      for (const pidSet of reacts.values()) {
        for (const pid of pidSet) pIds.push(pid);
      }
    }
  }
  const playerMap = await fetchNobarPlayerMap(sb, pIds, viewer);
  const byId = new Map(rawMsgs.map((m) => [m.id, m]));
  return rawMsgs.map((m) => {
    const sender = playerMap.get(m.player_id) || null;
    const replyOrig = m.reply_to_id ? byId.get(m.reply_to_id) : null;
    const replySender = replyOrig ? playerMap.get(replyOrig.player_id) : null;
    const reactMap = nobarReactionsByMsg.get(m.id);
    const reactions = [];
    if (reactMap) {
      for (const [emoji, pidSet] of reactMap.entries()) {
        for (const pid of pidSet) {
          reactions.push({
            emoji,
            player_id: pid,
            player: playerMap.get(pid) || null
          });
        }
      }
    }
    return {
      id: m.id,
      room_id: m.room_id,
      player_id: m.player_id,
      sender,
      text: m.text,
      kind: m.kind || "chat",
      sticker_url: m.sticker_url ? sanitizeUrl(m.sticker_url) : null,
      sticker_id: m.sticker_id || null,
      sticker_name: m.sticker_name || null,
      sticker_category: m.sticker_category || null,
      sticker_creator: m.sticker_creator || null,
      gift_id: m.gift_id || null,
      gift_name: m.gift_name || null,
      coin_amount: m.coin_amount ?? null,
      recipient_username: m.recipient_username || null,
      reply_to_id: m.reply_to_id || null,
      reply_to: replyOrig ? {
        id: replyOrig.id,
        player_id: replyOrig.player_id,
        sender_name: replySender?.name || "Pengguna",
        sender_username: replySender?.username || "user",
        text: replyOrig.text || (replyOrig.kind === "sticker" ? "Stiker" : ""),
        sticker_url: replyOrig.sticker_url ? sanitizeUrl(replyOrig.sticker_url) : null
      } : null,
      reactions,
      created_at: m.created_at
    };
  });
}
async function applyNobarControlAction(sb, room, callerId, body) {
  if (room.host_player_id !== callerId) {
    return { ok: false, status: 403, error: "Hanya host room yang dapat mengontrol pemutaran" };
  }
  const action = String(body?.action || "").trim().toLowerCase();
  const nowMs = Date.now();
  const currentComputed = computeNobarPositionSec(room, nowMs);
  const sanitizePos = (val, fallback) => {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return fallback;
    return Math.min(86400, Math.round(n * 1e3) / 1e3);
  };
  if (action === "play") {
    room.anchor_position_sec = sanitizePos(body?.position_sec, currentComputed);
    room.anchor_server_ms = nowMs;
    room.playback_state = "playing";
  } else if (action === "pause") {
    room.anchor_position_sec = sanitizePos(body?.position_sec, currentComputed);
    room.anchor_server_ms = nowMs;
    room.playback_state = "paused";
  } else if (action === "seek") {
    room.anchor_position_sec = sanitizePos(body?.position_sec, currentComputed);
    room.anchor_server_ms = nowMs;
    if (body?.playback_state === "playing" || body?.playback_state === "paused") {
      room.playback_state = body.playback_state;
    }
  } else if (action === "rate") {
    const rate = Number(body?.playback_rate);
    const allowedRates = [0.5, 0.75, 1, 1.25, 1.5, 2];
    if (!allowedRates.includes(rate)) {
      return { ok: false, status: 400, error: "Kecepatan putar tidak valid" };
    }
    room.anchor_position_sec = currentComputed;
    room.anchor_server_ms = nowMs;
    room.playback_rate = rate;
  } else if (action === "change_video") {
    const parsedYt = parseYouTubeVideoUrl(String(body?.youtube_url || ""));
    if (!parsedYt) {
      return { ok: false, status: 400, error: "Hanya link YouTube yang didukung untuk Nobar" };
    }
    room.video_id = parsedYt.videoId;
    room.youtube_url = parsedYt.canonicalUrl;
    room.anchor_position_sec = 0;
    room.anchor_server_ms = nowMs;
    room.playback_state = body?.playback_state === "paused" ? "paused" : "playing";
    if (typeof body?.title === "string" && body.title.trim().length > 0) {
      room.title = body.title.trim().slice(0, 80);
    }
  } else if (action === "visibility") {
    const nextVis = body?.visibility === "private" ? "private" : "public";
    room.visibility = nextVis;
  } else {
    return { ok: false, status: 400, error: "Aksi kontrol tidak dikenal" };
  }
  room.updated_at = new Date(nowMs).toISOString();
  await persistNobarRoom(sb, room);
  const [serializedRoom] = await serializeNobarRooms(sb, [room], { id: callerId }, true);
  broadcastToNobarRoom(room.id, "nobar:sync", {
    room: serializedRoom,
    server_now_ms: nowMs,
    actor_id: callerId,
    action
  });
  if (room.visibility === "public" || action === "visibility") {
    broadcastToAll("nobar:lobby_updated", { room_id: room.id });
  }
  return { ok: true, room: serializedRoom, server_now_ms: nowMs };
}
async function triggerNobarSupportAnnouncement(sb, opts) {
  await ensureNobarLoaded(sb);
  const room = nobarRooms.get(opts.roomId);
  if (!room || room.is_closed) return;
  const senderCompact = attachPresenceToPlayer(
    compactPlayerForClient(normalizePlayer(opts.senderRow)),
    null
  );
  const recipientCompact = attachPresenceToPlayer(
    compactPlayerForClient(normalizePlayer(opts.recipientRow)),
    null
  );
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const text = opts.kind === "gift" ? `Mengirim gift ${opts.gift?.name || "Hadiah"} ke @${recipientCompact.username}${opts.note ? ` \u2014 "${opts.note}"` : ""}` : `Mengirim ${formatCoinsId(Number(opts.coinAmount || 0))} Coin ke @${recipientCompact.username}`;
  const msg = {
    id: crypto2.randomUUID(),
    room_id: room.id,
    player_id: senderCompact.id,
    text,
    kind: opts.kind,
    gift_id: opts.gift?.id || null,
    gift_name: opts.gift?.name || null,
    coin_amount: opts.kind === "coin" ? Number(opts.coinAmount || 0) : null,
    recipient_username: recipientCompact.username,
    reply_to_id: null,
    created_at: nowIso
  };
  const arr = nobarMessagesByRoom.get(room.id) || [];
  arr.push(msg);
  if (arr.length > 250) arr.shift();
  nobarMessagesByRoom.set(room.id, arr);
  await persistNobarMessage(sb, msg);
  broadcastToNobarRoom(room.id, "nobar:message:new", {
    room_id: room.id,
    message: {
      ...msg,
      sender: senderCompact,
      reply_to: null,
      reactions: []
    }
  });
  broadcastToNobarRoom(room.id, "nobar:support_alert", {
    id: msg.id,
    room_id: room.id,
    kind: opts.kind,
    sender: senderCompact,
    recipient: recipientCompact,
    gift: opts.gift || null,
    coin_amount: opts.kind === "coin" ? Number(opts.coinAmount || 0) : void 0,
    note: opts.note || null,
    created_at: nowIso
  });
}
async function ensurePresenceCaches(sb, force = false) {
  if (!force && presenceCachesLoadedAt && Date.now() - presenceCachesLoadedAt < 3e4) {
    return;
  }
  try {
    const [seenRes, privRes] = await Promise.all([
      sb.from("notifications").select("from_player_id, title, created_at").eq("type", "presence_seen").order("created_at", { ascending: false }).limit(1e3),
      sb.from("notifications").select("from_player_id, title, created_at").eq("type", "presence_privacy").order("created_at", { ascending: false }).limit(1e3)
    ]);
    if (seenRes.data) {
      for (const r of seenRes.data) {
        const pid = String(r.from_player_id || "");
        const ts = String(r.title || r.created_at || "");
        if (pid && ts && !playerLastSeenMap.has(pid)) {
          playerLastSeenMap.set(pid, ts);
        }
      }
    }
    if (privRes.data) {
      const seenPriv = /* @__PURE__ */ new Set();
      for (const r of privRes.data) {
        const pid = String(r.from_player_id || "");
        if (!pid || seenPriv.has(pid)) continue;
        seenPriv.add(pid);
        playerHideOnlineCache.set(pid, String(r.title || "") === "0");
      }
    }
    presenceCachesLoadedAt = Date.now();
  } catch {
  }
}
async function persistLastSeen(sb, playerId, isoTime) {
  if (!isUuid(playerId)) return;
  const ts = isoTime || (/* @__PURE__ */ new Date()).toISOString();
  playerLastSeenMap.set(playerId, ts);
  try {
    await sb.from("notifications").delete().eq("type", "presence_seen").eq("from_player_id", playerId);
    await sb.from("notifications").insert({
      user_id: null,
      to_player_id: null,
      from_player_id: playerId,
      type: "presence_seen",
      title: ts,
      message: "last_seen",
      post_id: null,
      is_read: true
    });
  } catch {
  }
}
async function persistPresencePrivacy(sb, playerId, showOnline) {
  playerHideOnlineCache.set(playerId, !showOnline);
  await sb.from("notifications").delete().eq("type", "presence_privacy").eq("from_player_id", playerId);
  const { error } = await sb.from("notifications").insert({
    user_id: null,
    to_player_id: null,
    from_player_id: playerId,
    type: "presence_privacy",
    title: showOnline ? "1" : "0",
    message: showOnline ? "show" : "hide",
    post_id: null,
    is_read: true
  });
  if (error) throw error;
}
var lastSeenPersistThrottleMap = /* @__PURE__ */ new Map();
function touchPlayerLastSeen(sb, playerId) {
  if (!playerId || !isUuid(playerId)) return;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  playerLastSeenMap.set(playerId, nowIso);
  const lastPersisted = lastSeenPersistThrottleMap.get(playerId) || 0;
  if (nowMs - lastPersisted >= 12e4) {
    lastSeenPersistThrottleMap.set(playerId, nowMs);
    void persistLastSeen(sb, playerId, nowIso);
  }
}
function resolvePresenceForViewer(targetId, viewer, fallbackIso) {
  if (!targetId) {
    return { is_online: false, last_seen_at: null, show_online_status: true, online_status_hidden: false };
  }
  const liveOnline = isPlayerOnline(targetId);
  const lastSeen = playerLastSeenMap.get(targetId) || fallbackIso || null;
  const isHidden = playerHideOnlineCache.get(targetId) === true;
  const showOnlineStatus = !isHidden;
  const viewerIsOwner = Boolean(viewer && isUnlimitedOwner(viewer));
  const viewerIsSelf = Boolean(viewer?.id && String(viewer.id) === String(targetId));
  if (!isHidden || viewerIsOwner || viewerIsSelf) {
    return {
      is_online: liveOnline,
      last_seen_at: lastSeen,
      show_online_status: showOnlineStatus,
      online_status_hidden: false
    };
  }
  return {
    is_online: false,
    last_seen_at: null,
    show_online_status: false,
    online_status_hidden: true
  };
}
function attachPresenceToPlayer(player, viewer) {
  if (!player || !player.id) return player;
  const fallbackIso = player.last_seen_at || player.updated_at || player.created_at || null;
  const presence = resolvePresenceForViewer(String(player.id), viewer, fallbackIso);
  return {
    ...player,
    ...presence
  };
}
async function broadcastPresenceUpdate(sb, targetId) {
  if (!isUuid(targetId)) return;
  await ensurePresenceCaches(sb);
  const isHidden = playerHideOnlineCache.get(targetId) === true;
  const liveOnline = isPlayerOnline(targetId);
  const lastSeen = playerLastSeenMap.get(targetId) || null;
  const ownerRow = await getCachedOwnerRow(sb);
  const ownerId = ownerRow?.id ? String(ownerRow.id) : null;
  for (const [viewerId, sockets] of wsClients.entries()) {
    const isViewerOwner = Boolean(ownerId && viewerId === ownerId);
    const isViewerSelf = viewerId === targetId;
    const payload = !isHidden || isViewerOwner || isViewerSelf ? {
      player_id: targetId,
      is_online: liveOnline,
      last_seen_at: lastSeen,
      show_online_status: !isHidden,
      online_status_hidden: false
    } : {
      player_id: targetId,
      is_online: false,
      last_seen_at: null,
      show_online_status: false,
      online_status_hidden: true
    };
    const msg = JSON.stringify({ event: "presence:updated", payload });
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(msg);
      }
    }
  }
}
async function fetchCachedPlayerById(sb, playerId) {
  const cached = playerAuthRowCache.get(playerId);
  if (cached && Date.now() - cached.ts < 15e3) {
    return cached.row;
  }
  const { data } = await sb.from("players").select("*").eq("id", playerId).eq("is_banned", false).maybeSingle();
  if (data) {
    const norm = normalizePlayer(data);
    playerAuthRowCache.set(playerId, { ts: Date.now(), row: norm });
    return norm;
  }
  return null;
}
async function resolveAuthenticatedPlayerOnly(sb, req) {
  const authHeader = req.header("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const cookieToken = !bearerToken ? parseSessionCookie(req) || "" : "";
  const activeToken = bearerToken || cookieToken;
  if (activeToken) {
    const tokenPayload = verifySessionToken(activeToken);
    if (tokenPayload?.pid) {
      if (tokenPayload.hasTgUser !== void 0) {
        telegramHasUsernameCache.set(tokenPayload.pid, tokenPayload.hasTgUser);
      }
      const foundByToken = await fetchCachedPlayerById(sb, tokenPayload.pid);
      if (foundByToken) {
        touchPlayerLastSeen(sb, foundByToken.id);
        return {
          ...foundByToken,
          _authMode: tokenPayload.authMode || (foundByToken.auth_source === "web" ? "web" : "telegram")
        };
      }
    }
  }
  const requestedId = req.header("x-player-id");
  if (requestedId && isUuid(requestedId)) {
    const found = await fetchCachedPlayerById(sb, requestedId);
    if (found) {
      touchPlayerLastSeen(sb, found.id);
      return {
        ...found,
        _authMode: found.auth_source === "web" || !found.telegram_id ? "web" : "telegram"
      };
    }
  }
  return null;
}
async function ensureOwnerAndResolvePlayer(sb, req) {
  const resolved = await resolveAuthenticatedPlayerOnly(sb, req);
  if (resolved) return resolved;
  if (req.header("x-no-owner-fallback") === "1") {
    const authErr = new Error("Silakan buka aplikasi langsung lewat Bot Telegram.");
    authErr.status = 401;
    authErr.code = "TELEGRAM_AUTH_REQUIRED";
    throw authErr;
  }
  const { data: existingOwner, error: selectErr } = await sb.from("players").select("*").eq("telegram_id", OWNER_TELEGRAM_ID2).maybeSingle();
  if (selectErr) throw selectErr;
  if (existingOwner) {
    if (!existingOwner.avatar_url || isMissingLocalUpload(existingOwner.avatar_url)) {
      const fetchedAv = await Promise.race([
        fetchTelegramAvatarFromBotApi(sb, OWNER_TELEGRAM_ID2),
        new Promise((resolve) => setTimeout(() => resolve(null), 650))
      ]);
      if (fetchedAv) {
        const updatePayload = { avatar_url: fetchedAv };
        const caps = await detectAuthSchemaCaps(sb);
        if (caps.hasTelegramAvatarCol) {
          updatePayload.telegram_avatar_url = fetchedAv;
        }
        const { data: updatedOwner } = await sb.from("players").update(updatePayload).eq("id", existingOwner.id).select("*").maybeSingle();
        if (updatedOwner) {
          const norm = normalizePlayer(updatedOwner);
          telegramAvatarMemoryCache.set(String(norm.id), fetchedAv);
          await syncProfilesTable(sb, norm);
          return norm;
        }
      }
    }
    return normalizePlayer(existingOwner);
  }
  const ownerPayload = {
    telegram_id: OWNER_TELEGRAM_ID2,
    name: OWNER_NAME2,
    username: OWNER_DEFAULT_USERNAME2,
    coins: OWNER_COINS2,
    is_owner: true,
    border_id: OWNER_BORDER2,
    has_followed_owner: true
  };
  let { data: insertedOwner, error: insertErr } = await sb.from("players").upsert(ownerPayload, { onConflict: "telegram_id" }).select("*").single();
  if (insertErr && /has_followed_owner/i.test(insertErr.message || "")) {
    const { has_followed_owner: _omit, ...fallbackPayload } = ownerPayload;
    const retry = await sb.from("players").upsert(fallbackPayload, { onConflict: "telegram_id" }).select("*").single();
    insertedOwner = retry.data;
    insertErr = retry.error;
  }
  if (insertErr) {
    const { data: raceOwner } = await sb.from("players").select("*").eq("telegram_id", OWNER_TELEGRAM_ID2).maybeSingle();
    if (raceOwner) return normalizePlayer(raceOwner);
    throw insertErr;
  }
  return normalizePlayer(insertedOwner);
}
async function resolveViewerOrGuest(sb, req) {
  const resolved = await resolveAuthenticatedPlayerOnly(sb, req);
  if (resolved) return resolved;
  if (req.header("x-guest-mode") === "1" || req.header("x-no-owner-fallback") === "1") {
    return null;
  }
  return ensureOwnerAndResolvePlayer(sb, req);
}
async function getBlockedSet(sb, playerId) {
  const cached = blockedSetCache.get(playerId);
  if (cached && Date.now() - cached.ts < 2e4) {
    return cached.data;
  }
  const { data: rows } = await sb.from("blocks").select("blocker_id, blocked_id").or(`blocker_id.eq.${playerId},blocked_id.eq.${playerId}`);
  const blockedByMe = /* @__PURE__ */ new Set();
  const blockedMe = /* @__PURE__ */ new Set();
  const anyBlocked = /* @__PURE__ */ new Set();
  for (const r of rows || []) {
    if (r.blocker_id === playerId) {
      blockedByMe.add(r.blocked_id);
      anyBlocked.add(r.blocked_id);
    }
    if (r.blocked_id === playerId) {
      blockedMe.add(r.blocker_id);
      anyBlocked.add(r.blocker_id);
    }
  }
  const result = { blockedByMe, blockedMe, anyBlocked };
  blockedSetCache.set(playerId, { ts: Date.now(), data: result });
  return result;
}
async function getPlayersMap(sb, ids, telegramIds = []) {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  const uniqueTgIds = Array.from(new Set(telegramIds.filter((n) => Number.isFinite(n) && n > 0)));
  const map = /* @__PURE__ */ new Map();
  const [byIdRes, byTgRes] = await Promise.all([
    uniqueIds.length > 0 ? sb.from("players").select("*").in("id", uniqueIds) : Promise.resolve({ data: [] }),
    uniqueTgIds.length > 0 ? sb.from("players").select("*").in("telegram_id", uniqueTgIds) : Promise.resolve({ data: [] })
  ]);
  for (const p of [...byIdRes.data || [], ...byTgRes.data || []]) {
    const norm = normalizePlayer(p);
    if (norm.id) map.set(norm.id, norm);
    if (norm.telegram_id) map.set(`tg:${norm.telegram_id}`, norm);
  }
  return map;
}
function resolveAuthorFromRow(row, playersMap) {
  const byId = row.player_id ? playersMap.get(row.player_id) : null;
  const byTg = row.telegram_id ? playersMap.get(`tg:${row.telegram_id}`) : null;
  const found = byId || byTg;
  if (found) {
    return isValidRealTelegramPlayerRow(found) ? found : null;
  }
  const tgId = row.telegram_id ? Number(row.telegram_id) : null;
  const rawUsername = typeof row.username === "string" ? row.username.trim() : "";
  const rawFullName = typeof row.full_name === "string" ? row.full_name.trim() : "";
  if (isUuid(row.player_id) && rawUsername && !["user", "-", "guest", "anonymous", "anonim"].includes(rawUsername.toLowerCase()) && rawFullName && !["pengguna", "user", "guest", "anonymous", "anonim"].includes(rawFullName.toLowerCase())) {
    const validTg = tgId && Number.isSafeInteger(tgId) && tgId > 0 ? tgId : null;
    const isOwner = validTg ? isOwnerByTelegramId(validTg) : false;
    return {
      id: row.player_id,
      telegram_id: validTg,
      name: rawFullName,
      full_name: rawFullName,
      username: rawUsername,
      avatar_url: row.avatar_url || null,
      is_owner: isOwner,
      is_banned: false,
      coins: isOwner ? OWNER_COINS2 : 0,
      border_id: isOwner ? OWNER_BORDER2 : null,
      created_at: row.created_at || (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  return null;
}
async function hydrateMessages(sb, rows, myId) {
  const visible = rows.filter((m) => {
    if (m.is_deleted_for_all) return false;
    const deletedFor = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
    return !deletedFor.includes(myId);
  });
  const msgMap = /* @__PURE__ */ new Map();
  for (const m of visible) msgMap.set(m.id, m);
  const visibleIds = visible.map((m) => m.id).filter(Boolean);
  const replyIds = visible.map((m) => m.reply_to_id).filter((id) => Boolean(id) && !msgMap.has(id));
  const [extraRepliesRes, reactRowsRes] = await Promise.all([
    replyIds.length > 0 ? sb.from("messages").select("*").in("id", replyIds) : Promise.resolve({ data: [] }),
    visibleIds.length > 0 ? sb.from("notifications").select("id, title, message, from_player_id, created_at").eq("type", "msg_react").in("title", visibleIds).order("created_at", { ascending: true }) : Promise.resolve({ data: [] })
  ]);
  for (const r of extraRepliesRes.data || []) {
    if (!r.is_deleted_for_all) {
      msgMap.set(r.id, r);
    }
  }
  const reactRows = reactRowsRes.data || [];
  const personIds = [];
  for (const m of msgMap.values()) {
    if (m.sender_id) personIds.push(m.sender_id);
    if (m.react_by) personIds.push(m.react_by);
  }
  for (const rr of reactRows) {
    if (rr.from_player_id) personIds.push(rr.from_player_id);
  }
  const playersMap = await getPlayersMap(sb, personIds);
  const reactionsByMsg = /* @__PURE__ */ new Map();
  for (const rr of reactRows) {
    const mid = String(rr.title || "");
    const emoji = String(rr.message || "");
    const pid = String(rr.from_player_id || "");
    if (!mid || !emoji || !pid) continue;
    if (!reactionsByMsg.has(mid)) reactionsByMsg.set(mid, []);
    const reactor = playersMap.get(pid) || null;
    reactionsByMsg.get(mid).push({
      emoji,
      player_id: pid,
      player: reactor ? compactPlayerForClient(reactor) : null,
      created_at: rr.created_at
    });
  }
  const formatMsg = (m) => {
    const msgReacts = [...reactionsByMsg.get(m.id) || []];
    if (m.react_emoji && m.react_by) {
      const alreadyHas = msgReacts.some((r) => r.player_id === m.react_by);
      if (!alreadyHas) {
        const legacyP = playersMap.get(m.react_by) || null;
        msgReacts.push({
          emoji: m.react_emoji,
          player_id: m.react_by,
          player: legacyP ? compactPlayerForClient(legacyP) : null
        });
      }
    }
    return {
      ...m,
      sender: playersMap.get(m.sender_id) || null,
      reactions: msgReacts,
      delivered: m.is_read || (m.receiver_id ? isPlayerOnline(m.receiver_id) : true)
    };
  };
  return visible.map((m) => {
    const formatted = formatMsg(m);
    const replyRaw = m.reply_to_id ? msgMap.get(m.reply_to_id) : null;
    return {
      ...formatted,
      reply_to: replyRaw ? formatMsg(replyRaw) : null
    };
  });
}
async function enrichPlayerStats(sb, targetPlayer, viewerId) {
  const normalizedTarget = normalizePlayer(targetPlayer);
  const [{ count: followersCount }, { count: followingCount }, { count: postsCount }, followRes, followsMeRes, blocks] = await Promise.all([
    sb.from("follows").select("*", { count: "exact", head: true }).eq("following_id", normalizedTarget.id),
    sb.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", normalizedTarget.id),
    sb.from("posts").select("*", { count: "exact", head: true }).eq("player_id", normalizedTarget.id).eq("is_deleted", false).is("original_post_id", null),
    viewerId ? sb.from("follows").select("id").eq("follower_id", viewerId).eq("following_id", normalizedTarget.id).maybeSingle() : Promise.resolve({ data: null }),
    viewerId && viewerId !== normalizedTarget.id ? sb.from("follows").select("id").eq("follower_id", normalizedTarget.id).eq("following_id", viewerId).maybeSingle() : Promise.resolve({ data: null }),
    viewerId ? getBlockedSet(sb, viewerId) : Promise.resolve({
      blockedByMe: /* @__PURE__ */ new Set(),
      blockedMe: /* @__PURE__ */ new Set(),
      anyBlocked: /* @__PURE__ */ new Set()
    })
  ]);
  if (viewerId && viewerId !== normalizedTarget.id && blocks.blockedMe.has(normalizedTarget.id)) {
    return {
      ...normalizedTarget,
      name: "Pengguna tidak ditemukan",
      full_name: "Pengguna tidak ditemukan",
      avatar_url: null,
      telegram_avatar_url: null,
      bio: "",
      border_id: null,
      is_owner: false,
      role: "user",
      coins: 0,
      balance: 0,
      followers_count: 0,
      following_count: 0,
      posts_count: 0,
      is_following: false,
      follows_me: false,
      is_blocked_by_me: blocks.blockedByMe.has(normalizedTarget.id),
      has_blocked_me: true
    };
  }
  const profileSong = await fetchPlayerSong(sb, normalizedTarget.id).catch(() => null);
  return {
    ...normalizedTarget,
    followers_count: followersCount || 0,
    following_count: followingCount || 0,
    posts_count: postsCount || 0,
    is_following: Boolean(followRes?.data),
    follows_me: Boolean(followsMeRes?.data),
    is_blocked_by_me: blocks.blockedByMe.has(normalizedTarget.id),
    has_blocked_me: blocks.blockedMe.has(normalizedTarget.id),
    profile_song: profileSong
  };
}
async function checkTelegramChannelMembership(telegramId, forceRefresh = false) {
  const tgId = Number(telegramId);
  if (isOwnerByTelegramId(tgId)) {
    return { joined: true, status: "creator", reason: "OWNER_BYPASS", error: null };
  }
  if (!Number.isSafeInteger(tgId) || tgId <= 0) {
    return {
      joined: false,
      status: "invalid",
      reason: "INVALID_TELEGRAM_ID",
      error: "ID Telegram tidak valid untuk mengecek keanggotaan channel."
    };
  }
  const cached = !forceRefresh ? channelMemberCache.get(tgId) : void 0;
  if (cached && cached.joined && Date.now() - cached.ts < 60 * 1e3) {
    return { joined: true, status: cached.status || "member", reason: "CACHE_OK", error: null };
  }
  const rawBotToken = getTelegramBotToken();
  if (!/^\d+:[A-Za-z0-9_-]{16,}$/.test(rawBotToken)) {
    return {
      joined: false,
      status: "unverified",
      reason: "BOT_TOKEN_MISSING",
      error: "Verifikasi channel belum aktif karena Token Bot Telegram belum diatur di pengaturan Environment Variables hosting (TELEGRAM_BOT_TOKEN)."
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), forceRefresh ? 2400 : 1600);
  try {
    const apiRes = await fetch(
      `https://api.telegram.org/bot${rawBotToken}/getChatMember?chat_id=${encodeURIComponent(
        REQUIRED_CHANNEL_USERNAME
      )}&user_id=${tgId}`,
      { signal: controller.signal }
    );
    const data = await apiRes.json().catch(() => null);
    if (data?.ok && data?.result) {
      const memberStatus = String(data.result.status || "").toLowerCase();
      const isJoined = memberStatus === "creator" || memberStatus === "administrator" || memberStatus === "member" || memberStatus === "restricted" && data.result.is_member === true;
      if (isJoined) {
        channelMemberCache.set(tgId, { ts: Date.now(), joined: true, status: memberStatus });
        return { joined: true, status: memberStatus, reason: "OK", error: null };
      }
      channelMemberCache.delete(tgId);
      return {
        joined: false,
        status: memberStatus || "left",
        reason: "NOT_JOINED",
        error: "Kamu belum bergabung ke channel @infonongkrongzone. Gabung channel dulu lalu klik Cek Status."
      };
    }
    const desc = String(data?.description || "");
    channelMemberCache.delete(tgId);
    if (/user not found|participant_id_invalid|user_not_participant/i.test(desc)) {
      return {
        joined: false,
        status: "left",
        reason: "NOT_JOINED",
        error: "Kamu belum bergabung ke channel @infonongkrongzone. Gabung channel dulu lalu klik Cek Status."
      };
    }
    if (/member list is inaccessible|chat not found|bot is not a member|kicked|forbidden/i.test(desc)) {
      return {
        joined: false,
        status: "bot_error",
        reason: "BOT_NOT_ADMIN",
        error: "Bot Telegram belum dijadikan Admin di channel @infonongkrongzone agar pengecekan join berfungsi."
      };
    }
    return {
      joined: false,
      status: "error",
      reason: "TELEGRAM_API_ERROR",
      error: desc || "Gagal memeriksa keanggotaan channel @infonongkrongzone. Coba lagi."
    };
  } catch {
    return {
      joined: false,
      status: "error",
      reason: "NETWORK_ERROR",
      error: "Gagal terhubung ke Telegram untuk mengecek channel. Coba klik Cek Status lagi."
    };
  } finally {
    clearTimeout(timer);
  }
}
async function resolveOwnerAndFollowStatus(sb, viewer, opts) {
  let ownerRow = await getCachedOwnerRow(sb);
  if (!ownerRow) {
    const ownerPayload = {
      telegram_id: OWNER_TELEGRAM_ID2,
      name: OWNER_NAME2,
      username: OWNER_DEFAULT_USERNAME2,
      coins: OWNER_COINS2,
      is_owner: true,
      border_id: OWNER_BORDER2
    };
    const { data: insertedOwner } = await sb.from("players").upsert(ownerPayload, { onConflict: "telegram_id" }).select("*").maybeSingle();
    ownerRow = insertedOwner || null;
    if (ownerRow) {
      ownerRowCache = { ts: Date.now(), row: ownerRow };
    }
  }
  const normalizedOwner = ownerRow ? normalizePlayer(ownerRow) : null;
  const isOwnerViewer = Boolean(viewer?.is_owner || isOwnerByTelegramId(viewer?.telegram_id));
  const isWebSession = viewer?._authMode === "web" || viewer?.auth_source === "web" && !viewer?.telegram_id;
  let followsOwner = isOwnerViewer;
  const [followQueryRes, channelRes] = await Promise.all([
    !followsOwner && normalizedOwner?.id && viewer?.id ? sb.from("follows").select("id").eq("follower_id", viewer.id).eq("following_id", normalizedOwner.id).maybeSingle() : Promise.resolve({ data: null }),
    isOwnerViewer ? Promise.resolve({ joined: true, status: "creator", reason: "OWNER_BYPASS", error: null }) : isWebSession ? Promise.resolve({ joined: true, status: "web_bypass", reason: "WEB_BROWSER_MODE", error: null }) : viewer?.telegram_id ? checkTelegramChannelMembership(viewer.telegram_id, Boolean(opts?.forceChannelRefresh)) : Promise.resolve({
      joined: false,
      status: "invalid",
      reason: "INVALID_TELEGRAM_ID",
      error: "ID Telegram tidak ditemukan."
    })
  ]);
  if (!followsOwner && followQueryRes?.data) {
    followsOwner = true;
  }
  return {
    ownerPlayer: normalizedOwner,
    followsOwner,
    joinedChannel: channelRes.joined,
    channelCheckStatus: channelRes.status,
    channelCheckReason: channelRes.reason,
    channelCheckError: channelRes.error,
    channelUrl: REQUIRED_CHANNEL_URL,
    channelUsername: "infonongkrongzone"
  };
}
async function requireOwnerAndChannelGate(sb, player) {
  if (!player || isUnlimitedOwner(player)) {
    return { ok: true };
  }
  const playerId = String(player.id || "");
  const isWebSession = player?._authMode === "web" || player?.auth_source === "web" && !player?.telegram_id;
  const cacheKey = playerId ? `${playerId}:${isWebSession ? "web" : "tg"}` : "";
  const cached = cacheKey ? gateStatusCache.get(cacheKey) : void 0;
  if (cached && cached.ok && Date.now() - cached.ts < 30 * 1e3) {
    return { ok: true };
  }
  const gate = await resolveOwnerAndFollowStatus(sb, player, { forceChannelRefresh: false });
  if (gate.followsOwner && gate.joinedChannel) {
    if (cacheKey) {
      gateStatusCache.set(cacheKey, { ts: Date.now(), ok: true });
    }
    return { ok: true };
  }
  if (cacheKey) {
    gateStatusCache.delete(cacheKey);
  }
  return {
    ok: false,
    follows_owner: gate.followsOwner,
    joined_channel: gate.joinedChannel,
    message: !gate.followsOwner ? "Kamu wajib follow akun Owner Faiz terlebih dahulu untuk menggunakan Nongkrong Zone." : "Kamu wajib bergabung ke channel @infonongkrongzone terlebih dahulu untuk menggunakan Nongkrong Zone."
  };
}
var legacyOwnerCleanupPromise = null;
var legacyOwnerCleaned = false;
function isLegacyDuplicateOwnerRow(row) {
  if (!row) return false;
  const hasTg = row.telegram_id !== null && row.telegram_id !== void 0 && Number(row.telegram_id) > 0;
  if (hasTg) return false;
  const uname = String(row.username || "").trim().toLowerCase();
  const name = String(row.name || "").trim().toLowerCase();
  return uname === "afz" || name === "faiz owner";
}
async function cleanupLegacyDuplicateOwnerAccount(sb) {
  if (legacyOwnerCleaned) return;
  if (legacyOwnerCleanupPromise) return legacyOwnerCleanupPromise;
  legacyOwnerCleanupPromise = (async () => {
    try {
      const [{ data: realOwner }, { data: legacyRows }] = await Promise.all([
        sb.from("players").select("*").eq("telegram_id", OWNER_TELEGRAM_ID2).maybeSingle(),
        sb.from("players").select("*").is("telegram_id", null).or("username.ilike.afz,name.ilike.Faiz Owner")
      ]);
      if (!realOwner || !legacyRows || legacyRows.length === 0) {
        legacyOwnerCleaned = true;
        return;
      }
      const targetOwnerId = realOwner.id;
      for (const legacy of legacyRows) {
        if (!legacy?.id || legacy.id === targetOwnerId || !isLegacyDuplicateOwnerRow(legacy)) {
          continue;
        }
        const legacyId = legacy.id;
        const safeUpdate = async (table, col) => {
          try {
            await sb.from(table).update({ [col]: targetOwnerId }).eq(col, legacyId);
          } catch {
          }
        };
        const safeDelete = async (table, col) => {
          try {
            await sb.from(table).delete().eq(col, legacyId);
          } catch {
          }
        };
        await Promise.allSettled([
          safeUpdate("posts", "player_id"),
          safeUpdate("post_comments", "player_id"),
          safeUpdate("stories", "player_id"),
          safeUpdate("messages", "sender_id"),
          safeUpdate("messages", "receiver_id"),
          safeUpdate("notifications", "user_id"),
          safeUpdate("notifications", "to_player_id"),
          safeUpdate("notifications", "from_player_id"),
          safeUpdate("transactions", "sender_id"),
          safeUpdate("transactions", "receiver_id"),
          safeUpdate("transactions", "from_player_id"),
          safeUpdate("transactions", "to_player_id"),
          safeUpdate("broadcasts", "created_by"),
          safeUpdate("giveaways", "created_by"),
          safeUpdate("follows", "following_id"),
          safeUpdate("follows", "follower_id"),
          safeUpdate("post_likes", "player_id"),
          safeUpdate("story_views", "player_id"),
          safeUpdate("story_reacts", "player_id"),
          safeUpdate("player_borders", "player_id"),
          safeUpdate("group_members", "player_id"),
          safeUpdate("giveaway_claims", "user_id"),
          safeUpdate("giveaway_claims", "player_id")
        ]);
        try {
          await sb.from("follows").delete().eq("follower_id", targetOwnerId).eq("following_id", targetOwnerId);
        } catch {
        }
        await Promise.allSettled([
          safeDelete("post_likes", "player_id"),
          safeDelete("story_views", "player_id"),
          safeDelete("story_reacts", "player_id"),
          safeDelete("follows", "follower_id"),
          safeDelete("follows", "following_id"),
          safeDelete("blocks", "blocker_id"),
          safeDelete("blocks", "blocked_id"),
          safeDelete("group_members", "player_id"),
          safeDelete("player_borders", "player_id"),
          safeDelete("giveaway_claims", "user_id"),
          safeDelete("giveaway_claims", "player_id"),
          safeDelete("profiles", "id")
        ]);
        try {
          await sb.from("profiles").delete().is("telegram_id", null).ilike("username", "afz");
        } catch {
        }
        const { error: delErr } = await sb.from("players").delete().eq("id", legacyId);
        if (delErr) {
          console.warn("[cleanupLegacyDuplicateOwnerAccount] Failed deleting legacy owner row:", delErr.message);
        }
      }
      legacyOwnerCleaned = true;
    } catch (err) {
      console.warn("[cleanupLegacyDuplicateOwnerAccount] Warning:", err?.message || err);
    } finally {
      legacyOwnerCleanupPromise = null;
    }
  })();
  return legacyOwnerCleanupPromise;
}
var cachedAppPromise = null;
async function createApp() {
  if (cachedAppPromise) return cachedAppPromise;
  cachedAppPromise = (async () => {
    try {
      getSqliteDb();
      void migrateFromSupabaseIfConfigured().catch(() => {
      });
    } catch (err) {
      console.error("[db] SQLite init failed:", err);
    }
    const startupSb = getSupabase();
    if (startupSb) {
      void cleanupLegacyDuplicateOwnerAccount(startupSb).catch(() => {
      });
      void Promise.allSettled([detectSchemaCaps(startupSb), getCachedBorders(startupSb), getCachedOwnerRow(startupSb)]);
    }
    const app = express();
    app.set("trust proxy", 1);
    app.use((req, res, next) => {
      const acceptEnc = String(req.headers["accept-encoding"] || "");
      if (!/\bgzip\b/i.test(acceptEnc) || req.path.startsWith("/api/media/") || req.path.startsWith("/api/music/stream/") || req.path.startsWith("/uploads/")) {
        return next();
      }
      const origJson = res.json.bind(res);
      res.json = (body) => {
        try {
          const jsonStr = JSON.stringify(body);
          if (jsonStr.length < 1024 || res.headersSent) {
            return origJson(body);
          }
          const gz = zlib.gzipSync(Buffer.from(jsonStr, "utf8"));
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Content-Encoding", "gzip");
          res.setHeader("Vary", "Accept-Encoding");
          return res.send(gz);
        } catch {
          return origJson(body);
        }
      };
      return next();
    });
    app.use((req, _res, next) => {
      if (req.body !== void 0 && !req._body) {
        req._body = true;
      }
      return next();
    });
    app.use(express.json({ limit: "75mb" }));
    app.use((err, _req, res, next) => {
      if (err instanceof SyntaxError && "body" in err) {
        return res.status(400).json({ error: "Format JSON tidak valid" });
      }
      return next(err);
    });
    app.use("/api", (req, res, next) => {
      if (req.path.startsWith("/media/") || req.path.startsWith("/music/stream/")) {
        return next();
      }
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      const method = req.method.toUpperCase();
      if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && !req.path.startsWith("/auth/") && req.path !== "/upload") {
        const hasBearer = Boolean((req.header("authorization") || "").startsWith("Bearer "));
        const hasCookie = Boolean(parseSessionCookie(req));
        if (!hasBearer && hasCookie) {
          const hasXhr = req.header("x-requested-with") === "XMLHttpRequest";
          const host = String(req.header("host") || "").toLowerCase();
          const origin = String(req.header("origin") || "").toLowerCase();
          const referer = String(req.header("referer") || "").toLowerCase();
          const matchesHost = Boolean(
            host && (origin && origin.includes(host) || referer && referer.includes(host))
          );
          if (!hasXhr && !matchesHost) {
            return res.status(403).json({ error: "CSRF validation failed" });
          }
        }
      }
      return next();
    });
    app.get("/api/media/avatar/:playerId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).end();
      const playerId = String(req.params.playerId || "").trim();
      if (!isUuid(playerId)) return res.status(400).end();
      try {
        const caps = await detectAuthSchemaCaps(sb);
        const selectCols = caps.hasTelegramAvatarCol ? "avatar_url, telegram_avatar_url" : "avatar_url";
        const { data: row } = await sb.from("players").select(selectCols).eq("id", playerId).maybeSingle();
        const raw = row?.avatar_url || row?.telegram_avatar_url || null;
        const parsed = parseDataUrlBuffer(raw);
        if (parsed) {
          res.setHeader("Content-Type", parsed.mime);
          res.setHeader("Cache-Control", "public, max-age=86400, immutable");
          return res.send(parsed.buffer);
        }
        if (typeof raw === "string" && /^https?:\/\//i.test(raw)) {
          return res.redirect(302, raw);
        }
        return res.status(404).end();
      } catch {
        return res.status(500).end();
      }
    });
    app.get("/api/media/post/:postId/:idx", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).end();
      const postId = String(req.params.postId || "").trim();
      const idx = Math.max(0, Math.min(20, Number(req.params.idx) || 0));
      if (!isUuid(postId)) return res.status(400).end();
      try {
        const caps = await detectSchemaCaps(sb);
        const selectCols = [caps.postsMediaUrls ? "media_urls" : "", caps.postsMediaUrl ? "media_url" : ""].filter(Boolean).join(", ") || "media_urls";
        const { data: row } = await sb.from("posts").select(selectCols).eq("id", postId).maybeSingle();
        const urls = Array.isArray(row?.media_urls) && row.media_urls.length > 0 ? row.media_urls : row?.media_url ? [row.media_url] : [];
        const raw = urls[idx] || null;
        const parsed = parseDataUrlBuffer(raw);
        if (parsed) {
          res.setHeader("Content-Type", parsed.mime);
          res.setHeader("Cache-Control", "public, max-age=86400, immutable");
          return res.send(parsed.buffer);
        }
        if (typeof raw === "string" && /^https?:\/\//i.test(raw)) {
          return res.redirect(302, raw);
        }
        return res.status(404).end();
      } catch {
        return res.status(500).end();
      }
    });
    app.get("/api/media/story/:storyId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).end();
      const storyId = String(req.params.storyId || "").trim();
      if (!isUuid(storyId)) return res.status(400).end();
      try {
        const { data: row } = await sb.from("stories").select("media_url").eq("id", storyId).maybeSingle();
        const raw = row?.media_url || null;
        const parsed = parseDataUrlBuffer(raw);
        if (parsed) {
          res.setHeader("Content-Type", parsed.mime);
          res.setHeader("Cache-Control", "public, max-age=86400, immutable");
          return res.send(parsed.buffer);
        }
        if (typeof raw === "string" && /^https?:\/\//i.test(raw)) {
          return res.redirect(302, raw);
        }
        return res.status(404).end();
      } catch {
        return res.status(500).end();
      }
    });
    app.get("/uploads/:filename", (req, res) => {
      const filename = path2.basename(req.params.filename);
      const resolved = path2.resolve(UPLOADS_DIR2, filename);
      if (!resolved.startsWith(UPLOADS_DIR2 + path2.sep)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      if (fs2.existsSync(resolved)) {
        return res.sendFile(resolved);
      }
      try {
        const db = getSqliteDb();
        const row = db.prepare("SELECT mime_type, data_base64 FROM media WHERE filename = ? OR id = ? LIMIT 1").get(filename, filename);
        if (row?.data_base64) {
          const parsed = parseDataUrlBuffer(row.data_base64);
          if (parsed) {
            res.setHeader("Content-Type", parsed.mime || row.mime_type || "application/octet-stream");
            res.setHeader("Cache-Control", "public, max-age=86400, immutable");
            return res.send(parsed.buffer);
          }
        }
      } catch {
      }
      return res.status(404).json({ error: "File not found" });
    });
    app.get("/api/health", (_req, res) => {
      res.json({
        ok: true,
        supabaseConfigured: true,
        databaseConfigured: true,
        storageMode: "sqlite",
        missing: []
      });
    });
    app.post("/api/upload", async (req, res) => {
      try {
        const { mimeType, dataBase64 } = req.body || {};
        if (typeof mimeType !== "string" || typeof dataBase64 !== "string") {
          return res.status(400).json({ error: "Invalid upload payload" });
        }
        const allowedMimes = {
          "image/jpeg": "jpg",
          "image/jpg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
          "image/gif": "gif",
          "image/heic": "heic",
          "image/heif": "heif",
          "video/mp4": "mp4",
          "video/webm": "webm",
          "video/quicktime": "mov",
          "video/x-m4v": "m4v",
          "video/3gpp": "3gp",
          "audio/mpeg": "mp3",
          "audio/mp3": "mp3",
          "audio/mp4": "m4a",
          "audio/x-m4a": "m4a",
          "audio/aac": "aac",
          "audio/wav": "wav",
          "audio/ogg": "ogg",
          "audio/opus": "ogg",
          "audio/webm": "webm",
          "audio/flac": "flac"
        };
        const baseMime = mimeType.split(";")[0].trim().toLowerCase();
        const ext = allowedMimes[baseMime];
        if (!ext) {
          return res.status(400).json({ error: "Tipe file tidak didukung" });
        }
        const cleaned = dataBase64.replace(/^data:[^;]+(?:;[^;,]+)*;base64,/i, "");
        const buffer = Buffer.from(cleaned, "base64");
        if (buffer.byteLength === 0 || buffer.byteLength > 50 * 1024 * 1024) {
          return res.status(400).json({ error: "Ukuran file maksimal 50MB" });
        }
        const fileName = `${crypto2.randomUUID()}.${ext}`;
        if (!fs2.existsSync(UPLOADS_DIR2)) {
          fs2.mkdirSync(UPLOADS_DIR2, { recursive: true });
        }
        const targetPath = path2.resolve(UPLOADS_DIR2, fileName);
        if (!targetPath.startsWith(UPLOADS_DIR2 + path2.sep)) {
          return res.status(400).json({ error: "Invalid filename" });
        }
        fs2.writeFileSync(targetPath, buffer);
        if (IS_SERVERLESS2 || buffer.byteLength <= 5 * 1024 * 1024) {
          try {
            const db = getSqliteDb();
            db.prepare(
              "INSERT OR REPLACE INTO media (id, filename, mime_type, data_base64, url, created_at) VALUES (?, ?, ?, ?, ?, ?)"
            ).run(
              fileName,
              fileName,
              baseMime,
              `data:${baseMime};base64,${buffer.toString("base64")}`,
              `/uploads/${fileName}`,
              (/* @__PURE__ */ new Date()).toISOString()
            );
          } catch {
          }
        }
        return res.json({
          url: `/uploads/${fileName}`,
          mediaType: baseMime.split("/")[0]
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Upload gagal" });
      }
    });
    app.get("/api/borders", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await resolveViewerOrGuest(sb, req);
        const [bordersRes, pbRes, ownedMetaRes, catalogStates] = await Promise.all([
          getCachedBorders(sb),
          me?.id ? sb.from("player_borders").select("*, borders(*)").eq("player_id", me.id) : Promise.resolve({ data: [], error: null }),
          me?.id ? sb.from("notifications").select("title").eq("type", "border_owned").eq("from_player_id", me.id) : Promise.resolve({ data: [], error: null }),
          fetchCatalogStateMap(sb)
        ]);
        if (bordersRes.error) {
          console.error("[GET /api/borders] borders table query failed:", bordersRes.error);
          return res.status(500).json({
            error: bordersRes.error.message || "Gagal membaca tabel borders",
            details: bordersRes.error
          });
        }
        if (pbRes.error) {
          console.error("[GET /api/borders] player_borders query failed:", pbRes.error);
        }
        const allRawBorders = bordersRes.data || [];
        const bannedNames = /* @__PURE__ */ new Set(["RAJIN CHECK-IN", "MISI SELESAI"]);
        const allBorders = allRawBorders.filter((b) => {
          const upperName = String(b.name || "").trim().toUpperCase();
          const upperId = String(b.id || "").trim().toUpperCase();
          if (bannedNames.has(upperName)) return false;
          if (upperName.includes("NOBAR")) return false;
          const st = catalogStates.get(`border:${String(b.id || "").trim()}`);
          if (st === "archived" || st === "deleted") return false;
          const isFaizOwnerCard = upperId === "FAIZ_OWNER" || upperName === "FAIZ GANTENG";
          if (isFaizOwnerCard && !me?.is_owner) return false;
          return true;
        });
        const ownedRows = pbRes.data || [];
        const activeBorderIdSet = new Set(allBorders.map((b) => String(b.id)));
        const ownedSet = new Set(
          ownedRows.map((r) => String(r.border_id)).filter((id) => {
            const st = catalogStates.get(`border:${id}`);
            return st !== "deleted" && st !== "archived" && activeBorderIdSet.has(id);
          })
        );
        for (const meta of ownedMetaRes.data || []) {
          if (meta?.title) {
            const id = String(meta.title);
            const st = catalogStates.get(`border:${id}`);
            if (st !== "deleted" && st !== "archived" && activeBorderIdSet.has(id)) {
              ownedSet.add(id);
            }
          }
        }
        if (me?.is_owner) {
          for (const b of allBorders) {
            ownedSet.add(String(b.id));
          }
        }
        const borders = allBorders.map((b) => {
          const upperName = String(b.name || "").trim().toUpperCase();
          const upperId = String(b.id || "").trim().toUpperCase();
          const isOwnerOnly = Boolean(b.is_owner_only) || upperId === "FAIZ_OWNER" || upperId === "FAIZ_SPIDERMAN" || upperName === "FAIZ GANTENG" || upperName === "FAIZ SPIDERMAN";
          return {
            ...b,
            is_owner_only: isOwnerOnly,
            owned: ownedSet.has(String(b.id))
          };
        });
        const collectionMap = /* @__PURE__ */ new Map();
        if (me?.is_owner) {
          for (const b of borders) {
            collectionMap.set(String(b.id), b);
          }
        } else {
          for (const r of ownedRows) {
            const item = allBorders.find((b) => String(b.id) === String(r.border_id));
            if (item) collectionMap.set(String(item.id), { ...item, owned: true });
          }
          for (const bid of ownedSet) {
            if (!collectionMap.has(bid)) {
              const item = allBorders.find((b) => String(b.id) === bid);
              if (item) collectionMap.set(String(item.id), { ...item, owned: true });
            }
          }
        }
        const collectionBorders = Array.from(collectionMap.values());
        return res.json({
          borders,
          collectionBorders,
          ownedIds: Array.from(ownedSet),
          equippedBorderId: me?.border_id && activeBorderIdSet.has(String(me.border_id)) ? me.border_id : null,
          coins: me?.is_owner ? OWNER_COINS2 : Number(me?.coins || 0),
          rawCount: allRawBorders.length,
          rlsHint: allRawBorders.length === 0 && !process.env.SUPABASE_SERVICE_ROLE_KEY ? "Tabel borders mengembalikan 0 baris ke anon key. Pastikan RLS tabel borders dimatikan atau buat policy SELECT using (true)." : null
        });
      } catch (err) {
        console.error("[GET /api/borders ERROR]", err);
        return res.status(500).json({ error: err?.message || "Gagal memuat border" });
      }
    });
    app.post("/api/borders/buy", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const borderId = typeof req.body?.border_id === "string" ? req.body.border_id.trim() : "";
        if (!borderId) return res.status(400).json({ error: "Border tidak valid" });
        const catalogStates = await fetchCatalogStateMap(sb);
        const bState = catalogStates.get(`border:${borderId}`);
        if (bState === "archived" || bState === "deleted") {
          return res.status(404).json({ error: "Border sedang diarsipkan atau sudah dihapus" });
        }
        let { data: border, error: bErr } = await sb.from("borders").select("*").eq("id", borderId).maybeSingle();
        if (bErr) throw bErr;
        if (!border) {
          border = findSyntheticBorderById(borderId);
        }
        if (!border) return res.status(404).json({ error: "Border tidak ditemukan" });
        const upperName = String(border.name || "").trim().toUpperCase();
        const upperId = String(border.id || "").trim().toUpperCase();
        const isOwnerOnly = Boolean(border.is_owner_only) || upperId === "FAIZ_OWNER" || upperId === "FAIZ_SPIDERMAN" || upperName === "FAIZ GANTENG" || upperName === "FAIZ SPIDERMAN";
        if (isOwnerOnly && !me.is_owner) {
          return res.status(403).json({ error: "Khusus Owner" });
        }
        if (upperName === "RAJIN CHECK-IN" || upperName === "MISI SELESAI" || upperName.includes("NOBAR")) {
          return res.status(400).json({ error: "Border tidak tersedia" });
        }
        if (me.is_owner) {
          return res.json({
            ok: true,
            coins: OWNER_COINS2,
            border
          });
        }
        const [{ data: existingOwned }, { data: existingMetaOwned }] = await Promise.all([
          sb.from("player_borders").select("border_id").eq("player_id", me.id).eq("border_id", border.id).maybeSingle(),
          sb.from("notifications").select("id").eq("type", "border_owned").eq("from_player_id", me.id).eq("title", border.id).maybeSingle()
        ]);
        if (existingOwned || existingMetaOwned) {
          return res.status(400).json({ error: "Border sudah dimiliki" });
        }
        const price = Number(border.price_coins || 0);
        const currentCoins = resolveRowBalance(me);
        if (currentCoins < price) {
          return res.status(400).json({ error: "Coin tidak cukup" });
        }
        const newCoins = currentCoins - price;
        const updatedPlayer = await updatePlayerCoinsAndBalance(sb, me.id, newCoins);
        if (!updatedPlayer) {
          return res.status(400).json({ error: "Coin tidak cukup" });
        }
        const { error: insErr } = await sb.from("player_borders").upsert(
          { player_id: me.id, border_id: border.id },
          { onConflict: "player_id,border_id" }
        );
        if (insErr) {
          await sb.from("notifications").insert({
            user_id: null,
            to_player_id: null,
            from_player_id: me.id,
            type: "border_owned",
            title: border.id,
            message: border.name,
            post_id: null,
            is_read: true
          });
        }
        await syncProfilesTable(sb, updatedPlayer);
        return res.json({
          ok: true,
          coins: resolveRowBalance(updatedPlayer),
          border
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal membeli border" });
      }
    });
    app.post("/api/borders/equip", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const borderId = typeof req.body?.border_id === "string" ? req.body.border_id.trim() : "";
        if (!borderId) return res.status(400).json({ error: "Border tidak valid" });
        let { data: border } = await sb.from("borders").select("*").eq("id", borderId).maybeSingle();
        if (!border) {
          border = findSyntheticBorderById(borderId);
        }
        if (!border) return res.status(404).json({ error: "Border tidak ditemukan" });
        const upperName = String(border.name || "").trim().toUpperCase();
        const upperId = String(border.id || "").trim().toUpperCase();
        const isOwnerOnly = Boolean(border.is_owner_only) || upperId === "FAIZ_OWNER" || upperId === "FAIZ_SPIDERMAN" || upperName === "FAIZ GANTENG" || upperName === "FAIZ SPIDERMAN";
        if (isOwnerOnly && !me.is_owner) {
          return res.status(403).json({ error: "Khusus Owner" });
        }
        if (!me.is_owner) {
          const [{ data: ownedRow }, { data: ownedMeta }] = await Promise.all([
            sb.from("player_borders").select("border_id").eq("player_id", me.id).eq("border_id", border.id).maybeSingle(),
            sb.from("notifications").select("id").eq("type", "border_owned").eq("from_player_id", me.id).eq("title", border.id).maybeSingle()
          ]);
          if (!ownedRow && !ownedMeta) {
            return res.status(403).json({ error: "Kamu belum memiliki border ini" });
          }
        }
        const { data: updated, error: uErr } = await sb.from("players").update({ border_id: border.id }).eq("id", me.id).select("*").single();
        if (uErr) throw uErr;
        invalidatePlayerAuthCache(me.id);
        invalidateFeedCache();
        invalidateStoriesCache();
        if (isUnlimitedOwner(updated)) {
          ownerRowCache = { ts: Date.now(), row: updated };
        }
        const enrichedPlayer = await enrichPlayerStats(sb, updated, me.id);
        broadcastToAll("player:updated", { player: enrichedPlayer });
        return res.json({
          ok: true,
          border_id: updated.border_id,
          player: enrichedPlayer
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memakai border" });
      }
    });
    app.post("/api/coins/transfer", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const rawAmount = Number(req.body?.amount);
        if (!Number.isFinite(rawAmount) || !Number.isInteger(rawAmount) || rawAmount <= 0) {
          return res.status(400).json({ error: "Jumlah coin harus lebih dari 0" });
        }
        if (rawAmount > 1e9) {
          return res.status(400).json({ error: "Jumlah coin melebihi batas maksimal" });
        }
        const amount = Math.trunc(rawAmount);
        const rawToId = typeof req.body?.to_player_id === "string" ? req.body.to_player_id.trim() : "";
        const rawToUsername = typeof req.body?.to_username === "string" ? req.body.to_username.trim().replace(/^@/, "") : "";
        if (!rawToId && !rawToUsername) {
          return res.status(400).json({ error: "Pilih penerima transfer terlebih dahulu" });
        }
        let recipientRow = null;
        if (rawToId) {
          if (!isUuid(rawToId)) {
            return res.status(400).json({ error: "ID penerima tidak valid" });
          }
          const { data } = await sb.from("players").select("*").eq("id", rawToId).eq("is_banned", false).maybeSingle();
          recipientRow = data;
        } else {
          const { data } = await sb.from("players").select("*").ilike("username", rawToUsername).eq("is_banned", false).maybeSingle();
          recipientRow = data;
        }
        if (!recipientRow) {
          return res.status(404).json({ error: "Pengguna tujuan tidak ditemukan" });
        }
        if (recipientRow.id === me.id) {
          return res.status(400).json({ error: "Tidak boleh transfer ke diri sendiri" });
        }
        const { data: freshSender, error: senderFetchErr } = await sb.from("players").select("*").eq("id", me.id).eq("is_banned", false).maybeSingle();
        if (senderFetchErr) throw senderFetchErr;
        if (!freshSender) {
          return res.status(404).json({ error: "Akun pengirim tidak ditemukan" });
        }
        const senderIsOwner = isUnlimitedOwner(freshSender);
        const recipientIsOwner = isUnlimitedOwner(recipientRow);
        let senderCoinsAfter = OWNER_COINS2;
        let updatedSenderRow = freshSender;
        if (!senderIsOwner) {
          const currentSenderCoins = resolveRowBalance(freshSender);
          if (currentSenderCoins < amount) {
            return res.status(400).json({ error: "Saldo tidak cukup" });
          }
          const nextSenderCoins = currentSenderCoins - amount;
          const deductedSender = await updatePlayerCoinsAndBalance(sb, me.id, nextSenderCoins);
          if (!deductedSender) {
            return res.status(400).json({ error: "Saldo tidak cukup" });
          }
          updatedSenderRow = deductedSender;
          senderCoinsAfter = resolveRowBalance(deductedSender);
        }
        let recipientCoinsAfter = OWNER_COINS2;
        let updatedRecipientRow = recipientRow;
        if (!recipientIsOwner) {
          const currentRecipientCoins = resolveRowBalance(recipientRow);
          const nextRecipientCoins = currentRecipientCoins + amount;
          let creditedRecipient = null;
          try {
            creditedRecipient = await updatePlayerCoinsAndBalance(sb, recipientRow.id, nextRecipientCoins);
          } catch (creditErr) {
            if (!senderIsOwner) {
              await updatePlayerCoinsAndBalance(sb, me.id, resolveRowBalance(freshSender)).catch(() => {
              });
            }
            throw creditErr;
          }
          if (!creditedRecipient) {
            if (!senderIsOwner) {
              await updatePlayerCoinsAndBalance(sb, me.id, resolveRowBalance(freshSender)).catch(() => {
              });
            }
            throw new Error("Gagal menambahkan saldo penerima");
          }
          updatedRecipientRow = creditedRecipient;
          recipientCoinsAfter = resolveRowBalance(creditedRecipient);
        }
        await Promise.all([
          !senderIsOwner ? syncProfilesTable(sb, updatedSenderRow) : Promise.resolve(),
          !recipientIsOwner ? syncProfilesTable(sb, updatedRecipientRow) : Promise.resolve()
        ]);
        const transactionRecorded = await recordTransferTransaction(sb, {
          senderId: me.id,
          recipientId: recipientRow.id,
          amount,
          senderUsername: me.username,
          recipientUsername: recipientRow.username,
          txType: "transfer",
          note: `Transfer ke @${recipientRow.username}`
        });
        const notifMessage = `Kamu menerima ${formatCoinsId(amount)} coin dari @${me.username}`;
        const notif = await insertNotificationSafe(sb, {
          toPlayerId: recipientRow.id,
          fromPlayerId: me.id,
          type: "transfer",
          title: "Terima Coin",
          message: notifMessage
        });
        const normSender = normalizePlayer(updatedSenderRow);
        if (notif) {
          broadcastToPlayer(recipientRow.id, "notification:new", {
            ...notif,
            title: notif.title || "Terima Coin",
            message: notif.message || notifMessage,
            from_player: normSender
          });
        }
        broadcastToPlayer(recipientRow.id, "coin:transfer_received", {
          amount,
          from_player: normSender,
          new_coins: recipientCoinsAfter,
          notification_id: notif?.id || null,
          title: "Terima Coin",
          message: notifMessage
        });
        const nobarRoomId = typeof req.body?.nobar_room_id === "string" ? req.body.nobar_room_id.trim() : "";
        if (nobarRoomId) {
          try {
            await triggerNobarSupportAnnouncement(sb, {
              roomId: nobarRoomId,
              kind: "coin",
              senderRow: updatedSenderRow,
              recipientRow: updatedRecipientRow,
              coinAmount: amount
            });
          } catch {
          }
        }
        return res.json({
          ok: true,
          amount,
          senderCoins: senderCoinsAfter,
          recipient: normalizePlayer(updatedRecipientRow),
          transactionRecorded
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal mengirim coin" });
      }
    });
    app.get("/api/realtime-config", (_req, res) => {
      return res.json({ enabled: false, url: null, anonKey: null });
    });
    async function fetchAllBroadcasts(sb) {
      const { data, error } = await sb.from("broadcasts").select("*").order("created_at", { ascending: false });
      if (!error && Array.isArray(data)) {
        return data.map((b) => ({
          id: b.id,
          title: String(b.title || "Pengumuman Owner"),
          message: String(b.message || ""),
          scheduled_at: b.scheduled_at || b.created_at,
          is_active: Boolean(b.is_active),
          created_by: b.created_by ?? null,
          created_at: b.created_at
        }));
      }
      if (error && !isMissingRelationError(error)) {
        throw error;
      }
      return readOwnerPanelFallback().broadcasts.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }
    async function fetchAllGiveaways(sb) {
      const [gRes, cRes] = await Promise.all([
        sb.from("giveaways").select("*").order("scheduled_at", { ascending: true }),
        sb.from("giveaway_claims").select("*").order("claimed_at", { ascending: false })
      ]);
      if (!gRes.error && !cRes.error && Array.isArray(gRes.data) && Array.isArray(cRes.data)) {
        return {
          giveaways: gRes.data.map((g) => ({
            id: g.id,
            amount_per_user: Number(g.amount_per_user || 0),
            max_winners: Number(g.max_winners || 0),
            claimed_count: Number(g.claimed_count || 0),
            scheduled_at: g.scheduled_at,
            status: String(g.status || "scheduled"),
            created_by: g.created_by ?? null,
            created_at: g.created_at
          })),
          claims: cRes.data.map((c) => ({
            id: c.id,
            giveaway_id: c.giveaway_id,
            user_id: c.user_id,
            amount: Number(c.amount || 0),
            claimed_at: c.claimed_at || c.created_at
          }))
        };
      }
      if (gRes.error && !isMissingRelationError(gRes.error)) {
        throw gRes.error;
      }
      if (cRes.error && !isMissingRelationError(cRes.error)) {
        throw cRes.error;
      }
      const fb = readOwnerPanelFallback();
      return {
        giveaways: [...fb.giveaways].sort(
          (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
        ),
        claims: [...fb.claims].sort(
          (a, b) => new Date(b.claimed_at).getTime() - new Date(a.claimed_at).getTime()
        )
      };
    }
    async function fetchOwnerStats(sb) {
      const todayStartIso = getWibTodayStartIso();
      const [playersRes, txRes] = await Promise.all([
        sb.from("players").select("id, username, role, is_owner, telegram_id, coins, balance, is_banned"),
        sb.from("transactions").select("amount, tx_type, created_at").gte("created_at", todayStartIso)
      ]);
      const playerRows = (playersRes.data || []).filter(
        (p) => !p.is_banned && !isLegacyDuplicateOwnerRow(p)
      );
      const totalUsers = playerRows.length;
      const totalCoinsCirculating = playerRows.reduce((sum, p) => {
        if (isUnlimitedOwner(p)) return sum;
        return sum + resolveRowBalance(p);
      }, 0);
      const txRows = (txRes.data || []).filter(
        (t) => !t.tx_type || String(t.tx_type).toLowerCase() === "transfer"
      );
      const todayTransfersCount = txRows.length;
      const todayTransfersVolume = txRows.reduce((sum, t) => sum + Number(t.amount || 0), 0);
      return {
        totalUsers,
        totalCoinsCirculating,
        todayTransfersCount,
        todayTransfersVolume
      };
    }
    async function fetchBorderDropMetaMap(sb) {
      const map = /* @__PURE__ */ new Map();
      const fb = readOwnerPanelFallback();
      if (fb.borderMeta) {
        for (const [gid, bid] of Object.entries(fb.borderMeta)) {
          if (gid && bid) map.set(gid, String(bid));
        }
      }
      const { data } = await sb.from("notifications").select("title, message").eq("type", "border_drop_meta").limit(500);
      for (const row of data || []) {
        const rawTitle = String(row.title || "").trim();
        const rawMsg = String(row.message || "").trim();
        if (rawTitle.includes("::")) {
          const [gid, bid] = rawTitle.split("::");
          if (gid && (rawMsg || bid)) {
            map.set(gid, rawMsg || bid);
          }
        } else if (rawTitle && rawMsg) {
          map.set(rawTitle, rawMsg);
        }
      }
      return map;
    }
    async function saveBorderDropMeta(sb, ownerPlayerId, giveawayId, borderId) {
      const fb = readOwnerPanelFallback();
      fb.borderMeta = { ...fb.borderMeta || {}, [giveawayId]: borderId };
      writeOwnerPanelFallback(fb);
      const payloads = [
        {
          user_id: ownerPlayerId,
          to_player_id: ownerPlayerId,
          from_player_id: ownerPlayerId,
          type: "border_drop_meta",
          title: `${giveawayId}::${borderId}`,
          message: borderId,
          is_read: true
        },
        {
          to_player_id: ownerPlayerId,
          from_player_id: ownerPlayerId,
          type: "border_drop_meta",
          title: `${giveawayId}::${borderId}`,
          is_read: true
        }
      ];
      for (const payload of payloads) {
        const { error } = await sb.from("notifications").insert(payload);
        if (!error) return;
        const msg = String(error.message || "");
        if (!/column|schema cache|PGRST204|null value/i.test(msg)) return;
      }
    }
    async function fetchGiftDropMetaMap(sb) {
      const map = /* @__PURE__ */ new Map();
      const fb = readOwnerPanelFallback();
      if (fb.giftMeta) {
        for (const [gid, giftId] of Object.entries(fb.giftMeta)) {
          if (gid && giftId) map.set(gid, String(giftId));
        }
      }
      const { data } = await sb.from("notifications").select("title, message").eq("type", "gift_drop_meta").limit(500);
      for (const row of data || []) {
        const rawTitle = String(row.title || "").trim();
        const rawMsg = String(row.message || "").trim();
        if (rawTitle.includes("::")) {
          const [gid, giftId] = rawTitle.split("::");
          if (gid && (rawMsg || giftId)) {
            map.set(gid, rawMsg || giftId);
          }
        } else if (rawTitle && rawMsg) {
          map.set(rawTitle, rawMsg);
        }
      }
      return map;
    }
    async function saveGiftDropMeta(sb, ownerPlayerId, giveawayId, giftId) {
      const fb = readOwnerPanelFallback();
      fb.giftMeta = { ...fb.giftMeta || {}, [giveawayId]: giftId };
      writeOwnerPanelFallback(fb);
      const payloads = [
        {
          user_id: ownerPlayerId,
          to_player_id: ownerPlayerId,
          from_player_id: ownerPlayerId,
          type: "gift_drop_meta",
          title: `${giveawayId}::${giftId}`,
          message: giftId,
          is_read: true
        },
        {
          to_player_id: ownerPlayerId,
          from_player_id: ownerPlayerId,
          type: "gift_drop_meta",
          title: `${giveawayId}::${giftId}`,
          is_read: true
        }
      ];
      for (const payload of payloads) {
        const { error } = await sb.from("notifications").insert(payload);
        if (!error) return;
        const msg = String(error.message || "");
        if (!/column|schema cache|PGRST204|null value/i.test(msg)) return;
      }
    }
    async function cleanupGiveawayById(sb, id) {
      if (!id) return;
      await Promise.allSettled([
        sb.from("notifications").delete().eq("type", "border_drop_meta").like("title", `${id}::%`),
        sb.from("notifications").delete().eq("type", "border_drop_meta").eq("title", id),
        sb.from("notifications").delete().eq("type", "gift_drop_meta").like("title", `${id}::%`),
        sb.from("notifications").delete().eq("type", "gift_drop_meta").eq("title", id),
        sb.from("giveaway_claims").delete().eq("giveaway_id", id),
        sb.from("giveaways").delete().eq("id", id)
      ]);
      try {
        const fb = readOwnerPanelFallback();
        const prevLen = fb.giveaways.length + fb.claims.length;
        fb.giveaways = fb.giveaways.filter((g) => g.id !== id);
        fb.claims = fb.claims.filter((c) => c.giveaway_id !== id);
        let metaRemoved = false;
        if (fb.borderMeta && fb.borderMeta[id]) {
          delete fb.borderMeta[id];
          metaRemoved = true;
        }
        if (fb.giftMeta && fb.giftMeta[id]) {
          delete fb.giftMeta[id];
          metaRemoved = true;
        }
        if (fb.giveaways.length + fb.claims.length !== prevLen || metaRemoved) {
          writeOwnerPanelFallback(fb);
        }
      } catch {
      }
    }
    async function buildHydratedOwnerPanelState(sb, me) {
      const nowMs = Date.now();
      const isOwnerCaller = isUnlimitedOwner(me);
      const [allBroadcasts, { giveaways, claims }, borderMetaMap, giftMetaMap, bordersRes, ownedBordersRes, stats] = await Promise.all([
        fetchAllBroadcasts(sb),
        fetchAllGiveaways(sb),
        fetchBorderDropMetaMap(sb),
        fetchGiftDropMetaMap(sb),
        getCachedBorders(sb),
        me?.id && !isOwnerCaller ? sb.from("player_borders").select("border_id").eq("player_id", me.id) : Promise.resolve({ data: [] }),
        isOwnerCaller ? fetchOwnerStats(sb).catch(() => null) : Promise.resolve(null)
      ]);
      const bordersById = /* @__PURE__ */ new Map();
      for (const b of bordersRes?.data || []) {
        if (b?.id) bordersById.set(String(b.id), b);
      }
      const ownedBorderSet = new Set(
        (ownedBordersRes?.data || []).map((r) => String(r.border_id))
      );
      const activeBroadcasts = allBroadcasts.filter((b) => {
        if (!b.is_active) return false;
        const schedMs = new Date(b.scheduled_at).getTime();
        return Number.isFinite(schedMs) && schedMs <= nowMs;
      });
      const claimsByGiveaway = /* @__PURE__ */ new Map();
      for (const c of claims) {
        const list = claimsByGiveaway.get(c.giveaway_id) || [];
        list.push(c);
        claimsByGiveaway.set(c.giveaway_id, list);
      }
      let claimerMap = /* @__PURE__ */ new Map();
      if (isOwnerCaller && claims.length > 0) {
        const claimerIds = Array.from(new Set(claims.map((c) => c.user_id).filter(Boolean)));
        if (claimerIds.length > 0) {
          const { data: pRows } = await sb.from("players").select("*").in("id", claimerIds);
          for (const p of pRows || []) {
            claimerMap.set(p.id, normalizePlayer(p));
          }
        }
      }
      const staleIdsToCleanup = [];
      const hydratedGiveaways = giveaways.map((g) => {
        const gClaims = claimsByGiveaway.get(g.id) || [];
        const effectiveClaimed = Math.max(g.claimed_count || 0, gClaims.length);
        let effectiveStatus = g.status;
        const schedMs = new Date(g.scheduled_at).getTime();
        if (effectiveStatus !== "cancelled" && effectiveStatus !== "ended") {
          if (effectiveClaimed >= g.max_winners) {
            effectiveStatus = "ended";
          } else if (Number.isFinite(schedMs) && schedMs <= nowMs) {
            effectiveStatus = "live";
          } else {
            effectiveStatus = "scheduled";
          }
        }
        const isDepletedOrEnded = effectiveStatus === "cancelled" || effectiveStatus === "ended" || effectiveClaimed >= g.max_winners;
        if (isDepletedOrEnded) {
          staleIdsToCleanup.push(g.id);
          return null;
        }
        const borderId = borderMetaMap.get(g.id) || null;
        const borderObj = borderId ? bordersById.get(borderId) || null : null;
        const giftId = !borderId ? giftMetaMap.get(g.id) || null : null;
        const giftObj = giftId ? SERVER_GIFT_BY_ID.get(giftId) || null : null;
        return {
          ...g,
          reward_type: borderId ? "border" : giftId ? "gift" : "coin",
          border_id: borderId,
          border: borderObj,
          gift_id: giftId,
          gift: giftObj,
          already_owned: Boolean(borderId && (isOwnerCaller || ownedBorderSet.has(borderId))),
          claimed_count: effectiveClaimed,
          status: effectiveStatus,
          claimed_by_me: me ? gClaims.some((c) => c.user_id === me.id) : false,
          ...isOwnerCaller ? {
            claims: gClaims.map((c) => ({
              ...c,
              player: claimerMap.get(c.user_id)
            }))
          } : {}
        };
      }).filter((item) => item !== null);
      if (staleIdsToCleanup.length > 0) {
        void Promise.allSettled(staleIdsToCleanup.map((id) => cleanupGiveawayById(sb, id)));
      }
      return {
        activeBroadcasts,
        ...isOwnerCaller ? { allBroadcasts, stats } : {},
        giveaways: hydratedGiveaways,
        serverNow: new Date(nowMs).toISOString()
      };
    }
    app.get("/api/owner/panel-state", async (req, res) => {
      res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.set("Pragma", "no-cache");
      res.set("Expires", "0");
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await resolveViewerOrGuest(sb, req);
        const state = await buildHydratedOwnerPanelState(sb, me);
        return res.json(state);
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat data panel owner" });
      }
    });
    app.get("/api/owner/users-coins", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await cleanupLegacyDuplicateOwnerAccount(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat melihat daftar coin pengguna" });
        }
        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
        let query = sb.from("players").select("*").order("is_owner", { ascending: false }).order("created_at", { ascending: false }).limit(1e3);
        if (q) {
          const safeQ = q.replace(/[%_,()]/g, "");
          if (safeQ) {
            query = query.or(`username.ilike.%${safeQ}%,name.ilike.%${safeQ}%`);
          }
        }
        const { data: rows, error } = await query;
        if (error) throw error;
        const users = (rows || []).filter((p) => !isLegacyDuplicateOwnerRow(p)).map((p) => normalizePlayer(p)).sort((a, b) => {
          const aOwner = a.is_owner ? 1 : 0;
          const bOwner = b.is_owner ? 1 : 0;
          if (aOwner !== bOwner) return bOwner - aOwner;
          return Number(b.coins || 0) - Number(a.coins || 0);
        });
        const activeUsers = users.filter((u) => !u.is_banned);
        const totalUsers = activeUsers.length;
        const totalCoinsCirculating = activeUsers.reduce((sum, u) => {
          if (u.is_owner) return sum;
          return sum + Number(u.coins || 0);
        }, 0);
        return res.json({
          users,
          totalUsers,
          totalCoinsCirculating
        });
      } catch (err) {
        if (err?.status === 401) {
          return res.status(401).json({ error: err.message });
        }
        return res.status(500).json({ error: err?.message || "Gagal memuat daftar coin pengguna" });
      }
    });
    app.post("/api/owner/broadcasts", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat membuat broadcast" });
        }
        const title = typeof req.body?.title === "string" && req.body.title.trim() ? req.body.title.trim().slice(0, 80) : "Pengumuman Owner";
        const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
        if (!message || message.length > 240) {
          return res.status(400).json({ error: "Isi pesan broadcast wajib diisi (maks. 240 karakter)" });
        }
        const rawSched = req.body?.scheduled_at ? new Date(String(req.body.scheduled_at)).getTime() : Date.now();
        const scheduledAtIso = Number.isFinite(rawSched) ? new Date(rawSched).toISOString() : (/* @__PURE__ */ new Date()).toISOString();
        const isActive = req.body?.is_active !== false;
        const newRow = {
          id: crypto2.randomUUID(),
          title,
          message,
          scheduled_at: scheduledAtIso,
          is_active: isActive,
          created_by: me.id,
          created_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        const { data: inserted, error: insErr } = await sb.from("broadcasts").insert(newRow).select("*").maybeSingle();
        let saved = inserted;
        if (insErr) {
          if (!isMissingRelationError(insErr)) throw insErr;
          const fb = readOwnerPanelFallback();
          fb.broadcasts.unshift(newRow);
          writeOwnerPanelFallback(fb);
          saved = newRow;
        }
        broadcastToAll("owner_panel:updated", { reason: "broadcast_created", id: saved?.id || newRow.id });
        return res.json({ broadcast: saved || newRow });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal membuat broadcast", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.patch("/api/owner/broadcasts/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat mengedit broadcast" });
        }
        const id = String(req.params.id || "").trim();
        if (!id) return res.status(400).json({ error: "ID broadcast tidak valid" });
        const updates = {};
        if (typeof req.body?.title === "string") {
          updates.title = req.body.title.trim().slice(0, 80) || "Pengumuman Owner";
        }
        if (typeof req.body?.message === "string") {
          const msg = req.body.message.trim();
          if (!msg || msg.length > 240) {
            return res.status(400).json({ error: "Isi pesan broadcast wajib diisi (maks. 240 karakter)" });
          }
          updates.message = msg;
        }
        if (req.body?.scheduled_at) {
          const ms = new Date(String(req.body.scheduled_at)).getTime();
          if (!Number.isFinite(ms)) {
            return res.status(400).json({ error: "Waktu jadwal WIB tidak valid" });
          }
          updates.scheduled_at = new Date(ms).toISOString();
        }
        if (typeof req.body?.is_active === "boolean") {
          updates.is_active = req.body.is_active;
        }
        const { data: updated, error: updErr } = await sb.from("broadcasts").update(updates).eq("id", id).select("*").maybeSingle();
        let saved = updated;
        if (updErr) {
          if (!isMissingRelationError(updErr)) throw updErr;
          const fb = readOwnerPanelFallback();
          fb.broadcasts = fb.broadcasts.map((b) => b.id === id ? { ...b, ...updates } : b);
          writeOwnerPanelFallback(fb);
          saved = fb.broadcasts.find((b) => b.id === id) || null;
        }
        broadcastToAll("owner_panel:updated", { reason: "broadcast_updated", id });
        return res.json({ broadcast: saved });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal memperbarui broadcast", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.delete("/api/owner/broadcasts/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat menghapus broadcast" });
        }
        const id = String(req.params.id || "").trim();
        if (!id) return res.status(400).json({ error: "ID broadcast tidak valid" });
        const { error: delErr } = await sb.from("broadcasts").delete().eq("id", id);
        if (delErr) {
          if (!isMissingRelationError(delErr)) throw delErr;
          const fb = readOwnerPanelFallback();
          fb.broadcasts = fb.broadcasts.filter((b) => b.id !== id);
          writeOwnerPanelFallback(fb);
        }
        broadcastToAll("owner_panel:updated", { reason: "broadcast_deleted", id });
        return res.json({ ok: true });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal menghapus broadcast", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.post("/api/owner/giveaways", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat membuat event bagi-bagi coin" });
        }
        const amountPerUser = Number(req.body?.amount_per_user);
        const maxWinners = Number(req.body?.max_winners);
        if (!Number.isInteger(amountPerUser) || amountPerUser <= 0 || amountPerUser > 1e9) {
          return res.status(400).json({ error: "Jumlah coin per orang harus lebih dari 0" });
        }
        if (!Number.isInteger(maxWinners) || maxWinners <= 0 || maxWinners > 1e4) {
          return res.status(400).json({ error: "Jumlah penerima minimal 1 dan maksimal 10.000 orang" });
        }
        const rawSched = req.body?.scheduled_at ? new Date(String(req.body.scheduled_at)).getTime() : Date.now();
        if (!Number.isFinite(rawSched)) {
          return res.status(400).json({ error: "Waktu bagi-bagi coin WIB tidak valid" });
        }
        const isLiveNow = rawSched <= Date.now();
        const newRow = {
          id: crypto2.randomUUID(),
          amount_per_user: Math.trunc(amountPerUser),
          max_winners: Math.trunc(maxWinners),
          claimed_count: 0,
          scheduled_at: new Date(rawSched).toISOString(),
          status: isLiveNow ? "live" : "scheduled",
          created_by: me.id,
          created_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        const { data: inserted, error: insErr } = await sb.from("giveaways").insert(newRow).select("*").maybeSingle();
        let saved = inserted;
        if (insErr) {
          if (!isMissingRelationError(insErr)) throw insErr;
          const fb = readOwnerPanelFallback();
          fb.giveaways.unshift(newRow);
          writeOwnerPanelFallback(fb);
          saved = newRow;
        }
        broadcastToAll("owner_panel:updated", {
          reason: "giveaway_created",
          id: saved?.id || newRow.id
        });
        return res.json({
          giveaway: {
            ...saved || newRow,
            claimed_by_me: false,
            claims: []
          }
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal membuat event bagi-bagi coin", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.post("/api/owner/border-giveaways", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat membuat event bagi-bagi border" });
        }
        const borderId = typeof req.body?.border_id === "string" ? req.body.border_id.trim() : "";
        const maxWinners = Number(req.body?.max_winners);
        if (!borderId) {
          return res.status(400).json({ error: "Pilih border terlebih dahulu" });
        }
        if (!Number.isInteger(maxWinners) || maxWinners <= 0 || maxWinners > 1e4) {
          return res.status(400).json({ error: "Jumlah penerima minimal 1 dan maksimal 10.000 orang" });
        }
        const catalogStates = await fetchCatalogStateMap(sb);
        const bState = catalogStates.get(`border:${borderId}`);
        if (bState === "archived" || bState === "deleted") {
          return res.status(404).json({ error: "Border sedang diarsipkan atau sudah dihapus" });
        }
        let { data: border, error: bErr } = await sb.from("borders").select("*").eq("id", borderId).maybeSingle();
        if (bErr) throw bErr;
        if (!border) {
          border = findSyntheticBorderById(borderId);
        }
        if (!border) return res.status(404).json({ error: "Border tidak ditemukan" });
        const upperName = String(border.name || "").trim().toUpperCase();
        const upperId = String(border.id || "").trim().toUpperCase();
        const isOwnerOnly = Boolean(border.is_owner_only) || upperId === "FAIZ_OWNER" || upperId === "FAIZ_SPIDERMAN" || upperName === "FAIZ GANTENG" || upperName === "FAIZ SPIDERMAN";
        if (isOwnerOnly || upperName === "RAJIN CHECK-IN" || upperName === "MISI SELESAI" || upperName.includes("NOBAR")) {
          return res.status(400).json({ error: "Border ini tidak bisa dibagikan ke member" });
        }
        const rawSched = req.body?.scheduled_at ? new Date(String(req.body.scheduled_at)).getTime() : Date.now();
        if (!Number.isFinite(rawSched)) {
          return res.status(400).json({ error: "Waktu bagi-bagi border WIB tidak valid" });
        }
        const isLiveNow = rawSched <= Date.now();
        const newRow = {
          id: crypto2.randomUUID(),
          amount_per_user: Math.max(1, Math.trunc(Number(border.price_coins || 1))),
          max_winners: Math.trunc(maxWinners),
          claimed_count: 0,
          scheduled_at: new Date(rawSched).toISOString(),
          status: isLiveNow ? "live" : "scheduled",
          created_by: me.id,
          created_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        const { data: inserted, error: insErr } = await sb.from("giveaways").insert(newRow).select("*").maybeSingle();
        let saved = inserted;
        if (insErr) {
          if (!isMissingRelationError(insErr)) throw insErr;
          const fb = readOwnerPanelFallback();
          fb.giveaways.unshift(newRow);
          writeOwnerPanelFallback(fb);
          saved = newRow;
        }
        const giveawayId = saved?.id || newRow.id;
        await saveBorderDropMeta(sb, me.id, giveawayId, border.id);
        broadcastToAll("owner_panel:updated", {
          reason: "border_giveaway_created",
          id: giveawayId
        });
        return res.json({
          giveaway: {
            ...saved || newRow,
            reward_type: "border",
            border_id: border.id,
            border,
            already_owned: true,
            claimed_by_me: false,
            claims: []
          }
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal membuat event bagi-bagi border", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.post("/api/owner/gift-giveaways", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat membuat event bagi-bagi gift" });
        }
        const giftId = typeof req.body?.gift_id === "string" ? req.body.gift_id.trim() : "";
        const maxWinners = Number(req.body?.max_winners);
        if (!giftId) {
          return res.status(400).json({ error: "Pilih gift terlebih dahulu" });
        }
        const gift = SERVER_GIFT_BY_ID.get(giftId);
        const catalogStates = await fetchCatalogStateMap(sb);
        const gState = catalogStates.get(`gift:${giftId}`);
        if (!gift || gState === "archived" || gState === "deleted") {
          return res.status(404).json({ error: "Gift tidak tersedia" });
        }
        if (!Number.isInteger(maxWinners) || maxWinners <= 0 || maxWinners > 1e4) {
          return res.status(400).json({ error: "Jumlah penerima minimal 1 dan maksimal 10.000 orang" });
        }
        const rawSched = req.body?.scheduled_at ? new Date(String(req.body.scheduled_at)).getTime() : Date.now();
        if (!Number.isFinite(rawSched)) {
          return res.status(400).json({ error: "Waktu bagi-bagi gift WIB tidak valid" });
        }
        const isLiveNow = rawSched <= Date.now();
        const newRow = {
          id: crypto2.randomUUID(),
          amount_per_user: Math.max(1, Math.trunc(Number(gift.price_coins || 1))),
          max_winners: Math.trunc(maxWinners),
          claimed_count: 0,
          scheduled_at: new Date(rawSched).toISOString(),
          status: isLiveNow ? "live" : "scheduled",
          created_by: me.id,
          created_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        const { data: inserted, error: insErr } = await sb.from("giveaways").insert(newRow).select("*").maybeSingle();
        let saved = inserted;
        if (insErr) {
          if (!isMissingRelationError(insErr)) throw insErr;
          const fb = readOwnerPanelFallback();
          fb.giveaways.unshift(newRow);
          writeOwnerPanelFallback(fb);
          saved = newRow;
        }
        const giveawayId = saved?.id || newRow.id;
        await saveGiftDropMeta(sb, me.id, giveawayId, gift.id);
        broadcastToAll("owner_panel:updated", {
          reason: "gift_giveaway_created",
          id: giveawayId
        });
        return res.json({
          giveaway: {
            ...saved || newRow,
            reward_type: "gift",
            gift_id: gift.id,
            gift,
            claimed_by_me: false,
            claims: []
          }
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal membuat event bagi-bagi gift", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.patch("/api/owner/giveaways/:id/cancel", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat membatalkan event" });
        }
        const id = String(req.params.id || "").trim();
        if (!id) return res.status(400).json({ error: "ID event tidak valid" });
        const { data: updated, error: updErr } = await sb.from("giveaways").update({ status: "cancelled" }).eq("id", id).select("*").maybeSingle();
        if (updErr) {
          if (!isMissingRelationError(updErr)) throw updErr;
          const fb = readOwnerPanelFallback();
          fb.giveaways = fb.giveaways.map((g) => g.id === id ? { ...g, status: "cancelled" } : g);
          writeOwnerPanelFallback(fb);
        }
        await cleanupGiveawayById(sb, id);
        broadcastToAll("owner_panel:updated", { reason: "giveaway_cancelled", id });
        return res.json({ ok: true, giveaway: updated || null });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal membatalkan event", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.delete("/api/owner/giveaways/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat menghapus event" });
        }
        const id = String(req.params.id || "").trim();
        if (!id) return res.status(400).json({ error: "ID event tidak valid" });
        await Promise.allSettled([
          sb.from("notifications").delete().eq("type", "border_drop_meta").like("title", `${id}::%`),
          sb.from("notifications").delete().eq("type", "border_drop_meta").eq("title", id),
          sb.from("notifications").delete().eq("type", "gift_drop_meta").like("title", `${id}::%`),
          sb.from("notifications").delete().eq("type", "gift_drop_meta").eq("title", id)
        ]);
        const { error: delClaimErr } = await sb.from("giveaway_claims").delete().eq("giveaway_id", id);
        const { error: delErr } = await sb.from("giveaways").delete().eq("id", id);
        if (delErr || delClaimErr) {
          const errToCheck = delErr || delClaimErr;
          if (!isMissingRelationError(errToCheck)) throw errToCheck;
          const fb = readOwnerPanelFallback();
          fb.giveaways = fb.giveaways.filter((g) => g.id !== id);
          fb.claims = fb.claims.filter((c) => c.giveaway_id !== id);
          if (fb.borderMeta && fb.borderMeta[id]) {
            delete fb.borderMeta[id];
          }
          if (fb.giftMeta && fb.giftMeta[id]) {
            delete fb.giftMeta[id];
          }
          writeOwnerPanelFallback(fb);
        } else {
          const fb = readOwnerPanelFallback();
          let dirty = false;
          if (fb.borderMeta && fb.borderMeta[id]) {
            delete fb.borderMeta[id];
            dirty = true;
          }
          if (fb.giftMeta && fb.giftMeta[id]) {
            delete fb.giftMeta[id];
            dirty = true;
          }
          if (dirty) writeOwnerPanelFallback(fb);
        }
        broadcastToAll("owner_panel:updated", { reason: "giveaway_deleted", id });
        return res.json({ ok: true });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal menghapus event", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.post("/api/giveaways/:id/claim", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      const giveawayId = String(req.params.id || "").trim();
      if (!giveawayId) return res.status(400).json({ error: "ID event tidak valid" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        if (isUnlimitedOwner(me)) {
          return res.status(400).json({ error: "Akun Owner tidak mengambil kuota member" });
        }
        const result = await withDropLock(giveawayId, async () => {
          const [{ giveaways, claims }, borderMetaMap, giftMetaMap] = await Promise.all([
            fetchAllGiveaways(sb),
            fetchBorderDropMetaMap(sb),
            fetchGiftDropMetaMap(sb)
          ]);
          const giveaway = giveaways.find((g) => g.id === giveawayId);
          if (!giveaway) {
            return { status: 404, body: { error: "Event bagi-bagi tidak ditemukan" } };
          }
          if (giveaway.status === "cancelled") {
            return { status: 400, body: { error: "Event bagi-bagi telah dibatalkan" } };
          }
          const nowMs = Date.now();
          const schedMs = new Date(giveaway.scheduled_at).getTime();
          if (Number.isFinite(schedMs) && nowMs < schedMs) {
            return {
              status: 400,
              body: { error: "Belum waktunya klaim! Tunggu sampai jam WIB yang ditentukan." }
            };
          }
          const targetBorderId = borderMetaMap.get(giveawayId) || null;
          let targetBorder = null;
          if (targetBorderId) {
            let { data: borderRow, error: bErr } = await sb.from("borders").select("*").eq("id", targetBorderId).maybeSingle();
            if (bErr) throw bErr;
            if (!borderRow) {
              borderRow = findSyntheticBorderById(targetBorderId);
            }
            if (!borderRow) {
              return { status: 404, body: { error: "Border untuk event ini tidak ditemukan" } };
            }
            targetBorder = borderRow;
          }
          const targetGiftId = !targetBorderId ? giftMetaMap.get(giveawayId) || null : null;
          const targetGift = targetGiftId ? SERVER_GIFT_BY_ID.get(targetGiftId) || null : null;
          if (targetGiftId && !targetGift) {
            return { status: 404, body: { error: "Gift untuk event ini tidak ditemukan" } };
          }
          const { data: existingDbClaim, error: dupErr } = await sb.from("giveaway_claims").select("id").eq("giveaway_id", giveawayId).eq("user_id", me.id).maybeSingle();
          if (dupErr && !isMissingRelationError(dupErr)) throw dupErr;
          const gClaims = claims.filter((c) => c.giveaway_id === giveawayId);
          if (existingDbClaim || gClaims.some((c) => c.user_id === me.id)) {
            return { status: 400, body: { error: "Sudah Diklaim! Kamu hanya bisa klaim 1 kali per event." } };
          }
          if (targetBorder) {
            const { data: alreadyOwnedRow } = await sb.from("player_borders").select("border_id").eq("player_id", me.id).eq("border_id", targetBorder.id).maybeSingle();
            if (alreadyOwnedRow) {
              return {
                status: 400,
                body: { error: `Kamu sudah memiliki border "${targetBorder.name}"!` }
              };
            }
          }
          const currentClaimed = Math.max(giveaway.claimed_count || 0, gClaims.length);
          if (giveaway.status === "ended" || currentClaimed >= giveaway.max_winners) {
            return { status: 400, body: { error: "Slot Habis! Kuota bagi-bagi sudah penuh." } };
          }
          const claimAmount = targetBorder || targetGift ? 0 : giveaway.amount_per_user;
          const newClaim = {
            id: crypto2.randomUUID(),
            giveaway_id: giveawayId,
            user_id: me.id,
            amount: claimAmount,
            claimed_at: (/* @__PURE__ */ new Date()).toISOString()
          };
          const { error: claimInsErr } = await sb.from("giveaway_claims").insert(newClaim);
          if (claimInsErr) {
            if (isMissingRelationError(claimInsErr)) {
              const fb = readOwnerPanelFallback();
              const fbClaims = fb.claims.filter((c) => c.giveaway_id === giveawayId);
              if (fbClaims.some((c) => c.user_id === me.id)) {
                return { status: 400, body: { error: "Sudah Diklaim! Kamu hanya bisa klaim 1 kali per event." } };
              }
              if (fbClaims.length >= giveaway.max_winners) {
                return { status: 400, body: { error: "Slot Habis! Kuota bagi-bagi sudah penuh." } };
              }
              fb.claims.unshift(newClaim);
              fb.giveaways = fb.giveaways.map((g) => {
                if (g.id !== giveawayId) return g;
                const nextCount2 = fbClaims.length + 1;
                return {
                  ...g,
                  claimed_count: nextCount2,
                  status: nextCount2 >= g.max_winners ? "ended" : "live"
                };
              });
              writeOwnerPanelFallback(fb);
            } else if (String(claimInsErr.code || "") === "23505") {
              return { status: 400, body: { error: "Sudah Diklaim! Kamu hanya bisa klaim 1 kali per event." } };
            } else {
              throw claimInsErr;
            }
          }
          const nextCount = currentClaimed + 1;
          const updateGiveawayPromise = claimInsErr ? Promise.resolve(null) : sb.from("giveaways").update({
            claimed_count: nextCount,
            status: nextCount >= giveaway.max_winners ? "ended" : "live"
          }).eq("id", giveawayId);
          const [ownerPlayerRow] = await Promise.all([
            getCachedOwnerRow(sb),
            updateGiveawayPromise
          ]);
          if (targetBorder) {
            const { error: pbInsErr } = await sb.from("player_borders").upsert(
              { player_id: me.id, border_id: targetBorder.id },
              { onConflict: "player_id,border_id" }
            );
            if (pbInsErr) throw pbInsErr;
            const notifMessage2 = `Kamu mendapat border "${targetBorder.name}" gratis dari Bagi-Bagi Border Owner!`;
            void insertNotificationSafe(sb, {
              toPlayerId: me.id,
              fromPlayerId: ownerPlayerRow?.id || null,
              type: "border_drop",
              title: "Dapat Border Gratis!",
              message: notifMessage2
            }).then((notif2) => {
              if (notif2) {
                broadcastToPlayer(me.id, "notification:new", {
                  ...notif2,
                  title: notif2.title || "Dapat Border Gratis!",
                  message: notif2.message || notifMessage2,
                  from_player: ownerPlayerRow ? compactPlayerForClient(normalizePlayer(ownerPlayerRow)) : null
                });
              }
            });
            await notifyOwnerGiveawayClaim(sb, {
              ownerPlayerRow,
              giveawayCreatedBy: giveaway.created_by,
              claimer: me,
              title: "Klaim Bagi-Bagi Border",
              message: `@${me.username} mengambil border "${targetBorder.name}" dari Bagi-Bagi Border`
            });
            if (nextCount >= giveaway.max_winners) {
              await cleanupGiveawayById(sb, giveawayId);
            }
            broadcastToAll("owner_panel:updated", {
              reason: nextCount >= giveaway.max_winners ? "giveaway_completed" : "border_giveaway_claimed",
              giveawayId
            });
            return {
              status: 200,
              body: {
                ok: true,
                rewardType: "border",
                border: targetBorder,
                amount: 0,
                newCoins: resolveRowBalance(me),
                claimedCount: nextCount
              }
            };
          }
          if (targetGift) {
            const compactSelf = compactPlayerForClient(normalizePlayer(me));
            const cleanSelfMsg = `Kamu mendapat gift "${targetGift.name}"!`;
            const notif2 = await insertNotificationSafe(sb, {
              toPlayerId: me.id,
              fromPlayerId: me.id,
              type: "gift_received",
              title: targetGift.id,
              message: "[GIVEAWAY_SELF]"
            });
            await recordTransferTransaction(sb, {
              senderId: ownerPlayerRow?.id || me.id,
              recipientId: me.id,
              amount: 0,
              senderUsername: ownerPlayerRow?.username || OWNER_DEFAULT_USERNAME2,
              recipientUsername: me.username,
              txType: "giveaway",
              note: `Bagi-Bagi Gift (${targetGift.name})`
            }).catch(() => null);
            if (notif2) {
              broadcastToPlayer(me.id, "notification:new", {
                ...notif2,
                title: targetGift.id,
                message: cleanSelfMsg,
                from_player: compactSelf
              });
            }
            broadcastToPlayer(me.id, "gift:received", {
              gift: targetGift,
              from_player: compactSelf,
              to_player_id: me.id,
              recipient_username: me.username,
              note: null,
              notification_id: notif2?.id || null
            });
            await notifyOwnerGiveawayClaim(sb, {
              ownerPlayerRow,
              giveawayCreatedBy: giveaway.created_by,
              claimer: me,
              title: "Klaim Bagi-Bagi Gift",
              message: `@${me.username} mengambil gift "${targetGift.name}" dari Bagi-Bagi Gift`
            });
            if (nextCount >= giveaway.max_winners) {
              await cleanupGiveawayById(sb, giveawayId);
            }
            broadcastToAll("owner_panel:updated", {
              reason: nextCount >= giveaway.max_winners ? "giveaway_completed" : "gift_giveaway_claimed",
              giveawayId
            });
            return {
              status: 200,
              body: {
                ok: true,
                rewardType: "gift",
                gift: targetGift,
                amount: 0,
                newCoins: resolveRowBalance(me),
                claimedCount: nextCount
              }
            };
          }
          const { data: freshPlayer, error: pErr } = await sb.from("players").select("*").eq("id", me.id).maybeSingle();
          if (pErr || !freshPlayer) {
            throw pErr || new Error("Akun tidak ditemukan");
          }
          const nextCoins = resolveRowBalance(freshPlayer) + Number(giveaway.amount_per_user);
          const updatedPlayer = await updatePlayerCoinsAndBalance(sb, me.id, nextCoins);
          if (!updatedPlayer) {
            throw new Error("Gagal menambahkan coin");
          }
          const notifMessage = `Kamu mendapat ${formatCoinsId(giveaway.amount_per_user)} coin dari Bagi-Bagi Coin Owner!`;
          const [, , notif] = await Promise.all([
            syncProfilesTable(sb, updatedPlayer).catch(() => null),
            recordTransferTransaction(sb, {
              senderId: ownerPlayerRow?.id || me.id,
              recipientId: me.id,
              amount: giveaway.amount_per_user,
              senderUsername: ownerPlayerRow?.username || OWNER_DEFAULT_USERNAME2,
              recipientUsername: me.username,
              txType: "giveaway",
              note: `Bagi-Bagi Coin (+${formatCoinsId(giveaway.amount_per_user)} coin)`
            }).catch(() => null),
            insertNotificationSafe(sb, {
              toPlayerId: me.id,
              fromPlayerId: ownerPlayerRow?.id || null,
              type: "coin_drop",
              title: "Terima Coin",
              message: notifMessage
            }).catch(() => null)
          ]);
          const compactOwner = ownerPlayerRow ? compactPlayerForClient(normalizePlayer(ownerPlayerRow)) : null;
          if (notif) {
            broadcastToPlayer(me.id, "notification:new", {
              ...notif,
              title: notif.title || "Terima Coin",
              message: notif.message || notifMessage,
              from_player: compactOwner
            });
          }
          broadcastToPlayer(me.id, "coin:transfer_received", {
            amount: giveaway.amount_per_user,
            from_player: compactOwner,
            new_coins: nextCoins,
            notification_id: notif?.id || null,
            title: "Terima Coin",
            message: notifMessage
          });
          await notifyOwnerGiveawayClaim(sb, {
            ownerPlayerRow,
            giveawayCreatedBy: giveaway.created_by,
            claimer: me,
            title: "Klaim Bagi-Bagi Coin",
            message: `@${me.username} mengambil +${formatCoinsId(giveaway.amount_per_user)} coin dari Bagi-Bagi Coin`
          });
          if (nextCount >= giveaway.max_winners) {
            await cleanupGiveawayById(sb, giveawayId);
          }
          broadcastToAll("owner_panel:updated", {
            reason: nextCount >= giveaway.max_winners ? "giveaway_completed" : "giveaway_claimed",
            giveawayId
          });
          return {
            status: 200,
            body: {
              ok: true,
              rewardType: "coin",
              amount: giveaway.amount_per_user,
              newCoins: nextCoins,
              claimedCount: nextCount
            }
          };
        });
        return res.status(result.status).json(result.body);
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal klaim event bagi-bagi", ...err?.code ? { code: err.code } : {} });
      }
    });
    async function handleTelegramLogin(sb, initData, rawUserInput) {
      const rawBotToken = getTelegramBotToken();
      const hasValidBotToken = /^\d+:[A-Za-z0-9_-]{16,}$/.test(rawBotToken);
      let tgUser = rawUserInput || (initData ? parseTelegramUserFromInitData(initData) : void 0);
      if (hasValidBotToken && initData) {
        const verified = verifyTelegramInitData(initData, rawBotToken);
        if (verified.ok) {
          if (verified.user) tgUser = verified.user;
        } else {
          console.warn("[TG AUTH] initData HMAC mismatch \u2014 periksa TELEGRAM_BOT_TOKEN di Secrets");
          if (process.env.TELEGRAM_STRICT_AUTH === "true") {
            return { status: 401, body: { error: "Verifikasi Telegram initData gagal" } };
          }
          if (verified.user) tgUser = verified.user;
        }
      } else if (initData && !tgUser?.id) {
        tgUser = parseTelegramUserFromInitData(initData);
      }
      const tgId = Number(tgUser?.id);
      if (!Number.isSafeInteger(tgId) || tgId <= 0) {
        return { status: 400, body: { error: "Data Telegram user tidak valid" } };
      }
      const isOwner = isOwnerByTelegramId(tgId);
      const rawTgUsername = typeof tgUser?.username === "string" ? tgUser.username.replace(/^@/, "").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 32) : "";
      const resolvedUsername = rawTgUsername || `tg_${tgId}`;
      const firstName = typeof tgUser?.first_name === "string" ? tgUser.first_name.trim() : "";
      const lastName = typeof tgUser?.last_name === "string" ? tgUser.last_name.trim() : "";
      const combinedName = [firstName, lastName].filter(Boolean).join(" ").trim().slice(0, 20);
      if (!combinedName && !rawTgUsername) {
        return { status: 400, body: { error: "Profil Telegram tidak lengkap. Pastikan akun Telegram memiliki nama." } };
      }
      const tgFullName = combinedName || rawTgUsername.slice(0, 20);
      let tgPhotoUrl = sanitizeUrl(tgUser?.photo_url);
      const [caps, existingRes, profileRes] = await Promise.all([
        detectAuthSchemaCaps(sb),
        sb.from("players").select("*").eq("telegram_id", tgId).maybeSingle(),
        schemaCaps.hasProfilesTable || !authCapsChecked ? sb.from("profiles").select("*").eq("telegram_id", tgId).maybeSingle().then((r) => r, () => ({ data: null })) : Promise.resolve({ data: null })
      ]);
      if (existingRes.error) throw existingRes.error;
      const existing = existingRes.data;
      const profileRow = caps.hasProfilesTable ? profileRes?.data || null : null;
      if (!tgPhotoUrl) {
        const profAv = sanitizeUrl(profileRow?.telegram_avatar_url) || sanitizeUrl(profileRow?.avatar_url);
        if (profAv && !isMissingLocalUpload(profAv)) {
          tgPhotoUrl = profAv;
        } else if (!existing?.avatar_url || isMissingLocalUpload(existing.avatar_url)) {
          const bgFetch = fetchTelegramAvatarFromBotApi(sb, tgId).then(async (fetchedUrl) => {
            if (!fetchedUrl) return null;
            const bgUpdate = { avatar_url: fetchedUrl };
            if (caps.hasTelegramAvatarCol) bgUpdate.telegram_avatar_url = fetchedUrl;
            const { data: upd } = await sb.from("players").update(bgUpdate).eq("telegram_id", tgId).select("*").maybeSingle();
            if (upd) {
              broadcastToAll("player:updated", { player: compactPlayerForClient(normalizePlayer(upd)) });
            }
            return fetchedUrl;
          }).catch(() => null);
          if (!existing) {
            tgPhotoUrl = await Promise.race([
              bgFetch,
              new Promise((resolve) => setTimeout(() => resolve(null), 280))
            ]);
          }
        }
      }
      let activeRow = existing;
      if (!existing) {
        let finalUsername = resolvedUsername;
        const { data: collider } = await sb.from("players").select("id, telegram_id, username").eq("username", resolvedUsername).maybeSingle();
        if (collider) {
          if (isOwner) {
            await sb.from("players").update({ username: `${collider.username}_${String(collider.id).slice(0, 4)}` }).eq("id", collider.id);
          } else {
            finalUsername = `${resolvedUsername.slice(0, 24)}_${String(tgId).slice(-4)}`;
          }
        }
        const rawProfAv = sanitizeUrl(profileRow?.avatar_url);
        const initialAvatar = (rawProfAv && !isMissingLocalUpload(rawProfAv) ? rawProfAv : null) || tgPhotoUrl;
        const initialName = typeof profileRow?.full_name === "string" && profileRow.full_name.trim() ? profileRow.full_name.trim().slice(0, 20) : tgFullName;
        const initialBio = typeof profileRow?.bio === "string" ? profileRow.bio : "";
        const newPayload = {
          telegram_id: tgId,
          username: finalUsername,
          name: initialName,
          avatar_url: initialAvatar,
          bio: initialBio,
          is_owner: isOwner,
          role: isOwner ? "owner" : "user",
          is_banned: false,
          coins: isOwner ? OWNER_COINS2 : 500,
          balance: isOwner ? OWNER_COINS2 : 500,
          border_id: isOwner ? OWNER_BORDER2 : null
        };
        if (caps.hasTelegramAvatarCol) {
          newPayload.telegram_avatar_url = tgPhotoUrl;
        }
        const { data: inserted, error: insErr } = await sb.from("players").insert(newPayload).select("*").single();
        if (insErr) {
          const { data: raceRow } = await sb.from("players").select("*").eq("telegram_id", tgId).maybeSingle();
          if (raceRow) {
            activeRow = raceRow;
          } else {
            throw insErr;
          }
        } else {
          activeRow = inserted;
        }
      } else {
        const updates = {};
        if (rawTgUsername && rawTgUsername !== existing.username) {
          const { data: collider } = await sb.from("players").select("id, username").eq("username", rawTgUsername).neq("id", existing.id).maybeSingle();
          if (collider) {
            if (isOwner) {
              await sb.from("players").update({ username: `${collider.username}_${String(collider.id).slice(0, 4)}` }).eq("id", collider.id);
              updates.username = rawTgUsername;
            }
          } else {
            updates.username = rawTgUsername;
          }
        }
        const rawProfAv = sanitizeUrl(profileRow?.avatar_url) || sanitizeUrl(profileRow?.telegram_avatar_url);
        const hydratedAvatar = tgPhotoUrl || (rawProfAv && !isMissingLocalUpload(rawProfAv) ? rawProfAv : null);
        if ((!existing.avatar_url || isMissingLocalUpload(existing.avatar_url)) && hydratedAvatar) {
          updates.avatar_url = hydratedAvatar;
        } else if (isMissingLocalUpload(existing.avatar_url) && !hydratedAvatar) {
          updates.avatar_url = null;
        }
        if (!existing.bio && typeof profileRow?.bio === "string" && profileRow.bio.trim()) {
          updates.bio = profileRow.bio;
        }
        const existingNameTrimmed = String(existing.name || "").trim();
        if (!existingNameTrimmed || existingNameTrimmed === "Pengguna" || existingNameTrimmed === "Guest" || existingNameTrimmed === "User" || /^tg_\d+$/.test(existingNameTrimmed)) {
          const fallbackProfName = typeof profileRow?.full_name === "string" && profileRow.full_name.trim() ? profileRow.full_name.trim().slice(0, 20) : "";
          updates.name = fallbackProfName || tgFullName;
        }
        if (tgPhotoUrl && caps.hasTelegramAvatarCol && existing.telegram_avatar_url !== tgPhotoUrl) {
          updates.telegram_avatar_url = tgPhotoUrl;
        }
        if (isOwner && (!existing.is_owner || String(existing.role || "").toLowerCase() !== "owner" || Number(existing.coins) !== OWNER_COINS2 || Number(existing.balance) !== OWNER_COINS2)) {
          updates.is_owner = true;
          updates.role = "owner";
          updates.coins = OWNER_COINS2;
          updates.balance = OWNER_COINS2;
        } else if (!isOwner && (existing.is_owner || String(existing.role || "").toLowerCase() === "owner")) {
          updates.is_owner = false;
          updates.role = "user";
        }
        if (Object.keys(updates).length > 0) {
          const { data: updated, error: updErr } = await sb.from("players").update(updates).eq("id", existing.id).select("*").single();
          if (updErr) throw updErr;
          activeRow = updated;
          invalidatePlayerAuthCache(activeRow.id);
        }
      }
      const hasTgUsername = Boolean(rawTgUsername);
      if (tgPhotoUrl && activeRow?.id) {
        telegramAvatarMemoryCache.set(String(activeRow.id), tgPhotoUrl);
      }
      if (activeRow?.id) {
        telegramHasUsernameCache.set(String(activeRow.id), hasTgUsername);
      }
      const normalizedRow = normalizePlayer(activeRow);
      void syncProfilesTable(sb, normalizedRow);
      await ensurePresenceCaches(sb);
      touchPlayerLastSeen(sb, normalizedRow.id);
      const [enriched, ownerState, playersRes] = await Promise.all([
        enrichPlayerStats(sb, normalizedRow, normalizedRow.id),
        resolveOwnerAndFollowStatus(sb, normalizedRow),
        sb.from("players").select("id, telegram_id, name, username, avatar_url, is_owner, role, border_id, coins, balance, created_at").eq("is_banned", false).order("is_owner", { ascending: false }).order("created_at", { ascending: true }).limit(50)
      ]);
      const tgSessionToken = signSessionToken(normalizedRow.id, hasTgUsername, "telegram");
      return {
        status: 200,
        body: {
          player: compactPlayerForClient(
            attachPresenceToPlayer(
              {
                ...enriched,
                auth_mode: "telegram",
                has_telegram_username: hasTgUsername,
                follows_owner: ownerState.followsOwner,
                joined_channel: ownerState.joinedChannel,
                channel_check_reason: ownerState.channelCheckReason,
                channel_check_error: ownerState.channelCheckError
              },
              normalizedRow
            ),
            { includePrivate: true }
          ),
          sessionToken: tgSessionToken,
          players: (playersRes.data || []).filter((p) => isValidRealTelegramPlayerRow(p)).map((p) => compactPlayerForClient(attachPresenceToPlayer(normalizePlayer(p), normalizedRow))),
          ownerPlayer: ownerState.ownerPlayer ? compactPlayerForClient(attachPresenceToPlayer(ownerState.ownerPlayer, normalizedRow)) : null
        }
      };
    }
    app.post("/api/auth/telegram", async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const sb = getSupabase();
      try {
        const initData = typeof req.body?.initData === "string" ? req.body.initData : "";
        const result = await handleTelegramLogin(sb, initData, req.body?.user);
        if (result.status === 200 && result.body?.sessionToken) {
          setSessionCookie(req, res, result.body.sessionToken);
        }
        return res.status(result.status).json(result.body);
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal login Telegram" });
      }
    });
    app.get("/api/auth/telegram-login", async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const sb = getSupabase();
      try {
        const initData = typeof req.query.initData === "string" ? req.query.initData : "";
        const rawTgId = Number(req.query.tg_id);
        const queryUser = Number.isSafeInteger(rawTgId) && rawTgId > 0 ? {
          id: rawTgId,
          username: typeof req.query.username === "string" ? req.query.username : void 0,
          first_name: typeof req.query.first_name === "string" ? req.query.first_name : void 0,
          last_name: typeof req.query.last_name === "string" ? req.query.last_name : void 0,
          photo_url: typeof req.query.photo_url === "string" ? req.query.photo_url : void 0
        } : void 0;
        const result = await handleTelegramLogin(sb, initData, queryUser);
        if (result.status === 200 && result.body?.sessionToken) {
          setSessionCookie(req, res, result.body.sessionToken);
        }
        return res.status(result.status).json(result.body);
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal login Telegram" });
      }
    });
    app.post("/api/auth/web-telegram-username", async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const sb = getSupabase();
      try {
        const cleaned = sanitizeHandleInput(req.body?.username);
        if (cleaned.length < 3) {
          return res.status(400).json({ error: "Masukkan username Telegram yang valid (minimal 3 karakter)" });
        }
        const db = getSqliteDb();
        let foundRow = db.prepare("SELECT * FROM players WHERE LOWER(username) = LOWER(?) LIMIT 1").get(cleaned);
        if (!foundRow) {
          const asset = db.prepare("SELECT owner_id FROM username_assets WHERE LOWER(username) = LOWER(?) LIMIT 1").get(cleaned);
          if (asset?.owner_id) {
            foundRow = db.prepare("SELECT * FROM players WHERE id = ? LIMIT 1").get(asset.owner_id);
          }
        }
        if (!foundRow) {
          return res.status(404).json({
            error: `Akun dengan username @${cleaned} belum pernah login. Gunakan menu "Login Baru" untuk membuat akun.`
          });
        }
        if (Number(foundRow.is_banned || 0) === 1) {
          return res.status(403).json({ error: "Akun kamu sedang dibanned" });
        }
        const normalizedRow = normalizePlayer(foundRow);
        const webPlayerContext = { ...normalizedRow, _authMode: "web" };
        await ensurePresenceCaches(sb);
        touchPlayerLastSeen(sb, normalizedRow.id);
        const [enriched, ownerState, playersRes] = await Promise.all([
          enrichPlayerStats(sb, webPlayerContext, normalizedRow.id),
          resolveOwnerAndFollowStatus(sb, webPlayerContext),
          sb.from("players").select("id, telegram_id, auth_source, name, username, avatar_url, is_owner, role, border_id, coins, balance, created_at").eq("is_banned", false).order("is_owner", { ascending: false }).order("created_at", { ascending: true }).limit(50)
        ]);
        const sessionToken = signSessionToken(normalizedRow.id, enriched.has_telegram_username, "web");
        setSessionCookie(req, res, sessionToken);
        return res.json({
          player: compactPlayerForClient(
            attachPresenceToPlayer(
              {
                ...enriched,
                auth_mode: "web",
                follows_owner: ownerState.followsOwner,
                joined_channel: true,
                channel_check_reason: "WEB_BROWSER_MODE",
                channel_check_error: null
              },
              normalizedRow
            ),
            { includePrivate: true }
          ),
          sessionToken,
          players: (playersRes.data || []).filter((p) => isValidRealTelegramPlayerRow(p)).map((p) => compactPlayerForClient(attachPresenceToPlayer(normalizePlayer(p), normalizedRow))),
          ownerPlayer: ownerState.ownerPlayer ? compactPlayerForClient(attachPresenceToPlayer(ownerState.ownerPlayer, normalizedRow)) : null
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal login dengan username" });
      }
    });
    app.post("/api/auth/web-register", async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const sb = getSupabase();
      try {
        const rawName = String(req.body?.name || req.body?.full_name || "").trim().slice(0, 20);
        if (!rawName) {
          return res.status(400).json({ error: "Nama tampilan tidak boleh kosong" });
        }
        const cleanedUsername = sanitizeHandleInput(req.body?.username);
        if (cleanedUsername.length < 3) {
          return res.status(400).json({
            error: "Username minimal 3 karakter (hanya huruf, angka, atau garis bawah _)"
          });
        }
        if (RESERVED_USERNAMES.has(cleanedUsername)) {
          return res.status(400).json({ error: "Username tersebut direservasi sistem dan tidak tersedia" });
        }
        const rawBio = typeof req.body?.bio === "string" ? req.body.bio.trim().slice(0, 300) : "";
        let cleanAvatar = null;
        if (req.body?.avatar_url) {
          cleanAvatar = sanitizeUrl(req.body.avatar_url);
          if (!cleanAvatar) {
            return res.status(400).json({ error: "Format foto profil tidak valid" });
          }
        }
        const db = getSqliteDb();
        const takenPlayer = db.prepare("SELECT id FROM players WHERE LOWER(username) = LOWER(?) LIMIT 1").get(cleanedUsername);
        const takenAsset = db.prepare("SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) LIMIT 1").get(cleanedUsername);
        if (takenPlayer || takenAsset) {
          return res.status(409).json({
            error: `Username @${cleanedUsername} sudah digunakan atau terdaftar di Fragment Market. Pilih username lain!`
          });
        }
        const nowIso = (/* @__PURE__ */ new Date()).toISOString();
        const newPlayerId = crypto2.randomUUID();
        db.exec("BEGIN IMMEDIATE");
        try {
          db.prepare(
            `INSERT INTO players (id, telegram_id, auth_source, name, full_name, username, avatar_url, bio, coins, balance, role, is_owner, is_banned, border_id, has_followed_owner, created_at, updated_at)
           VALUES (?, NULL, 'web', ?, ?, ?, ?, ?, 500, 500, 'user', 0, 0, NULL, 0, ?, ?)`
          ).run(newPlayerId, rawName, rawName, cleanedUsername, cleanAvatar, rawBio, nowIso, nowIso);
          db.prepare(
            `INSERT INTO username_assets (id, username, owner_id, is_listed, price_coins, is_primary_active, original_creator_id, created_at)
           VALUES (?, ?, ?, 0, 0, 1, ?, ?)`
          ).run(crypto2.randomUUID(), cleanedUsername, newPlayerId, newPlayerId, nowIso);
          db.exec("COMMIT");
        } catch (txErr) {
          try {
            db.exec("ROLLBACK");
          } catch {
          }
          throw txErr;
        }
        const createdRow = db.prepare("SELECT * FROM players WHERE id = ? LIMIT 1").get(newPlayerId);
        const normalizedRow = normalizePlayer(createdRow);
        void syncProfilesTable(sb, normalizedRow);
        await ensurePresenceCaches(sb);
        touchPlayerLastSeen(sb, normalizedRow.id);
        const webPlayerContext = { ...normalizedRow, _authMode: "web" };
        const [enriched, ownerState, playersRes] = await Promise.all([
          enrichPlayerStats(sb, webPlayerContext, normalizedRow.id),
          resolveOwnerAndFollowStatus(sb, webPlayerContext),
          sb.from("players").select("id, telegram_id, auth_source, name, username, avatar_url, is_owner, role, border_id, coins, balance, created_at").eq("is_banned", false).order("is_owner", { ascending: false }).order("created_at", { ascending: true }).limit(50)
        ]);
        const sessionToken = signSessionToken(normalizedRow.id, false, "web");
        setSessionCookie(req, res, sessionToken);
        broadcastToAll("player:updated", { player: compactPlayerForClient(normalizedRow) });
        return res.status(201).json({
          player: compactPlayerForClient(
            attachPresenceToPlayer(
              {
                ...enriched,
                auth_mode: "web",
                follows_owner: ownerState.followsOwner,
                joined_channel: true,
                channel_check_reason: "WEB_BROWSER_MODE",
                channel_check_error: null
              },
              normalizedRow
            ),
            { includePrivate: true }
          ),
          sessionToken,
          players: (playersRes.data || []).filter((p) => isValidRealTelegramPlayerRow(p)).map((p) => compactPlayerForClient(attachPresenceToPlayer(normalizePlayer(p), normalizedRow))),
          ownerPlayer: ownerState.ownerPlayer ? compactPlayerForClient(attachPresenceToPlayer(ownerState.ownerPlayer, normalizedRow)) : null
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal mendaftarkan akun baru" });
      }
    });
    app.post("/api/auth/logout", (req, res) => {
      clearSessionCookie(req, res);
      return res.json({ ok: true });
    });
    app.get("/api/usernames/check", (req, res) => {
      try {
        const cleaned = sanitizeHandleInput(req.query.username);
        if (cleaned.length < 3) {
          return res.json({
            username: cleaned,
            valid: false,
            available: false,
            listedPrice: null,
            assetId: null,
            reason: "Minimal 3 karakter (huruf, angka, atau _)"
          });
        }
        if (RESERVED_USERNAMES.has(cleaned)) {
          return res.json({
            username: cleaned,
            valid: false,
            available: false,
            listedPrice: null,
            assetId: null,
            reason: "Username direservasi sistem"
          });
        }
        const db = getSqliteDb();
        const playerRow = db.prepare("SELECT id FROM players WHERE LOWER(username) = LOWER(?) LIMIT 1").get(cleaned);
        const assetRow = db.prepare("SELECT id, owner_id, is_listed, price_coins FROM username_assets WHERE LOWER(username) = LOWER(?) LIMIT 1").get(cleaned);
        if (assetRow) {
          const isListed = Number(assetRow.is_listed || 0) === 1;
          return res.json({
            username: cleaned,
            valid: true,
            available: false,
            listedPrice: isListed ? Number(assetRow.price_coins || 0) : null,
            assetId: isListed ? String(assetRow.id) : null,
            reason: isListed ? `Sedang dijual di Store Username (${Number(assetRow.price_coins || 0)} Coin)` : "Username sudah dimiliki akun lain"
          });
        }
        if (playerRow) {
          return res.json({
            username: cleaned,
            valid: true,
            available: false,
            listedPrice: null,
            assetId: null,
            reason: "Username sudah dipakai pengguna lain"
          });
        }
        return res.json({
          username: cleaned,
          valid: true,
          available: true,
          listedPrice: null,
          assetId: null,
          reason: "Username tersedia dan bisa dipakai!"
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal cek username" });
      }
    });
    app.get("/api/usernames/market", async (req, res) => {
      const sb = getSupabase();
      try {
        const me = await resolveViewerOrGuest(sb, req);
        const db = getSqliteDb();
        syncActivePlayerUsernamesToAssets(db);
        await ensurePresenceCaches(sb);
        const listedRows = db.prepare(
          `SELECT ua.*, p.id AS s_id, p.telegram_id AS s_telegram_id, p.auth_source AS s_auth_source,
                  p.name AS s_name, p.full_name AS s_full_name, p.username AS s_username,
                  p.avatar_url AS s_avatar_url, p.is_owner AS s_is_owner, p.role AS s_role,
                  p.border_id AS s_border_id, p.is_banned AS s_is_banned, p.created_at AS s_created_at
           FROM username_assets ua
           LEFT JOIN players p ON p.id = ua.owner_id
           WHERE ua.is_listed = 1
           ORDER BY ua.listed_at DESC, ua.price_coins ASC
           LIMIT 120`
        ).all();
        const listings = listedRows.filter((r) => !Number(r.s_is_banned || 0)).map((r) => {
          const sellerRaw = r.s_id ? {
            id: r.s_id,
            telegram_id: r.s_telegram_id,
            auth_source: r.s_auth_source || (r.s_telegram_id ? "telegram" : "web"),
            name: r.s_name || r.s_full_name || r.s_username || "Member",
            full_name: r.s_full_name || r.s_name || r.s_username || "Member",
            username: r.s_username || "member",
            avatar_url: r.s_avatar_url || null,
            is_owner: Number(r.s_is_owner || 0) === 1,
            role: r.s_role || (Number(r.s_is_owner || 0) === 1 ? "owner" : "user"),
            border_id: r.s_border_id || null,
            created_at: r.s_created_at || r.created_at
          } : null;
          return {
            id: String(r.id),
            username: String(r.username),
            owner_id: String(r.owner_id),
            is_listed: true,
            price_coins: Number(r.price_coins || 0),
            is_primary_active: Number(r.is_primary_active || 0) === 1,
            listed_at: r.listed_at || r.created_at,
            last_sold_at: r.last_sold_at || null,
            last_sold_price: r.last_sold_price ? Number(r.last_sold_price) : null,
            created_at: r.created_at,
            seller: sellerRaw ? compactPlayerForClient(attachPresenceToPlayer(normalizePlayer(sellerRaw), me)) : null
          };
        });
        const myRows = me?.id && !me.is_guest ? db.prepare(
          `SELECT * FROM username_assets
                 WHERE owner_id = ?
                 ORDER BY is_primary_active DESC, is_listed DESC, created_at ASC`
        ).all(me.id) : [];
        const myUsernames = myRows.map((r) => ({
          id: String(r.id),
          username: String(r.username),
          owner_id: String(r.owner_id),
          is_listed: Number(r.is_listed || 0) === 1,
          price_coins: Number(r.price_coins || 0),
          is_primary_active: Number(r.is_primary_active || 0) === 1,
          listed_at: r.listed_at || null,
          last_sold_at: r.last_sold_at || null,
          last_sold_price: r.last_sold_price ? Number(r.last_sold_price) : null,
          created_at: r.created_at
        }));
        return res.json({
          listings,
          myUsernames,
          systemInfo: {
            mode: "direct_p2p",
            minPriceCoins: 50,
            maxPriceCoins: 1e8,
            platformFeePercent: 0
          }
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat marketplace username" });
      }
    });
    app.post("/api/usernames/list", async (req, res) => {
      const sb = getSupabase();
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (me.is_guest) {
          return res.status(401).json({ error: "Silakan login terlebih dahulu" });
        }
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel,
            message: gate.message
          });
        }
        const cleaned = sanitizeHandleInput(req.body?.username);
        if (cleaned.length < 3) {
          return res.status(400).json({ error: "Username minimal 3 karakter (huruf, angka, atau _)" });
        }
        if (!isUnlimitedOwner(me) && RESERVED_USERNAMES.has(cleaned)) {
          return res.status(400).json({ error: "Username tersebut direservasi sistem dan tidak bisa dijual" });
        }
        const priceCoins = Math.floor(Number(req.body?.price_coins));
        if (!Number.isFinite(priceCoins) || priceCoins < 50 || priceCoins > 1e8) {
          return res.status(400).json({ error: "Harga username harus antara 50 sampai 100.000.000 Coin" });
        }
        const db = getSqliteDb();
        syncActivePlayerUsernamesToAssets(db);
        const nowIso = (/* @__PURE__ */ new Date()).toISOString();
        const existingAsset = db.prepare("SELECT * FROM username_assets WHERE LOWER(username) = LOWER(?) LIMIT 1").get(cleaned);
        if (existingAsset) {
          if (String(existingAsset.owner_id) !== String(me.id)) {
            return res.status(409).json({ error: `Username @${cleaned} sudah dimiliki pengguna lain` });
          }
          db.prepare(
            "UPDATE username_assets SET is_listed = 1, price_coins = ?, listed_at = ? WHERE id = ?"
          ).run(priceCoins, nowIso, existingAsset.id);
          broadcastToAll("username_market:updated", { action: "listed", username: cleaned });
          const updatedAsset = db.prepare("SELECT * FROM username_assets WHERE id = ?").get(existingAsset.id);
          return res.json({
            ok: true,
            asset: {
              ...updatedAsset,
              is_listed: true,
              is_primary_active: Number(updatedAsset.is_primary_active || 0) === 1
            }
          });
        }
        const existingPlayerOwner = db.prepare("SELECT id FROM players WHERE LOWER(username) = LOWER(?) LIMIT 1").get(cleaned);
        if (existingPlayerOwner && String(existingPlayerOwner.id) !== String(me.id)) {
          return res.status(409).json({ error: `Username @${cleaned} sudah dipakai pengguna lain` });
        }
        if (!isUnlimitedOwner(me)) {
          const listedCountRow = db.prepare("SELECT COUNT(*) AS cnt FROM username_assets WHERE owner_id = ? AND is_listed = 1").get(me.id);
          if (Number(listedCountRow?.cnt || 0) >= 20) {
            return res.status(400).json({ error: "Maksimal 20 username aktif yang dijual bersamaan" });
          }
        }
        const assetId = crypto2.randomUUID();
        const isPrimaryActive = String(me.username || "").toLowerCase() === cleaned ? 1 : 0;
        db.prepare(
          `INSERT INTO username_assets (id, username, owner_id, is_listed, price_coins, is_primary_active, original_creator_id, listed_at, created_at)
         VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?)`
        ).run(assetId, cleaned, me.id, priceCoins, isPrimaryActive, me.id, nowIso, nowIso);
        broadcastToAll("username_market:updated", { action: "listed", username: cleaned });
        const createdAsset = db.prepare("SELECT * FROM username_assets WHERE id = ?").get(assetId);
        return res.status(201).json({
          ok: true,
          asset: {
            ...createdAsset,
            is_listed: true,
            is_primary_active: Number(createdAsset.is_primary_active || 0) === 1
          }
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal menjual username" });
      }
    });
    app.patch("/api/usernames/:id", async (req, res) => {
      const sb = getSupabase();
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (me.is_guest) {
          return res.status(401).json({ error: "Silakan login terlebih dahulu" });
        }
        const assetId = String(req.params.id || "").trim();
        if (!isUuid(assetId)) return res.status(400).json({ error: "ID username tidak valid" });
        const db = getSqliteDb();
        const asset = db.prepare("SELECT * FROM username_assets WHERE id = ? LIMIT 1").get(assetId);
        if (!asset) return res.status(404).json({ error: "Username tidak ditemukan" });
        if (String(asset.owner_id) !== String(me.id)) {
          return res.status(403).json({ error: "Hanya pemilik username yang dapat mengubah listing ini" });
        }
        let nextListed = Number(asset.is_listed || 0) === 1;
        let nextPrice = Number(asset.price_coins || 0);
        if (typeof req.body?.is_listed === "boolean") {
          nextListed = req.body.is_listed;
        }
        if (req.body?.price_coins !== void 0) {
          const parsed = Math.floor(Number(req.body.price_coins));
          if (!Number.isFinite(parsed) || parsed < 50 || parsed > 1e8) {
            return res.status(400).json({ error: "Harga username harus antara 50 sampai 100.000.000 Coin" });
          }
          nextPrice = parsed;
        }
        if (nextListed && nextPrice < 50) {
          return res.status(400).json({ error: "Harga username minimal 50 Coin untuk dijual" });
        }
        const nowIso = (/* @__PURE__ */ new Date()).toISOString();
        db.prepare("UPDATE username_assets SET is_listed = ?, price_coins = ?, listed_at = ? WHERE id = ?").run(
          nextListed ? 1 : 0,
          nextPrice,
          nextListed ? asset.listed_at || nowIso : null,
          assetId
        );
        broadcastToAll("username_market:updated", { action: "updated", username: asset.username });
        const updated = db.prepare("SELECT * FROM username_assets WHERE id = ?").get(assetId);
        return res.json({
          ok: true,
          asset: {
            ...updated,
            is_listed: Number(updated.is_listed || 0) === 1,
            is_primary_active: Number(updated.is_primary_active || 0) === 1
          }
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal memperbarui username" });
      }
    });
    app.post("/api/usernames/buy", async (req, res) => {
      const sb = getSupabase();
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (me.is_guest) {
          return res.status(401).json({ error: "Silakan login terlebih dahulu" });
        }
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel,
            message: gate.message
          });
        }
        const assetId = String(req.body?.asset_id || "").trim();
        const targetUsername = sanitizeHandleInput(req.body?.username);
        if (!assetId && !targetUsername) {
          return res.status(400).json({ error: "Pilih username yang ingin dibeli" });
        }
        const db = getSqliteDb();
        const nowIso = (/* @__PURE__ */ new Date()).toISOString();
        let txResult;
        db.exec("BEGIN IMMEDIATE");
        try {
          const asset = assetId ? db.prepare("SELECT * FROM username_assets WHERE id = ? LIMIT 1").get(assetId) : db.prepare("SELECT * FROM username_assets WHERE LOWER(username) = LOWER(?) LIMIT 1").get(targetUsername);
          if (!asset) {
            db.exec("ROLLBACK");
            return res.status(404).json({ error: "Username tidak ditemukan di marketplace" });
          }
          if (Number(asset.is_listed || 0) !== 1) {
            db.exec("ROLLBACK");
            return res.status(400).json({ error: "Username ini sudah terjual atau batal dijual" });
          }
          if (String(asset.owner_id) === String(me.id)) {
            db.exec("ROLLBACK");
            return res.status(400).json({ error: "Tidak dapat membeli username milik sendiri" });
          }
          const priceCoins = Math.floor(Number(asset.price_coins || 0));
          if (!Number.isFinite(priceCoins) || priceCoins < 50) {
            db.exec("ROLLBACK");
            return res.status(400).json({ error: "Harga listing username tidak valid" });
          }
          const buyerRow = db.prepare("SELECT * FROM players WHERE id = ? LIMIT 1").get(me.id);
          const sellerRow = db.prepare("SELECT * FROM players WHERE id = ? LIMIT 1").get(asset.owner_id);
          if (!buyerRow || !sellerRow) {
            db.exec("ROLLBACK");
            return res.status(404).json({ error: "Akun pembeli atau penjual tidak ditemukan" });
          }
          const buyerUnlimited = isUnlimitedOwner(buyerRow);
          const buyerCurrentCoins = resolveRowBalance(buyerRow);
          if (!buyerUnlimited && buyerCurrentCoins < priceCoins) {
            db.exec("ROLLBACK");
            return res.status(400).json({ error: "Coin kamu tidak cukup untuk membeli username ini" });
          }
          const nextBuyerCoins = buyerUnlimited ? OWNER_COINS2 : buyerCurrentCoins - priceCoins;
          if (!buyerUnlimited) {
            db.prepare("UPDATE players SET coins = ?, balance = ?, updated_at = ? WHERE id = ?").run(
              nextBuyerCoins,
              nextBuyerCoins,
              nowIso,
              buyerRow.id
            );
          }
          const sellerUnlimited = isUnlimitedOwner(sellerRow);
          const sellerCurrentCoins = resolveRowBalance(sellerRow);
          const nextSellerCoins = sellerUnlimited ? OWNER_COINS2 : sellerCurrentCoins + priceCoins;
          if (!sellerUnlimited) {
            db.prepare("UPDATE players SET coins = ?, balance = ?, updated_at = ? WHERE id = ?").run(
              nextSellerCoins,
              nextSellerCoins,
              nowIso,
              sellerRow.id
            );
          }
          db.prepare(
            `UPDATE username_assets
           SET owner_id = ?, is_listed = 0, is_primary_active = 0, listed_at = NULL, last_sold_at = ?, last_sold_price = ?
           WHERE id = ?`
          ).run(buyerRow.id, nowIso, priceCoins, asset.id);
          let sellerReassignedTo = null;
          if (String(sellerRow.username || "").toLowerCase() === String(asset.username || "").toLowerCase()) {
            const altAsset = db.prepare(
              `SELECT * FROM username_assets
               WHERE owner_id = ? AND id != ?
               ORDER BY is_listed ASC, created_at ASC
               LIMIT 1`
            ).get(sellerRow.id, asset.id);
            if (altAsset?.username) {
              sellerReassignedTo = String(altAsset.username);
              db.prepare("UPDATE username_assets SET is_primary_active = 1, is_listed = 0, listed_at = NULL WHERE id = ?").run(
                altAsset.id
              );
            } else {
              const baseFallback = `member_${String(sellerRow.id).replace(/-/g, "").slice(0, 6)}`;
              let candidate = baseFallback;
              let suffix = 1;
              while (db.prepare("SELECT id FROM players WHERE LOWER(username) = LOWER(?) LIMIT 1").get(candidate) || db.prepare("SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) LIMIT 1").get(candidate)) {
                candidate = `${baseFallback}_${suffix++}`;
              }
              sellerReassignedTo = candidate;
              db.prepare(
                `INSERT INTO username_assets (id, username, owner_id, is_listed, price_coins, is_primary_active, original_creator_id, created_at)
               VALUES (?, ?, ?, 0, 0, 1, ?, ?)`
              ).run(crypto2.randomUUID(), sellerReassignedTo, sellerRow.id, sellerRow.id, nowIso);
            }
            db.prepare("UPDATE players SET username = ?, updated_at = ? WHERE id = ?").run(
              sellerReassignedTo,
              nowIso,
              sellerRow.id
            );
          }
          db.prepare(
            `INSERT INTO transactions (id, sender_id, receiver_id, from_player_id, to_player_id, amount, tx_type, type, note, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'username_buy', 'username_buy', ?, ?)`
          ).run(
            crypto2.randomUUID(),
            buyerRow.id,
            sellerRow.id,
            buyerRow.id,
            sellerRow.id,
            priceCoins,
            `Pembelian username @${asset.username} ke @${sellerRow.username}`,
            nowIso
          );
          const freshBuyer = db.prepare("SELECT * FROM players WHERE id = ?").get(buyerRow.id);
          const freshSeller = db.prepare("SELECT * FROM players WHERE id = ?").get(sellerRow.id);
          const freshAsset = db.prepare("SELECT * FROM username_assets WHERE id = ?").get(asset.id);
          txResult = {
            asset: freshAsset,
            buyerRow: freshBuyer,
            sellerRow: freshSeller,
            sellerReassignedTo,
            priceCoins
          };
          db.exec("COMMIT");
        } catch (txErr) {
          try {
            db.exec("ROLLBACK");
          } catch {
          }
          throw txErr;
        }
        invalidatePlayerAuthCache(txResult.buyerRow.id);
        invalidatePlayerAuthCache(txResult.sellerRow.id);
        if (txResult.sellerReassignedTo) {
          invalidateFeedCache();
          invalidateStoriesCache();
        }
        void syncProfilesTable(sb, normalizePlayer(txResult.sellerRow));
        const buyerNorm = normalizePlayer(txResult.buyerRow);
        const sellerNorm = normalizePlayer(txResult.sellerRow);
        const sellerMsg = `Username @${txResult.asset.username} kamu dibeli oleh @${buyerNorm.username} (+${formatCoinsId(
          txResult.priceCoins
        )} Coin langsung ke akunmu!)${txResult.sellerReassignedTo ? ` Username aktif kamu beralih ke @${txResult.sellerReassignedTo}.` : ""}`;
        const sellerNotif = await insertNotificationSafe(sb, {
          toPlayerId: sellerNorm.id,
          fromPlayerId: buyerNorm.id,
          type: "transfer",
          title: `Username @${txResult.asset.username} Terjual`,
          message: sellerMsg
        }).catch(() => null);
        broadcastToPlayer(sellerNorm.id, "coin:transfer_received", {
          amount: txResult.priceCoins,
          new_coins: sellerNorm.coins,
          from_player: compactPlayerForClient(buyerNorm),
          message: sellerMsg,
          notification_id: sellerNotif?.id
        });
        if (sellerNotif) {
          broadcastToPlayer(sellerNorm.id, "notification:new", {
            ...sellerNotif,
            from_player: compactPlayerForClient(buyerNorm)
          });
        }
        broadcastToAll("player:updated", { player: compactPlayerForClient(sellerNorm) });
        broadcastToAll("player:updated", { player: compactPlayerForClient(buyerNorm) });
        broadcastToAll("username_market:updated", { action: "sold", username: txResult.asset.username });
        return res.json({
          ok: true,
          asset: {
            ...txResult.asset,
            is_listed: false,
            is_primary_active: Number(txResult.asset.is_primary_active || 0) === 1
          },
          buyerCoins: buyerNorm.coins,
          seller: compactPlayerForClient(sellerNorm),
          priceCoins: txResult.priceCoins
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal membeli username" });
      }
    });
    app.post("/api/usernames/equip", async (req, res) => {
      const sb = getSupabase();
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (me.is_guest) {
          return res.status(401).json({ error: "Silakan login terlebih dahulu" });
        }
        const assetId = String(req.body?.asset_id || "").trim();
        const targetHandle = sanitizeHandleInput(req.body?.username);
        if (!assetId && !targetHandle) {
          return res.status(400).json({ error: "Pilih username yang ingin dipakai" });
        }
        const db = getSqliteDb();
        syncActivePlayerUsernamesToAssets(db);
        const asset = assetId ? db.prepare("SELECT * FROM username_assets WHERE id = ? LIMIT 1").get(assetId) : db.prepare("SELECT * FROM username_assets WHERE LOWER(username) = LOWER(?) LIMIT 1").get(targetHandle);
        if (!asset) return res.status(404).json({ error: "Username tidak ditemukan" });
        if (String(asset.owner_id) !== String(me.id)) {
          return res.status(403).json({ error: "Username tersebut bukan milik kamu" });
        }
        const conflict = db.prepare("SELECT id FROM players WHERE LOWER(username) = LOWER(?) AND id != ? LIMIT 1").get(asset.username, me.id);
        if (conflict) {
          return res.status(409).json({ error: "Username sedang dipakai akun lain" });
        }
        const nowIso = (/* @__PURE__ */ new Date()).toISOString();
        db.exec("BEGIN IMMEDIATE");
        try {
          db.prepare("UPDATE username_assets SET is_primary_active = 0 WHERE owner_id = ?").run(me.id);
          db.prepare("UPDATE username_assets SET is_primary_active = 1, is_listed = 0, listed_at = NULL WHERE id = ?").run(
            asset.id
          );
          db.prepare("UPDATE players SET username = ?, updated_at = ? WHERE id = ?").run(
            asset.username,
            nowIso,
            me.id
          );
          db.exec("COMMIT");
        } catch (txErr) {
          try {
            db.exec("ROLLBACK");
          } catch {
          }
          throw txErr;
        }
        invalidatePlayerAuthCache(me.id);
        invalidateFeedCache();
        invalidateStoriesCache();
        const updatedRow = db.prepare("SELECT * FROM players WHERE id = ? LIMIT 1").get(me.id);
        const normalized = normalizePlayer(updatedRow);
        void syncProfilesTable(sb, normalized);
        await ensurePresenceCaches(sb);
        const [enriched, ownerState] = await Promise.all([
          enrichPlayerStats(sb, { ...normalized, _authMode: me._authMode }, me.id),
          resolveOwnerAndFollowStatus(sb, { ...normalized, _authMode: me._authMode })
        ]);
        const fullPlayer = compactPlayerForClient(
          attachPresenceToPlayer(
            {
              ...enriched,
              auth_mode: me._authMode === "web" ? "web" : "telegram",
              follows_owner: ownerState.followsOwner,
              joined_channel: ownerState.joinedChannel
            },
            normalized
          ),
          { includePrivate: true }
        );
        broadcastToAll("player:updated", { player: compactPlayerForClient(fullPlayer) });
        broadcastToAll("username_market:updated", { action: "equipped", username: asset.username });
        return res.json({ ok: true, player: fullPlayer, username: asset.username });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal mengganti username aktif" });
      }
    });
    app.get("/api/auth/me", async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const sb = getSupabase();
      try {
        const player = await ensureOwnerAndResolvePlayer(sb, req);
        const authMode = player._authMode === "web" || player.auth_source === "web" && !player.telegram_id ? "web" : "telegram";
        await ensurePresenceCaches(sb);
        const [enriched, ownerState, playersRes] = await Promise.all([
          enrichPlayerStats(sb, player, player.id),
          resolveOwnerAndFollowStatus(sb, player),
          sb.from("players").select("id, telegram_id, auth_source, name, username, avatar_url, is_owner, role, border_id, coins, balance, created_at").eq("is_banned", false).order("is_owner", { ascending: false }).order("created_at", { ascending: true }).limit(50)
        ]);
        const sessionToken = signSessionToken(player.id, enriched.has_telegram_username, authMode);
        return res.json({
          player: compactPlayerForClient(
            attachPresenceToPlayer(
              {
                ...enriched,
                auth_mode: authMode,
                follows_owner: ownerState.followsOwner,
                joined_channel: ownerState.joinedChannel,
                channel_check_reason: ownerState.channelCheckReason,
                channel_check_error: ownerState.channelCheckError
              },
              player
            ),
            { includePrivate: true }
          ),
          sessionToken,
          players: (playersRes.data || []).filter((p) => isValidRealTelegramPlayerRow(p)).map((p) => compactPlayerForClient(attachPresenceToPlayer(normalizePlayer(p), player))),
          ownerPlayer: ownerState.ownerPlayer ? compactPlayerForClient(attachPresenceToPlayer(ownerState.ownerPlayer, player)) : null
        });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({
          error: err?.code || err?.message || "Gagal memuat akun",
          message: err?.message || "Gagal memuat akun"
        });
      }
    });
    app.post("/api/players/me/presence-privacy", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const showOnline = req.body?.show_online_status !== false;
        await persistPresencePrivacy(sb, me.id, showOnline);
        await broadcastPresenceUpdate(sb, me.id);
        return res.json({
          ok: true,
          show_online_status: showOnline
        });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal memperbarui privasi online" });
      }
    });
    app.patch("/api/players/me", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const updates = {};
        let nextUsernameToSyncAsset = null;
        if (typeof req.body?.show_online_status === "boolean") {
          await persistPresencePrivacy(sb, me.id, req.body.show_online_status);
          await broadcastPresenceUpdate(sb, me.id);
        }
        const rawFullName = typeof req.body?.full_name === "string" ? req.body.full_name : typeof req.body?.name === "string" ? req.body.name : void 0;
        if (rawFullName !== void 0) {
          const trimmedName = rawFullName.trim().slice(0, 20);
          if (!trimmedName) {
            return res.status(400).json({ error: "Nama tidak boleh kosong" });
          }
          updates.name = trimmedName;
        }
        if (typeof req.body?.username === "string") {
          const isWebAccount = me.auth_source === "web" || !me.telegram_id;
          const cachedHasTg = telegramHasUsernameCache.get(String(me.id));
          const hasTgUsername = me.is_owner ? true : isWebAccount ? false : cachedHasTg !== void 0 ? cachedHasTg : !/^tg_\d+/.test(String(me.username || ""));
          if (hasTgUsername) {
            return res.status(400).json({
              error: "Username mengikuti akun Telegram kamu dan tidak dapat diubah di Edit Profil"
            });
          }
          const cleanedUsername = sanitizeHandleInput(req.body.username);
          if (cleanedUsername.length < 3) {
            return res.status(400).json({
              error: "Username minimal 3 karakter (huruf, angka, atau _)"
            });
          }
          if (!me.is_owner && RESERVED_USERNAMES.has(cleanedUsername)) {
            return res.status(400).json({
              error: "Username tersebut direservasi sistem dan tidak dapat digunakan"
            });
          }
          const db = getSqliteDb();
          const takenPlayer = db.prepare("SELECT id FROM players WHERE LOWER(username) = LOWER(?) AND id != ? LIMIT 1").get(cleanedUsername, me.id);
          const takenAsset = db.prepare("SELECT id, owner_id FROM username_assets WHERE LOWER(username) = LOWER(?) LIMIT 1").get(cleanedUsername);
          if (takenPlayer || takenAsset && String(takenAsset.owner_id) !== String(me.id)) {
            return res.status(400).json({ error: "Username sudah dipakai atau terdaftar di Store Username" });
          }
          updates.username = cleanedUsername;
          nextUsernameToSyncAsset = cleanedUsername;
        }
        if (typeof req.body?.bio === "string") {
          updates.bio = req.body.bio.trim().slice(0, 300);
        }
        if (req.body?.avatar_url !== void 0) {
          if (req.body.avatar_url === "" || req.body.avatar_url === null) {
            updates.avatar_url = null;
          } else if (typeof req.body.avatar_url === "string" && req.body.avatar_url.trim().startsWith("/api/media/avatar/")) {
          } else {
            const cleanAvatar = sanitizeUrl(req.body.avatar_url);
            if (!cleanAvatar) {
              return res.status(400).json({ error: "URL foto profil tidak valid" });
            }
            updates.avatar_url = cleanAvatar;
          }
        }
        if (Object.keys(updates).length === 0) {
          await ensurePresenceCaches(sb);
          const [enriched2, ownerState2] = await Promise.all([
            enrichPlayerStats(sb, me, me.id),
            resolveOwnerAndFollowStatus(sb, me)
          ]);
          return res.json({
            player: compactPlayerForClient(
              attachPresenceToPlayer(
                {
                  ...enriched2,
                  auth_mode: me._authMode === "web" ? "web" : "telegram",
                  follows_owner: ownerState2.followsOwner,
                  joined_channel: ownerState2.joinedChannel,
                  channel_check_reason: ownerState2.channelCheckReason,
                  channel_check_error: ownerState2.channelCheckError
                },
                me
              ),
              { includePrivate: true }
            )
          });
        }
        const { data: updated, error } = await sb.from("players").update(updates).eq("id", me.id).select("*").single();
        if (error) throw error;
        if (nextUsernameToSyncAsset) {
          const db = getSqliteDb();
          const nowIso = (/* @__PURE__ */ new Date()).toISOString();
          db.prepare("UPDATE username_assets SET is_primary_active = 0 WHERE owner_id = ?").run(me.id);
          const existingAsset = db.prepare("SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) LIMIT 1").get(nextUsernameToSyncAsset);
          if (existingAsset?.id) {
            db.prepare("UPDATE username_assets SET is_primary_active = 1, is_listed = 0 WHERE id = ?").run(
              existingAsset.id
            );
          } else {
            db.prepare(
              `INSERT INTO username_assets (id, username, owner_id, is_listed, price_coins, is_primary_active, original_creator_id, created_at)
             VALUES (?, ?, ?, 0, 0, 1, ?, ?)`
            ).run(crypto2.randomUUID(), nextUsernameToSyncAsset, me.id, me.id, nowIso);
          }
        }
        invalidatePlayerAuthCache(me.id);
        invalidateFeedCache();
        invalidateStoriesCache();
        if (isUnlimitedOwner(updated)) {
          ownerRowCache = { ts: Date.now(), row: updated };
        }
        void syncProfilesTable(sb, updated);
        await ensurePresenceCaches(sb);
        const updatedCtx = { ...updated, _authMode: me._authMode };
        const [enriched, ownerState] = await Promise.all([
          enrichPlayerStats(sb, updatedCtx, me.id),
          resolveOwnerAndFollowStatus(sb, updatedCtx)
        ]);
        const fullUpdatedPlayer = compactPlayerForClient(
          attachPresenceToPlayer(
            {
              ...enriched,
              auth_mode: me._authMode === "web" ? "web" : "telegram",
              follows_owner: ownerState.followsOwner,
              joined_channel: ownerState.joinedChannel,
              channel_check_reason: ownerState.channelCheckReason,
              channel_check_error: ownerState.channelCheckError
            },
            updated
          ),
          { includePrivate: true }
        );
        broadcastToAll("player:updated", { player: compactPlayerForClient(fullUpdatedPlayer) });
        return res.json({ player: fullUpdatedPlayer });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal update profil" });
      }
    });
    app.put("/api/players/me/song", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (me.is_guest) {
          return res.status(401).json({ error: "Silakan login terlebih dahulu" });
        }
        const cleanSong = sanitizeProfileSongPayload(req.body);
        if (!cleanSong) {
          return res.status(400).json({ error: "Pilih lagu yang valid terlebih dahulu" });
        }
        await sb.from("notifications").delete().eq("type", "player_song").eq("from_player_id", me.id);
        const { error: insErr } = await sb.from("notifications").insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: "player_song",
          title: "profile_song",
          message: JSON.stringify(cleanSong),
          post_id: null,
          is_read: true
        });
        if (insErr) throw insErr;
        playerSongCache.set(me.id, { ts: Date.now(), song: cleanSong });
        invalidatePlayerAuthCache(me.id);
        const [enriched, ownerState] = await Promise.all([
          enrichPlayerStats(sb, me, me.id),
          resolveOwnerAndFollowStatus(sb, me)
        ]);
        const fullUpdatedPlayer = compactPlayerForClient(
          attachPresenceToPlayer(
            {
              ...enriched,
              follows_owner: ownerState.followsOwner,
              joined_channel: ownerState.joinedChannel,
              channel_check_reason: ownerState.channelCheckReason,
              channel_check_error: ownerState.channelCheckError,
              profile_song: cleanSong
            },
            me
          ),
          { includePrivate: true }
        );
        broadcastToAll("player:updated", { player: compactPlayerForClient(fullUpdatedPlayer) });
        return res.json({ ok: true, profile_song: cleanSong, player: fullUpdatedPlayer });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menyimpan lagu profil" });
      }
    });
    app.delete("/api/players/me/song", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        await sb.from("notifications").delete().eq("type", "player_song").eq("from_player_id", me.id);
        playerSongCache.set(me.id, { ts: Date.now(), song: null });
        invalidatePlayerAuthCache(me.id);
        const [enriched, ownerState] = await Promise.all([
          enrichPlayerStats(sb, me, me.id),
          resolveOwnerAndFollowStatus(sb, me)
        ]);
        const fullUpdatedPlayer = compactPlayerForClient(
          attachPresenceToPlayer(
            {
              ...enriched,
              follows_owner: ownerState.followsOwner,
              joined_channel: ownerState.joinedChannel,
              channel_check_reason: ownerState.channelCheckReason,
              channel_check_error: ownerState.channelCheckError,
              profile_song: null
            },
            me
          ),
          { includePrivate: true }
        );
        broadcastToAll("player:updated", { player: compactPlayerForClient(fullUpdatedPlayer) });
        return res.json({ ok: true, profile_song: null, player: fullUpdatedPlayer });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menghapus lagu profil" });
      }
    });
    let cachedScClientId = "";
    let cachedScClientIdAt = 0;
    const scBufferCache = /* @__PURE__ */ new Map();
    const scInflightMap = /* @__PURE__ */ new Map();
    async function getSoundCloudClientId(forceRefresh = false) {
      if (!forceRefresh && cachedScClientId && Date.now() - cachedScClientIdAt < 6 * 36e5) {
        return cachedScClientId;
      }
      try {
        const homeRes = await fetch("https://soundcloud.com", {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
          signal: AbortSignal.timeout(5e3)
        });
        if (!homeRes.ok) return cachedScClientId || null;
        const html = await homeRes.text();
        const scriptUrls = [...html.matchAll(/https:\/\/a-v2\.sndcdn\.com\/assets\/[^"']+\.js/g)].map(
          (m) => m[0]
        );
        for (const su of scriptUrls.slice(-5).reverse()) {
          try {
            const jsRes = await fetch(su, { signal: AbortSignal.timeout(4500) });
            if (!jsRes.ok) continue;
            const js = await jsRes.text();
            const m = js.match(/client_id:"([a-zA-Z0-9]{20,40})"/);
            if (m?.[1]) {
              cachedScClientId = m[1];
              cachedScClientIdAt = Date.now();
              return cachedScClientId;
            }
          } catch {
          }
        }
      } catch {
      }
      return cachedScClientId || null;
    }
    async function remuxFaststartAudio(inputBuf, mode) {
      const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const tmpIn = path2.join(os.tmpdir(), `nz_sc_in_${uid}`);
      const tmpOut = path2.join(os.tmpdir(), `nz_sc_out_${uid}.${mode}`);
      try {
        fs2.writeFileSync(tmpIn, inputBuf);
        const args = mode === "m4a" ? ["-y", "-i", tmpIn, "-c", "copy", "-movflags", "+faststart", tmpOut] : ["-y", "-i", tmpIn, "-c:a", "copy", tmpOut];
        await new Promise((resolve, reject) => {
          const proc = spawn("ffmpeg", args, { stdio: "ignore" });
          const timer = setTimeout(() => {
            try {
              proc.kill("SIGKILL");
            } catch {
            }
            reject(new Error("ffmpeg timeout"));
          }, 15e3);
          proc.on("error", (e) => {
            clearTimeout(timer);
            reject(e);
          });
          proc.on("exit", (code) => {
            clearTimeout(timer);
            if (code === 0) resolve();
            else reject(new Error(`ffmpeg exited ${code}`));
          });
        });
        const outBuf = fs2.readFileSync(tmpOut);
        if (outBuf.length > 0) {
          return {
            buffer: outBuf,
            contentType: mode === "m4a" ? "audio/mp4" : "audio/mpeg"
          };
        }
      } catch {
      } finally {
        try {
          if (fs2.existsSync(tmpIn)) fs2.unlinkSync(tmpIn);
        } catch {
        }
        try {
          if (fs2.existsSync(tmpOut)) fs2.unlinkSync(tmpOut);
        } catch {
        }
      }
      return {
        buffer: inputBuf,
        contentType: mode === "m4a" ? "audio/mp4" : "audio/mpeg"
      };
    }
    async function resolveSoundCloudAudioBuffer(scId) {
      const cached = scBufferCache.get(scId);
      if (cached && Date.now() - cached.ts < 30 * 6e4) {
        return { buffer: cached.buffer, contentType: cached.contentType };
      }
      const inflight = scInflightMap.get(scId);
      if (inflight) return inflight;
      const job = (async () => {
        let clientId = await getSoundCloudClientId(false);
        if (!clientId) throw new Error("SoundCloud client unavailable");
        let trackRes = await fetch(
          `https://api-v2.soundcloud.com/tracks/${encodeURIComponent(scId)}?client_id=${encodeURIComponent(clientId)}`,
          {
            headers: { "User-Agent": "Mozilla/5.0", Referer: "https://soundcloud.com/" },
            signal: AbortSignal.timeout(7e3)
          }
        );
        if (trackRes.status === 401 || trackRes.status === 403) {
          clientId = await getSoundCloudClientId(true);
          if (!clientId) throw new Error("SoundCloud client refresh failed");
          trackRes = await fetch(
            `https://api-v2.soundcloud.com/tracks/${encodeURIComponent(scId)}?client_id=${encodeURIComponent(clientId)}`,
            {
              headers: { "User-Agent": "Mozilla/5.0", Referer: "https://soundcloud.com/" },
              signal: AbortSignal.timeout(7e3)
            }
          );
        }
        if (!trackRes.ok) throw new Error(`SoundCloud track status ${trackRes.status}`);
        const trackData = await trackRes.json();
        const transcodings = Array.isArray(trackData?.media?.transcodings) ? trackData.media.transcodings : [];
        const progMp3 = transcodings.find(
          (t) => t?.snipped !== true && t?.format?.protocol === "progressive" && String(t?.format?.mime_type || "").includes("mpeg")
        );
        const hlsMp4 = transcodings.find(
          (t) => t?.snipped !== true && t?.format?.protocol === "hls" && String(t?.format?.mime_type || "").includes("mp4")
        );
        const hlsMp3 = transcodings.find(
          (t) => t?.snipped !== true && t?.format?.protocol === "hls" && String(t?.format?.mime_type || "").includes("mpeg") && t?.preset !== "abr_sq"
        );
        const picked = progMp3 || hlsMp4 || hlsMp3 || transcodings[0];
        if (!picked?.url) throw new Error("No playable transcoding found");
        const streamMetaRes = await fetch(
          `${picked.url}?client_id=${encodeURIComponent(clientId)}`,
          {
            headers: { "User-Agent": "Mozilla/5.0", Referer: "https://soundcloud.com/" },
            signal: AbortSignal.timeout(7e3)
          }
        );
        if (!streamMetaRes.ok) throw new Error(`Transcoding resolve ${streamMetaRes.status}`);
        const streamMeta = await streamMetaRes.json();
        if (!streamMeta?.url) throw new Error("Missing stream URL");
        let result;
        if (picked.format?.protocol === "progressive") {
          const audioRes = await fetch(streamMeta.url, {
            headers: { "User-Agent": "Mozilla/5.0" },
            signal: AbortSignal.timeout(25e3)
          });
          if (!audioRes.ok) throw new Error(`Progressive audio ${audioRes.status}`);
          const buf = Buffer.from(await audioRes.arrayBuffer());
          result = {
            buffer: buf,
            contentType: audioRes.headers.get("content-type") || "audio/mpeg"
          };
        } else {
          const m3u8Res = await fetch(streamMeta.url, { signal: AbortSignal.timeout(8e3) });
          if (!m3u8Res.ok) throw new Error(`Playlist status ${m3u8Res.status}`);
          const m3u8Text = await m3u8Res.text();
          const segUrls = [];
          const mapMatch = m3u8Text.match(/#EXT-X-MAP:URI="([^"]+)"/);
          if (mapMatch?.[1]) segUrls.push(mapMatch[1]);
          for (const line of m3u8Text.split("\n")) {
            const trimmed = line.trim();
            if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
              segUrls.push(trimmed);
            }
          }
          if (segUrls.length === 0) throw new Error("Empty audio playlist");
          const segBuffers = new Array(segUrls.length);
          const batchSize = 8;
          for (let i = 0; i < segUrls.length; i += batchSize) {
            const slice = segUrls.slice(i, i + batchSize);
            const fetched = await Promise.all(
              slice.map(async (u) => {
                const r = await fetch(u, { signal: AbortSignal.timeout(12e3) });
                if (!r.ok) throw new Error(`Segment fetch ${r.status}`);
                return Buffer.from(await r.arrayBuffer());
              })
            );
            for (let j = 0; j < fetched.length; j++) {
              segBuffers[i + j] = fetched[j];
            }
          }
          const combined = Buffer.concat(segBuffers);
          const isMp4 = Boolean(mapMatch?.[1]) || String(picked?.format?.mime_type || "").includes("mp4");
          result = await remuxFaststartAudio(combined, isMp4 ? "m4a" : "mp3");
        }
        if (scBufferCache.size >= 16) {
          const oldestKey = scBufferCache.keys().next().value;
          if (oldestKey) scBufferCache.delete(oldestKey);
        }
        scBufferCache.set(scId, { ...result, ts: Date.now() });
        return result;
      })();
      scInflightMap.set(scId, job);
      try {
        return await job;
      } finally {
        scInflightMap.delete(scId);
      }
    }
    function sendBufferedAudioWithRange(req, res, buffer, contentType) {
      const total = buffer.length;
      res.setHeader("Content-Type", contentType);
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Cache-Control", "public, max-age=3600");
      const rangeHeader = typeof req.headers.range === "string" ? req.headers.range.trim() : "";
      if (rangeHeader) {
        const m = rangeHeader.match(/^bytes=(\d+)-(\d*)$/);
        if (m) {
          const start = Number(m[1]);
          const end = m[2] ? Math.min(total - 1, Number(m[2])) : total - 1;
          if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < total) {
            const chunk = buffer.subarray(start, end + 1);
            res.status(206);
            res.setHeader("Content-Range", `bytes ${start}-${end}/${total}`);
            res.setHeader("Content-Length", String(chunk.length));
            return res.end(chunk);
          }
          res.status(416);
          res.setHeader("Content-Range", `bytes */${total}`);
          return res.end();
        }
      }
      res.status(200);
      res.setHeader("Content-Length", String(total));
      return res.end(buffer);
    }
    const CURATED_HITS_QUERIES = [
      "Tulus Hati-Hati di Jalan",
      "Bernadya Satu Bulan",
      "Hindia Evaluasi",
      "Mahalini Sial",
      "Lyodra Pesan Terakhir",
      "Juicy Luicy Lantas",
      "Sal Priadi Gala Bunga Matahari",
      "NIKI High School in Jakarta",
      "Sheila On 7 Dan",
      "Dewa 19 Kangen",
      "Feby Putri Runtuh",
      "Yura Yunita Tutur Batin",
      "Bruno Mars Die With A Smile",
      "Ariana Grande we cant be friends",
      "SZA Kill Bill",
      "The Weeknd Blinding Lights",
      "Coldplay Yellow",
      "Taylor Swift Cruel Summer",
      "Billie Eilish BIRDS OF A FEATHER",
      "Sabrina Carpenter Espresso"
    ];
    let curatedCatalogCache = null;
    let curatedCatalogInflight = null;
    function normalizeSongDedupeKey(artist, title) {
      const norm = (s) => String(s || "").toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
      return `${norm(artist)}::${norm(title)}`;
    }
    function buildOriginalTrackUrl(id, artist, title, durationMs) {
      const q = `${artist} - ${title}`.slice(0, 140);
      return `/api/music/stream/${encodeURIComponent(id)}?q=${encodeURIComponent(q)}&dur=${Math.max(0, Math.round(durationMs))}`;
    }
    async function searchItunesOfficialTracks(term, limit = 16) {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=ID&entity=song&limit=${limit}`;
      const r = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "NongkrongZone/1.0" },
        signal: AbortSignal.timeout(5e3)
      });
      if (!r.ok) return [];
      const data = await r.json().catch(() => ({}));
      const rows = Array.isArray(data?.results) ? data.results : [];
      const out = [];
      for (const item of rows) {
        if (!item?.trackId || !item?.trackName || !item?.artistName) continue;
        const durMs = Math.round(Number(item.trackTimeMillis || 18e4));
        if (durMs < 35e3 || durMs > 9e5) continue;
        const id = `orig_it_${String(item.trackId).replace(/[^0-9]/g, "")}`;
        const title = String(item.trackName).slice(0, 120);
        const artist = String(item.artistName).slice(0, 100);
        const rawArt = typeof item.artworkUrl100 === "string" ? item.artworkUrl100.replace(/100x100bb\./, "600x600bb.").replace("100x100", "600x600") : typeof item.artworkUrl60 === "string" ? item.artworkUrl60.replace("60x60", "600x600") : null;
        out.push({
          id,
          song_title: title,
          song_artist: artist,
          song_url: buildOriginalTrackUrl(id, artist, title, durMs),
          song_cover_url: rawArt,
          duration_ms: durMs,
          is_full: true,
          _popularityScore: Number(item.trackCount || 0) + (item.isStreamable ? 10 : 0)
        });
      }
      return out;
    }
    async function searchDeezerOfficialTracks(term, limit = 14) {
      const url = `https://api.deezer.com/search?q=${encodeURIComponent(term)}&limit=${limit}`;
      const r = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "NongkrongZone/1.0" },
        signal: AbortSignal.timeout(5e3)
      });
      if (!r.ok) return [];
      const data = await r.json().catch(() => ({}));
      const rows = Array.isArray(data?.data) ? data.data : [];
      const out = [];
      for (const item of rows) {
        if (!item?.id || !item?.title || !item?.artist?.name) continue;
        const durSec = Number(item.duration || 180);
        const durMs = Math.round(durSec * 1e3);
        if (durMs < 35e3 || durMs > 9e5) continue;
        const id = `orig_dz_${String(item.id).replace(/[^0-9]/g, "")}`;
        const title = String(item.title).slice(0, 120);
        const artist = String(item.artist.name).slice(0, 100);
        const cover = typeof item?.album?.cover_big === "string" ? item.album.cover_big : typeof item?.album?.cover_medium === "string" ? item.album.cover_medium : null;
        out.push({
          id,
          song_title: title,
          song_artist: artist,
          song_url: buildOriginalTrackUrl(id, artist, title, durMs),
          song_cover_url: cover,
          duration_ms: durMs,
          is_full: true
        });
      }
      return out;
    }
    async function getCuratedSpotifyCatalog() {
      if (curatedCatalogCache && Date.now() - curatedCatalogCache.ts < 60 * 6e4) {
        return curatedCatalogCache.tracks;
      }
      if (curatedCatalogInflight) return curatedCatalogInflight;
      curatedCatalogInflight = (async () => {
        try {
          const settled = await Promise.allSettled(
            CURATED_HITS_QUERIES.map((q) => searchItunesOfficialTracks(q, 2))
          );
          const picked = [];
          const seen = /* @__PURE__ */ new Set();
          for (const res of settled) {
            if (res.status !== "fulfilled" || !Array.isArray(res.value) || res.value.length === 0) {
              continue;
            }
            const top = res.value[0];
            const key = normalizeSongDedupeKey(top.song_artist, top.song_title);
            if (!seen.has(key)) {
              seen.add(key);
              const { _popularityScore: _omitScore, ...clean } = top;
              picked.push(clean);
            }
          }
          if (picked.length > 0) {
            curatedCatalogCache = { ts: Date.now(), tracks: picked };
          }
          return picked;
        } finally {
          curatedCatalogInflight = null;
        }
      })();
      return curatedCatalogInflight;
    }
    function scoreOriginalMatch(candTitle, candUploader, candDurMs, queryStr, targetDurMs) {
      const qLower = queryStr.toLowerCase();
      const tLower = `${candTitle} ${candUploader}`.toLowerCase();
      const tokens = qLower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length >= 2);
      let score = 0;
      for (const tok of tokens) {
        if (candTitle.toLowerCase().includes(tok)) score += 16;
        else if (candUploader.toLowerCase().includes(tok)) score += 12;
      }
      if (targetDurMs > 3e4 && candDurMs > 3e4) {
        const diffSec = Math.abs(candDurMs - targetDurMs) / 1e3;
        if (diffSec <= 8) score += 45;
        else if (diffSec <= 20) score += 28;
        else if (diffSec <= 40) score += 12;
        else if (diffSec > 90) score -= 25;
      }
      const noiseWords = [
        "cover",
        "karaoke",
        "instrumental",
        "minus one",
        "sped up",
        "speed up",
        "slowed",
        "reverb",
        "nightcore",
        "8d",
        "koplo",
        "remix",
        "dj ",
        "lirik",
        "lyrics",
        "teaser",
        "snippet",
        "piano",
        "acoustic",
        "live",
        "violin",
        "guitar",
        "drum"
      ];
      for (const bad of noiseWords) {
        if (tLower.includes(bad) && !qLower.includes(bad)) {
          score -= 85;
        }
      }
      return score;
    }
    async function resolveSoundCloudCandidatesForQuery(searchTerm) {
      let clientId = await getSoundCloudClientId(false);
      if (!clientId) return [];
      let url = `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(searchTerm)}&limit=18&client_id=${encodeURIComponent(clientId)}`;
      let r = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0", Referer: "https://soundcloud.com/" },
        signal: AbortSignal.timeout(5500)
      });
      if (r.status === 401 || r.status === 403) {
        clientId = await getSoundCloudClientId(true);
        if (!clientId) return [];
        url = `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(searchTerm)}&limit=18&client_id=${encodeURIComponent(clientId)}`;
        r = await fetch(url, {
          headers: { "User-Agent": "Mozilla/5.0", Referer: "https://soundcloud.com/" },
          signal: AbortSignal.timeout(5500)
        });
      }
      if (!r.ok) return [];
      const data = await r.json().catch(() => ({}));
      const results = Array.isArray(data?.collection) ? data.collection : [];
      return results.filter((item) => {
        const durMs = Number(item?.duration || 0);
        const fullDurMs = Number(item?.full_duration || durMs);
        const hasPlayable = Array.isArray(item?.media?.transcodings) && item.media.transcodings.some((t) => t?.snipped !== true && t?.url);
        const isSnipped = item?.policy === "SNIP" || fullDurMs > 0 && durMs < fullDurMs * 0.8;
        return Boolean(item?.id) && item?.streamable !== false && !isSnipped && hasPlayable && durMs >= 45e3 && durMs <= 9e5;
      });
    }
    async function resolveAudiusCandidatesForQuery(searchTerm) {
      const url = `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(searchTerm)}&app_name=nongkrongzone`;
      const r = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "NongkrongZone/1.0" },
        signal: AbortSignal.timeout(5500)
      });
      if (!r.ok) return [];
      const data = await r.json().catch(() => ({}));
      const results = Array.isArray(data?.data) ? data.data : [];
      return results.filter((item) => {
        const dur = Number(item?.duration || 0);
        return Boolean(item?.id) && item?.is_streamable === true && dur >= 45 && dur <= 900;
      });
    }
    async function fetchExternalAudioBuffer(audioUrl) {
      const r = await fetch(audioUrl, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(15e3)
      });
      if (!r.ok) throw new Error(`Upstream audio ${r.status}`);
      const buffer = Buffer.from(await r.arrayBuffer());
      return {
        buffer,
        contentType: r.headers.get("content-type") || "audio/mp4"
      };
    }
    app.get("/api/music/stream/:trackId", async (req, res) => {
      const trackId = String(req.params.trackId || "").trim();
      if (!/^[A-Za-z0-9_-]{3,80}$/.test(trackId)) {
        return res.status(400).json({ error: "Invalid track ID" });
      }
      if (trackId.startsWith("sc_")) {
        const scId = trackId.slice(3);
        if (!/^\d{3,20}$/.test(scId)) {
          return res.status(400).json({ error: "Invalid SoundCloud ID" });
        }
        try {
          const { buffer, contentType } = await resolveSoundCloudAudioBuffer(scId);
          return sendBufferedAudioWithRange(req, res, buffer, contentType);
        } catch {
          if (!res.headersSent) return res.status(502).end();
          return res.end();
        }
      }
      if (trackId.startsWith("orig_")) {
        try {
          const cachedOrig = scBufferCache.get(trackId);
          if (cachedOrig && Date.now() - cachedOrig.ts < 30 * 6e4) {
            return sendBufferedAudioWithRange(req, res, cachedOrig.buffer, cachedOrig.contentType);
          }
          let queryText = typeof req.query.q === "string" ? req.query.q.trim() : "";
          let targetDurMs = Number(req.query.dur || 0);
          let fallbackPreviewUrl = null;
          if ((!queryText || trackId.startsWith("orig_it_")) && trackId.startsWith("orig_it_")) {
            const itId = trackId.slice("orig_it_".length);
            if (/^\d{3,20}$/.test(itId)) {
              const lk = await fetch(`https://itunes.apple.com/lookup?id=${itId}`, {
                signal: AbortSignal.timeout(4e3)
              }).catch(() => null);
              if (lk && lk.ok) {
                const lkJson = await lk.json().catch(() => ({}));
                const row = lkJson?.results?.[0];
                if (row) {
                  if (!queryText && row.artistName && row.trackName) {
                    queryText = `${row.artistName} - ${row.trackName}`;
                  }
                  if (!targetDurMs && row.trackTimeMillis) {
                    targetDurMs = Number(row.trackTimeMillis || 0);
                  }
                  if (typeof row.previewUrl === "string") {
                    fallbackPreviewUrl = row.previewUrl;
                  }
                }
              }
            }
          } else if (!queryText && trackId.startsWith("orig_dz_")) {
            const dzId = trackId.slice("orig_dz_".length);
            if (/^\d{3,20}$/.test(dzId)) {
              const lk = await fetch(`https://api.deezer.com/track/${dzId}`, {
                signal: AbortSignal.timeout(4e3)
              }).catch(() => null);
              if (lk && lk.ok) {
                const row = await lk.json().catch(() => ({}));
                if (row?.artist?.name && row?.title) {
                  queryText = `${row.artist.name} - ${row.title}`;
                }
                if (!targetDurMs && row?.duration) {
                  targetDurMs = Number(row.duration) * 1e3;
                }
                if (typeof row?.preview === "string") {
                  fallbackPreviewUrl = row.preview;
                }
              }
            }
          }
          if (queryText) {
            const [scRes, audRes] = await Promise.allSettled([
              resolveSoundCloudCandidatesForQuery(queryText),
              resolveAudiusCandidatesForQuery(queryText)
            ]);
            const scList = scRes.status === "fulfilled" ? scRes.value : [];
            const audList = audRes.status === "fulfilled" ? audRes.value : [];
            const rankedSc = scList.map((item) => ({
              kind: "sc",
              id: String(item.id),
              score: scoreOriginalMatch(
                String(item.title || ""),
                String(item?.user?.username || ""),
                Number(item.duration || 0),
                queryText,
                targetDurMs
              )
            })).filter((x) => x.score >= -10).sort((a, b) => b.score - a.score);
            const rankedAud = audList.map((item) => ({
              kind: "audius",
              id: String(item.id),
              score: scoreOriginalMatch(
                String(item.title || ""),
                String(item?.user?.name || item?.user?.handle || ""),
                Number(item.duration || 0) * 1e3,
                queryText,
                targetDurMs
              )
            })).filter((x) => x.score >= -10).sort((a, b) => b.score - a.score);
            const candidates = [...rankedSc.slice(0, 2), ...rankedAud.slice(0, 1)].sort(
              (a, b) => b.score - a.score
            );
            for (const cand of candidates) {
              if (cand.kind === "sc") {
                try {
                  const audioRes = await resolveSoundCloudAudioBuffer(cand.id);
                  if (scBufferCache.size >= 24) {
                    const oldest = scBufferCache.keys().next().value;
                    if (oldest) scBufferCache.delete(oldest);
                  }
                  scBufferCache.set(trackId, { ...audioRes, ts: Date.now() });
                  return sendBufferedAudioWithRange(req, res, audioRes.buffer, audioRes.contentType);
                } catch {
                }
              } else if (cand.kind === "audius") {
                const audStreamUrl = `https://api.audius.co/v1/tracks/${encodeURIComponent(cand.id)}/stream?app_name=nongkrongzone`;
                const headers = {
                  Accept: "audio/*,*/*",
                  "User-Agent": "NongkrongZone/1.0"
                };
                if (typeof req.headers.range === "string" && req.headers.range.trim()) {
                  headers.Range = req.headers.range.trim();
                }
                const upstream = await fetch(audStreamUrl, {
                  headers,
                  signal: AbortSignal.timeout(15e3)
                }).catch(() => null);
                if (upstream && (upstream.ok || upstream.status === 206) && upstream.body) {
                  const ct = upstream.headers.get("content-type") || "audio/mpeg";
                  const cl = upstream.headers.get("content-length");
                  const cr = upstream.headers.get("content-range");
                  res.status(upstream.status === 206 ? 206 : 200);
                  res.setHeader("Content-Type", ct);
                  res.setHeader("Accept-Ranges", upstream.headers.get("accept-ranges") || "bytes");
                  res.setHeader("Cache-Control", "public, max-age=3600");
                  if (cl) res.setHeader("Content-Length", cl);
                  if (cr) res.setHeader("Content-Range", cr);
                  const nodeStream = Readable.fromWeb(upstream.body);
                  req.on("close", () => nodeStream.destroy());
                  nodeStream.on("error", () => {
                    if (!res.headersSent) res.status(502);
                    res.end();
                  });
                  return nodeStream.pipe(res);
                }
              }
            }
          }
          if (fallbackPreviewUrl) {
            const pv = await fetchExternalAudioBuffer(fallbackPreviewUrl);
            scBufferCache.set(trackId, { ...pv, ts: Date.now() });
            return sendBufferedAudioWithRange(req, res, pv.buffer, pv.contentType);
          }
          return res.status(404).end();
        } catch {
          if (!res.headersSent) return res.status(502).end();
          return res.end();
        }
      }
      try {
        const headers = {
          Accept: "audio/*,*/*",
          "User-Agent": "NongkrongZone/1.0"
        };
        if (typeof req.headers.range === "string" && req.headers.range.trim()) {
          headers.Range = req.headers.range.trim();
        }
        const upstream = await fetch(
          `https://api.audius.co/v1/tracks/${encodeURIComponent(trackId)}/stream?app_name=nongkrongzone`,
          {
            headers,
            signal: AbortSignal.timeout(15e3)
          }
        );
        if (!upstream.ok && upstream.status !== 206) {
          return res.status(upstream.status || 502).end();
        }
        const contentType = upstream.headers.get("content-type") || "audio/mpeg";
        const contentLength = upstream.headers.get("content-length");
        const contentRange = upstream.headers.get("content-range");
        const acceptRanges = upstream.headers.get("accept-ranges") || "bytes";
        res.status(upstream.status === 206 ? 206 : 200);
        res.setHeader("Content-Type", contentType);
        res.setHeader("Accept-Ranges", acceptRanges);
        res.setHeader("Cache-Control", "public, max-age=3600");
        if (contentLength) res.setHeader("Content-Length", contentLength);
        if (contentRange) res.setHeader("Content-Range", contentRange);
        if (!upstream.body) {
          return res.end();
        }
        const nodeStream = Readable.fromWeb(upstream.body);
        req.on("close", () => {
          nodeStream.destroy();
        });
        nodeStream.on("error", () => {
          if (!res.headersSent) res.status(502);
          res.end();
        });
        return nodeStream.pipe(res);
      } catch {
        if (!res.headersSent) return res.status(502).end();
        return res.end();
      }
    });
    app.get("/api/music/search", async (req, res) => {
      try {
        const rawQ = typeof req.query.q === "string" ? req.query.q.trim() : "";
        if (!rawQ) {
          const curated = await getCuratedSpotifyCatalog();
          return res.json({ tracks: curated });
        }
        const [itSettled, dzSettled] = await Promise.allSettled([
          searchItunesOfficialTracks(rawQ, 18),
          searchDeezerOfficialTracks(rawQ, 14)
        ]);
        const itTracks = itSettled.status === "fulfilled" ? itSettled.value : [];
        const dzTracks = dzSettled.status === "fulfilled" ? dzSettled.value : [];
        const seenKeys = /* @__PURE__ */ new Set();
        const officialTracks = [];
        for (const t of [...itTracks, ...dzTracks]) {
          const key = normalizeSongDedupeKey(t.song_artist, t.song_title);
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);
          const { _popularityScore: _omitScore, ...clean } = t;
          officialTracks.push(clean);
        }
        if (officialTracks.length > 0) {
          return res.json({ tracks: officialTracks.slice(0, 28) });
        }
        const [scSettled, audiusSettled] = await Promise.allSettled([
          resolveSoundCloudCandidatesForQuery(rawQ),
          resolveAudiusCandidatesForQuery(rawQ)
        ]);
        const scItems = scSettled.status === "fulfilled" ? scSettled.value : [];
        const audiusItems = audiusSettled.status === "fulfilled" ? audiusSettled.value : [];
        const scTracks = scItems.slice(0, 14).map((item) => {
          const rawArt = typeof item?.artwork_url === "string" ? item.artwork_url.replace("-large.", "-t500x500.") : typeof item?.user?.avatar_url === "string" ? item.user.avatar_url.replace("-large.", "-t300x300.") : null;
          return {
            id: `sc_${String(item.id)}`,
            song_title: String(item.title || "Unknown Track").slice(0, 120),
            song_artist: String(item?.user?.username || "Artist").slice(0, 100),
            song_url: `/api/music/stream/sc_${encodeURIComponent(String(item.id))}`,
            song_cover_url: rawArt,
            duration_ms: Math.round(Number(item.duration || 18e4)),
            is_full: true
          };
        });
        const audiusTracks = audiusItems.slice(0, 10).map((item) => ({
          id: `audius_${String(item.id)}`,
          song_title: String(item.title || "Unknown Track").slice(0, 120),
          song_artist: String(item?.user?.name || item?.user?.handle || "Artist").slice(0, 100),
          song_url: `/api/music/stream/${encodeURIComponent(String(item.id))}`,
          song_cover_url: typeof item?.artwork?.["480x480"] === "string" ? item.artwork["480x480"] : typeof item?.artwork?.["150x150"] === "string" ? item.artwork["150x150"] : null,
          duration_ms: Math.round(Number(item.duration || 180) * 1e3),
          is_full: true
        }));
        return res.json({ tracks: [...scTracks, ...audiusTracks] });
      } catch (err) {
        return res.status(200).json({ tracks: [], error: err?.message || "Gagal mencari lagu" });
      }
    });
    app.get("/api/owner/catalog", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat mengelola katalog" });
        }
        const [rawBordersRes, catalogStates] = await Promise.all([
          getRawBorders(sb),
          fetchCatalogStateMap(sb)
        ]);
        const bannedNames = /* @__PURE__ */ new Set(["RAJIN CHECK-IN", "MISI SELESAI"]);
        const allBorders = (rawBordersRes.data || []).filter((b) => {
          const upperName = String(b.name || "").trim().toUpperCase();
          if (bannedNames.has(upperName) || upperName.includes("NOBAR")) return false;
          return true;
        });
        const activeBorders = [];
        const archivedBorders = [];
        for (const b of allBorders) {
          const st = catalogStates.get(`border:${String(b.id).trim()}`);
          if (st === "deleted") continue;
          if (st === "archived") {
            archivedBorders.push({ ...b, catalog_status: "archived" });
          } else {
            activeBorders.push({ ...b, catalog_status: "active" });
          }
        }
        const activeGifts = [];
        const archivedGifts = [];
        for (const g of SERVER_GIFT_CATALOG) {
          const st = catalogStates.get(`gift:${g.id}`);
          if (st === "deleted") continue;
          if (st === "archived") {
            archivedGifts.push({ ...g, catalog_status: "archived" });
          } else {
            activeGifts.push({ ...g, catalog_status: "active" });
          }
        }
        return res.json({
          activeBorders,
          archivedBorders,
          activeGifts,
          archivedGifts
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal memuat katalog Owner" });
      }
    });
    app.post("/api/owner/catalog/:kind/:id/archive", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat mengarsipkan item" });
        }
        const kind = req.params.kind === "gift" ? "gift" : req.params.kind === "border" ? "border" : null;
        const itemId = String(req.params.id || "").trim();
        if (!kind || !itemId) return res.status(400).json({ error: "Parameter katalog tidak valid" });
        await setCatalogItemState(sb, me.id, kind, itemId, "archived");
        broadcastToAll("catalog:updated", { kind, id: itemId, action: "archived" });
        return res.json({ ok: true, kind, id: itemId, state: "archived" });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal mengarsipkan item" });
      }
    });
    app.post("/api/owner/catalog/:kind/:id/restore", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat memunculkan kembali item" });
        }
        const kind = req.params.kind === "gift" ? "gift" : req.params.kind === "border" ? "border" : null;
        const itemId = String(req.params.id || "").trim();
        if (!kind || !itemId) return res.status(400).json({ error: "Parameter katalog tidak valid" });
        const states = await fetchCatalogStateMap(sb);
        if (states.get(`${kind}:${itemId}`) === "deleted") {
          return res.status(400).json({ error: "Item ini sudah dihapus permanen dan tidak ada di arsip" });
        }
        await clearCatalogItemState(sb, kind, itemId);
        broadcastToAll("catalog:updated", { kind, id: itemId, action: "restored" });
        return res.json({ ok: true, kind, id: itemId, state: "active" });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal memunculkan item dari arsip" });
      }
    });
    app.delete("/api/owner/catalog/:kind/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat menghapus permanen item" });
        }
        const kind = req.params.kind === "gift" ? "gift" : req.params.kind === "border" ? "border" : null;
        const itemId = String(req.params.id || "").trim();
        if (!kind || !itemId) return res.status(400).json({ error: "Parameter katalog tidak valid" });
        await setCatalogItemState(sb, me.id, kind, itemId, "deleted");
        if (kind === "border") {
          await Promise.allSettled([
            sb.from("players").update({ border_id: null }).eq("border_id", itemId),
            sb.from("player_borders").delete().eq("border_id", itemId),
            sb.from("notifications").delete().eq("type", "border_owned").eq("title", itemId),
            sb.from("borders").delete().eq("id", itemId)
          ]);
          invalidatePlayerAuthCache();
          invalidateFeedCache();
          invalidateStoriesCache();
        } else {
          await Promise.allSettled([
            sb.from("notifications").delete().eq("type", "gift_received").eq("title", itemId),
            sb.from("notifications").delete().eq("type", "gift_bag").eq("title", itemId)
          ]);
        }
        broadcastToAll("catalog:updated", { kind, id: itemId, action: "deleted" });
        return res.json({ ok: true, kind, id: itemId, state: "deleted" });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal menghapus item secara permanen" });
      }
    });
    app.get("/api/stickers", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await resolveViewerOrGuest(sb, req);
        const [globalStickers, myStickers, savedStickers] = await Promise.all([
          fetchGlobalStickers(sb),
          me?.id ? fetchUserStickers(sb, me.id) : Promise.resolve([]),
          me?.id ? fetchSavedStickers(sb, me.id) : Promise.resolve([])
        ]);
        const globalCategories = Array.from(
          new Set(globalStickers.map((s) => s.category || "Stiker Bawaan").filter(Boolean))
        );
        return res.json({ globalStickers, myStickers, savedStickers, globalCategories });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal memuat daftar stiker" });
      }
    });
    app.post("/api/stickers", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isValidRealTelegramPlayerRow(me)) {
          return res.status(401).json({
            code: "TELEGRAM_AUTH_REQUIRED",
            error: "Buka aplikasi langsung lewat Bot Telegram untuk membuat stiker."
          });
        }
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const imageUrl = sanitizeUrl(req.body?.image_url);
        if (!imageUrl) {
          return res.status(400).json({ error: "Gambar stiker tidak valid" });
        }
        const name = typeof req.body?.name === "string" && req.body.name.trim() ? req.body.name.trim().slice(0, 48) : "Stiker Saya";
        const emoji = typeof req.body?.emoji === "string" && req.body.emoji.trim() ? req.body.emoji.trim().slice(0, 16) : "\u2728";
        const stickerId = `stk_${crypto2.randomUUID()}`;
        const record = {
          id: stickerId,
          name,
          image_url: imageUrl,
          emoji,
          category: "Stiker Buatan Kamu",
          scope: "personal",
          created_by: me.id,
          created_by_username: me.username,
          created_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        const { error } = await sb.from("notifications").insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: "sticker_user",
          title: stickerId,
          message: JSON.stringify(record),
          post_id: null,
          is_read: true
        });
        if (error) throw error;
        const saveKey = `${me.id}:${compactHash(imageUrl)}`;
        await sb.from("notifications").delete().eq("type", "sticker_saved").eq("title", saveKey);
        await sb.from("notifications").insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: "sticker_saved",
          title: saveKey,
          message: JSON.stringify(record),
          post_id: null,
          is_read: true
        }).then(
          () => null,
          () => null
        );
        return res.status(201).json({ sticker: record });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal membuat stiker" });
      }
    });
    app.post("/api/stickers/save", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isValidRealTelegramPlayerRow(me)) {
          return res.status(401).json({
            code: "TELEGRAM_AUTH_REQUIRED",
            error: "Buka aplikasi langsung lewat Bot Telegram untuk menyimpan stiker."
          });
        }
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const imageUrl = sanitizeUrl(req.body?.image_url);
        if (!imageUrl) {
          return res.status(400).json({ error: "URL stiker tidak valid" });
        }
        const stickerId = typeof req.body?.sticker_id === "string" && req.body.sticker_id.trim() ? req.body.sticker_id.trim().slice(0, 80) : `saved_${compactHash(imageUrl)}`;
        const name = typeof req.body?.name === "string" && req.body.name.trim() ? req.body.name.trim().slice(0, 48) : "Stiker Tersimpan";
        const emoji = typeof req.body?.emoji === "string" && req.body.emoji.trim() ? req.body.emoji.trim().slice(0, 16) : "\u2728";
        const scope = req.body?.scope === "global" ? "global" : "personal";
        const category = typeof req.body?.category === "string" && req.body.category.trim() ? req.body.category.trim().slice(0, 36) : scope === "global" ? "Stiker Bawaan" : "Stiker Buatan Kamu";
        const createdByUsername = typeof req.body?.created_by_username === "string" && req.body.created_by_username.trim() ? req.body.created_by_username.trim().slice(0, 48) : null;
        const saveKey = `${me.id}:${compactHash(imageUrl)}`;
        const record = {
          id: stickerId,
          name,
          image_url: imageUrl,
          emoji,
          category,
          scope,
          created_by: me.id,
          created_by_username: createdByUsername,
          created_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        await sb.from("notifications").delete().eq("type", "sticker_saved").eq("title", saveKey);
        const { error } = await sb.from("notifications").insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: "sticker_saved",
          title: saveKey,
          message: JSON.stringify(record),
          post_id: null,
          is_read: true
        });
        if (error) throw error;
        return res.json({ ok: true, sticker: record });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal menyimpan stiker" });
      }
    });
    app.delete("/api/stickers/save", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const rawUrl = typeof req.query.image_url === "string" ? req.query.image_url : typeof req.body?.image_url === "string" ? req.body.image_url : "";
        const imageUrl = sanitizeUrl(rawUrl);
        if (!imageUrl) {
          return res.status(400).json({ error: "URL stiker tidak valid" });
        }
        const saveKey = `${me.id}:${compactHash(imageUrl)}`;
        await sb.from("notifications").delete().eq("type", "sticker_saved").eq("from_player_id", me.id).eq("title", saveKey);
        return res.json({ ok: true });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal menghapus stiker tersimpan" });
      }
    });
    app.delete("/api/stickers/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const stickerId = String(req.params.id || "").trim();
        if (!stickerId) return res.status(400).json({ error: "ID stiker tidak valid" });
        const { data: row } = await sb.from("notifications").select("id, from_player_id, message").eq("type", "sticker_user").eq("title", stickerId).maybeSingle();
        if (!row) {
          return res.status(404).json({ error: "Stiker tidak ditemukan" });
        }
        if (row.from_player_id !== me.id && !isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Tidak bisa menghapus stiker pengguna lain" });
        }
        const parsed = parseStickerRow(row, "personal");
        await sb.from("notifications").delete().eq("id", row.id);
        if (parsed?.image_url) {
          const saveKey = `${me.id}:${compactHash(parsed.image_url)}`;
          await sb.from("notifications").delete().eq("type", "sticker_saved").eq("from_player_id", me.id).eq("title", saveKey);
        }
        return res.json({ ok: true });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal menghapus stiker" });
      }
    });
    app.post("/api/owner/stickers", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner Faiz yang dapat menambah stiker bawaan" });
        }
        const imageUrl = sanitizeUrl(req.body?.image_url);
        if (!imageUrl) {
          return res.status(400).json({ error: "Gambar stiker tidak valid" });
        }
        const name = typeof req.body?.name === "string" && req.body.name.trim() ? req.body.name.trim().slice(0, 48) : "Stiker Mini App";
        const emoji = typeof req.body?.emoji === "string" && req.body.emoji.trim() ? req.body.emoji.trim().slice(0, 16) : "\u2728";
        const category = typeof req.body?.category === "string" && req.body.category.trim() ? req.body.category.trim().slice(0, 36) : "Stiker Bawaan";
        const stickerId = `gstick_${crypto2.randomUUID()}`;
        const record = {
          id: stickerId,
          name,
          image_url: imageUrl,
          emoji,
          category,
          scope: "global",
          created_by: me.id,
          created_by_username: me.username,
          created_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        const { error } = await sb.from("notifications").insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: "sticker_global",
          title: stickerId,
          message: JSON.stringify(record),
          post_id: null,
          is_read: true
        });
        if (error) throw error;
        invalidateGlobalStickersCache();
        broadcastToAll("stickers:updated", { action: "global_added", sticker: record });
        return res.status(201).json({ sticker: record });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal menambah stiker bawaan" });
      }
    });
    app.patch("/api/owner/stickers/category", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner Faiz yang dapat mengubah kategori stiker" });
        }
        const oldCat = typeof req.body?.old_category === "string" ? req.body.old_category.trim() : "";
        const newCat = typeof req.body?.new_category === "string" ? req.body.new_category.trim().slice(0, 36) : "";
        if (!oldCat || !newCat) {
          return res.status(400).json({ error: "Nama kategori lama dan baru wajib diisi" });
        }
        if (oldCat === newCat) {
          return res.json({ ok: true, updated_count: 0 });
        }
        const { data: rows, error } = await sb.from("notifications").select("id, title, message, from_player_id, created_at").eq("type", "sticker_global").limit(400);
        if (error) throw error;
        let updatedCount = 0;
        for (const r of rows || []) {
          const parsed = parseStickerRow(r, "global");
          if (!parsed) continue;
          if (parsed.category.toLowerCase() === oldCat.toLowerCase()) {
            const updatedRecord = { ...parsed, category: newCat };
            await sb.from("notifications").update({ message: JSON.stringify(updatedRecord) }).eq("id", r.id);
            updatedCount += 1;
          }
        }
        invalidateGlobalStickersCache();
        broadcastToAll("stickers:updated", {
          action: "category_renamed",
          old_category: oldCat,
          new_category: newCat
        });
        return res.json({ ok: true, updated_count: updatedCount });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal mengubah nama kategori stiker" });
      }
    });
    app.delete("/api/owner/stickers/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner Faiz yang dapat menghapus stiker bawaan" });
        }
        const stickerId = String(req.params.id || "").trim();
        if (!stickerId) return res.status(400).json({ error: "ID stiker tidak valid" });
        await sb.from("notifications").delete().eq("type", "sticker_global").eq("title", stickerId);
        invalidateGlobalStickersCache();
        broadcastToAll("stickers:updated", { action: "global_deleted", id: stickerId });
        return res.json({ ok: true });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal menghapus stiker bawaan" });
      }
    });
    app.get("/api/players", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await cleanupLegacyDuplicateOwnerAccount(sb);
        const me = await resolveViewerOrGuest(sb, req);
        await ensurePresenceCaches(sb);
        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
        let query = sb.from("players").select("*").eq("is_banned", false).order("is_owner", { ascending: false }).order("created_at", { ascending: false }).limit(q ? 50 : 150);
        if (q) {
          const safeQ = q.replace(/[%_,()]/g, "");
          if (safeQ) {
            query = query.or(`username.ilike.%${safeQ}%,name.ilike.%${safeQ}%`);
          }
        }
        const [{ data: rows, error }, followsRes, followersOfMeRes, blocks] = await Promise.all([
          query,
          me?.id ? sb.from("follows").select("following_id").eq("follower_id", me.id) : Promise.resolve({ data: [] }),
          me?.id ? sb.from("follows").select("follower_id").eq("following_id", me.id) : Promise.resolve({ data: [] }),
          me?.id ? getBlockedSet(sb, me.id) : Promise.resolve({
            blockedByMe: /* @__PURE__ */ new Set(),
            blockedMe: /* @__PURE__ */ new Set(),
            anyBlocked: /* @__PURE__ */ new Set()
          })
        ]);
        if (error) throw error;
        const followingSet = new Set((followsRes.data || []).map((f) => f.following_id));
        const followersOfMeSet = new Set((followersOfMeRes.data || []).map((f) => f.follower_id));
        const players = (rows || []).filter((p) => isValidRealTelegramPlayerRow(p) && !blocks.blockedMe.has(p.id)).map(
          (p) => compactPlayerForClient(
            attachPresenceToPlayer(
              {
                ...normalizePlayer(p),
                is_following: followingSet.has(p.id),
                follows_me: followersOfMeSet.has(p.id),
                is_blocked_by_me: blocks.blockedByMe.has(p.id),
                has_blocked_me: false
              },
              me
            )
          )
        );
        return res.json({ players });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat pengguna" });
      }
    });
    app.get("/api/players/me/blocked", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const { data: blockRows } = await sb.from("blocks").select("blocked_id").eq("blocker_id", me.id);
        const ids = (blockRows || []).map((b) => b.blocked_id);
        if (ids.length === 0) return res.json({ players: [] });
        const { data: players } = await sb.from("players").select("*").in("id", ids);
        return res.json({ players: (players || []).map((p) => normalizePlayer(p)) });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat daftar blokir" });
      }
    });
    let cachedUsernamesList = null;
    app.get("/api/players/usernames", async (_req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const now = Date.now();
        if (cachedUsernamesList && now - cachedUsernamesList.ts < 15e3) {
          return res.json({ usernames: cachedUsernamesList.usernames });
        }
        const { data: rows, error } = await sb.from("players").select("id, telegram_id, name, username, is_owner, is_banned").eq("is_banned", false).order("created_at", { ascending: false }).limit(2e3);
        if (error) throw error;
        const seen = /* @__PURE__ */ new Set();
        const usernames = [];
        for (const p of rows || []) {
          if (!isValidRealTelegramPlayerRow(p)) continue;
          const uname = String(p.username || "").trim();
          if (!uname || uname === "-") continue;
          const lower = uname.toLowerCase();
          if (!seen.has(lower)) {
            seen.add(lower);
            usernames.push(uname);
          }
        }
        cachedUsernamesList = { ts: now, usernames };
        return res.json({ usernames });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat daftar username" });
      }
    });
    app.get("/api/players/:identifier", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await cleanupLegacyDuplicateOwnerAccount(sb);
        const me = await resolveViewerOrGuest(sb, req);
        await ensurePresenceCaches(sb);
        const identifier = req.params.identifier;
        const query = isUuid(identifier) ? sb.from("players").select("*").eq("id", identifier).maybeSingle() : sb.from("players").select("*").ilike("username", identifier).maybeSingle();
        const { data: target, error } = await query;
        if (error) throw error;
        if (!target || !isValidRealTelegramPlayerRow(target)) {
          return res.status(404).json({ error: "Pengguna tidak ditemukan" });
        }
        const enriched = await enrichPlayerStats(sb, target, me?.id || null);
        return res.json({
          player: compactPlayerForClient(attachPresenceToPlayer(enriched, me))
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat profil" });
      }
    });
    app.get("/api/players/:id/followers", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetId = req.params.id;
        if (!isUuid(targetId)) return res.status(400).json({ error: "ID tidak valid" });
        const blocks = await getBlockedSet(sb, me.id);
        if (targetId !== me.id && blocks.anyBlocked.has(targetId)) {
          return res.json({ players: [] });
        }
        const { data: rows } = await sb.from("follows").select("follower_id").eq("following_id", targetId);
        const ids = (rows || []).map((r) => r.follower_id).filter((id) => !blocks.blockedMe.has(id));
        if (ids.length === 0) return res.json({ players: [] });
        const [{ data: players }, { data: myFollows }, { data: followsMeRows }] = await Promise.all([
          sb.from("players").select("*").in("id", ids),
          sb.from("follows").select("following_id").eq("follower_id", me.id),
          sb.from("follows").select("follower_id").eq("following_id", me.id)
        ]);
        const followSet = new Set((myFollows || []).map((f) => f.following_id));
        const followsMeSet = new Set((followsMeRows || []).map((f) => f.follower_id));
        return res.json({
          players: (players || []).map((p) => ({
            ...normalizePlayer(p),
            is_following: followSet.has(p.id),
            follows_me: followsMeSet.has(p.id)
          }))
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat pengikut" });
      }
    });
    app.get("/api/players/:id/following", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetId = req.params.id;
        if (!isUuid(targetId)) return res.status(400).json({ error: "ID tidak valid" });
        const blocks = await getBlockedSet(sb, me.id);
        if (targetId !== me.id && blocks.anyBlocked.has(targetId)) {
          return res.json({ players: [] });
        }
        const { data: rows } = await sb.from("follows").select("following_id").eq("follower_id", targetId);
        const ids = (rows || []).map((r) => r.following_id).filter((id) => !blocks.blockedMe.has(id));
        if (ids.length === 0) return res.json({ players: [] });
        const [{ data: players }, { data: myFollows }, { data: followsMeRows }] = await Promise.all([
          sb.from("players").select("*").in("id", ids),
          sb.from("follows").select("following_id").eq("follower_id", me.id),
          sb.from("follows").select("follower_id").eq("following_id", me.id)
        ]);
        const followSet = new Set((myFollows || []).map((f) => f.following_id));
        const followsMeSet = new Set((followsMeRows || []).map((f) => f.follower_id));
        return res.json({
          players: (players || []).map((p) => ({
            ...normalizePlayer(p),
            is_following: followSet.has(p.id),
            follows_me: followsMeSet.has(p.id)
          }))
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat mengikuti" });
      }
    });
    app.post("/api/follows", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetId = req.body?.target_player_id;
        if (!isUuid(targetId) || targetId === me.id) {
          return res.status(400).json({ error: "Target tidak valid" });
        }
        const blocks = await getBlockedSet(sb, me.id);
        if (blocks.anyBlocked.has(targetId)) {
          return res.status(403).json({ error: "Tidak bisa mengikuti pengguna yang diblokir" });
        }
        const { error } = await sb.from("follows").upsert({ follower_id: me.id, following_id: targetId }, { onConflict: "follower_id,following_id" });
        if (error) throw error;
        const { data: notif } = await sb.from("notifications").insert({
          to_player_id: targetId,
          from_player_id: me.id,
          type: "follow",
          title: `@${me.username} mulai mengikuti kamu`,
          is_read: false
        }).select("*").single();
        if (notif) {
          broadcastToPlayer(targetId, "notification:new", { ...notif, from_player: me });
        }
        const isWebSession = me?._authMode === "web" || me?.auth_source === "web" && !me?.telegram_id;
        const cacheKey = `${me.id}:${isWebSession ? "web" : "tg"}`;
        gateStatusCache.delete(`${me.id}:web`);
        gateStatusCache.delete(`${me.id}:tg`);
        const ownerState = await resolveOwnerAndFollowStatus(sb, me);
        if (ownerState.followsOwner && ownerState.joinedChannel) {
          gateStatusCache.set(cacheKey, { ts: Date.now(), ok: true });
        }
        broadcastToAll("player:updated", { id: targetId });
        return res.json({
          ok: true,
          follows_owner: ownerState.followsOwner,
          joined_channel: ownerState.joinedChannel
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal follow", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.delete("/api/follows/:targetId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetId = req.params.targetId;
        if (!isUuid(targetId)) return res.status(400).json({ error: "Target tidak valid" });
        const { error } = await sb.from("follows").delete().eq("follower_id", me.id).eq("following_id", targetId);
        if (error) throw error;
        gateStatusCache.delete(`${me.id}:web`);
        gateStatusCache.delete(`${me.id}:tg`);
        const ownerState = await resolveOwnerAndFollowStatus(sb, me);
        broadcastToAll("player:updated", { id: targetId });
        return res.json({
          ok: true,
          follows_owner: ownerState.followsOwner,
          joined_channel: ownerState.joinedChannel
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal unfollow", ...err?.code ? { code: err.code } : {} });
      }
    });
    const handleVerifyChannelJoin = async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const isWebSession = me?._authMode === "web" || me?.auth_source === "web" && !me?.telegram_id;
        const cacheKey = `${me.id}:${isWebSession ? "web" : "tg"}`;
        gateStatusCache.delete(`${me.id}:web`);
        gateStatusCache.delete(`${me.id}:tg`);
        const ownerState = await resolveOwnerAndFollowStatus(sb, me, { forceChannelRefresh: true });
        if (ownerState.followsOwner && ownerState.joinedChannel) {
          gateStatusCache.set(cacheKey, { ts: Date.now(), ok: true });
        }
        return res.json({
          ok: true,
          joined_channel: ownerState.joinedChannel,
          follows_owner: ownerState.followsOwner,
          status: ownerState.channelCheckStatus,
          reason: ownerState.channelCheckReason,
          error: ownerState.channelCheckError,
          channel_url: ownerState.channelUrl,
          channel_username: ownerState.channelUsername
        });
      } catch (err) {
        return res.status(err?.status || 500).json({
          error: err?.message || "Gagal memverifikasi status join channel",
          ...err?.code ? { code: err.code } : {}
        });
      }
    };
    app.post("/api/channel/verify", handleVerifyChannelJoin);
    app.get("/api/channel/verify", handleVerifyChannelJoin);
    app.get("/api/gate/status", async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const isWebSession = me?._authMode === "web" || me?.auth_source === "web" && !me?.telegram_id;
        const cacheKey = `${me.id}:${isWebSession ? "web" : "tg"}`;
        const fresh = req.query.fresh === "1";
        if (fresh) {
          gateStatusCache.delete(`${me.id}:web`);
          gateStatusCache.delete(`${me.id}:tg`);
        }
        const ownerState = await resolveOwnerAndFollowStatus(sb, me, {
          forceChannelRefresh: fresh
        });
        if (ownerState.followsOwner && ownerState.joinedChannel) {
          gateStatusCache.set(cacheKey, { ts: Date.now(), ok: true });
        } else {
          gateStatusCache.delete(cacheKey);
        }
        return res.json({
          ok: Boolean(ownerState.followsOwner && ownerState.joinedChannel),
          follows_owner: ownerState.followsOwner,
          joined_channel: ownerState.joinedChannel,
          ownerPlayer: ownerState.ownerPlayer ? compactPlayerForClient(ownerState.ownerPlayer) : null,
          channel_check_error: ownerState.channelCheckError,
          channel_check_reason: ownerState.channelCheckReason
        });
      } catch (err) {
        return res.status(err?.status || 500).json({
          error: err?.message || "Gagal mengecek status syarat masuk",
          ...err?.code ? { code: err.code } : {}
        });
      }
    });
    app.post("/api/blocks", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetId = req.body?.target_player_id;
        if (!isUuid(targetId) || targetId === me.id) {
          return res.status(400).json({ error: "Target tidak valid" });
        }
        const { error } = await sb.from("blocks").upsert({ blocker_id: me.id, blocked_id: targetId }, { onConflict: "blocker_id,blocked_id" });
        if (error) throw error;
        await Promise.all([
          sb.from("follows").delete().eq("follower_id", me.id).eq("following_id", targetId),
          sb.from("follows").delete().eq("follower_id", targetId).eq("following_id", me.id)
        ]);
        gateStatusCache.delete(me.id);
        gateStatusCache.delete(targetId);
        invalidateBlockedCache(me.id, targetId);
        const ownerState = await resolveOwnerAndFollowStatus(sb, me);
        broadcastToPlayer(targetId, "player:updated", { id: me.id });
        broadcastToPlayer(me.id, "player:updated", { id: targetId });
        return res.json({
          ok: true,
          follows_owner: ownerState.followsOwner,
          joined_channel: ownerState.joinedChannel
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal memblokir", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.delete("/api/blocks/:targetId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetId = req.params.targetId;
        if (!isUuid(targetId)) return res.status(400).json({ error: "Target tidak valid" });
        const { error } = await sb.from("blocks").delete().eq("blocker_id", me.id).eq("blocked_id", targetId);
        if (error) throw error;
        invalidateBlockedCache(me.id, targetId);
        broadcastToPlayer(targetId, "player:updated", { id: me.id });
        broadcastToPlayer(me.id, "player:updated", { id: targetId });
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal membuka blokir" });
      }
    });
    async function getPostViewsMergedByPost(sb, postIds, caps, postCreatedAtMap) {
      const result = /* @__PURE__ */ new Map();
      for (const id of postIds) {
        result.set(id, {});
      }
      if (postIds.length === 0) return result;
      const postViewsTablePromise = caps.hasPostViewsTable ? sb.from("post_views").select("post_id, player_id, created_at").in("post_id", postIds) : Promise.resolve({ data: [] });
      const notifViewsPromise = sb.from("notifications").select("post_id, from_player_id, type, created_at").in("post_id", postIds);
      const likesPromise = caps.likesPlayerId ? sb.from("post_likes").select("post_id, player_id").in("post_id", postIds) : Promise.resolve({ data: [] });
      const commentsPromise = caps.commentsPlayerId ? sb.from("post_comments").select("post_id, player_id, created_at").in("post_id", postIds) : Promise.resolve({ data: [] });
      const repostsPromise = caps.postsOriginalPostId && caps.postsPlayerId ? sb.from("posts").select("original_post_id, player_id, created_at").in("original_post_id", postIds) : Promise.resolve({ data: [] });
      const [postViewsRes, notifRes, likesRes, commentsRes, repostsRes] = await Promise.all([
        postViewsTablePromise,
        notifViewsPromise,
        likesPromise,
        commentsPromise,
        repostsPromise
      ]);
      const addViewer = (postId, playerId, ts) => {
        if (!postId || !playerId) return;
        const m = result.get(postId);
        if (!m) return;
        if (!m[playerId]) {
          m[playerId] = ts || postCreatedAtMap?.get(postId) || (/* @__PURE__ */ new Date()).toISOString();
        }
      };
      for (const r of postViewsRes?.data || []) {
        addViewer(r.post_id, r.player_id, r.created_at);
      }
      for (const r of notifRes?.data || []) {
        if (r.type === "post_pin" || r.type === "chat_pin" || r.type === "chat_hidden" || r.type === "chat_appearance" || r.type === "chat_streak" || r.type === "streak_restore_quota" || r.type === "border_drop_meta" || r.type === "gift_drop_meta" || r.type === "gift_bag" || r.type === "gift_pin" || r.type === "gift_order" || r.type === "post_meta" || r.type === "msg_react" || r.type === "presence_seen" || r.type === "presence_privacy" || r.type === "border_owned" || r.type === "nobar_room" || r.type === "nobar_msg" || r.type === "nobar_msg_react" || r.type === "sticker_global" || r.type === "sticker_user" || r.type === "sticker_saved" || r.type === "comment_meta") {
          continue;
        }
        addViewer(r.post_id, r.from_player_id, r.created_at);
      }
      for (const r of commentsRes?.data || []) {
        addViewer(r.post_id, r.player_id, r.created_at);
      }
      for (const r of repostsRes?.data || []) {
        addViewer(r.original_post_id, r.player_id, r.created_at);
      }
      for (const r of likesRes?.data || []) {
        addViewer(r.post_id, r.player_id, r.created_at || postCreatedAtMap?.get(r.post_id) || "2026-11-28T00:00:00.000Z");
      }
      return result;
    }
    async function hydratePostsWithViewerMeta(sb, rawPosts, viewer, blockedSet) {
      const caps = await detectSchemaCaps(sb);
      const visible = rawPosts.filter((p) => {
        if (p.is_deleted) return false;
        if (p.player_id && blockedSet.has(p.player_id)) return false;
        return true;
      });
      const viewersByPost = /* @__PURE__ */ new Map();
      const likersByPost = /* @__PURE__ */ new Map();
      if (visible.length === 0) return { posts: [], viewersByPost, likersByPost };
      const origIds = Array.from(
        new Set(visible.map((p) => p.original_post_id).filter((id) => Boolean(id)))
      );
      const postIds = visible.map((p) => p.id);
      const postCreatedAtMap = new Map(
        visible.map((p) => [p.id, p.created_at || (/* @__PURE__ */ new Date()).toISOString()])
      );
      const origRowsPromise = origIds.length > 0 && caps.postsOriginalPostId ? sb.from("posts").select("*").in("id", origIds) : Promise.resolve({ data: [] });
      const postViewsTablePromise = caps.hasPostViewsTable ? sb.from("post_views").select("post_id, player_id").in("post_id", postIds) : Promise.resolve({ data: [] });
      const allPossiblePinIds = Array.from(/* @__PURE__ */ new Set([...postIds, ...origIds]));
      const notifPromise = sb.from("notifications").select("post_id, from_player_id, type, title, message, created_at").in("post_id", allPossiblePinIds);
      const likesPromise = caps.likesPlayerId ? sb.from("post_likes").select("post_id, player_id").in("post_id", postIds) : viewer?.telegram_id && caps.likesTelegramId ? sb.from("post_likes").select("post_id, telegram_id").in("post_id", postIds) : Promise.resolve({ data: [] });
      const commentsPromise = caps.commentsPlayerId || !caps.postsCommentsCount ? sb.from("post_comments").select("post_id, player_id").in("post_id", postIds) : Promise.resolve({ data: [] });
      const repostsPromise = caps.postsOriginalPostId && caps.postsPlayerId ? sb.from("posts").select("original_post_id, player_id").in("original_post_id", postIds) : Promise.resolve({ data: [] });
      const directPlayerIds = [];
      const directTgIds = [];
      for (const p of visible) {
        if (p.player_id) directPlayerIds.push(p.player_id);
        if (p.telegram_id) directTgIds.push(Number(p.telegram_id));
      }
      const [
        origRes,
        directPlayersMap,
        postViewsRes,
        notifRes,
        likesRes,
        commentsRes,
        repostsRes
      ] = await Promise.all([
        origRowsPromise,
        getPlayersMap(sb, directPlayerIds, directTgIds),
        postViewsTablePromise,
        notifPromise,
        likesPromise,
        commentsPromise,
        repostsPromise
      ]);
      const origMap = /* @__PURE__ */ new Map();
      const origPlayerIds = [];
      const origTgIds = [];
      for (const o of origRes?.data || []) {
        if (!o.is_deleted && (!o.player_id || !blockedSet.has(o.player_id))) {
          origMap.set(o.id, o);
          if (o.player_id && !directPlayersMap.has(o.player_id)) origPlayerIds.push(o.player_id);
          if (o.telegram_id && !directPlayersMap.has(`tg:${o.telegram_id}`)) origTgIds.push(Number(o.telegram_id));
        }
      }
      const playersMap = directPlayersMap;
      if (origPlayerIds.length > 0 || origTgIds.length > 0) {
        const extraPlayers = await getPlayersMap(sb, origPlayerIds, origTgIds);
        for (const [k, v] of extraPlayers.entries()) {
          playersMap.set(k, v);
        }
      }
      for (const id of postIds) {
        viewersByPost.set(id, /* @__PURE__ */ new Set());
        likersByPost.set(id, /* @__PURE__ */ new Set());
      }
      const addViewer = (postId, playerId) => {
        if (!postId || !playerId) return;
        viewersByPost.get(postId)?.add(playerId);
      };
      for (const r of postViewsRes?.data || []) {
        addViewer(r.post_id, r.player_id);
      }
      const pinMap = /* @__PURE__ */ new Map();
      const textPosMap = /* @__PURE__ */ new Map();
      const postSongMap = /* @__PURE__ */ new Map();
      const skippedViewTypes = /* @__PURE__ */ new Set([
        "post_pin",
        "post_meta",
        "story_meta",
        "player_song",
        "catalog_item_state",
        "chat_pin",
        "chat_hidden",
        "chat_appearance",
        "chat_streak",
        "streak_restore_quota",
        "border_drop_meta",
        "gift_drop_meta",
        "gift_bag",
        "gift_pin",
        "gift_order",
        "msg_react",
        "presence_seen",
        "presence_privacy",
        "border_owned",
        "nobar_room",
        "nobar_msg",
        "nobar_msg_react",
        "sticker_global",
        "sticker_user",
        "sticker_saved",
        "comment_meta"
      ]);
      for (const r of notifRes?.data || []) {
        if (!r.post_id) continue;
        if (r.type === "post_pin") {
          const scope = r.title === "feed" ? "feed" : "profile";
          const existingPin = pinMap.get(r.post_id);
          if (!existingPin || scope === "feed" && existingPin.pinned_scope !== "feed") {
            pinMap.set(r.post_id, {
              pinned_at: r.created_at || (/* @__PURE__ */ new Date()).toISOString(),
              pinned_scope: scope
            });
          }
          continue;
        }
        if (r.type === "post_meta") {
          if (r.title === "top" || r.title === "bottom") {
            textPosMap.set(r.post_id, r.title);
          } else if (r.title === "post_song" && typeof r.message === "string") {
            try {
              const parsed = sanitizeProfileSongPayload(JSON.parse(r.message));
              if (parsed) postSongMap.set(r.post_id, parsed);
            } catch {
            }
          }
          continue;
        }
        if (!skippedViewTypes.has(String(r.type || ""))) {
          addViewer(r.post_id, r.from_player_id);
        }
      }
      const commentCountsMap = /* @__PURE__ */ new Map();
      for (const r of commentsRes?.data || []) {
        if (!r.post_id) continue;
        commentCountsMap.set(r.post_id, (commentCountsMap.get(r.post_id) || 0) + 1);
        addViewer(r.post_id, r.player_id);
      }
      for (const r of repostsRes?.data || []) {
        addViewer(r.original_post_id, r.player_id);
      }
      const likedSet = /* @__PURE__ */ new Set();
      for (const r of likesRes?.data || []) {
        if (!r.post_id) continue;
        if (r.player_id) {
          addViewer(r.post_id, r.player_id);
          likersByPost.get(r.post_id)?.add(r.player_id);
          if (viewer?.id && r.player_id === viewer.id) {
            likedSet.add(r.post_id);
          }
        } else if (viewer?.telegram_id && r.telegram_id && Number(r.telegram_id) === Number(viewer.telegram_id)) {
          likedSet.add(r.post_id);
        }
      }
      const normalizePost = (p) => {
        const rawMediaUrls = Array.isArray(p.media_urls) && p.media_urls.length > 0 ? p.media_urls : p.media_url ? [p.media_url] : [];
        const mediaUrls = rawMediaUrls.map((u, idx) => p.id ? toCompactMediaRef(u, `/api/media/post/${p.id}/${idx}`) : u).filter(Boolean);
        const author = resolveAuthorFromRow(p, playersMap);
        const viewSet = viewersByPost.get(p.id);
        const trackedViews = viewSet ? viewSet.size : 0;
        const colViews = Number(p.views_count ?? 0);
        const pinInfo = pinMap.get(p.id) || null;
        const textPos = textPosMap.get(p.id) || (p.text_position === "top" ? "top" : "bottom");
        const postSong = postSongMap.get(p.id) || null;
        const { media_url: _omitMediaUrl, ...restPost } = p;
        return {
          ...restPost,
          player_id: p.player_id || author?.id || "",
          media_urls: mediaUrls,
          text_position: textPos,
          song_title: postSong?.song_title || p.song_title || null,
          song_artist: postSong?.song_artist || p.song_artist || null,
          song_url: postSong?.song_url || p.song_url || null,
          song_cover_url: postSong?.song_cover_url || p.song_cover_url || null,
          tagged_usernames: Array.isArray(p.tagged_usernames) ? p.tagged_usernames : [],
          likes_count: Number(p.likes_count ?? p.likes ?? 0),
          comments_count: Number(p.comments_count ?? commentCountsMap.get(p.id) ?? 0),
          views_count: Math.max(trackedViews, colViews),
          viewed_by_me: Boolean(viewer?.id && viewSet && viewSet.has(viewer.id)),
          is_pinned: Boolean(pinInfo),
          pinned_at: pinInfo?.pinned_at || null,
          pinned_scope: pinInfo?.pinned_scope || null,
          player: author ? compactPlayerForClient(author) : null
        };
      };
      const hydrated = visible.map((p) => {
        const origRaw = p.original_post_id ? origMap.get(p.original_post_id) || null : null;
        const normalized = normalizePost(p);
        if (!normalized.player || !isUuid(normalized.player.id)) {
          return null;
        }
        let normalizedOrig = origRaw ? normalizePost(origRaw) : null;
        if (normalizedOrig && (!normalizedOrig.player || !isUuid(normalizedOrig.player.id))) {
          normalizedOrig = null;
        }
        return {
          ...normalized,
          liked_by_me: likedSet.has(p.id),
          original_post: normalizedOrig
        };
      }).filter((p) => p !== null);
      void postCreatedAtMap;
      return { posts: hydrated, viewersByPost, likersByPost };
    }
    async function hydratePosts(sb, rawPosts, viewer, blockedSet) {
      const res = await hydratePostsWithViewerMeta(sb, rawPosts, viewer, blockedSet);
      return res.posts;
    }
    app.get("/api/posts", async (req, res) => {
      res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.set("Pragma", "no-cache");
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const playerIdFilter = typeof req.query.playerId === "string" ? req.query.playerId.trim() : null;
        const includeReposts = req.query.includeReposts === "1";
        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
        const isHomeFeedRequest = !playerIdFilter && !includeReposts && !q;
        if (isHomeFeedRequest && homeFeedRawCache && Date.now() - homeFeedRawCache.ts < 15e3) {
          const me2 = await resolveViewerOrGuest(sb, req);
          const blocks2 = me2?.id ? await getBlockedSet(sb, me2.id) : {
            blockedByMe: /* @__PURE__ */ new Set(),
            blockedMe: /* @__PURE__ */ new Set(),
            anyBlocked: /* @__PURE__ */ new Set()
          };
          const { basePosts, viewersByPost, likersByPost } = homeFeedRawCache;
          const viewerId = me2?.id || null;
          const posts2 = basePosts.filter((p) => {
            if (p.player_id && blocks2.anyBlocked.has(p.player_id)) return false;
            return true;
          }).map((p) => ({
            ...p,
            liked_by_me: Boolean(viewerId && likersByPost.get(p.id)?.has(viewerId)),
            viewed_by_me: Boolean(viewerId && viewersByPost.get(p.id)?.has(viewerId)),
            original_post: p.original_post && p.original_post.player_id && blocks2.anyBlocked.has(p.original_post.player_id) ? null : p.original_post
          }));
          return res.json({ posts: posts2 });
        }
        const [caps, me] = await Promise.all([detectSchemaCaps(sb), resolveViewerOrGuest(sb, req)]);
        const blocksPromise = me?.id ? getBlockedSet(sb, me.id) : Promise.resolve({
          blockedByMe: /* @__PURE__ */ new Set(),
          blockedMe: /* @__PURE__ */ new Set(),
          anyBlocked: /* @__PURE__ */ new Set()
        });
        if (playerIdFilter) {
          const blocks2 = await blocksPromise;
          if (!isUuid(playerIdFilter) || blocks2.anyBlocked.has(playerIdFilter)) {
            return res.json({ posts: [] });
          }
        }
        const feedLimit = playerIdFilter || q ? 60 : 25;
        let query = sb.from("posts").select("*").order("created_at", { ascending: false }).limit(feedLimit);
        if (caps.postsIsDeleted) {
          query = query.eq("is_deleted", false);
        }
        if (!playerIdFilter && !includeReposts && caps.postsOriginalPostId) {
          query = query.is("original_post_id", null);
        }
        if (playerIdFilter) {
          query = query.eq("player_id", playerIdFilter);
        }
        if (q) {
          const safeQ = q.replace(/[%_,()]/g, "");
          if (safeQ) {
            query = query.ilike("caption", `%${safeQ}%`);
          }
        }
        const [blocks, postsQueryRes] = await Promise.all([blocksPromise, query]);
        if (postsQueryRes.error) throw postsQueryRes.error;
        const rawPosts = postsQueryRes.data || [];
        if (isHomeFeedRequest) {
          const emptyBlocks = /* @__PURE__ */ new Set();
          const hydratedAll = await hydratePostsWithViewerMeta(sb, rawPosts, me, emptyBlocks);
          const sortedAll = [...hydratedAll.posts].sort((a, b) => {
            const ap = a.is_pinned && a.pinned_scope === "feed" ? 1 : 0;
            const bp = b.is_pinned && b.pinned_scope === "feed" ? 1 : 0;
            if (ap !== bp) return bp - ap;
            if (ap && bp) {
              return new Date(b.pinned_at || 0).getTime() - new Date(a.pinned_at || 0).getTime();
            }
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          });
          homeFeedRawCache = {
            ts: Date.now(),
            basePosts: sortedAll,
            viewersByPost: hydratedAll.viewersByPost,
            likersByPost: hydratedAll.likersByPost
          };
          const posts2 = blocks.anyBlocked.size === 0 ? sortedAll : sortedAll.filter((p) => !p.player_id || !blocks.anyBlocked.has(p.player_id)).map((p) => ({
            ...p,
            original_post: p.original_post && p.original_post.player_id && blocks.anyBlocked.has(p.original_post.player_id) ? null : p.original_post
          }));
          return res.json({ posts: posts2 });
        }
        let posts = await hydratePosts(sb, rawPosts, me, blocks.anyBlocked);
        if (playerIdFilter) {
          posts = posts.filter((p) => p.player_id === playerIdFilter);
          posts.sort((a, b) => {
            const ap = a.is_pinned ? 1 : 0;
            const bp = b.is_pinned ? 1 : 0;
            if (ap !== bp) return bp - ap;
            if (ap && bp) {
              return new Date(b.pinned_at || 0).getTime() - new Date(a.pinned_at || 0).getTime();
            }
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          });
        }
        return res.json({ posts });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat postingan" });
      }
    });
    app.get("/api/posts/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await resolveViewerOrGuest(sb, req);
        const postId = req.params.id;
        if (!isUuid(postId)) return res.status(400).json({ error: "ID tidak valid" });
        const blocks = me?.id ? await getBlockedSet(sb, me.id) : {
          blockedByMe: /* @__PURE__ */ new Set(),
          blockedMe: /* @__PURE__ */ new Set(),
          anyBlocked: /* @__PURE__ */ new Set()
        };
        let q = sb.from("posts").select("*").eq("id", postId);
        if (caps.postsIsDeleted) q = q.eq("is_deleted", false);
        const { data: raw, error } = await q.maybeSingle();
        if (error) throw error;
        if (!raw || raw.player_id && blocks.anyBlocked.has(raw.player_id)) {
          return res.status(404).json({ error: "Postingan tidak ditemukan" });
        }
        const hydrated = await hydratePosts(sb, [raw], me, blocks.anyBlocked);
        return res.json({ post: hydrated[0] || null });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat postingan" });
      }
    });
    app.post("/api/posts", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isValidRealTelegramPlayerRow(me)) {
          return res.status(401).json({
            code: "TELEGRAM_AUTH_REQUIRED",
            error: "Buka aplikasi langsung lewat Bot Telegram untuk memposting."
          });
        }
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const caption = typeof req.body?.caption === "string" ? req.body.caption.trim() : "";
        const repostCaption = typeof req.body?.repost_caption === "string" ? req.body.repost_caption.trim() : null;
        const originalPostId = isUuid(req.body?.original_post_id) ? req.body.original_post_id : null;
        const rawUrls = Array.isArray(req.body?.media_urls) ? req.body.media_urls : typeof req.body?.media_url === "string" && req.body.media_url ? [req.body.media_url] : [];
        const mediaUrls = rawUrls.map((u) => sanitizeUrl(u)).filter((u) => Boolean(u));
        let mediaType = typeof req.body?.media_type === "string" ? req.body.media_type : "text";
        if (mediaUrls.length > 1) {
          mediaType = "carousel";
        } else if (mediaUrls.length === 1 && mediaType === "text") {
          const lower = mediaUrls[0].toLowerCase();
          mediaType = /\.(mp4|webm|mov|m4v|3gp)(\?|$)/.test(lower) ? "video" : "image";
        } else if (mediaUrls.length === 0) {
          mediaType = "text";
        }
        if (!caption && mediaUrls.length === 0 && !originalPostId) {
          return res.status(400).json({ error: "Isi caption atau pilih media terlebih dahulu" });
        }
        const mentionsFromText = extractMentions(`${caption} ${repostCaption || ""}`);
        const extraTags = Array.isArray(req.body?.tagged_usernames) ? req.body.tagged_usernames.filter((u) => typeof u === "string").map((u) => u.replace(/^@/, "").trim().toLowerCase()) : [];
        const taggedUsernames = Array.from(/* @__PURE__ */ new Set([...mentionsFromText, ...extraTags])).filter(Boolean);
        const textPosition = req.body?.text_position === "top" ? "top" : "bottom";
        const insertPayload = {
          player_id: me.id,
          caption: caption || null,
          media_type: mediaType
        };
        if (caps.postsTelegramId && me.telegram_id) insertPayload.telegram_id = me.telegram_id;
        if (caps.postsUsername) insertPayload.username = me.username;
        if (caps.postsFullName) insertPayload.full_name = me.full_name || me.name;
        if (caps.postsAvatarUrl) insertPayload.avatar_url = me.avatar_url || null;
        if (caps.postsMediaUrl) insertPayload.media_url = mediaUrls[0] || null;
        if (caps.postsMediaUrls) insertPayload.media_urls = mediaUrls;
        if (caps.postsTaggedUsernames) insertPayload.tagged_usernames = taggedUsernames;
        if (caps.postsOriginalPostId) {
          insertPayload.original_post_id = originalPostId;
          insertPayload.repost_caption = repostCaption;
        }
        if (caps.postsIsDeleted) insertPayload.is_deleted = false;
        if (caps.postsLikes) insertPayload.likes = 0;
        if (caps.postsLikesCount) insertPayload.likes_count = 0;
        if (caps.postsCommentsCount) insertPayload.comments_count = 0;
        const { data: inserted, error } = await sb.from("posts").insert(insertPayload).select("*").single();
        if (error) throw error;
        const postSong = sanitizeProfileSongPayload(req.body);
        if (mediaUrls.length > 0 && caption) {
          await sb.from("notifications").insert({
            user_id: null,
            to_player_id: null,
            from_player_id: me.id,
            type: "post_meta",
            title: textPosition,
            message: "post_text_pos",
            post_id: inserted.id,
            is_read: true
          }).then(
            () => null,
            () => null
          );
        }
        if (postSong) {
          await sb.from("notifications").insert({
            user_id: null,
            to_player_id: null,
            from_player_id: me.id,
            type: "post_meta",
            title: "post_song",
            message: JSON.stringify(postSong),
            post_id: inserted.id,
            is_read: true
          }).then(
            () => null,
            () => null
          );
        }
        if (taggedUsernames.length > 0) {
          const blocks2 = await getBlockedSet(sb, me.id);
          const { data: taggedPlayers } = await sb.from("players").select("id, username").in("username", taggedUsernames);
          for (const tp of taggedPlayers || []) {
            if (tp.id !== me.id && !blocks2.anyBlocked.has(tp.id)) {
              const { data: notif } = await sb.from("notifications").insert({
                to_player_id: tp.id,
                from_player_id: me.id,
                type: "tag",
                title: `@${me.username} menandai kamu di postingan`,
                post_id: inserted.id,
                is_read: false
              }).select("*").single();
              if (notif) {
                broadcastToPlayer(tp.id, "notification:new", { ...notif, from_player: me });
              }
            }
          }
        }
        const blocks = await getBlockedSet(sb, me.id);
        const [hydratedRaw] = await hydratePosts(sb, [inserted], me, blocks.anyBlocked);
        const hydrated = hydratedRaw ? {
          ...hydratedRaw,
          text_position: textPosition,
          ...postSong || {}
        } : hydratedRaw;
        invalidateFeedCache();
        broadcastToAll("post:created", hydrated);
        return res.status(201).json({ post: hydrated });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        const msg = String(err?.message || "Gagal membuat postingan");
        if (msg.toLowerCase().includes("row-level security")) {
          return res.status(500).json({
            error: "Supabase RLS memblokir INSERT ke tabel posts. Tambahkan SUPABASE_SERVICE_ROLE_KEY di Secrets atau izinkan policy INSERT tabel posts di Supabase."
          });
        }
        return res.status(status).json({ error: msg, ...err?.code ? { code: err.code } : {} });
      }
    });
    app.delete("/api/posts/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const postId = req.params.id;
        if (!isUuid(postId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: existing } = await sb.from("posts").select("*").eq("id", postId).maybeSingle();
        if (!existing) return res.status(404).json({ error: "Postingan tidak ditemukan" });
        const isPostOwner = existing.player_id && existing.player_id === me.id || existing.telegram_id && me.telegram_id && Number(existing.telegram_id) === Number(me.telegram_id);
        if (!isPostOwner && !me.is_owner) {
          return res.status(403).json({ error: "Kamu tidak bisa menghapus postingan orang lain" });
        }
        if (caps.postsIsDeleted) {
          const { error } = await sb.from("posts").update({ is_deleted: true }).eq("id", postId);
          if (error) throw error;
        } else {
          const { error } = await sb.from("posts").delete().eq("id", postId);
          if (error) throw error;
        }
        invalidateFeedCache();
        broadcastToAll("post:deleted", { id: postId });
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menghapus postingan" });
      }
    });
    app.post("/api/posts/:id/pin", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const postId = req.params.id;
        if (!isUuid(postId)) return res.status(400).json({ error: "ID tidak valid" });
        let postQ = sb.from("posts").select("id, player_id, is_deleted").eq("id", postId);
        if (caps.postsIsDeleted) postQ = postQ.eq("is_deleted", false);
        const { data: post } = await postQ.maybeSingle();
        if (!post) return res.status(404).json({ error: "Postingan tidak ditemukan" });
        if (post.player_id !== me.id && !isUnlimitedOwner(me)) {
          return res.status(403).json({
            error: "Kamu hanya bisa menyematkan postinganmu sendiri"
          });
        }
        const rawScope = req.body?.scope;
        const requestedScope = rawScope === "feed" || rawScope === "profile" ? rawScope : null;
        const forceUnpin = req.body?.unpin === true;
        const desiredScope = requestedScope === "feed" && isUnlimitedOwner(me) ? "feed" : "profile";
        const { data: existingPins } = await sb.from("notifications").select("id, title, created_at").eq("type", "post_pin").eq("post_id", postId);
        const existing = existingPins && existingPins.length > 0 ? existingPins[0] : null;
        let isPinned = false;
        let pinnedAt = null;
        let pinnedScope = null;
        if (existing) {
          if (!forceUnpin && requestedScope && existing.title !== desiredScope) {
            await sb.from("notifications").update({ title: desiredScope }).eq("id", existing.id);
            isPinned = true;
            pinnedAt = existing.created_at || (/* @__PURE__ */ new Date()).toISOString();
            pinnedScope = desiredScope;
          } else {
            await sb.from("notifications").delete().eq("type", "post_pin").eq("post_id", postId);
            isPinned = false;
            pinnedAt = null;
            pinnedScope = null;
          }
        } else if (!forceUnpin) {
          const { data: insertedPin, error: pinErr } = await sb.from("notifications").insert({
            user_id: null,
            to_player_id: null,
            from_player_id: me.id,
            type: "post_pin",
            title: desiredScope,
            message: "post_pin",
            post_id: postId,
            is_read: true
          }).select("created_at").single();
          if (pinErr) throw pinErr;
          isPinned = true;
          pinnedAt = insertedPin?.created_at || (/* @__PURE__ */ new Date()).toISOString();
          pinnedScope = desiredScope;
        }
        invalidateFeedCache();
        broadcastToAll("post:updated", {
          id: postId,
          is_pinned: isPinned,
          pinned_at: pinnedAt,
          pinned_scope: pinnedScope
        });
        return res.json({
          ok: true,
          is_pinned: isPinned,
          pinned_at: pinnedAt,
          pinned_scope: pinnedScope
        });
      } catch (err) {
        if (err?.status === 401) return res.status(401).json({ error: err.message });
        return res.status(500).json({ error: err?.message || "Gagal menyematkan postingan" });
      }
    });
    app.post("/api/posts/:id/like", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const postId = req.params.id;
        if (!isUuid(postId)) return res.status(400).json({ error: "ID tidak valid" });
        let postQuery = sb.from("posts").select("*").eq("id", postId);
        if (caps.postsIsDeleted) postQuery = postQuery.eq("is_deleted", false);
        const { data: post } = await postQuery.maybeSingle();
        if (!post) return res.status(404).json({ error: "Postingan tidak ditemukan" });
        let likeCheck = sb.from("post_likes").select("*").eq("post_id", postId);
        if (caps.likesPlayerId) {
          likeCheck = likeCheck.eq("player_id", me.id);
        } else if (caps.likesTelegramId && me.telegram_id) {
          likeCheck = likeCheck.eq("telegram_id", me.telegram_id);
        }
        const { data: existing } = await likeCheck.maybeSingle();
        let liked = false;
        if (existing) {
          if (caps.likesId && existing.id) {
            await sb.from("post_likes").delete().eq("id", existing.id);
          } else {
            let delQ = sb.from("post_likes").delete().eq("post_id", postId);
            if (caps.likesPlayerId) delQ = delQ.eq("player_id", me.id);
            else if (caps.likesTelegramId && me.telegram_id) delQ = delQ.eq("telegram_id", me.telegram_id);
            await delQ;
          }
          liked = false;
        } else {
          const likeInsert = { post_id: postId };
          if (caps.likesPlayerId) likeInsert.player_id = me.id;
          if (caps.likesTelegramId && me.telegram_id) likeInsert.telegram_id = me.telegram_id;
          await sb.from("post_likes").insert(likeInsert);
          liked = true;
          if (post.player_id && post.player_id !== me.id) {
            const { data: notif } = await sb.from("notifications").insert({
              to_player_id: post.player_id,
              from_player_id: me.id,
              type: "like",
              title: `@${me.username} menyukai postinganmu`,
              post_id: postId,
              is_read: false
            }).select("*").single();
            if (notif) {
              broadcastToPlayer(post.player_id, "notification:new", { ...notif, from_player: me });
            }
          }
        }
        const { count } = await sb.from("post_likes").select("*", { count: "exact", head: true }).eq("post_id", postId);
        const baseCount = Number(post.likes_count ?? post.likes ?? 0);
        const likesCount = count ?? Math.max(0, baseCount + (liked ? 1 : -1));
        const postLikeUpdate = {};
        if (caps.postsLikesCount) postLikeUpdate.likes_count = likesCount;
        if (caps.postsLikes) postLikeUpdate.likes = likesCount;
        if (Object.keys(postLikeUpdate).length > 0) {
          await sb.from("posts").update(postLikeUpdate).eq("id", postId);
        }
        invalidateFeedCache();
        broadcastToAll("post:updated", { id: postId, likes_count: likesCount });
        return res.json({ liked, likes_count: likesCount });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal like postingan" });
      }
    });
    async function recordPostViewsForViewer(sb, rawPostIds, viewerId) {
      const caps = await detectSchemaCaps(sb);
      const validIds = Array.from(new Set(rawPostIds.filter((id) => isUuid(id)))).slice(0, 50);
      if (validIds.length === 0) return {};
      let postQ = sb.from("posts").select("id, player_id, created_at").in("id", validIds);
      if (caps.postsIsDeleted) postQ = postQ.eq("is_deleted", false);
      const { data: existingPosts } = await postQ;
      const activePosts = existingPosts || [];
      const activeIds = activePosts.map((p) => p.id);
      if (activeIds.length === 0) return {};
      const postCreatedAtMap = new Map(
        activePosts.map((p) => [p.id, p.created_at || (/* @__PURE__ */ new Date()).toISOString()])
      );
      const resultCounts = {};
      if (caps.hasPostViewsTable) {
        const { data: alreadyRows } = await sb.from("post_views").select("post_id").eq("player_id", viewerId).in("post_id", activeIds);
        const alreadySet = new Set((alreadyRows || []).map((r) => r.post_id));
        const toInsert = activeIds.filter((id) => !alreadySet.has(id)).map((id) => ({ post_id: id, player_id: viewerId }));
        if (toInsert.length > 0) {
          await sb.from("post_views").upsert(toInsert, { onConflict: "post_id,player_id" });
        }
        const merged2 = await getPostViewsMergedByPost(sb, activeIds, caps, postCreatedAtMap);
        for (const postId of activeIds) {
          const nextCount = Object.keys(merged2.get(postId) || {}).length;
          resultCounts[postId] = nextCount;
          if (toInsert.some((ins) => ins.post_id === postId)) {
            if (caps.postsViewsCount) {
              await sb.from("posts").update({ views_count: nextCount }).eq("id", postId);
            }
            broadcastToAll("post:updated", { id: postId, views_count: nextCount });
          }
        }
        return resultCounts;
      }
      const { data: existingViewRows } = await sb.from("notifications").select("post_id").eq("type", "post_view").eq("from_player_id", viewerId).in("post_id", activeIds);
      const alreadyViewedSet = new Set((existingViewRows || []).map((r) => r.post_id));
      const missingIds = activeIds.filter((id) => !alreadyViewedSet.has(id));
      if (missingIds.length > 0) {
        const rowsToInsert = missingIds.map((postId) => ({
          user_id: null,
          to_player_id: null,
          from_player_id: viewerId,
          type: "post_view",
          title: "post_view",
          message: "post_view",
          post_id: postId,
          is_read: true
        }));
        const { error: batchErr } = await sb.from("notifications").insert(rowsToInsert);
        if (batchErr) {
          console.warn("[post-views insert]", batchErr.message);
        }
      }
      const merged = await getPostViewsMergedByPost(sb, activeIds, caps, postCreatedAtMap);
      for (const postId of activeIds) {
        const nextCount = Object.keys(merged.get(postId) || {}).length;
        resultCounts[postId] = nextCount;
        if (missingIds.includes(postId)) {
          if (caps.postsViewsCount) {
            await sb.from("posts").update({ views_count: nextCount }).eq("id", postId);
          }
          broadcastToAll("post:updated", { id: postId, views_count: nextCount });
        }
      }
      return resultCounts;
    }
    app.post("/api/posts/views/batch", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const rawIds = Array.isArray(req.body?.post_ids) ? req.body.post_ids.map(String) : [];
        const views = await recordPostViewsForViewer(sb, rawIds, me.id);
        invalidateFeedCache();
        return res.json({ views });
      } catch (err) {
        if (err?.status === 401) return res.status(401).json({ error: err.message });
        return res.status(500).json({ error: err?.message || "Gagal mencatat view postingan" });
      }
    });
    app.post("/api/posts/:id/view", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const postId = req.params.id;
        if (!isUuid(postId)) return res.status(400).json({ error: "ID tidak valid" });
        const views = await recordPostViewsForViewer(sb, [postId], me.id);
        invalidateFeedCache();
        return res.json({ ok: true, views_count: views[postId] ?? 0 });
      } catch (err) {
        if (err?.status === 401) return res.status(401).json({ error: err.message });
        return res.status(500).json({ error: err?.message || "Gagal mencatat view postingan" });
      }
    });
    app.get("/api/posts/:id/views", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const postId = req.params.id;
        if (!isUuid(postId)) return res.status(400).json({ error: "ID tidak valid" });
        let postQ = sb.from("posts").select("id, player_id, created_at, is_deleted").eq("id", postId);
        if (caps.postsIsDeleted) postQ = postQ.eq("is_deleted", false);
        const { data: post } = await postQ.maybeSingle();
        if (!post) return res.status(404).json({ error: "Postingan tidak ditemukan" });
        if (post.player_id !== me.id && !isUnlimitedOwner(me)) {
          return res.status(403).json({
            error: "Hanya pemilik postingan yang dapat melihat daftar penonton"
          });
        }
        const postCreatedAtMap = /* @__PURE__ */ new Map([
          [postId, post.created_at || (/* @__PURE__ */ new Date()).toISOString()]
        ]);
        const mergedByPost = await getPostViewsMergedByPost(sb, [postId], caps, postCreatedAtMap);
        const mergedMap = mergedByPost.get(postId) || {};
        const rawViewers = Object.entries(mergedMap).map(([playerId, createdAt]) => ({
          id: `${postId}:${playerId}`,
          post_id: postId,
          player_id: playerId,
          created_at: createdAt
        })).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        const pMap = await getPlayersMap(
          sb,
          rawViewers.map((v) => v.player_id)
        );
        const viewers = rawViewers.map((v) => ({
          ...v,
          player: pMap.get(v.player_id) || null
        })).filter((v) => !isLegacyDuplicateOwnerRow(v.player));
        return res.json({ viewers, views_count: viewers.length });
      } catch (err) {
        if (err?.status === 401) return res.status(401).json({ error: err.message });
        return res.status(500).json({ error: err?.message || "Gagal memuat penonton postingan" });
      }
    });
    app.get("/api/posts/:id/comments", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await resolveViewerOrGuest(sb, req);
        const postId = req.params.id;
        if (!isUuid(postId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: rows, error } = await sb.from("post_comments").select("*").eq("post_id", postId).order("created_at", { ascending: true });
        if (error) throw error;
        const commentRows = rows || [];
        const playerIds = commentRows.map((c) => c.player_id).filter(Boolean);
        const tgIds = commentRows.map((c) => Number(c.telegram_id)).filter((n) => Number.isFinite(n) && n > 0);
        const commentIds = commentRows.map((c) => c.id);
        const [playersMap, myLikesRes, commentMetaRes] = await Promise.all([
          getPlayersMap(sb, playerIds, tgIds),
          me?.id && commentIds.length > 0 && caps.commentsLikesCount ? sb.from("comment_likes").select("comment_id").eq("player_id", me.id).in("comment_id", commentIds).then((r) => r, () => ({ data: [] })) : Promise.resolve({ data: [] }),
          commentIds.length > 0 ? sb.from("notifications").select("title, message").eq("type", "comment_meta").eq("post_id", postId).then((r) => r, () => ({ data: [] })) : Promise.resolve({ data: [] })
        ]);
        const commentMetaMap = /* @__PURE__ */ new Map();
        for (const mr of commentMetaRes.data || []) {
          const cid = typeof mr.title === "string" ? mr.title.trim() : "";
          if (!cid || typeof mr.message !== "string") continue;
          try {
            const parsed = JSON.parse(mr.message);
            const sUrl = sanitizeUrl(parsed?.sticker_url);
            if (!sUrl) continue;
            commentMetaMap.set(cid, {
              sticker_url: sUrl,
              sticker_id: typeof parsed?.sticker_id === "string" ? parsed.sticker_id : null,
              sticker_name: typeof parsed?.sticker_name === "string" ? parsed.sticker_name : null,
              sticker_creator: typeof parsed?.sticker_creator === "string" ? parsed.sticker_creator : null,
              caption: typeof parsed?.caption === "string" ? parsed.caption : null
            });
          } catch {
          }
        }
        const likedSet = new Set((myLikesRes.data || []).map((l) => l.comment_id));
        const comments = commentRows.map((c) => {
          const rawText = c.text ?? c.comment ?? "";
          const author = resolveAuthorFromRow(c, playersMap);
          if (!author || !isUuid(author.id)) return null;
          const meta = !c.is_deleted ? commentMetaMap.get(c.id) : void 0;
          const resolvedText = c.is_deleted ? "Komentar ini dihapus" : meta ? meta.caption ?? (rawText === "[Stiker]" ? "" : rawText) : rawText;
          return {
            ...c,
            player_id: c.player_id || author.id,
            text: resolvedText,
            sticker_url: meta?.sticker_url || null,
            sticker_id: meta?.sticker_id || null,
            sticker_name: meta?.sticker_name || null,
            sticker_creator: meta?.sticker_creator || null,
            likes_count: Number(c.likes_count || 0),
            player: author,
            liked_by_me: likedSet.has(c.id)
          };
        }).filter((c) => c !== null);
        return res.json({ comments });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat komentar" });
      }
    });
    app.post("/api/posts/:id/comments", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isValidRealTelegramPlayerRow(me)) {
          return res.status(401).json({
            code: "TELEGRAM_AUTH_REQUIRED",
            error: "Buka aplikasi langsung lewat Bot Telegram untuk berkomentar."
          });
        }
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const postId = req.params.id;
        const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
        const stickerUrl = sanitizeUrl(req.body?.sticker_url);
        const stickerId = typeof req.body?.sticker_id === "string" && req.body.sticker_id.trim() ? req.body.sticker_id.trim().slice(0, 80) : null;
        const stickerName = typeof req.body?.sticker_name === "string" && req.body.sticker_name.trim() ? req.body.sticker_name.trim().slice(0, 48) : null;
        const stickerCreator = typeof req.body?.sticker_creator === "string" && req.body.sticker_creator.trim() ? req.body.sticker_creator.trim().slice(0, 48) : null;
        const parentCommentId = isUuid(req.body?.parent_comment_id) ? req.body.parent_comment_id : null;
        if (!isUuid(postId) || !text && !stickerUrl) {
          return res.status(400).json({ error: "Komentar atau stiker tidak boleh kosong" });
        }
        let postQ = sb.from("posts").select("*").eq("id", postId);
        if (caps.postsIsDeleted) postQ = postQ.eq("is_deleted", false);
        const { data: post } = await postQ.maybeSingle();
        if (!post) return res.status(404).json({ error: "Postingan tidak ditemukan" });
        const dbText = text || "[Stiker]";
        const commentInsert = { post_id: postId, player_id: me.id };
        if (caps.commentsTelegramId && me.telegram_id) commentInsert.telegram_id = me.telegram_id;
        if (caps.commentsUsername) commentInsert.username = me.username;
        if (caps.commentsFullName) commentInsert.full_name = me.full_name || me.name;
        if (caps.commentsAvatarUrl) commentInsert.avatar_url = me.avatar_url || null;
        if (caps.commentsText) commentInsert.text = dbText;
        if (caps.commentsComment) commentInsert.comment = dbText;
        if (caps.commentsParentId) commentInsert.parent_comment_id = parentCommentId;
        if (caps.commentsIsDeleted) commentInsert.is_deleted = false;
        if (caps.commentsLikesCount) commentInsert.likes_count = 0;
        const { data: inserted, error } = await sb.from("post_comments").insert(commentInsert).select("*").single();
        if (error) throw error;
        const sideEffects = [];
        if (stickerUrl) {
          sideEffects.push(
            Promise.resolve(
              sb.from("notifications").insert({
                user_id: null,
                to_player_id: null,
                from_player_id: me.id,
                type: "comment_meta",
                title: inserted.id,
                message: JSON.stringify({
                  sticker_url: stickerUrl,
                  sticker_id: stickerId,
                  sticker_name: stickerName,
                  sticker_creator: stickerCreator,
                  caption: text
                }),
                post_id: postId,
                is_read: true
              })
            )
          );
        }
        const { count } = await sb.from("post_comments").select("*", { count: "exact", head: true }).eq("post_id", postId);
        const commentsCount = count ?? (post.comments_count || 0) + 1;
        if (caps.postsCommentsCount) {
          sideEffects.push(
            Promise.resolve(sb.from("posts").update({ comments_count: commentsCount }).eq("id", postId))
          );
        }
        if (post.player_id && post.player_id !== me.id) {
          sideEffects.push(
            (async () => {
              const { data: notif } = await sb.from("notifications").insert({
                to_player_id: post.player_id,
                from_player_id: me.id,
                type: "comment",
                title: !text && stickerUrl ? `@${me.username} mengirim stiker di postinganmu` : `@${me.username} mengomentari postinganmu`,
                post_id: postId,
                is_read: false
              }).select("*").single();
              if (notif) {
                broadcastToPlayer(post.player_id, "notification:new", { ...notif, from_player: me });
              }
            })()
          );
        }
        if (parentCommentId && caps.commentsParentId) {
          sideEffects.push(
            (async () => {
              const { data: parent } = await sb.from("post_comments").select("player_id").eq("id", parentCommentId).maybeSingle();
              if (parent && parent.player_id && parent.player_id !== me.id && parent.player_id !== post.player_id) {
                const { data: notif } = await sb.from("notifications").insert({
                  to_player_id: parent.player_id,
                  from_player_id: me.id,
                  type: "comment",
                  title: !text && stickerUrl ? `@${me.username} membalas komentarmu dengan stiker` : `@${me.username} membalas komentarmu`,
                  post_id: postId,
                  is_read: false
                }).select("*").single();
                if (notif) {
                  broadcastToPlayer(parent.player_id, "notification:new", { ...notif, from_player: me });
                }
              }
            })()
          );
        }
        const mentions = extractMentions(text);
        if (mentions.length > 0) {
          sideEffects.push(
            (async () => {
              const { data: mentioned } = await sb.from("players").select("id, username").in("username", mentions);
              await Promise.allSettled(
                (mentioned || []).filter((mp) => mp.id !== me.id && mp.id !== post.player_id).map(async (mp) => {
                  const { data: notif } = await sb.from("notifications").insert({
                    to_player_id: mp.id,
                    from_player_id: me.id,
                    type: "mention",
                    title: `@${me.username} menyebut kamu di komentar`,
                    post_id: postId,
                    is_read: false
                  }).select("*").single();
                  if (notif) {
                    broadcastToPlayer(mp.id, "notification:new", { ...notif, from_player: me });
                  }
                })
              );
            })()
          );
        }
        if (sideEffects.length > 0) {
          await Promise.allSettled(sideEffects);
        }
        invalidateFeedCache();
        broadcastToAll("post:updated", { id: postId, comments_count: commentsCount });
        return res.status(201).json({
          comment: {
            ...inserted,
            player_id: inserted.player_id || me.id,
            text,
            sticker_url: stickerUrl || null,
            sticker_id: stickerId,
            sticker_name: stickerName,
            sticker_creator: stickerCreator,
            likes_count: Number(inserted.likes_count || 0),
            player: me,
            liked_by_me: false
          },
          comments_count: commentsCount
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal mengirim komentar" });
      }
    });
    app.post("/api/comments/:id/like", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const commentId = req.params.id;
        if (!isUuid(commentId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: comment } = await sb.from("post_comments").select("id, likes_count").eq("id", commentId).maybeSingle();
        if (!comment) return res.status(404).json({ error: "Komentar tidak ditemukan" });
        const { data: existing } = await sb.from("comment_likes").select("id").eq("comment_id", commentId).eq("player_id", me.id).maybeSingle();
        let liked = false;
        if (existing) {
          await sb.from("comment_likes").delete().eq("id", existing.id);
          liked = false;
        } else {
          await sb.from("comment_likes").upsert({ comment_id: commentId, player_id: me.id }, { onConflict: "comment_id,player_id" });
          liked = true;
        }
        const { count } = await sb.from("comment_likes").select("*", { count: "exact", head: true }).eq("comment_id", commentId);
        const likesCount = count ?? Math.max(0, (comment.likes_count || 0) + (liked ? 1 : -1));
        await sb.from("post_comments").update({ likes_count: likesCount }).eq("id", commentId);
        return res.json({ liked, likes_count: likesCount });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal like komentar" });
      }
    });
    app.delete("/api/comments/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const commentId = req.params.id;
        if (!isUuid(commentId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: existing } = await sb.from("post_comments").select("*").eq("id", commentId).maybeSingle();
        if (!existing) return res.status(404).json({ error: "Komentar tidak ditemukan" });
        const isCommentOwner = existing.player_id && existing.player_id === me.id || existing.telegram_id && me.telegram_id && Number(existing.telegram_id) === Number(me.telegram_id);
        if (!isCommentOwner && !me.is_owner) {
          return res.status(403).json({ error: "Tidak bisa menghapus komentar orang lain" });
        }
        if (caps.commentsIsDeleted) {
          const { error } = await sb.from("post_comments").update({ is_deleted: true }).eq("id", commentId);
          if (error) throw error;
        } else {
          const { error } = await sb.from("post_comments").delete().eq("id", commentId);
          if (error) throw error;
        }
        invalidateFeedCache();
        if (existing.post_id) {
          broadcastToAll("post:updated", { id: existing.post_id });
        }
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menghapus komentar" });
      }
    });
    app.get("/api/stories", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const buildStoryGroupsForViewer = (baseStories2, viewersByStory2, me2, anyBlocked) => {
          const nowMs = Date.now();
          const groupsMap = /* @__PURE__ */ new Map();
          for (const s of baseStories2) {
            if (s.expires_at && new Date(s.expires_at).getTime() <= nowMs) continue;
            if (s.player_id && anyBlocked.has(s.player_id)) continue;
            const viewersSet = viewersByStory2.get(s.id) || /* @__PURE__ */ new Set();
            const viewedByMe = Boolean(me2?.id && viewersSet.has(me2.id));
            const enrichedStory = {
              ...s,
              viewed_by_me: viewedByMe,
              views_count: viewersSet.size
            };
            const groupKey = s.player.id;
            if (!groupsMap.has(groupKey)) {
              groupsMap.set(groupKey, { player: s.player, stories: [], has_unseen: false });
            }
            const g = groupsMap.get(groupKey);
            g.stories.push(enrichedStory);
            if (!viewedByMe) g.has_unseen = true;
          }
          return Array.from(groupsMap.values()).sort((a, b) => {
            if (me2?.id && a.player.id === me2.id) return -1;
            if (me2?.id && b.player.id === me2.id) return 1;
            if (a.has_unseen !== b.has_unseen) return a.has_unseen ? -1 : 1;
            return 0;
          });
        };
        if (storiesRawCache && Date.now() - storiesRawCache.ts < 15e3) {
          const me2 = await resolveViewerOrGuest(sb, req);
          const blocks2 = me2?.id ? await getBlockedSet(sb, me2.id) : {
            blockedByMe: /* @__PURE__ */ new Set(),
            blockedMe: /* @__PURE__ */ new Set(),
            anyBlocked: /* @__PURE__ */ new Set()
          };
          const storyGroups2 = buildStoryGroupsForViewer(
            storiesRawCache.stories,
            storiesRawCache.viewersByStory,
            me2,
            blocks2.anyBlocked
          );
          return res.json({ storyGroups: storyGroups2 });
        }
        const nowIso = (/* @__PURE__ */ new Date()).toISOString();
        const [caps, me] = await Promise.all([detectSchemaCaps(sb), resolveViewerOrGuest(sb, req)]);
        const blocksPromise = me?.id ? getBlockedSet(sb, me.id) : Promise.resolve({
          blockedByMe: /* @__PURE__ */ new Set(),
          blockedMe: /* @__PURE__ */ new Set(),
          anyBlocked: /* @__PURE__ */ new Set()
        });
        let query = sb.from("stories").select("*").gt("expires_at", nowIso).order("created_at", { ascending: true });
        if (caps.storiesIsDeleted) {
          query = query.eq("is_deleted", false);
        }
        const [blocks, storiesQueryRes] = await Promise.all([blocksPromise, query]);
        if (storiesQueryRes.error) throw storiesQueryRes.error;
        const rawStories = storiesQueryRes.data || [];
        const activeStories = rawStories.filter((s) => {
          if (s.is_deleted) return false;
          if (s.expires_at && new Date(s.expires_at).getTime() <= Date.now()) return false;
          return true;
        });
        if (activeStories.length === 0) {
          storiesRawCache = { ts: Date.now(), stories: [], viewersByStory: /* @__PURE__ */ new Map() };
          return res.json({ storyGroups: [] });
        }
        const storyIds = activeStories.map((s) => s.id);
        const playerIds = activeStories.map((s) => s.player_id).filter(Boolean);
        const tgIds = activeStories.map((s) => Number(s.telegram_id)).filter((n) => Number.isFinite(n) && n > 0);
        const [playersMap, viewsRes, reactsRes, storyMetaRes] = await Promise.all([
          getPlayersMap(sb, playerIds, tgIds),
          sb.from("story_views").select("story_id, player_id").in("story_id", storyIds).then((r) => r, () => ({ data: [] })),
          sb.from("story_reacts").select("*").in("story_id", storyIds).order("created_at", { ascending: true }).then((r) => r, () => ({ data: [] })),
          sb.from("notifications").select("title, message").eq("type", "story_meta").in("title", storyIds).then((r) => r, () => ({ data: [] }))
        ]);
        const storySongMap = /* @__PURE__ */ new Map();
        for (const sm of storyMetaRes?.data || []) {
          if (typeof sm.title === "string" && typeof sm.message === "string") {
            try {
              const parsed = sanitizeProfileSongPayload(JSON.parse(sm.message));
              if (parsed) storySongMap.set(sm.title, parsed);
            } catch {
            }
          }
        }
        const missingReactIds = (reactsRes.data || []).map((r) => r.player_id).filter((pid) => pid && !playersMap.has(pid));
        if (missingReactIds.length > 0) {
          const extraReactPlayers = await getPlayersMap(sb, missingReactIds);
          for (const [k, v] of extraReactPlayers.entries()) {
            playersMap.set(k, v);
          }
        }
        const viewersByStory = /* @__PURE__ */ new Map();
        for (const v of viewsRes.data || []) {
          if (!viewersByStory.has(v.story_id)) viewersByStory.set(v.story_id, /* @__PURE__ */ new Set());
          viewersByStory.get(v.story_id).add(v.player_id);
        }
        const reactsByStory = /* @__PURE__ */ new Map();
        for (const r of reactsRes.data || []) {
          if (!reactsByStory.has(r.story_id)) reactsByStory.set(r.story_id, []);
          const rp = playersMap.get(r.player_id) || null;
          reactsByStory.get(r.story_id).push({
            ...r,
            player: rp ? compactPlayerForClient(rp) : null
          });
        }
        const baseStories = [];
        for (const s of activeStories) {
          const rawPlayer = resolveAuthorFromRow(s, playersMap);
          if (!rawPlayer) continue;
          const player = compactPlayerForClient(rawPlayer);
          const storyText = s.text ?? s.caption ?? null;
          const storySongMeta = storySongMap.get(s.id) || null;
          const compactMediaUrl = s.id ? toCompactMediaRef(s.media_url, `/api/media/story/${s.id}`) : s.media_url;
          baseStories.push({
            ...s,
            media_url: compactMediaUrl,
            player_id: s.player_id || player.id,
            text: storyText,
            caption: storyText,
            bg_color: s.bg_color || null,
            duration_hours: s.duration_hours || null,
            song_title: storySongMeta?.song_title || s.song_title || null,
            song_artist: storySongMeta?.song_artist || s.song_artist || null,
            song_url: storySongMeta?.song_url || s.song_url || null,
            song_cover_url: storySongMeta?.song_cover_url || null,
            player,
            reacts: reactsByStory.get(s.id) || []
          });
        }
        storiesRawCache = {
          ts: Date.now(),
          stories: baseStories,
          viewersByStory
        };
        const storyGroups = buildStoryGroupsForViewer(
          baseStories,
          viewersByStory,
          me,
          blocks.anyBlocked
        );
        return res.json({ storyGroups });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat story" });
      }
    });
    app.post("/api/stories", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isValidRealTelegramPlayerRow(me)) {
          return res.status(401).json({
            code: "TELEGRAM_AUTH_REQUIRED",
            error: "Buka aplikasi langsung lewat Bot Telegram untuk membuat story."
          });
        }
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const mediaType = req.body?.media_type === "video" ? "video" : req.body?.media_type === "text" ? "text" : "image";
        const mediaUrl = mediaType === "text" ? null : sanitizeUrl(req.body?.media_url);
        const rawText = typeof req.body?.text === "string" ? req.body.text.trim() : typeof req.body?.caption === "string" ? req.body.caption.trim() : "";
        if (mediaType === "text" && !rawText) {
          return res.status(400).json({ error: "Teks story wajib diisi" });
        }
        if (mediaType !== "text" && !mediaUrl) {
          return res.status(400).json({ error: "Media story wajib dipilih" });
        }
        const allowedDurations = /* @__PURE__ */ new Set([1, 6, 12, 24]);
        const requestedDuration = Number(req.body?.duration_hours);
        const durationHours = allowedDurations.has(requestedDuration) ? requestedDuration : 24;
        const bgColor = typeof req.body?.bg_color === "string" && req.body.bg_color.trim() ? req.body.bg_color.trim().slice(0, 120) : null;
        const songTitle = typeof req.body?.song_title === "string" ? req.body.song_title.trim() || null : null;
        const songArtist = typeof req.body?.song_artist === "string" ? req.body.song_artist.trim() || null : null;
        const songUrl = sanitizeUrl(req.body?.song_url);
        const createdAt = /* @__PURE__ */ new Date();
        const expiresAt = new Date(createdAt.getTime() + durationHours * 60 * 60 * 1e3).toISOString();
        const storyInsert = {
          player_id: me.id,
          media_url: mediaUrl,
          media_type: mediaType,
          created_at: createdAt.toISOString(),
          expires_at: expiresAt
        };
        if (caps.storiesTelegramId && me.telegram_id) storyInsert.telegram_id = me.telegram_id;
        if (caps.storiesUsername) storyInsert.username = me.username;
        if (caps.storiesFullName) storyInsert.full_name = me.full_name || me.name;
        if (caps.storiesAvatarUrl) storyInsert.avatar_url = me.avatar_url || null;
        if (caps.storiesText) storyInsert.text = rawText || null;
        if (caps.storiesCaption) storyInsert.caption = rawText || null;
        if (caps.storiesBgColor) storyInsert.bg_color = bgColor;
        if (caps.storiesDurationHours) storyInsert.duration_hours = durationHours;
        if (caps.storiesIsDeleted) storyInsert.is_deleted = false;
        if (caps.storiesSongTitle) {
          storyInsert.song_title = songTitle;
          storyInsert.song_artist = songArtist;
          storyInsert.song_url = songUrl;
        }
        const songCoverUrl = sanitizeUrl(req.body?.song_cover_url);
        const { data: story, error } = await sb.from("stories").insert(storyInsert).select("*").single();
        if (error) throw error;
        if (songUrl) {
          await sb.from("notifications").insert({
            user_id: null,
            to_player_id: null,
            from_player_id: me.id,
            type: "story_meta",
            title: story.id,
            message: JSON.stringify({
              song_title: songTitle || "Lagu Pilihan",
              song_artist: songArtist || "Nongkrong Zone",
              song_url: songUrl,
              song_cover_url: songCoverUrl
            }),
            post_id: null,
            is_read: true
          }).then(
            () => null,
            () => null
          );
        }
        invalidateStoriesCache();
        broadcastToAll("story:updated", { reason: "created", player_id: me.id });
        return res.status(201).json({
          story: {
            ...story,
            text: story.text ?? story.caption ?? (rawText || null),
            caption: story.caption ?? story.text ?? (rawText || null),
            bg_color: story.bg_color ?? bgColor,
            duration_hours: story.duration_hours ?? durationHours,
            song_title: story.song_title ?? songTitle,
            song_artist: story.song_artist ?? songArtist,
            song_url: story.song_url ?? songUrl,
            song_cover_url: songCoverUrl,
            player: me
          }
        });
      } catch (err) {
        const msg = String(err?.message || "Gagal membuat story");
        if (msg.toLowerCase().includes("row-level security")) {
          return res.status(500).json({
            error: "Supabase RLS memblokir INSERT ke tabel stories. Tambahkan SUPABASE_SERVICE_ROLE_KEY di Secrets atau izinkan policy INSERT tabel stories di Supabase."
          });
        }
        return res.status(500).json({ error: msg });
      }
    });
    app.delete("/api/stories/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const storyId = req.params.id;
        if (!isUuid(storyId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: existing } = await sb.from("stories").select("*").eq("id", storyId).maybeSingle();
        if (!existing) return res.status(404).json({ error: "Story tidak ditemukan" });
        const isStoryOwner = existing.player_id && existing.player_id === me.id || existing.telegram_id && me.telegram_id && Number(existing.telegram_id) === Number(me.telegram_id);
        if (!isStoryOwner && !me.is_owner) {
          return res.status(403).json({ error: "Akses ditolak" });
        }
        if (caps.storiesIsDeleted) {
          const { error } = await sb.from("stories").update({ is_deleted: true }).eq("id", storyId);
          if (error) throw error;
        } else {
          const { error } = await sb.from("stories").delete().eq("id", storyId);
          if (error) throw error;
        }
        invalidateStoriesCache();
        broadcastToAll("story:updated", { reason: "deleted", id: storyId });
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menghapus story" });
      }
    });
    app.post("/api/stories/:id/view", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const storyId = req.params.id;
        if (!isUuid(storyId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: existingView } = await sb.from("story_views").select("id").eq("story_id", storyId).eq("player_id", me.id).maybeSingle();
        if (!existingView) {
          const { error: insErr } = await sb.from("story_views").insert({ story_id: storyId, player_id: me.id });
          if (insErr && !String(insErr.code || "")?.includes("23505")) {
            console.warn("[story_views insert]", insErr.message);
          }
          invalidateStoriesCache();
        }
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal mencatat view story" });
      }
    });
    app.get("/api/stories/:id/views", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await ensureOwnerAndResolvePlayer(sb, req);
        const storyId = req.params.id;
        if (!isUuid(storyId)) return res.status(400).json({ error: "ID tidak valid" });
        const [{ data: viewRows }, { data: reactRows }] = await Promise.all([
          sb.from("story_views").select("*").eq("story_id", storyId),
          sb.from("story_reacts").select("*").eq("story_id", storyId).order("created_at", { ascending: false })
        ]);
        const allIds = [
          ...(viewRows || []).map((v) => v.player_id),
          ...(reactRows || []).map((r) => r.player_id)
        ];
        const pMap = await getPlayersMap(sb, allIds);
        return res.json({
          viewers: (viewRows || []).map((v) => ({ ...v, player: pMap.get(v.player_id) || null })),
          reacts: (reactRows || []).map((r) => ({ ...r, player: pMap.get(r.player_id) || null }))
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat penonton story" });
      }
    });
    app.post("/api/stories/:id/react", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const storyId = req.params.id;
        const emoji = typeof req.body?.emoji === "string" ? req.body.emoji.trim().slice(0, 12) : "";
        if (!isUuid(storyId) || !emoji) return res.status(400).json({ error: "Emoji tidak valid" });
        const { data: story } = await sb.from("stories").select("id, player_id").eq("id", storyId).eq("is_deleted", false).maybeSingle();
        if (!story) return res.status(404).json({ error: "Story tidak ditemukan" });
        const { data: react, error } = await sb.from("story_reacts").insert({ story_id: storyId, player_id: me.id, emoji }).select("*").single();
        if (error) throw error;
        if (story.player_id !== me.id) {
          const { data: notif } = await sb.from("notifications").insert({
            to_player_id: story.player_id,
            from_player_id: me.id,
            type: "story_react",
            title: `@${me.username} bereaksi ${emoji} ke story kamu`,
            is_read: false
          }).select("*").single();
          if (notif) {
            broadcastToPlayer(story.player_id, "notification:new", { ...notif, from_player: me });
          }
        }
        invalidateStoriesCache();
        return res.status(201).json({ react: { ...react, player: me } });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal react story" });
      }
    });
    app.post("/api/stories/:id/reply", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const storyId = req.params.id;
        const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
        if (!isUuid(storyId) || !text) return res.status(400).json({ error: "Balasan tidak boleh kosong" });
        const { data: story } = await sb.from("stories").select("*").eq("id", storyId).eq("is_deleted", false).maybeSingle();
        if (!story) return res.status(404).json({ error: "Story tidak ditemukan" });
        const blocks = await getBlockedSet(sb, me.id);
        if (blocks.anyBlocked.has(story.player_id)) {
          return res.status(403).json({ error: "Pengguna diblokir" });
        }
        const { data: message, error } = await sb.from("messages").insert({
          sender_id: me.id,
          receiver_id: story.player_id,
          group_id: null,
          text: `[Balas Story] ${text}`,
          media_url: story.media_url,
          media_type: story.media_type,
          is_deleted_for_all: false,
          deleted_for_user_ids: [],
          is_read: false
        }).select("*").single();
        if (error) throw error;
        const hydratedMsg = { ...message, sender: me, delivered: isPlayerOnline(story.player_id) };
        broadcastToPlayer(story.player_id, "message:new", hydratedMsg);
        broadcastToPlayer(me.id, "message:new", hydratedMsg);
        if (story.player_id !== me.id) {
          void recordChatStreakActivity(sb, {
            targetType: "dm",
            targetId: story.player_id,
            senderId: me.id,
            participantIds: [me.id, story.player_id]
          }).catch(() => {
          });
          const { data: notif } = await sb.from("notifications").insert({
            to_player_id: story.player_id,
            from_player_id: me.id,
            type: "story_reply",
            title: `@${me.username} membalas story kamu: "${text.slice(0, 40)}"`,
            is_read: false
          }).select("*").single();
          if (notif) {
            broadcastToPlayer(story.player_id, "notification:new", { ...notif, from_player: me });
          }
        }
        return res.status(201).json({ message: hydratedMsg, peer_id: story.player_id });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal membalas story" });
      }
    });
    app.get("/api/chat/conversations", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        await ensurePresenceCaches(sb);
        const blocks = await getBlockedSet(sb, me.id);
        const [{ data: dmRows }, { data: myGroupRows }, { data: pinAndHiddenRows }] = await Promise.all([
          sb.from("messages").select("*").is("group_id", null).or(`sender_id.eq.${me.id},receiver_id.eq.${me.id}`).order("created_at", { ascending: false }).limit(300),
          sb.from("group_members").select("group_id").eq("player_id", me.id),
          sb.from("notifications").select("type, message, created_at").in("type", ["chat_pin", "chat_hidden"]).eq("from_player_id", me.id)
        ]);
        const chatPinMap = /* @__PURE__ */ new Map();
        const chatHiddenMap = /* @__PURE__ */ new Map();
        for (const pr of pinAndHiddenRows || []) {
          if (typeof pr.message === "string" && pr.message) {
            if (pr.type === "chat_pin") {
              chatPinMap.set(pr.message, pr.created_at || (/* @__PURE__ */ new Date()).toISOString());
            } else if (pr.type === "chat_hidden") {
              chatHiddenMap.set(pr.message, pr.created_at || (/* @__PURE__ */ new Date()).toISOString());
            }
          }
        }
        const dmByPeer = /* @__PURE__ */ new Map();
        for (const m of dmRows || []) {
          if (m.is_deleted_for_all) continue;
          const deletedFor = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
          if (deletedFor.includes(me.id)) continue;
          const peerId = m.sender_id === me.id ? m.receiver_id : m.sender_id;
          if (!peerId) continue;
          if (!dmByPeer.has(peerId)) {
            dmByPeer.set(peerId, { lastMessage: m, unreadCount: 0 });
          }
          if (m.receiver_id === me.id && !m.is_read && !blocks.anyBlocked.has(peerId)) {
            dmByPeer.get(peerId).unreadCount += 1;
          }
        }
        const groupIds = Array.from(new Set((myGroupRows || []).map((g) => g.group_id)));
        let groupsData = [];
        let allMembersRows = [];
        let groupMsgs = [];
        if (groupIds.length > 0) {
          const [gRes, gmRes, msgRes] = await Promise.all([
            sb.from("chat_groups").select("*").in("id", groupIds),
            sb.from("group_members").select("*").in("group_id", groupIds),
            sb.from("messages").select("*").in("group_id", groupIds).order("created_at", { ascending: false }).limit(300)
          ]);
          groupsData = gRes.data || [];
          allMembersRows = gmRes.data || [];
          groupMsgs = msgRes.data || [];
        }
        const peerIds = Array.from(dmByPeer.keys());
        const memberPlayerIds = allMembersRows.map((m) => m.player_id);
        const dmRoomKeys = peerIds.map((pid) => resolveRoomAppearanceKey(me.id, "dm", pid));
        const groupRoomKeys = groupsData.map((g) => resolveRoomAppearanceKey(me.id, "group", g.id));
        const [playersMap, streakStatesMap, myRestoreUsed] = await Promise.all([
          getPlayersMap(sb, [...peerIds, ...memberPlayerIds]),
          loadRoomStreaksMap(sb, [...dmRoomKeys, ...groupRoomKeys]),
          getMonthlyRestoreUsed(sb, me.id)
        ]);
        const conversations = [];
        for (const [peerId, info] of dmByPeer.entries()) {
          const peer = playersMap.get(peerId);
          if (!peer) continue;
          const hasBlockedMe = blocks.blockedMe.has(peerId);
          const isBlockedByMe = blocks.blockedByMe.has(peerId);
          const displayPeer = hasBlockedMe ? {
            ...peer,
            name: "Pengguna tidak ditemukan",
            full_name: "Pengguna tidak ditemukan",
            avatar_url: null,
            telegram_avatar_url: null,
            bio: "",
            border_id: null,
            is_owner: false,
            role: "user",
            is_online: false,
            last_seen_at: null,
            online_status_hidden: true,
            has_blocked_me: true,
            is_blocked_by_me: isBlockedByMe
          } : attachPresenceToPlayer(
            {
              ...peer,
              has_blocked_me: false,
              is_blocked_by_me: isBlockedByMe
            },
            me
          );
          const pinnedAt = chatPinMap.get(`dm:${peerId}`) || null;
          const rk = resolveRoomAppearanceKey(me.id, "dm", peerId);
          const streakView = buildClientStreakInfo(
            streakStatesMap.get(rk) || createEmptyStreakState(rk, "dm"),
            { targetType: "dm", targetId: peerId, viewerId: me.id, peerId, monthlyRestoreUsed: myRestoreUsed }
          );
          conversations.push({
            type: "dm",
            id: peerId,
            peer: displayPeer,
            last_message: {
              ...info.lastMessage,
              delivered: isPlayerOnline(peerId) || info.lastMessage.is_read
            },
            unread_count: info.unreadCount,
            is_pinned: Boolean(pinnedAt),
            pinned_at: pinnedAt,
            streak: streakView
          });
        }
        for (const g of groupsData) {
          const members = allMembersRows.filter((m) => m.group_id === g.id).map((m) => playersMap.get(m.player_id)).filter(Boolean).map((m) => attachPresenceToPlayer(m, me));
          const lastRaw = groupMsgs.find((m) => {
            if (m.group_id !== g.id) return false;
            if (m.is_deleted_for_all) return false;
            const deletedFor = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
            return !deletedFor.includes(me.id);
          });
          const hiddenAt = chatHiddenMap.get(`group:${g.id}`) || null;
          if (hiddenAt) {
            const lastMs = lastRaw?.created_at ? new Date(lastRaw.created_at).getTime() : 0;
            const hiddenMs = new Date(hiddenAt).getTime();
            if (!lastRaw || lastMs <= hiddenMs) {
              continue;
            }
          }
          const pinnedAt = chatPinMap.get(`group:${g.id}`) || null;
          const grk = resolveRoomAppearanceKey(me.id, "group", g.id);
          const groupStreakView = buildClientStreakInfo(
            streakStatesMap.get(grk) || createEmptyStreakState(grk, "group"),
            { targetType: "group", targetId: g.id, viewerId: me.id, monthlyRestoreUsed: myRestoreUsed }
          );
          conversations.push({
            type: "group",
            id: g.id,
            group: { ...g, members, streak: groupStreakView },
            last_message: lastRaw || null,
            unread_count: 0,
            is_pinned: Boolean(pinnedAt),
            pinned_at: pinnedAt,
            streak: groupStreakView
          });
        }
        conversations.sort((a, b) => {
          const ap = a.is_pinned ? 1 : 0;
          const bp = b.is_pinned ? 1 : 0;
          if (ap !== bp) return bp - ap;
          if (ap && bp) {
            const pa = new Date(a.pinned_at || 0).getTime();
            const pb = new Date(b.pinned_at || 0).getTime();
            const ma = new Date(a.last_message?.created_at || a.group?.created_at || 0).getTime();
            const mb = new Date(b.last_message?.created_at || b.group?.created_at || 0).getTime();
            return Math.max(mb, pb) - Math.max(ma, pa);
          }
          const ta = a.last_message?.created_at || a.group?.created_at || "";
          const tb = b.last_message?.created_at || b.group?.created_at || "";
          return tb.localeCompare(ta);
        });
        return res.json({ conversations });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat obrolan" });
      }
    });
    app.post("/api/chat/pin", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetType = req.body?.target_type === "group" ? "group" : req.body?.target_type === "dm" ? "dm" : null;
        const targetId = typeof req.body?.target_id === "string" ? req.body.target_id.trim() : "";
        if (!targetType || !isUuid(targetId)) {
          return res.status(400).json({ error: "Target obrolan tidak valid" });
        }
        const key = `${targetType}:${targetId}`;
        const { data: existingPins } = await sb.from("notifications").select("id").eq("type", "chat_pin").eq("from_player_id", me.id).eq("message", key);
        if (existingPins && existingPins.length > 0) {
          await sb.from("notifications").delete().eq("type", "chat_pin").eq("from_player_id", me.id).eq("message", key);
          return res.json({ ok: true, is_pinned: false, pinned_at: null });
        }
        const { data: inserted, error: insErr } = await sb.from("notifications").insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: "chat_pin",
          title: targetType,
          message: key,
          post_id: null,
          is_read: true
        }).select("created_at").single();
        if (insErr) throw insErr;
        return res.json({
          ok: true,
          is_pinned: true,
          pinned_at: inserted?.created_at || (/* @__PURE__ */ new Date()).toISOString()
        });
      } catch (err) {
        if (err?.status === 401) return res.status(401).json({ error: err.message });
        return res.status(500).json({ error: err?.message || "Gagal menyematkan obrolan" });
      }
    });
    app.delete("/api/chat/conversations/:targetType/:targetId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetType = req.params.targetType === "dm" ? "dm" : req.params.targetType === "group" ? "group" : null;
        const targetId = typeof req.params.targetId === "string" ? req.params.targetId.trim() : "";
        if (!targetType || !isUuid(targetId)) {
          return res.status(400).json({ error: "Target obrolan tidak valid" });
        }
        const key = `${targetType}:${targetId}`;
        await sb.from("notifications").delete().eq("type", "chat_pin").eq("from_player_id", me.id).eq("message", key);
        if (targetType === "dm") {
          const { data: msgRows } = await sb.from("messages").select("id, deleted_for_user_ids").is("group_id", null).or(
            `and(sender_id.eq.${me.id},receiver_id.eq.${targetId}),and(sender_id.eq.${targetId},receiver_id.eq.${me.id})`
          );
          const toUpdate = (msgRows || []).filter((m) => {
            const arr = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
            return !arr.includes(me.id);
          });
          await Promise.all(
            toUpdate.map((m) => {
              const arr = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
              return sb.from("messages").update({ deleted_for_user_ids: [...arr, me.id] }).eq("id", m.id);
            })
          );
        } else {
          const { data: msgRows } = await sb.from("messages").select("id, deleted_for_user_ids").eq("group_id", targetId);
          const toUpdate = (msgRows || []).filter((m) => {
            const arr = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
            return !arr.includes(me.id);
          });
          await Promise.all(
            toUpdate.map((m) => {
              const arr = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
              return sb.from("messages").update({ deleted_for_user_ids: [...arr, me.id] }).eq("id", m.id);
            })
          );
          await sb.from("notifications").delete().eq("type", "chat_hidden").eq("from_player_id", me.id).eq("message", key);
          await sb.from("notifications").insert({
            user_id: null,
            to_player_id: null,
            from_player_id: me.id,
            type: "chat_hidden",
            title: "group",
            message: key,
            post_id: null,
            is_read: true
          });
        }
        return res.json({ ok: true });
      } catch (err) {
        if (err?.status === 401) return res.status(401).json({ error: err.message });
        return res.status(500).json({ error: err?.message || "Gagal menghapus obrolan" });
      }
    });
    app.get("/api/chat/dm/:peerId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        await ensurePresenceCaches(sb);
        const peerId = req.params.peerId;
        if (!isUuid(peerId)) return res.status(400).json({ error: "ID tidak valid" });
        const blocks = await getBlockedSet(sb, me.id);
        const { data: peer } = await sb.from("players").select("*").eq("id", peerId).maybeSingle();
        if (!peer) return res.status(404).json({ error: "Pengguna tidak ditemukan" });
        const normalizedPeer = attachPresenceToPlayer(normalizePlayer(peer), me);
        if (blocks.anyBlocked.has(peerId)) {
          const hasBlockedMe = blocks.blockedMe.has(peerId);
          return res.json({
            peer: hasBlockedMe ? {
              ...normalizedPeer,
              name: "Pengguna tidak ditemukan",
              full_name: "Pengguna tidak ditemukan",
              avatar_url: null,
              telegram_avatar_url: null,
              bio: "",
              border_id: null,
              is_owner: false,
              role: "user",
              is_online: false,
              last_seen_at: null,
              online_status_hidden: true,
              is_blocked_by_me: blocks.blockedByMe.has(peerId),
              has_blocked_me: true
            } : {
              ...normalizedPeer,
              is_blocked_by_me: blocks.blockedByMe.has(peerId),
              has_blocked_me: false
            },
            messages: [],
            blocked: true
          });
        }
        const readAt = (/* @__PURE__ */ new Date()).toISOString();
        const { data: updatedRead } = await sb.from("messages").update({ is_read: true, read_at: readAt }).eq("sender_id", peerId).eq("receiver_id", me.id).is("group_id", null).eq("is_read", false).select("id");
        if (updatedRead && updatedRead.length > 0) {
          broadcastToPlayer(peerId, "chat:read", {
            reader_id: me.id,
            peer_id: me.id,
            read_at: readAt,
            message_ids: updatedRead.map((u) => u.id)
          });
        }
        const { data: rawMsgs, error } = await sb.from("messages").select("*").is("group_id", null).or(`and(sender_id.eq.${me.id},receiver_id.eq.${peerId}),and(sender_id.eq.${peerId},receiver_id.eq.${me.id})`).order("created_at", { ascending: true }).limit(200);
        if (error) throw error;
        const roomKey = resolveRoomAppearanceKey(me.id, "dm", peerId);
        const [messages, appearance, rawStreak, restoreUsed] = await Promise.all([
          hydrateMessages(sb, rawMsgs || [], me.id),
          loadRoomChatAppearance(sb, roomKey),
          loadRoomStreakState(sb, roomKey, "dm"),
          getMonthlyRestoreUsed(sb, me.id)
        ]);
        const streak = buildClientStreakInfo(rawStreak, {
          targetType: "dm",
          targetId: peerId,
          viewerId: me.id,
          peerId,
          monthlyRestoreUsed: restoreUsed
        });
        return res.json({ peer: normalizedPeer, messages, blocked: false, appearance, roomKey, streak });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat chat" });
      }
    });
    app.get("/api/chat/groups/:groupId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        await ensurePresenceCaches(sb);
        const groupId = req.params.groupId;
        if (!isUuid(groupId)) return res.status(400).json({ error: "ID grup tidak valid" });
        const { data: membership } = await sb.from("group_members").select("id").eq("group_id", groupId).eq("player_id", me.id).maybeSingle();
        if (!membership) return res.status(403).json({ error: "Kamu bukan anggota grup ini" });
        const groupRoomKey = resolveRoomAppearanceKey(me.id, "group", groupId);
        const [{ data: group }, { data: memberRows }, { data: rawMsgs }, appearance, rawStreak, restoreUsed] = await Promise.all([
          sb.from("chat_groups").select("*").eq("id", groupId).maybeSingle(),
          sb.from("group_members").select("player_id").eq("group_id", groupId),
          sb.from("messages").select("*").eq("group_id", groupId).order("created_at", { ascending: true }).limit(200),
          loadRoomChatAppearance(sb, groupRoomKey),
          loadRoomStreakState(sb, groupRoomKey, "group"),
          getMonthlyRestoreUsed(sb, me.id)
        ]);
        if (!group) return res.status(404).json({ error: "Grup tidak ditemukan" });
        const playersMap = await getPlayersMap(
          sb,
          (memberRows || []).map((m) => m.player_id)
        );
        const members = Array.from(playersMap.values()).map((m) => attachPresenceToPlayer(m, me));
        const messages = await hydrateMessages(sb, rawMsgs || [], me.id);
        const streak = buildClientStreakInfo(rawStreak, {
          targetType: "group",
          targetId: groupId,
          viewerId: me.id,
          monthlyRestoreUsed: restoreUsed
        });
        return res.json({
          group: { ...group, members, streak },
          messages,
          appearance,
          roomKey: groupRoomKey,
          streak
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat grup" });
      }
    });
    const ALLOWED_CHAT_THEME_IDS = /* @__PURE__ */ new Set([
      "cotton-candy",
      "sakura-milk",
      "peach-boba",
      "lavender-cloud",
      "matcha-berry",
      "midnight-cyber",
      "emerald-tactical",
      "crimson-carbon",
      "cobalt-storm",
      "noir-gold"
    ]);
    const ALLOWED_CHAT_WALLPAPER_IDS = /* @__PURE__ */ new Set([
      "wp-sweet-ribbon",
      "wp-fluffy-cloud",
      "wp-sakura-breeze",
      "wp-strawberry-boba",
      "wp-butterfly-garden",
      "wp-topo-stealth",
      "wp-nebula-orbit",
      "wp-ocean-waves",
      "wp-cyber-trace",
      "wp-arctic-aurora"
    ]);
    function resolveRoomAppearanceKey(myId, targetType, targetId) {
      if (targetType === "group") return `group:${targetId}`;
      return `dm:${[myId, targetId].sort().join(":")}`;
    }
    const STREAK_MONTHLY_RESTORE_LIMIT = 5;
    const STREAK_UNLOCK_DAYS = 1;
    const STREAK_REWARD_TARGET = 200;
    const STREAK_REWARD_COINS = 200;
    const STREAK_RESTORE_WINDOW_DAYS = 7;
    const streakRoomLockMap = /* @__PURE__ */ new Map();
    function withRoomStreakLock(roomKey, fn) {
      const prev = streakRoomLockMap.get(roomKey) || Promise.resolve();
      const next = prev.then(fn, fn);
      streakRoomLockMap.set(
        roomKey,
        next.catch(() => {
        })
      );
      return next;
    }
    function getWibDateKey(dateInput = Date.now()) {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(new Date(dateInput));
    }
    function shiftYmdDays(ymd, deltaDays) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || "").trim());
      if (!m) return getWibDateKey();
      const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays));
      const y = dt.getUTCFullYear();
      const mo = String(dt.getUTCMonth() + 1).padStart(2, "0");
      const d = String(dt.getUTCDate()).padStart(2, "0");
      return `${y}-${mo}-${d}`;
    }
    function getWibMonthKey(dateInput = Date.now()) {
      return getWibDateKey(dateInput).slice(0, 7);
    }
    function createEmptyStreakState(roomKey, targetType) {
      return {
        room_key: roomKey,
        target_type: targetType,
        streak_count: 0,
        best_streak: 0,
        last_completed_day: null,
        today_day: null,
        today_senders: [],
        broken_streak: 0,
        broken_at_day: null,
        reward_200_claimed: false,
        pet_name: "Mochi-Bi",
        pet_pats: 0,
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
    function normalizeStoredStreakState(raw, roomKey, targetType) {
      const base = createEmptyStreakState(roomKey, targetType);
      if (!raw || typeof raw !== "object") return base;
      return {
        room_key: roomKey,
        target_type: raw.target_type === "group" ? "group" : targetType,
        streak_count: Math.max(0, Math.trunc(Number(raw.streak_count || 0))),
        best_streak: Math.max(0, Math.trunc(Number(raw.best_streak || 0))),
        last_completed_day: typeof raw.last_completed_day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.last_completed_day) ? raw.last_completed_day : null,
        today_day: typeof raw.today_day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.today_day) ? raw.today_day : null,
        today_senders: Array.isArray(raw.today_senders) ? Array.from(new Set(raw.today_senders.map((id) => String(id)).filter(Boolean))) : [],
        broken_streak: Math.max(0, Math.trunc(Number(raw.broken_streak || 0))),
        broken_at_day: typeof raw.broken_at_day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.broken_at_day) ? raw.broken_at_day : null,
        reward_200_claimed: Boolean(raw.reward_200_claimed),
        pet_name: typeof raw.pet_name === "string" && raw.pet_name.trim() ? raw.pet_name.trim().slice(0, 24) : "Mochi-Bi",
        pet_pats: Math.max(0, Math.trunc(Number(raw.pet_pats || 0))),
        updated_at: typeof raw.updated_at === "string" ? raw.updated_at : base.updated_at
      };
    }
    function rollStreakExpiration(state, todayStr = getWibDateKey()) {
      const yesterdayStr = shiftYmdDays(todayStr, -1);
      const next = {
        ...state,
        today_senders: state.today_day === todayStr ? [...state.today_senders] : [],
        today_day: state.today_day === todayStr ? todayStr : null
      };
      const requiredTodaySenders = next.target_type === "dm" ? 2 : 3;
      if (next.last_completed_day === todayStr && next.today_senders.length < requiredTodaySenders) {
        if (next.streak_count <= 1) {
          next.streak_count = 0;
          if (next.best_streak <= 1) next.best_streak = 0;
          next.last_completed_day = null;
        } else {
          next.streak_count = Math.max(1, next.streak_count - 1);
          next.last_completed_day = yesterdayStr;
        }
      }
      if (next.last_completed_day && next.last_completed_day < yesterdayStr) {
        if (next.streak_count >= STREAK_UNLOCK_DAYS) {
          next.broken_streak = Math.max(next.broken_streak, next.streak_count);
          next.broken_at_day = shiftYmdDays(next.last_completed_day, 2);
        } else {
          next.reward_200_claimed = false;
        }
        next.streak_count = 0;
      }
      if (next.broken_streak >= STREAK_UNLOCK_DAYS && next.broken_at_day && todayStr > shiftYmdDays(next.broken_at_day, STREAK_RESTORE_WINDOW_DAYS)) {
        next.broken_streak = 0;
        next.broken_at_day = null;
        next.reward_200_claimed = false;
      }
      return next;
    }
    function buildClientStreakInfo(rawState, opts) {
      const todayStr = getWibDateKey();
      const state = rollStreakExpiration(rawState, todayStr);
      const isActive = state.streak_count >= STREAK_UNLOCK_DAYS;
      const displayStreak = isActive ? state.streak_count : 0;
      const daysUntilUnlock = !isActive && state.streak_count > 0 ? Math.max(0, STREAK_UNLOCK_DAYS - state.streak_count) : 0;
      const todaySenders = state.today_day === todayStr ? state.today_senders : [];
      const requiredTodaySenders = opts.targetType === "dm" ? 2 : 3;
      const todayCompleted = state.last_completed_day === todayStr && todaySenders.length >= requiredTodaySenders;
      const canRestore = state.broken_streak >= STREAK_UNLOCK_DAYS && !isActive;
      const restoreUsed = Math.max(0, Math.min(STREAK_MONTHLY_RESTORE_LIMIT, opts.monthlyRestoreUsed));
      const restoreRemaining = Math.max(0, STREAK_MONTHLY_RESTORE_LIMIT - restoreUsed);
      let petStage = "egg";
      let petMood = "sleeping";
      if (isActive) {
        if (state.streak_count >= 200) petStage = "royal";
        else if (state.streak_count >= 50) petStage = "aura";
        else if (state.streak_count >= 14) petStage = "scarf";
        else if (state.streak_count >= 3) petStage = "spark";
        else petStage = "hatch";
        petMood = todayCompleted ? "happy" : "waiting";
      } else if (canRestore) {
        petStage = "broken";
        petMood = "broken";
      }
      return {
        room_key: state.room_key,
        target_type: opts.targetType,
        target_id: opts.targetId,
        streak_count: state.streak_count,
        display_streak: displayStreak,
        is_active: isActive,
        days_until_unlock: daysUntilUnlock,
        best_streak: Math.max(state.best_streak, state.streak_count),
        last_completed_day: state.last_completed_day,
        today_day: todayStr,
        today_completed: todayCompleted,
        today_senders: todaySenders,
        required_today_senders: requiredTodaySenders,
        i_sent_today: todaySenders.includes(opts.viewerId),
        peer_sent_today: opts.peerId ? todaySenders.includes(opts.peerId) : void 0,
        can_restore: canRestore,
        broken_streak: canRestore ? state.broken_streak : 0,
        broken_at_day: canRestore ? state.broken_at_day : null,
        monthly_restore_limit: STREAK_MONTHLY_RESTORE_LIMIT,
        monthly_restore_used: restoreUsed,
        monthly_restore_remaining: restoreRemaining,
        reward_200_claimed: state.reward_200_claimed,
        reward_200_just_unlocked: Boolean(opts.justUnlocked200),
        milestone_unlocked: opts.milestoneUnlocked ?? null,
        pet_stage: petStage,
        pet_name: state.pet_name || "Mochi-Bi",
        pet_mood: petMood,
        pet_pats: state.pet_pats || 0,
        updated_at: state.updated_at
      };
    }
    async function loadRoomStreakState(sb, roomKey, targetType) {
      const { data: row } = await sb.from("notifications").select("message").eq("type", "chat_streak").eq("title", roomKey).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!row || typeof row.message !== "string") {
        return createEmptyStreakState(roomKey, targetType);
      }
      try {
        return normalizeStoredStreakState(JSON.parse(row.message), roomKey, targetType);
      } catch {
        return createEmptyStreakState(roomKey, targetType);
      }
    }
    async function loadRoomStreaksMap(sb, roomKeys) {
      const map = /* @__PURE__ */ new Map();
      const uniqueKeys = Array.from(new Set(roomKeys.filter(Boolean)));
      if (uniqueKeys.length === 0) return map;
      const { data: rows } = await sb.from("notifications").select("title, message, created_at").eq("type", "chat_streak").in("title", uniqueKeys).order("created_at", { ascending: false });
      for (const r of rows || []) {
        const rk = String(r.title || "").trim();
        if (!rk || map.has(rk) || typeof r.message !== "string") continue;
        const targetType = rk.startsWith("group:") ? "group" : "dm";
        try {
          map.set(rk, normalizeStoredStreakState(JSON.parse(r.message), rk, targetType));
        } catch {
        }
      }
      return map;
    }
    async function saveRoomStreakState(sb, actorId, state) {
      const payload = {
        ...state,
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      await sb.from("notifications").delete().eq("type", "chat_streak").eq("title", payload.room_key);
      const { error } = await sb.from("notifications").insert({
        user_id: null,
        to_player_id: null,
        from_player_id: actorId,
        type: "chat_streak",
        title: payload.room_key,
        message: JSON.stringify(payload),
        post_id: null,
        is_read: true
      });
      if (error) {
        console.warn("[chat_streak save warning]", error.message);
      }
    }
    async function getMonthlyRestoreUsed(sb, playerId, monthKey = getWibMonthKey()) {
      const { data: rows } = await sb.from("notifications").select("message").eq("type", "streak_restore_quota").eq("from_player_id", playerId).eq("title", monthKey).order("created_at", { ascending: false }).limit(1);
      const raw = rows?.[0]?.message;
      if (!raw) return 0;
      try {
        const parsed = JSON.parse(raw);
        return Math.max(0, Math.trunc(Number(parsed?.used || 0)));
      } catch {
        const num = Number(raw);
        return Number.isFinite(num) ? Math.max(0, Math.trunc(num)) : 0;
      }
    }
    async function setMonthlyRestoreUsed(sb, playerId, used, monthKey = getWibMonthKey()) {
      await sb.from("notifications").delete().eq("type", "streak_restore_quota").eq("from_player_id", playerId).eq("title", monthKey);
      await sb.from("notifications").insert({
        user_id: null,
        to_player_id: null,
        from_player_id: playerId,
        type: "streak_restore_quota",
        title: monthKey,
        message: JSON.stringify({ used, month: monthKey, updated_at: (/* @__PURE__ */ new Date()).toISOString() }),
        post_id: null,
        is_read: true
      });
    }
    async function award200StreakCoins(sb, opts) {
      const uniqueIds = Array.from(new Set(opts.participantIds.filter(isUuid)));
      if (uniqueIds.length === 0) return;
      const { data: playerRows } = await sb.from("players").select("*").in("id", uniqueIds);
      const label = opts.targetType === "dm" ? `\u{1F389} Streak Chat Pribadi ${opts.streakCount} Hari! +${STREAK_REWARD_COINS} Coin` : `\u{1F389} Streak Grup ${opts.streakCount} Hari! +${STREAK_REWARD_COINS} Coin`;
      await Promise.allSettled(
        (playerRows || []).map(async (pRow) => {
          const currentCoins = Number(pRow.coins ?? pRow.balance ?? 0);
          const isOwnerAcc = isUnlimitedOwner(pRow);
          const nextCoins = isOwnerAcc ? OWNER_COINS2 : currentCoins + STREAK_REWARD_COINS;
          const updatedPlayer = await updatePlayerCoinsAndBalance(sb, pRow.id, nextCoins);
          await recordTransferTransaction(sb, {
            senderId: pRow.id,
            recipientId: pRow.id,
            amount: STREAK_REWARD_COINS,
            senderUsername: pRow.username || "system",
            recipientUsername: pRow.username || "player",
            txType: "streak_reward",
            note: `${opts.targetType === "dm" ? "DM" : "Grup"} ${opts.streakCount} Streak`
          });
          const notif = await insertNotificationSafe(sb, {
            toPlayerId: pRow.id,
            fromPlayerId: pRow.id,
            type: "transfer",
            title: "Bonus 200 Streak!",
            message: label
          });
          const notifId = notif?.id || crypto2.randomUUID();
          const normalizedUpdated = attachPresenceToPlayer(normalizePlayer(updatedPlayer || pRow), pRow);
          broadcastToPlayer(pRow.id, "coin:transfer_received", {
            notification_id: notifId,
            amount: STREAK_REWARD_COINS,
            new_coins: nextCoins,
            title: "Bonus 200 Streak!",
            message: label,
            from_player: compactPlayerForClient(normalizedUpdated)
          });
          if (notif) {
            broadcastToPlayer(pRow.id, "notification:new", {
              ...notif,
              from_player: compactPlayerForClient(normalizedUpdated)
            });
          }
          broadcastToPlayer(pRow.id, "player:updated", {
            player: compactPlayerForClient(normalizedUpdated, { includePrivate: true })
          });
        })
      );
    }
    async function broadcastStreakToParticipants(sb, state, opts) {
      const uniqueIds = Array.from(new Set(opts.participantIds.filter(isUuid)));
      await Promise.allSettled(
        uniqueIds.map(async (pid) => {
          const used = await getMonthlyRestoreUsed(sb, pid);
          const otherPeerId = opts.targetType === "dm" ? uniqueIds.find((id) => id !== pid) || opts.targetId : void 0;
          const streakView = buildClientStreakInfo(state, {
            targetType: opts.targetType,
            targetId: opts.targetType === "dm" ? otherPeerId || opts.targetId : opts.targetId,
            viewerId: pid,
            peerId: otherPeerId,
            monthlyRestoreUsed: used,
            justUnlocked200: opts.justUnlocked200,
            milestoneUnlocked: opts.milestoneUnlocked ?? null
          });
          broadcastToPlayer(pid, "chat:streak_updated", {
            roomKey: state.room_key,
            target_type: opts.targetType,
            target_id: opts.targetType === "dm" ? otherPeerId || opts.targetId : opts.targetId,
            streak: streakView,
            pet_patted_by: opts.petPattedBy || null,
            pet_patted_by_name: opts.petPattedByName || null
          });
        })
      );
    }
    async function recordChatStreakActivity(sb, opts) {
      const uniqueParticipants = Array.from(new Set(opts.participantIds.filter(isUuid)));
      const roomKey = opts.targetType === "group" ? `group:${opts.targetId}` : `dm:${uniqueParticipants.slice().sort().join(":")}`;
      return withRoomStreakLock(roomKey, async () => {
        const todayStr = getWibDateKey();
        const yesterdayStr = shiftYmdDays(todayStr, -1);
        const rawLoaded = await loadRoomStreakState(sb, roomKey, opts.targetType);
        const state = rollStreakExpiration(rawLoaded, todayStr);
        if (state.today_day !== todayStr) {
          state.today_day = todayStr;
          state.today_senders = [];
        }
        if (!state.today_senders.includes(opts.senderId)) {
          state.today_senders.push(opts.senderId);
        }
        const dmCompleted = opts.targetType === "dm" && state.today_senders.length >= 2;
        const groupReqCount = 3;
        const groupCompleted = opts.targetType === "group" && state.today_senders.length >= groupReqCount;
        let justUnlocked200 = false;
        let milestoneUnlocked = null;
        if ((dmCompleted || groupCompleted) && state.last_completed_day !== todayStr) {
          if (state.last_completed_day === yesterdayStr) {
            state.streak_count = Math.max(1, state.streak_count + 1);
          } else {
            state.streak_count = 1;
            state.reward_200_claimed = false;
            state.broken_streak = 0;
            state.broken_at_day = null;
          }
          state.last_completed_day = todayStr;
          state.best_streak = Math.max(state.best_streak, state.streak_count);
          if (state.streak_count >= STREAK_UNLOCK_DAYS) {
            state.broken_streak = 0;
            state.broken_at_day = null;
          }
          if (state.streak_count >= 10 && state.streak_count % 10 === 0) {
            milestoneUnlocked = state.streak_count;
          }
          if (state.streak_count >= STREAK_REWARD_TARGET && !state.reward_200_claimed) {
            state.reward_200_claimed = true;
            justUnlocked200 = true;
          }
        }
        await saveRoomStreakState(sb, opts.senderId, state);
        if (justUnlocked200) {
          await award200StreakCoins(sb, {
            targetType: opts.targetType,
            targetId: opts.targetId,
            participantIds: uniqueParticipants,
            streakCount: state.streak_count
          });
        }
        await broadcastStreakToParticipants(sb, state, {
          targetType: opts.targetType,
          targetId: opts.targetId,
          participantIds: uniqueParticipants,
          justUnlocked200,
          milestoneUnlocked
        });
        const senderUsed = await getMonthlyRestoreUsed(sb, opts.senderId);
        const otherPeerId = opts.targetType === "dm" ? uniqueParticipants.find((id) => id !== opts.senderId) || opts.targetId : void 0;
        return buildClientStreakInfo(state, {
          targetType: opts.targetType,
          targetId: opts.targetId,
          viewerId: opts.senderId,
          peerId: otherPeerId,
          monthlyRestoreUsed: senderUsed,
          justUnlocked200,
          milestoneUnlocked
        });
      });
    }
    app.post("/api/chat/streak/restore", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetType = req.body?.target_type === "group" ? "group" : req.body?.target_type === "dm" ? "dm" : null;
        const targetId = typeof req.body?.target_id === "string" ? req.body.target_id.trim() : "";
        if (!targetType || !isUuid(targetId)) {
          return res.status(400).json({ error: "Target obrolan tidak valid" });
        }
        let participantIds = [];
        if (targetType === "group") {
          const { data: memberRows } = await sb.from("group_members").select("player_id").eq("group_id", targetId);
          participantIds = Array.from(new Set((memberRows || []).map((m) => String(m.player_id)).filter(isUuid)));
          if (!participantIds.includes(me.id)) {
            return res.status(403).json({ error: "Kamu bukan anggota grup ini" });
          }
        } else {
          const { data: peer } = await sb.from("players").select("id").eq("id", targetId).maybeSingle();
          if (!peer) return res.status(404).json({ error: "Pengguna tidak ditemukan" });
          participantIds = Array.from(/* @__PURE__ */ new Set([me.id, targetId]));
        }
        const roomKey = resolveRoomAppearanceKey(me.id, targetType, targetId);
        const result = await withRoomStreakLock(roomKey, async () => {
          const monthKey = getWibMonthKey();
          const used = await getMonthlyRestoreUsed(sb, me.id, monthKey);
          if (used >= STREAK_MONTHLY_RESTORE_LIMIT) {
            throw Object.assign(new Error("Jatah pemulihan api gratis bulan ini (5x) sudah habis."), { status: 400 });
          }
          const todayStr = getWibDateKey();
          const yesterdayStr = shiftYmdDays(todayStr, -1);
          const state = rollStreakExpiration(await loadRoomStreakState(sb, roomKey, targetType), todayStr);
          if (state.streak_count >= STREAK_UNLOCK_DAYS || state.broken_streak < STREAK_UNLOCK_DAYS) {
            throw Object.assign(new Error("Api streak tidak sedang padam atau sudah melewati batas pemulihan."), { status: 400 });
          }
          const requiredSenders = targetType === "dm" ? 2 : 3;
          const todayAlreadyMet = state.today_day === todayStr && state.today_senders.length >= requiredSenders;
          const restoredCount = state.broken_streak + (todayAlreadyMet ? 1 : 0);
          state.streak_count = Math.max(STREAK_UNLOCK_DAYS, restoredCount);
          state.best_streak = Math.max(state.best_streak, state.streak_count);
          state.last_completed_day = todayAlreadyMet ? todayStr : yesterdayStr;
          state.broken_streak = 0;
          state.broken_at_day = null;
          let justUnlocked200 = false;
          let milestoneUnlocked = null;
          if (todayAlreadyMet && state.streak_count >= 10 && state.streak_count % 10 === 0) {
            milestoneUnlocked = state.streak_count;
          }
          if (state.streak_count >= STREAK_REWARD_TARGET && !state.reward_200_claimed) {
            state.reward_200_claimed = true;
            justUnlocked200 = true;
          }
          const nextUsed = used + 1;
          await setMonthlyRestoreUsed(sb, me.id, nextUsed, monthKey);
          await saveRoomStreakState(sb, me.id, state);
          if (justUnlocked200) {
            await award200StreakCoins(sb, {
              targetType,
              targetId,
              participantIds,
              streakCount: state.streak_count
            });
          }
          await broadcastStreakToParticipants(sb, state, {
            targetType,
            targetId,
            participantIds,
            justUnlocked200,
            milestoneUnlocked
          });
          const peerId = targetType === "dm" ? targetId : void 0;
          return buildClientStreakInfo(state, {
            targetType,
            targetId,
            viewerId: me.id,
            peerId,
            monthlyRestoreUsed: nextUsed,
            justUnlocked200,
            milestoneUnlocked
          });
        });
        return res.json({ ok: true, streak: result });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal memulihkan api streak" });
      }
    });
    app.post("/api/chat/streak/pat", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetType = req.body?.target_type === "group" ? "group" : "dm";
        const targetId = typeof req.body?.target_id === "string" ? req.body.target_id.trim() : "";
        if (!isUuid(targetId)) return res.status(400).json({ error: "Target tidak valid" });
        let participantIds = [me.id, targetId];
        if (targetType === "group") {
          const { data: memberRows } = await sb.from("group_members").select("player_id").eq("group_id", targetId);
          participantIds = Array.from(new Set((memberRows || []).map((m) => String(m.player_id)).filter(isUuid)));
          if (!participantIds.includes(me.id)) {
            return res.status(403).json({ error: "Kamu bukan anggota grup ini" });
          }
        }
        const roomKey = resolveRoomAppearanceKey(me.id, targetType, targetId);
        const streakView = await withRoomStreakLock(roomKey, async () => {
          const state = rollStreakExpiration(await loadRoomStreakState(sb, roomKey, targetType));
          state.pet_pats = (state.pet_pats || 0) + 1;
          await saveRoomStreakState(sb, me.id, state);
          await broadcastStreakToParticipants(sb, state, {
            targetType,
            targetId,
            participantIds,
            petPattedBy: me.id,
            petPattedByName: me.name || me.username
          });
          const used = await getMonthlyRestoreUsed(sb, me.id);
          return buildClientStreakInfo(state, {
            targetType,
            targetId,
            viewerId: me.id,
            peerId: targetType === "dm" ? targetId : void 0,
            monthlyRestoreUsed: used
          });
        });
        return res.json({ ok: true, streak: streakView });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menyapa pet streak" });
      }
    });
    app.post("/api/chat/streak/rename", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetType = req.body?.target_type === "group" ? "group" : req.body?.target_type === "dm" ? "dm" : null;
        const targetId = typeof req.body?.target_id === "string" ? req.body.target_id.trim() : "";
        const rawName = typeof req.body?.pet_name === "string" ? req.body.pet_name.replace(/\s+/g, " ").trim() : "";
        const cleanName = rawName.slice(0, 24);
        if (!targetType || !isUuid(targetId)) {
          return res.status(400).json({ error: "Target obrolan tidak valid" });
        }
        if (!cleanName) {
          return res.status(400).json({ error: "Nama streak wajib diisi" });
        }
        let participantIds = [me.id, targetId];
        if (targetType === "group") {
          const { data: memberRows } = await sb.from("group_members").select("player_id").eq("group_id", targetId);
          participantIds = Array.from(new Set((memberRows || []).map((m) => String(m.player_id)).filter(isUuid)));
          if (!participantIds.includes(me.id)) {
            return res.status(403).json({ error: "Kamu bukan anggota grup ini" });
          }
        } else {
          const { data: peer } = await sb.from("players").select("id").eq("id", targetId).maybeSingle();
          if (!peer) return res.status(404).json({ error: "Pengguna tidak ditemukan" });
          participantIds = Array.from(/* @__PURE__ */ new Set([me.id, targetId]));
        }
        const roomKey = resolveRoomAppearanceKey(me.id, targetType, targetId);
        const streakView = await withRoomStreakLock(roomKey, async () => {
          const state = rollStreakExpiration(await loadRoomStreakState(sb, roomKey, targetType));
          if (state.streak_count < STREAK_UNLOCK_DAYS && state.broken_streak < STREAK_UNLOCK_DAYS) {
            throw Object.assign(new Error("Streak belum aktif untuk dinamai."), { status: 400 });
          }
          state.pet_name = cleanName;
          await saveRoomStreakState(sb, me.id, state);
          await broadcastStreakToParticipants(sb, state, {
            targetType,
            targetId,
            participantIds
          });
          const used = await getMonthlyRestoreUsed(sb, me.id);
          return buildClientStreakInfo(state, {
            targetType,
            targetId,
            viewerId: me.id,
            peerId: targetType === "dm" ? targetId : void 0,
            monthlyRestoreUsed: used
          });
        });
        return res.json({ ok: true, streak: streakView });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal menamai streak" });
      }
    });
    function sanitizeChatAppearanceInput(raw) {
      const rawWallpaper = typeof raw?.wallpaperId === "string" ? raw.wallpaperId.trim() : "";
      const customWallpaperUrl = sanitizeUrl(raw?.customWallpaperUrl);
      const wallpaperDim = typeof raw?.wallpaperDim === "boolean" ? raw.wallpaperDim : true;
      const wallpaperId = !customWallpaperUrl && rawWallpaper && ALLOWED_CHAT_WALLPAPER_IDS.has(rawWallpaper) ? rawWallpaper : null;
      return {
        chatThemeId: null,
        wallpaperId,
        customWallpaperUrl,
        wallpaperDim
      };
    }
    async function loadRoomChatAppearance(sb, roomKey) {
      const { data: row } = await sb.from("notifications").select("message, from_player_id, created_at").eq("type", "chat_appearance").eq("title", roomKey).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!row || typeof row.message !== "string") return null;
      try {
        const parsed = JSON.parse(row.message);
        return sanitizeChatAppearanceInput(parsed);
      } catch {
        return null;
      }
    }
    app.get("/api/chat/appearance", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetType = String(req.query.target_type || "").trim();
        const targetId = String(req.query.target_id || "").trim();
        if (targetType !== "dm" && targetType !== "group" || !isUuid(targetId)) {
          return res.status(400).json({ error: "Target obrolan tidak valid" });
        }
        if (targetType === "group") {
          const { data: membership } = await sb.from("group_members").select("id").eq("group_id", targetId).eq("player_id", me.id).maybeSingle();
          if (!membership) return res.status(403).json({ error: "Kamu bukan anggota grup ini" });
        } else {
          const { data: peer } = await sb.from("players").select("id").eq("id", targetId).maybeSingle();
          if (!peer) return res.status(404).json({ error: "Pengguna tidak ditemukan" });
        }
        const roomKey = resolveRoomAppearanceKey(me.id, targetType, targetId);
        const appearance = await loadRoomChatAppearance(sb, roomKey);
        return res.json({ appearance, roomKey });
      } catch (err) {
        if (err?.status === 401) return res.status(401).json({ error: err.message });
        return res.status(500).json({ error: err?.message || "Gagal memuat tampilan obrolan" });
      }
    });
    app.put("/api/chat/appearance", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (me.is_guest) {
          return res.status(401).json({ error: "Silakan login terlebih dahulu" });
        }
        const targetType = String(req.body?.target_type || "").trim();
        const targetId = String(req.body?.target_id || "").trim();
        if (targetType !== "dm" && targetType !== "group" || !isUuid(targetId)) {
          return res.status(400).json({ error: "Target obrolan tidak valid" });
        }
        let recipientIds = [];
        if (targetType === "group") {
          const { data: membership } = await sb.from("group_members").select("id").eq("group_id", targetId).eq("player_id", me.id).maybeSingle();
          if (!membership) return res.status(403).json({ error: "Kamu bukan anggota grup ini" });
          const { data: memberRows } = await sb.from("group_members").select("player_id").eq("group_id", targetId);
          recipientIds = Array.from(
            /* @__PURE__ */ new Set([me.id, ...(memberRows || []).map((m) => String(m.player_id)).filter(Boolean)])
          );
        } else {
          const { data: peer } = await sb.from("players").select("id").eq("id", targetId).maybeSingle();
          if (!peer) return res.status(404).json({ error: "Pengguna tidak ditemukan" });
          const blocks = await getBlockedSet(sb, me.id);
          if (blocks.anyBlocked.has(targetId)) {
            return res.status(403).json({ error: "Tidak dapat mengubah tema obrolan yang diblokir" });
          }
          recipientIds = Array.from(/* @__PURE__ */ new Set([me.id, targetId]));
        }
        const appearance = sanitizeChatAppearanceInput(req.body);
        const roomKey = resolveRoomAppearanceKey(me.id, targetType, targetId);
        const isDefaultReset = !appearance.chatThemeId && !appearance.wallpaperId && !appearance.customWallpaperUrl;
        await sb.from("notifications").delete().eq("type", "chat_appearance").eq("title", roomKey);
        const savedPayload = {
          ...appearance,
          updatedBy: me.id,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        const { error: insertErr } = await sb.from("notifications").insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: "chat_appearance",
          title: roomKey,
          message: JSON.stringify(savedPayload),
          post_id: null,
          is_read: true
        });
        if (insertErr) throw insertErr;
        const wsPayload = {
          roomKey,
          target_type: targetType,
          target_id: targetId,
          appearance,
          is_reset: isDefaultReset,
          updated_by: compactPlayerForClient(me)
        };
        for (const pid of recipientIds) {
          broadcastToPlayer(pid, "chat:appearance", wsPayload);
        }
        return res.json({ ok: true, roomKey, appearance });
      } catch (err) {
        if (err?.status === 401) return res.status(401).json({ error: err.message });
        return res.status(500).json({ error: err?.message || "Gagal menyinkronkan tema obrolan" });
      }
    });
    app.post("/api/chat/groups", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
        const avatarUrl = sanitizeUrl(req.body?.avatar_url);
        const memberIds = Array.isArray(req.body?.member_ids) ? req.body.member_ids.filter((id) => isUuid(id)) : [];
        if (!name) return res.status(400).json({ error: "Nama grup wajib diisi" });
        const { data: group, error } = await sb.from("chat_groups").insert({
          name: name.slice(0, 60),
          avatar_url: avatarUrl,
          created_by: me.id
        }).select("*").single();
        if (error) throw error;
        const uniqueMembers = Array.from(/* @__PURE__ */ new Set([me.id, ...memberIds]));
        await sb.from("group_members").upsert(
          uniqueMembers.map((pid) => ({ group_id: group.id, player_id: pid })),
          { onConflict: "group_id,player_id" }
        );
        const playersMap = await getPlayersMap(sb, uniqueMembers);
        return res.status(201).json({ group: { ...group, members: Array.from(playersMap.values()) } });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal membuat grup" });
      }
    });
    app.post("/api/chat/groups/:groupId/members", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const groupId = req.params.groupId;
        const targetPlayerId = req.body?.player_id;
        if (!isUuid(groupId) || !isUuid(targetPlayerId)) {
          return res.status(400).json({ error: "Parameter tidak valid" });
        }
        const { data: membership } = await sb.from("group_members").select("id").eq("group_id", groupId).eq("player_id", me.id).maybeSingle();
        if (!membership) return res.status(403).json({ error: "Akses ditolak" });
        const { error } = await sb.from("group_members").upsert({ group_id: groupId, player_id: targetPlayerId }, { onConflict: "group_id,player_id" });
        if (error) throw error;
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menambah anggota" });
      }
    });
    app.delete("/api/chat/groups/:groupId/leave", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const groupId = req.params.groupId;
        if (!isUuid(groupId)) return res.status(400).json({ error: "ID grup tidak valid" });
        await sb.from("group_members").delete().eq("group_id", groupId).eq("player_id", me.id);
        const { data: remaining } = await sb.from("group_members").select("id").eq("group_id", groupId).limit(1);
        if (!remaining || remaining.length === 0) {
          await sb.from("messages").delete().eq("group_id", groupId);
          await sb.from("chat_groups").delete().eq("id", groupId);
        }
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal keluar grup" });
      }
    });
    app.post("/api/chat/messages", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const receiverId = isUuid(req.body?.receiver_id) ? req.body.receiver_id : null;
        const groupId = isUuid(req.body?.group_id) ? req.body.group_id : null;
        const replyToId = isUuid(req.body?.reply_to_id) ? req.body.reply_to_id : null;
        const text = typeof req.body?.text === "string" ? req.body.text.trim() : null;
        const mediaUrl = sanitizeUrl(req.body?.media_url);
        const allowedChatMediaTypes = /* @__PURE__ */ new Set(["text", "image", "video", "audio", "sticker"]);
        const rawMediaType = typeof req.body?.media_type === "string" ? req.body.media_type.trim() : "";
        const mediaType = allowedChatMediaTypes.has(rawMediaType) ? rawMediaType : mediaUrl ? /^data:audio\/|\.(mp3|m4a|wav|ogg|webm|aac|flac)(\?|$)/i.test(mediaUrl) ? "audio" : /\.(mp4|mov|m4v)(\?|$)/i.test(mediaUrl) ? "video" : "image" : "text";
        if (!receiverId && !groupId) {
          return res.status(400).json({ error: "Tujuan pesan wajib diisi" });
        }
        if (!text && !mediaUrl) {
          return res.status(400).json({ error: "Pesan tidak boleh kosong" });
        }
        if (receiverId) {
          const blocks = await getBlockedSet(sb, me.id);
          if (blocks.anyBlocked.has(receiverId)) {
            return res.status(403).json({ error: "Tidak dapat mengirim pesan ke pengguna yang diblokir" });
          }
        } else if (groupId) {
          const { data: membership } = await sb.from("group_members").select("id").eq("group_id", groupId).eq("player_id", me.id).maybeSingle();
          if (!membership) {
            return res.status(403).json({ error: "Kamu bukan anggota grup ini" });
          }
        }
        const { data: inserted, error } = await sb.from("messages").insert({
          sender_id: me.id,
          receiver_id: groupId ? null : receiverId,
          group_id: groupId,
          reply_to_id: replyToId,
          text: text || null,
          media_url: mediaUrl,
          media_type: mediaType,
          is_deleted_for_all: false,
          deleted_for_user_ids: [],
          is_read: false
        }).select("*").single();
        if (error) throw error;
        const [hydrated] = await hydrateMessages(sb, [inserted], me.id);
        let participantIds = [];
        if (receiverId) {
          participantIds = Array.from(/* @__PURE__ */ new Set([me.id, receiverId]));
          broadcastToPlayer(receiverId, "message:new", hydrated);
          broadcastToPlayer(me.id, "message:new", hydrated);
        } else if (groupId) {
          const { data: memberRows } = await sb.from("group_members").select("player_id").eq("group_id", groupId);
          participantIds = Array.from(
            new Set((memberRows || []).map((m) => String(m.player_id)).filter(isUuid))
          );
          for (const pid of participantIds) {
            broadcastToPlayer(pid, "message:new", hydrated);
          }
        }
        let updatedStreak = null;
        try {
          if (receiverId) {
            updatedStreak = await recordChatStreakActivity(sb, {
              targetType: "dm",
              targetId: receiverId,
              senderId: me.id,
              participantIds
            });
          } else if (groupId) {
            updatedStreak = await recordChatStreakActivity(sb, {
              targetType: "group",
              targetId: groupId,
              senderId: me.id,
              participantIds
            });
          }
        } catch (streakErr) {
          console.warn("[chat streak record warning]", streakErr);
        }
        return res.status(201).json({ message: hydrated, streak: updatedStreak });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal mengirim pesan" });
      }
    });
    app.post("/api/chat/messages/:id/react", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const msgId = req.params.id;
        const emoji = typeof req.body?.emoji === "string" ? req.body.emoji.trim().slice(0, 16) : null;
        if (!isUuid(msgId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: existingReacts } = await sb.from("notifications").select("id, message").eq("type", "msg_react").eq("title", msgId).eq("from_player_id", me.id);
        const hadSame = (existingReacts || []).some((r) => r.message === emoji);
        await sb.from("notifications").delete().eq("type", "msg_react").eq("title", msgId).eq("from_player_id", me.id);
        if (emoji && !hadSame) {
          await sb.from("notifications").insert({
            user_id: null,
            to_player_id: null,
            from_player_id: me.id,
            type: "msg_react",
            title: msgId,
            message: emoji,
            post_id: null,
            is_read: true
          });
        }
        const { data: latestReact } = await sb.from("notifications").select("message, from_player_id").eq("type", "msg_react").eq("title", msgId).order("created_at", { ascending: false }).limit(1).maybeSingle();
        const { data: updated, error } = await sb.from("messages").update({
          react_emoji: latestReact?.message || null,
          react_by: latestReact?.from_player_id || null
        }).eq("id", msgId).select("*").single();
        if (error) throw error;
        const [hydrated] = await hydrateMessages(sb, [updated], me.id);
        if (updated.receiver_id) {
          broadcastToPlayer(updated.receiver_id, "message:updated", hydrated);
          broadcastToPlayer(updated.sender_id, "message:updated", hydrated);
        } else if (updated.group_id) {
          const { data: memberRows } = await sb.from("group_members").select("player_id").eq("group_id", updated.group_id);
          for (const m of memberRows || []) {
            broadcastToPlayer(m.player_id, "message:updated", hydrated);
          }
        }
        return res.json({ message: hydrated });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal react pesan" });
      }
    });
    app.post("/api/chat/dm/:peerId/read", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const peerId = req.params.peerId;
        if (!isUuid(peerId)) return res.status(400).json({ error: "ID tidak valid" });
        const readAt = (/* @__PURE__ */ new Date()).toISOString();
        const { data: updated } = await sb.from("messages").update({ is_read: true, read_at: readAt }).eq("sender_id", peerId).eq("receiver_id", me.id).is("group_id", null).eq("is_read", false).select("id");
        if (updated && updated.length > 0) {
          broadcastToPlayer(peerId, "chat:read", {
            reader_id: me.id,
            peer_id: me.id,
            read_at: readAt,
            message_ids: updated.map((u) => u.id)
          });
        }
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal update status baca" });
      }
    });
    app.delete("/api/chat/messages/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const msgId = req.params.id;
        const scope = req.query.scope === "all" ? "all" : "me";
        if (!isUuid(msgId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: existing } = await sb.from("messages").select("*").eq("id", msgId).maybeSingle();
        if (!existing) return res.status(404).json({ error: "Pesan tidak ditemukan" });
        if (scope === "all") {
          if (existing.sender_id !== me.id && !isUnlimitedOwner(me)) {
            return res.status(403).json({ error: "Hanya pengirim yang bisa menghapus untuk semua" });
          }
          await Promise.all([
            sb.from("messages").update({ reply_to_id: null }).eq("reply_to_id", msgId),
            sb.from("notifications").delete().eq("type", "msg_react").eq("title", msgId)
          ]);
          const { error: delErr } = await sb.from("messages").delete().eq("id", msgId);
          if (delErr) {
            await sb.from("messages").update({ is_deleted_for_all: true }).eq("id", msgId);
          }
          const deletedPayload = {
            id: msgId,
            sender_id: existing.sender_id,
            receiver_id: existing.receiver_id,
            group_id: existing.group_id
          };
          if (existing.receiver_id) {
            broadcastToPlayer(existing.receiver_id, "message:deleted", deletedPayload);
            broadcastToPlayer(existing.sender_id, "message:deleted", deletedPayload);
          } else if (existing.group_id) {
            const { data: memberRows } = await sb.from("group_members").select("player_id").eq("group_id", existing.group_id);
            for (const m of memberRows || []) {
              broadcastToPlayer(m.player_id, "message:deleted", deletedPayload);
            }
          }
          return res.json({ ok: true, deletedForAllId: msgId });
        } else {
          const currentDeleted = Array.isArray(existing.deleted_for_user_ids) ? existing.deleted_for_user_ids : [];
          if (!currentDeleted.includes(me.id)) {
            currentDeleted.push(me.id);
          }
          const { error } = await sb.from("messages").update({ deleted_for_user_ids: currentDeleted }).eq("id", msgId);
          if (error) throw error;
          return res.json({ ok: true, deletedForMeId: msgId });
        }
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menghapus pesan" });
      }
    });
    const INTERNAL_NOTIF_TYPES = /* @__PURE__ */ new Set([
      "post_view",
      "post_pin",
      "post_meta",
      "story_meta",
      "player_song",
      "catalog_item_state",
      "chat_pin",
      "chat_hidden",
      "chat_appearance",
      "chat_streak",
      "streak_restore_quota",
      "border_drop_meta",
      "gift_drop_meta",
      "gift_bag",
      "gift_pin",
      "gift_order",
      "msg_react",
      "presence_seen",
      "presence_privacy",
      "border_owned",
      "nobar_room",
      "nobar_msg",
      "nobar_msg_react",
      "sticker_global",
      "sticker_user",
      "sticker_saved",
      "comment_meta"
    ]);
    const INTERNAL_NOTIF_FILTER = "type.is.null,type.not.in.(post_view,post_pin,post_meta,story_meta,player_song,catalog_item_state,chat_pin,chat_hidden,chat_appearance,chat_streak,streak_restore_quota,border_drop_meta,gift_drop_meta,gift_bag,gift_pin,gift_order,msg_react,presence_seen,presence_privacy,border_owned,nobar_room,nobar_msg,nobar_msg_react,sticker_global,sticker_user,sticker_saved,comment_meta)";
    app.get("/api/notifications", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        let { data: rows, error } = await sb.from("notifications").select("*").or(`user_id.eq.${me.id},to_player_id.eq.${me.id}`).or(INTERNAL_NOTIF_FILTER).order("created_at", { ascending: false }).limit(40);
        if (error && /column|schema cache|PGRST204/i.test(String(error.message || ""))) {
          const retry = await sb.from("notifications").select("*").eq("to_player_id", me.id).or(INTERNAL_NOTIF_FILTER).order("created_at", { ascending: false }).limit(40);
          rows = retry.data;
          error = retry.error;
        }
        if (error) throw error;
        const visibleRows = (rows || []).filter((n) => !INTERNAL_NOTIF_TYPES.has(String(n.type || "")));
        const fromIds = visibleRows.map((n) => n.from_player_id).filter(Boolean);
        const pMap = await getPlayersMap(sb, fromIds);
        const notifications = visibleRows.map((n) => {
          const fromP = n.from_player_id ? pMap.get(n.from_player_id) || null : null;
          if (n.type === "gift_received" && String(n.message || "").includes("[GIVEAWAY_SELF]")) {
            const gid = resolveGiftIdFromRow(n);
            const gName = gid ? SERVER_GIFT_BY_ID.get(gid)?.name || gid : "Gift";
            return {
              ...n,
              message: `Selamat! Gift "${gName}" masuk ke koleksi profil kamu.`,
              from_player: fromP ? compactPlayerForClient(fromP) : null
            };
          }
          const { cleanMessage, note } = parseGiftNotificationMessage(n.message);
          const formattedMessage = note ? `${cleanMessage} \u2014 Catatan: "${note}"` : cleanMessage || n.message;
          return {
            ...n,
            message: formattedMessage,
            from_player: fromP ? compactPlayerForClient(fromP) : null
          };
        });
        const unreadCount = notifications.filter((n) => !n.is_read).length;
        return res.json({ notifications, unreadCount });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat notifikasi" });
      }
    });
    app.post("/api/notifications/read-all", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const { error } = await sb.from("notifications").update({ is_read: true }).or(`user_id.eq.${me.id},to_player_id.eq.${me.id}`).or(INTERNAL_NOTIF_FILTER).eq("is_read", false);
        if (error && /column|schema cache|PGRST204/i.test(String(error.message || ""))) {
          await sb.from("notifications").update({ is_read: true }).eq("to_player_id", me.id).or(INTERNAL_NOTIF_FILTER).eq("is_read", false);
        }
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menandai notifikasi" });
      }
    });
    app.post("/api/notifications/:id/read", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const notifId = req.params.id;
        if (!isUuid(notifId)) return res.status(400).json({ error: "ID tidak valid" });
        const { error } = await sb.from("notifications").update({ is_read: true }).eq("id", notifId).or(`user_id.eq.${me.id},to_player_id.eq.${me.id}`);
        if (error && /column|schema cache|PGRST204/i.test(String(error.message || ""))) {
          await sb.from("notifications").update({ is_read: true }).eq("id", notifId).eq("to_player_id", me.id);
        }
        return res.json({ ok: true, id: notifId, is_read: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menandai notifikasi" });
      }
    });
    const SERVER_GIFT_CATALOG = [
      {
        id: "love",
        name: "Love",
        price_coins: 200,
        category: "Romantis",
        accent_color: "#FF2D55",
        secondary_color: "#FF7EB6",
        glow_color: "rgba(255, 45, 85, 0.42)",
        description: "Hati cinta berdetak dengan kilau romantis"
      },
      {
        id: "bunga",
        name: "Buket Tulip Pink",
        price_coins: 250,
        category: "Romantis",
        accent_color: "#F472B6",
        secondary_color: "#FBCFE8",
        glow_color: "rgba(244, 114, 182, 0.44)",
        description: "Buket bunga tulip pink lucu dengan pita pastel"
      },
      {
        id: "pita_pink",
        name: "Pita Pink",
        price_coins: 250,
        category: "Lucu",
        accent_color: "#EC4899",
        secondary_color: "#F9A8D4",
        glow_color: "rgba(236, 72, 153, 0.4)",
        description: "Pita satin pink manis berkilau mutiara"
      },
      {
        id: "lolipop",
        name: "Lolipop",
        price_coins: 300,
        category: "Lucu",
        accent_color: "#F472B6",
        secondary_color: "#38BDF8",
        glow_color: "rgba(244, 114, 182, 0.4)",
        description: "Permen lolipop pelangi berputar manis"
      },
      {
        id: "coklat",
        name: "Coklat",
        price_coins: 350,
        category: "Manis",
        accent_color: "#D97706",
        secondary_color: "#92400E",
        glow_color: "rgba(217, 119, 6, 0.42)",
        description: "Box coklat kotak kecil spesial penuh cinta"
      },
      {
        id: "bola",
        name: "Bola",
        price_coins: 400,
        category: "Sport",
        accent_color: "#22C55E",
        secondary_color: "#E2E8F0",
        glow_color: "rgba(34, 197, 94, 0.38)",
        description: "Bola bintang berputar energik"
      },
      {
        id: "tongkat_sihir",
        name: "Tongkat Sihir",
        price_coins: 450,
        category: "Lucu",
        accent_color: "#A855F7",
        secondary_color: "#FDE047",
        glow_color: "rgba(168, 85, 247, 0.46)",
        description: "Tongkat sihir ajaib berkilau bintang gemas"
      },
      {
        id: "beruang_coklat",
        name: "Beruang Coklat",
        price_coins: 500,
        category: "Lucu",
        accent_color: "#C27838",
        secondary_color: "#FDE68A",
        glow_color: "rgba(194, 120, 56, 0.42)",
        description: "Boneka beruang coklat lucu melambaikan hati"
      },
      {
        id: "beruang_pink",
        name: "Beruang Pink",
        price_coins: 550,
        category: "Lucu",
        accent_color: "#FB7185",
        secondary_color: "#FBCFE8",
        glow_color: "rgba(251, 113, 133, 0.44)",
        description: "Boneka beruang pink gemas penuh cinta"
      },
      {
        id: "kue_ultah",
        name: "Kue Ulang Tahun",
        price_coins: 650,
        category: "Spesial",
        accent_color: "#F59E0B",
        secondary_color: "#F472B6",
        glow_color: "rgba(245, 158, 11, 0.44)",
        description: "Kue ulang tahun bertingkat dengan lilin menyala"
      },
      {
        id: "gelang_cewe",
        name: "Gelang Couple Cewe",
        price_coins: 700,
        category: "Couple",
        accent_color: "#F472B6",
        secondary_color: "#FDE68A",
        glow_color: "rgba(244, 114, 182, 0.44)",
        description: "Gelang mutiara rose-gold dengan liontin hati"
      },
      {
        id: "gelang_cowo",
        name: "Gelang Couple Cowo",
        price_coins: 700,
        category: "Couple",
        accent_color: "#38BDF8",
        secondary_color: "#6366F1",
        glow_color: "rgba(56, 189, 248, 0.44)",
        description: "Gelang rantai obsidian-biru dengan liontin mahkota"
      },
      {
        id: "cincin_cewe",
        name: "Cincin Couple Cewe",
        price_coins: 850,
        category: "Couple",
        tag: "Couple",
        accent_color: "#F472B6",
        secondary_color: "#FBCFE8",
        glow_color: "rgba(244, 114, 182, 0.48)",
        description: "Cincin couple pink lucu bermahkota permata hati berkilau"
      },
      {
        id: "cincin_cowo",
        name: "Cincin Couple Cowo",
        price_coins: 850,
        category: "Couple",
        tag: "Couple",
        accent_color: "#38BDF8",
        secondary_color: "#1D4ED8",
        glow_color: "rgba(56, 189, 248, 0.48)",
        description: "Cincin couple biru keren bergaya sapphire armor berkilau"
      },
      {
        id: "medali",
        name: "Medali",
        price_coins: 800,
        category: "Sultan",
        accent_color: "#FACC15",
        secondary_color: "#EF4444",
        glow_color: "rgba(250, 204, 21, 0.45)",
        description: "Medali juara emas 3D berkilau kehormatan"
      },
      {
        id: "cincin",
        name: "Cincin",
        price_coins: 900,
        category: "Sultan",
        accent_color: "#67E8F9",
        secondary_color: "#A78BFA",
        glow_color: "rgba(103, 232, 249, 0.46)",
        description: "Cincin berlian mewah memancarkan cahaya"
      },
      {
        id: "kotak_cincin",
        name: "Kotak Cincin",
        price_coins: 950,
        category: "Sultan",
        tag: "Luxury",
        accent_color: "#F43F5E",
        secondary_color: "#67E8F9",
        glow_color: "rgba(244, 63, 94, 0.48)",
        description: "Kotak beludru terbuka berisi cincin berlian berkilau"
      },
      {
        id: "mahkota",
        name: "Mahkota",
        price_coins: 950,
        category: "Sultan",
        accent_color: "#FFD60A",
        secondary_color: "#F97316",
        glow_color: "rgba(255, 214, 10, 0.48)",
        description: "Mahkota emas kerajaan bertatahkan permata"
      },
      {
        id: "rocket",
        name: "Rocket",
        price_coins: 1e3,
        category: "Sultan",
        accent_color: "#EF4444",
        secondary_color: "#38BDF8",
        glow_color: "rgba(239, 68, 68, 0.48)",
        description: "Roket luar angkasa meluncur dengan api menyala"
      },
      {
        id: "kemerdekaan",
        name: "Semarak Merdeka",
        price_coins: 450,
        category: "Perayaan",
        tag: "17 Agustus",
        accent_color: "#EF4444",
        secondary_color: "#F8FAFC",
        glow_color: "rgba(239, 68, 68, 0.44)",
        description: "Bendera Merah Putih & keseruan lomba 17an meriah"
      },
      {
        id: "lebaran",
        name: "Ketupat Lebaran",
        price_coins: 500,
        category: "Perayaan",
        tag: "Idul Fitri",
        accent_color: "#22C55E",
        secondary_color: "#FACC15",
        glow_color: "rgba(34, 197, 94, 0.42)",
        description: "Ketupat janur hijau dan bulan sabit spesial Lebaran"
      },
      {
        id: "natal",
        name: "Pohon Natal",
        price_coins: 550,
        category: "Perayaan",
        tag: "Hari Natal",
        accent_color: "#16A34A",
        secondary_color: "#EF4444",
        glow_color: "rgba(22, 163, 74, 0.44)",
        description: "Pohon Natal bercahaya bintang dan kado meriah"
      },
      {
        id: "valentine",
        name: "Kado Valentine",
        price_coins: 600,
        category: "Perayaan",
        tag: "Kasih Sayang",
        accent_color: "#FB7185",
        secondary_color: "#F43F5E",
        glow_color: "rgba(251, 113, 133, 0.46)",
        description: "Buket bunga cantik & box coklat manis spesial Valentine"
      },
      {
        id: "tahun_baru",
        name: "Tahun Baru",
        price_coins: 750,
        category: "Perayaan",
        tag: "New Year",
        accent_color: "#F59E0B",
        secondary_color: "#38BDF8",
        glow_color: "rgba(245, 158, 11, 0.46)",
        description: "Ledakan kembang api emas & bintang meriah Tahun Baru"
      },
      {
        id: "girlfriend_day",
        name: "Girlfriend Day",
        price_coins: 850,
        category: "Perayaan",
        tag: "Girlfriend",
        accent_color: "#F472B6",
        secondary_color: "#FDA4AF",
        glow_color: "rgba(244, 114, 182, 0.46)",
        description: "Hadiah tiara cinta & pita pink manis Girlfriend Day"
      },
      {
        id: "boyfriend_day",
        name: "Boyfriend Day",
        price_coins: 850,
        category: "Perayaan",
        tag: "Boyfriend",
        accent_color: "#38BDF8",
        secondary_color: "#818CF8",
        glow_color: "rgba(56, 189, 248, 0.46)",
        description: "Kado jam elegan & mahkota biru spesial Boyfriend Day"
      },
      {
        id: "spiderman",
        name: "Spider-Man",
        price_coins: 800,
        category: "Superhero",
        tag: "Spider-Verse",
        accent_color: "#EF4444",
        secondary_color: "#3B82F6",
        glow_color: "rgba(239, 68, 68, 0.48)",
        description: "Topeng Spider-Man keren dengan jaring laba-laba bercahaya"
      },
      {
        id: "ironman",
        name: "Iron Man",
        price_coins: 900,
        category: "Superhero",
        tag: "Armor Tech",
        accent_color: "#FACC15",
        secondary_color: "#DC2626",
        glow_color: "rgba(239, 68, 68, 0.48)",
        description: "Helm Iron Man & reaktor energi biru menyala keren"
      },
      {
        id: "batman",
        name: "Batman",
        price_coins: 900,
        category: "Superhero",
        tag: "Dark Knight",
        accent_color: "#FACC15",
        secondary_color: "#94A3B8",
        glow_color: "rgba(250, 204, 21, 0.44)",
        description: "Lambang kelelawar Batman bersinar di langit malam"
      },
      {
        id: "rockstar",
        name: "Rockstar Guitar",
        price_coins: 950,
        category: "Musik",
        tag: "Rockstar",
        accent_color: "#EF4444",
        secondary_color: "#FACC15",
        glow_color: "rgba(239, 68, 68, 0.48)",
        description: "Gitar listrik Rockstar menyala dengan efek panggung & nada musik"
      },
      {
        id: "rockstar_pink",
        name: "Pink Rockstar Guitar",
        price_coins: 950,
        category: "Cewe",
        tag: "Pink Rockstar",
        accent_color: "#F472B6",
        secondary_color: "#FBCFE8",
        glow_color: "rgba(244, 114, 182, 0.5)",
        description: "Gitar listrik pink lucu dengan pita, hati berkilau & nada musik"
      },
      {
        id: "pink_keycap",
        name: "Pinky Keycap",
        price_coins: 550,
        category: "Cewe",
        tag: "Cute Pink",
        accent_color: "#F472B6",
        secondary_color: "#FBCFE8",
        glow_color: "rgba(244, 114, 182, 0.46)",
        description: "Tombol keyboard mekanik pink pastel lucu dengan kilau hati"
      },
      {
        id: "pastel_bouquet",
        name: "Blossom Bouquet",
        price_coins: 700,
        category: "Cewe",
        tag: "3D Cute Pink",
        accent_color: "#EC4899",
        secondary_color: "#FDE68A",
        glow_color: "rgba(236, 72, 153, 0.52)",
        description: "Buket bunga 3D rimbun pastel pink dengan pita satin & kelopak melayang"
      },
      {
        id: "pink_locket",
        name: "Sweetheart Locket",
        price_coins: 750,
        category: "Cewe",
        tag: "Cute Pink",
        accent_color: "#FB7185",
        secondary_color: "#FDE047",
        glow_color: "rgba(251, 113, 133, 0.48)",
        description: "Liontin hati emas-pink keberuntungan dengan permata bercahaya"
      },
      {
        id: "frost_wreath",
        name: "Frosty Pink Wreath",
        price_coins: 750,
        category: "Cewe",
        tag: "Cute Pink",
        accent_color: "#F472B6",
        secondary_color: "#A5F3FC",
        glow_color: "rgba(244, 114, 182, 0.44)",
        description: "Karangan bunga musim dingin pastel pink dengan pita lucu"
      },
      {
        id: "sakura_bloom",
        name: "Sakura Petal",
        price_coins: 800,
        category: "Cewe",
        tag: "Cute Pink",
        accent_color: "#F9A8D4",
        secondary_color: "#FFF1F2",
        glow_color: "rgba(249, 168, 212, 0.5)",
        description: "Bunga sakura pink mekar dengan kelopak melayang lembut"
      },
      {
        id: "starlight_diary",
        name: "Starry Diary",
        price_coins: 600,
        category: "Cewe",
        tag: "Cute Pink",
        accent_color: "#EC4899",
        secondary_color: "#FDE047",
        glow_color: "rgba(236, 72, 153, 0.45)",
        description: "Buku catatan bintang pink gemas lengkap dengan pena berkilau"
      },
      {
        id: "berry_treat",
        name: "Strawberry Box",
        price_coins: 500,
        category: "Cewe",
        tag: "3D Cute Pink",
        accent_color: "#F43F5E",
        secondary_color: "#FBCFE8",
        glow_color: "rgba(244, 63, 94, 0.52)",
        description: "Kotak kado 3D pastel pink terbuka penuh stroberi gemoy memantul & kilau hati"
      },
      {
        id: "pink_bells",
        name: "Melody Bells",
        price_coins: 650,
        category: "Cewe",
        tag: "3D Cute Pink",
        accent_color: "#F472B6",
        secondary_color: "#FACC15",
        glow_color: "rgba(244, 114, 182, 0.52)",
        description: "Sepasang lonceng 3D glossy pink-emas berdenting dengan pita satin & nada cinta"
      },
      {
        id: "pink_heels",
        name: "Cloud Heels",
        price_coins: 900,
        category: "Cewe",
        tag: "3D Cute Pink",
        accent_color: "#F472B6",
        secondary_color: "#BAE6FD",
        glow_color: "rgba(244, 114, 182, 0.54)",
        description: "Sepatu hak tinggi kristal 3D pink pastel dengan pita manis di atas awan lembut"
      },
      {
        id: "pink_elixir",
        name: "Crush Elixir",
        price_coins: 650,
        category: "Cewe",
        tag: "Cute Pink",
        accent_color: "#EC4899",
        secondary_color: "#F9A8D4",
        glow_color: "rgba(236, 72, 153, 0.48)",
        description: "Botol ramuan hati pink bergelembung cinta ajaib"
      },
      {
        id: "pink_solitaire",
        name: "Rosy Diamond Ring",
        price_coins: 1e3,
        category: "Cewe",
        tag: "Cute Pink",
        accent_color: "#F472B6",
        secondary_color: "#E0F2FE",
        glow_color: "rgba(244, 114, 182, 0.52)",
        description: "Cincin berlian rose-pink mewah dengan kilau permata spektakuler"
      },
      {
        id: "crystal_rose",
        name: "Forever Rose",
        price_coins: 850,
        category: "Cewe",
        tag: "3D Cute Pink",
        accent_color: "#F43F5E",
        secondary_color: "#FBCFE8",
        glow_color: "rgba(244, 63, 94, 0.54)",
        description: "Mawar pink 3D abadi bercahaya di dalam kubah kaca kristal berpita manis"
      },
      {
        id: "glam_dryer",
        name: "Glam Hairdryer",
        price_coins: 900,
        category: "Cewe",
        tag: "Cute Pink",
        accent_color: "#F472B6",
        secondary_color: "#FDE68A",
        glow_color: "rgba(244, 114, 182, 0.46)",
        description: "Hairdryer kecantikan pink pearl dengan hembusan kilau manis"
      },
      {
        id: "pink_parfum",
        name: "Florette Parfum",
        price_coins: 850,
        category: "Cewe",
        tag: "Cute Pink",
        accent_color: "#EC4899",
        secondary_color: "#FCE7F3",
        glow_color: "rgba(236, 72, 153, 0.48)",
        description: "Botol parfum kristal pink mewah dengan semprotan kilau bunga"
      },
      {
        id: "cyber_keycap",
        name: "Cyber Keycap",
        price_coins: 600,
        category: "Cowo",
        tag: "3D Cool Men",
        accent_color: "#38BDF8",
        secondary_color: "#0F172A",
        glow_color: "rgba(56, 189, 248, 0.54)",
        description: "Tombol keyboard mekanik isometrik 3D dengan lampu RGB & hologram petir"
      },
      {
        id: "executive_pen",
        name: "Signature Fountain Pen",
        price_coins: 800,
        category: "Cowo",
        tag: "3D Cool Men",
        accent_color: "#94A3B8",
        secondary_color: "#FACC15",
        glow_color: "rgba(56, 189, 248, 0.5)",
        description: "Pena tinta emas 18K & obsidian 3D dengan goresan cahaya neon biru"
      },
      {
        id: "retro_cruiser",
        name: "Chrome Cruiser",
        price_coins: 1e3,
        category: "Cowo",
        tag: "3D Cool Men",
        accent_color: "#3B82F6",
        secondary_color: "#E2E8F0",
        glow_color: "rgba(59, 130, 246, 0.56)",
        description: "Mobil sport klasik 3D biru metalik, velg krom berputar & neon underglow"
      },
      {
        id: "chrono_watch",
        name: "Titanium Watch",
        price_coins: 950,
        category: "Cowo",
        tag: "3D Cool Men",
        accent_color: "#60A5FA",
        secondary_color: "#CBD5E1",
        glow_color: "rgba(96, 165, 250, 0.54)",
        description: "Jam tangan mekanik titanium 3D dengan roda tourbillon & jarum berputar"
      },
      {
        id: "fresh_socks_pink",
        name: "Fresh Socks Pink Love",
        price_coins: 650,
        category: "Cewe",
        tag: "3D Fresh Socks",
        accent_color: "#F472B6",
        secondary_color: "#FBCFE8",
        glow_color: "rgba(244, 114, 182, 0.54)",
        description: "Kaos kaki 3D gemas ala Fresh Socks berwarna pink pastel dengan pita & kilau love manis"
      },
      {
        id: "fresh_socks_blue",
        name: "Fresh Socks Blue Cool",
        price_coins: 650,
        category: "Cowo",
        tag: "3D Fresh Socks",
        accent_color: "#38BDF8",
        secondary_color: "#1D4ED8",
        glow_color: "rgba(56, 189, 248, 0.54)",
        description: "Kaos kaki 3D keren ala Fresh Socks berwarna biru elektrik dengan garis sporty & emblem petir"
      },
      {
        id: "fresh_socks_spiderman",
        name: "Spider-Man Biru Merah",
        price_coins: 800,
        category: "Cowo",
        tag: "3D Spider-Man",
        accent_color: "#EF4444",
        secondary_color: "#2563EB",
        glow_color: "rgba(239, 68, 68, 0.54)",
        description: "Fresh Socks & topeng Spider-Man 3D merah biru dengan jaring laba-laba berkilau untuk cowo"
      },
      {
        id: "spidergwen",
        name: "Fresh Socks Spider-Gwen",
        price_coins: 800,
        category: "Cewe",
        tag: "3D Fresh Socks",
        accent_color: "#EC4899",
        secondary_color: "#67E8F9",
        glow_color: "rgba(236, 72, 153, 0.54)",
        description: "Kaos kaki Fresh Socks Spider-Gwen 3D putih pink pastel dengan jaring laba-laba, aksen cyan & emblem topeng Gwen"
      },
      {
        id: "tas_cowo",
        name: "Carbon Crossbody Cool",
        price_coins: 1200,
        category: "Cowo",
        tag: "3D Tas Streetwear",
        accent_color: "#38BDF8",
        secondary_color: "#0F172A",
        glow_color: "rgba(56, 189, 248, 0.56)",
        description: "Tas selempang 3D carbon-fiber hitam matte & aksen biru kobalt dengan gesper titanium, resleting detail & kilau cahaya realistis untuk cowo"
      },
      {
        id: "tas_cewe",
        name: "Pearl Quilted Bag",
        price_coins: 1200,
        category: "Cewe",
        tag: "3D Tas Luxury Cute",
        accent_color: "#F472B6",
        secondary_color: "#FDF2F8",
        glow_color: "rgba(244, 114, 182, 0.54)",
        description: "Tas tangan 3D kulit pink pastel berlapis jahitan quilted dengan tali mutiara, pita satin, gembok hati emas & gantungan gemas untuk cewe"
      },
      {
        id: "eskrim_cewe",
        name: "Es Krim Berry Cute",
        price_coins: 550,
        category: "Cewe",
        tag: "3D Es Krim Cute",
        accent_color: "#FB7185",
        secondary_color: "#FBCFE8",
        glow_color: "rgba(251, 113, 133, 0.54)",
        description: "Es krim swirl 3D stroberi & krim pink manis dengan buah ceri, taburan sprinkle & efek kilau gemas untuk cewe"
      },
      {
        id: "eskrim_cowo",
        name: "Cyber Frost Cone",
        price_coins: 550,
        category: "Cowo",
        tag: "3D Es Krim Cool",
        accent_color: "#22D3EE",
        secondary_color: "#0F172A",
        glow_color: "rgba(34, 211, 238, 0.54)",
        description: "Es krim cone dark cokelat & kristal es biru neon dingin beranimasi 3D keren untuk cowo"
      },
      {
        id: "pedang_cowo",
        name: "Cyber Blade Cowo",
        price_coins: 950,
        category: "Cowo",
        tag: "3D Pedang Cool",
        accent_color: "#38BDF8",
        secondary_color: "#0F172A",
        glow_color: "rgba(56, 189, 248, 0.58)",
        description: "Pedang 3D titanium obsidian & bilah energi biru elektrik dengan efek kilau tebasan keren untuk cowo"
      },
      {
        id: "pedang_cewe",
        name: "Starlight Ribbon Sword",
        price_coins: 950,
        category: "Cewe",
        tag: "3D Pedang Cute",
        accent_color: "#F472B6",
        secondary_color: "#FDE68A",
        glow_color: "rgba(244, 114, 182, 0.58)",
        description: "Pedang kristal 3D pastel pink berkilau dengan pelindung hati emas, pita satin & bintang lucu untuk cewe"
      },
      {
        id: "cupid_cewe",
        name: "Cupid Charm Pink",
        price_coins: 850,
        category: "Cewe",
        tag: "3D Cupid Cute",
        accent_color: "#FB7185",
        secondary_color: "#FBCFE8",
        glow_color: "rgba(251, 113, 133, 0.58)",
        description: "Liontin Cupid 3D hati pink bersayap malaikat mengepak dengan panah cinta emas & charm gantung lucu untuk cewe"
      },
      {
        id: "cupid_cowo",
        name: "Cupid Charm Royal",
        price_coins: 850,
        category: "Cowo",
        tag: "3D Cupid Cool",
        accent_color: "#38BDF8",
        secondary_color: "#1D4ED8",
        glow_color: "rgba(56, 189, 248, 0.56)",
        description: "Liontin Cupid 3D safir biru & obsidian bersayap metalik dengan panah cahaya & charm gantung keren untuk cowo"
      },
      {
        id: "headphone_cewe",
        name: "Pearl Cat Headphone",
        price_coins: 650,
        category: "Cewe",
        tag: "3D Headphone Cute",
        accent_color: "#F472B6",
        secondary_color: "#FDF2F8",
        glow_color: "rgba(244, 114, 182, 0.56)",
        description: "Headphone 3D mutiara pink pastel bertelinga kucing, pita satin & gelombang suara gemas beranimasi untuk cewe"
      },
      {
        id: "headphone_cowo",
        name: "Cyber Bass Headphone",
        price_coins: 650,
        category: "Cowo",
        tag: "3D Headphone Cool",
        accent_color: "#38BDF8",
        secondary_color: "#0F172A",
        glow_color: "rgba(56, 189, 248, 0.58)",
        description: "Headphone studio 3D carbon obsidian dengan slider titanium, cincin LED biru elektrik & bass pulse keren untuk cowo"
      },
      {
        id: "puding_kucing_cewe",
        name: "Puding Kucing Berry",
        price_coins: 450,
        category: "Cewe",
        tag: "3D Puding Cute",
        accent_color: "#FB7185",
        secondary_color: "#FFF1F2",
        glow_color: "rgba(251, 113, 133, 0.54)",
        description: "Puding kucing stroberi kenyal goyang-goyang di atas piring renda pastel dengan ceri & sendok dessert lucu untuk cewe"
      },
      {
        id: "puding_kucing_cowo",
        name: "Puding Kucing Choco",
        price_coins: 450,
        category: "Cowo",
        tag: "3D Puding Cool",
        accent_color: "#38BDF8",
        secondary_color: "#1E293B",
        glow_color: "rgba(56, 189, 248, 0.54)",
        description: "Puding kucing cokelat karamel kenyal goyang-goyang di atas piring obsidian dengan kacamata keren & sendok titanium untuk cowo"
      },
      {
        id: "gameboy_cewe",
        name: "Gameboy Pastel Pink",
        price_coins: 800,
        category: "Cewe",
        tag: "3D Gameboy Cute",
        accent_color: "#F472B6",
        secondary_color: "#FCE7F3",
        glow_color: "rgba(244, 114, 182, 0.56)",
        description: "Konsol Gameboy retro 3D pink pastel dengan layar animasi pixel kucing lucu, tombol pastel & charm bintang untuk cewe"
      },
      {
        id: "gameboy_cowo",
        name: "Gameboy Cyber Smoke",
        price_coins: 800,
        category: "Cowo",
        tag: "3D Gameboy Cool",
        accent_color: "#38BDF8",
        secondary_color: "#0F172A",
        glow_color: "rgba(56, 189, 248, 0.58)",
        description: "Konsol Gameboy retro 3D hitam smoke translucent dengan layar arcade neon biru, D-pad presisi & LED daya keren untuk cowo"
      }
    ];
    const SERVER_GIFT_BY_ID = new Map(
      SERVER_GIFT_CATALOG.map((g) => [g.id, g])
    );
    const GIFT_NOTE_MARKER = "\n[NOTE]:";
    function encodeGiftNotificationMessage(baseMessage, rawNote) {
      const cleanNote = String(rawNote || "").replace(/[\r\n]+/g, " ").trim().slice(0, 120);
      if (!cleanNote) return baseMessage;
      return `${baseMessage}${GIFT_NOTE_MARKER}${cleanNote}`;
    }
    function parseGiftNotificationMessage(rawMessage) {
      const str = String(rawMessage || "");
      const idx = str.indexOf(GIFT_NOTE_MARKER);
      if (idx === -1) {
        return { cleanMessage: str, note: null };
      }
      const cleanMessage = str.slice(0, idx).trim();
      const note = str.slice(idx + GIFT_NOTE_MARKER.length).trim() || null;
      return { cleanMessage, note };
    }
    function resolveGiftIdFromRow(row) {
      const rawTitle = String(row?.title || "").trim();
      const rawTitleLower = rawTitle.toLowerCase();
      const rawMsg = String(row?.message || "").trim().toLowerCase();
      if (rawTitleLower === "motor_cowo" || rawTitleLower === "turbo superbike" || rawMsg.includes("gift turbo superbike")) {
        return "tas_cowo";
      }
      if (rawTitleLower === "motor_cewe" || rawTitleLower === "vespa pink cute" || rawMsg.includes("gift vespa pink cute")) {
        return "tas_cewe";
      }
      if (SERVER_GIFT_BY_ID.has(rawTitle)) return rawTitle;
      if (rawTitleLower === "bunga mawar" || rawMsg.includes("gift bunga mawar")) {
        return "bunga";
      }
      for (const g of SERVER_GIFT_CATALOG) {
        if (rawTitleLower === g.name.toLowerCase()) return g.id;
        if (rawMsg.includes(`gift ${g.name.toLowerCase()}`)) return g.id;
      }
      return null;
    }
    async function fetchPlayerGiftBagRows(sb, playerId) {
      let { data: rows, error } = await sb.from("notifications").select("id, title, message, created_at").eq("type", "gift_bag").or(`user_id.eq.${playerId},to_player_id.eq.${playerId}`).order("created_at", { ascending: true }).limit(500);
      if (error && /column|schema cache|PGRST204/i.test(String(error.message || ""))) {
        const retry = await sb.from("notifications").select("id, title, message, created_at").eq("type", "gift_bag").eq("to_player_id", playerId).order("created_at", { ascending: true }).limit(500);
        rows = retry.data;
      }
      return rows || [];
    }
    async function fetchPlayerGiftBagCounts(sb, playerId) {
      const rows = await fetchPlayerGiftBagRows(sb, playerId);
      const counts = {};
      for (const r of rows) {
        const gid = resolveGiftIdFromRow(r);
        if (gid) {
          counts[gid] = (counts[gid] || 0) + 1;
        }
      }
      return counts;
    }
    async function insertGiftBagRow(sb, playerId, gift) {
      const payloads = [
        {
          user_id: playerId,
          to_player_id: playerId,
          from_player_id: playerId,
          type: "gift_bag",
          title: gift.id,
          message: gift.name,
          is_read: true
        },
        {
          to_player_id: playerId,
          from_player_id: playerId,
          type: "gift_bag",
          title: gift.id,
          message: gift.name,
          is_read: true
        },
        {
          user_id: playerId,
          type: "gift_bag",
          title: gift.id,
          message: gift.name,
          is_read: true
        }
      ];
      for (const payload of payloads) {
        const { data, error } = await sb.from("notifications").insert(payload).select("id").maybeSingle();
        if (!error && data) return data;
        const msg = String(error?.message || "");
        if (!/column|schema cache|PGRST204|null value/i.test(msg)) {
          throw error;
        }
      }
      throw new Error("Gagal menyimpan gift ke Tas Gift");
    }
    app.get("/api/gifts/catalog", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const [me, catalogStates] = await Promise.all([
          resolveViewerOrGuest(sb, req),
          fetchCatalogStateMap(sb)
        ]);
        const archivedGiftIds = [];
        const deletedGiftIds = [];
        for (const g of SERVER_GIFT_CATALOG) {
          const st = catalogStates.get(`gift:${g.id}`);
          if (st === "archived") archivedGiftIds.push(g.id);
          if (st === "deleted") deletedGiftIds.push(g.id);
        }
        const hiddenGiftIds = [...archivedGiftIds, ...deletedGiftIds];
        const hiddenSet = new Set(hiddenGiftIds);
        const visibleGifts = SERVER_GIFT_CATALOG.filter((g) => !hiddenSet.has(g.id));
        if (!me) {
          return res.json({
            gifts: visibleGifts,
            hiddenGiftIds,
            archivedGiftIds,
            deletedGiftIds,
            bagCounts: {},
            coins: 0
          });
        }
        const bagCounts = await fetchPlayerGiftBagCounts(sb, me.id);
        return res.json({
          gifts: visibleGifts,
          hiddenGiftIds,
          archivedGiftIds,
          deletedGiftIds,
          bagCounts,
          coins: resolveRowBalance(me)
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat katalog gift" });
      }
    });
    app.get("/api/players/:id/gifts", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await resolveViewerOrGuest(sb, req);
        const rawParam = String(req.params.id || "").trim();
        if (!rawParam) return res.status(400).json({ error: "ID atau username diperlukan" });
        const cleanParam = rawParam.replace(/^@/, "");
        let targetPlayer = null;
        if (isUuid(rawParam)) {
          const { data } = await sb.from("players").select("*").eq("id", rawParam).maybeSingle();
          targetPlayer = data;
        } else {
          const { data } = await sb.from("players").select("*").ilike("username", cleanParam).maybeSingle();
          targetPlayer = data;
        }
        if (!targetPlayer) {
          return res.json({ receivedCount: 0, summaryByGift: {}, recentGifts: [], bagItems: [] });
        }
        const [receivedRes, pinRes, orderRes, bagRows] = await Promise.all([
          (async () => {
            let { data: rows, error } = await sb.from("notifications").select("*").eq("type", "gift_received").or(`user_id.eq.${targetPlayer.id},to_player_id.eq.${targetPlayer.id}`).order("created_at", { ascending: false }).limit(200);
            if (error && /column|schema cache|PGRST204/i.test(String(error.message || ""))) {
              const retry = await sb.from("notifications").select("*").eq("type", "gift_received").eq("to_player_id", targetPlayer.id).order("created_at", { ascending: false }).limit(200);
              rows = retry.data;
              error = retry.error;
            }
            if (error) throw error;
            return rows || [];
          })(),
          sb.from("notifications").select("message, created_at").eq("type", "gift_pin").eq("from_player_id", targetPlayer.id),
          sb.from("notifications").select("message, created_at").eq("type", "gift_order").eq("from_player_id", targetPlayer.id).order("created_at", { ascending: false }).limit(1),
          me && me.id === targetPlayer.id ? fetchPlayerGiftBagRows(sb, targetPlayer.id) : Promise.resolve([])
        ]);
        let giftOrder = [];
        const orderRow = orderRes.data?.[0];
        if (orderRow && typeof orderRow.message === "string") {
          try {
            const parsedOrder = JSON.parse(orderRow.message);
            if (Array.isArray(parsedOrder)) {
              giftOrder = parsedOrder.filter((id) => typeof id === "string" && id.trim().length > 0);
            }
          } catch {
          }
        }
        const orderIndexMap = new Map(giftOrder.map((id, idx) => [id, idx]));
        const pinMap = /* @__PURE__ */ new Map();
        for (const pRow of pinRes.data || []) {
          if (typeof pRow.message === "string" && pRow.message) {
            pinMap.set(pRow.message, pRow.created_at || (/* @__PURE__ */ new Date()).toISOString());
          }
        }
        const selfCompact = compactPlayerForClient(normalizePlayer(targetPlayer));
        const list = receivedRes;
        const fromIds = list.map((r) => r.from_player_id).filter(Boolean);
        const pMap = await getPlayersMap(sb, fromIds);
        const summaryByGift = {};
        const recentGifts = [];
        let receivedCount = 0;
        const catalogStates = await fetchCatalogStateMap(sb);
        const deletedGiftSet = new Set(
          SERVER_GIFT_CATALOG.filter((g) => catalogStates.get(`gift:${g.id}`) === "deleted").map((g) => g.id)
        );
        for (const r of list) {
          const gid = resolveGiftIdFromRow(r);
          if (!gid || deletedGiftSet.has(gid)) continue;
          receivedCount += 1;
          summaryByGift[gid] = (summaryByGift[gid] || 0) + 1;
          const { cleanMessage, note } = parseGiftNotificationMessage(r.message);
          const rawMsgLower = String(r.message || "").toLowerCase();
          const noteLower = String(note || "").toLowerCase();
          const isSelfGiveaway = rawMsgLower.includes("[giveaway_self]") || rawMsgLower.includes("bagi-bagi gift") || noteLower.includes("hadiah bagi-bagi gift");
          const isSelfAttributed = isSelfGiveaway || r.from_player_id === targetPlayer.id;
          const fromP = isSelfAttributed ? null : r.from_player_id ? pMap.get(r.from_player_id) || null : null;
          const pinnedAt = pinMap.get(r.id) || null;
          recentGifts.push({
            id: r.id,
            gift_id: gid,
            from_player_id: isSelfAttributed ? targetPlayer.id : r.from_player_id || "",
            to_player_id: targetPlayer.id,
            from_player: isSelfAttributed ? selfCompact : fromP ? compactPlayerForClient(fromP) : null,
            note: isSelfAttributed ? null : note,
            message: isSelfAttributed ? "" : cleanMessage,
            created_at: r.created_at,
            is_pinned: Boolean(pinnedAt),
            pinned_at: pinnedAt,
            item_kind: "received",
            is_self_attributed: isSelfAttributed
          });
        }
        const sortWithCustomOrder = (a, b) => {
          const aIdx = orderIndexMap.has(a.id) ? orderIndexMap.get(a.id) : -1;
          const bIdx = orderIndexMap.has(b.id) ? orderIndexMap.get(b.id) : -1;
          if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
          if (aIdx !== -1 && bIdx === -1) return b.is_pinned ? 1 : -1;
          if (aIdx === -1 && bIdx !== -1) return a.is_pinned ? -1 : 1;
          const ap = a.is_pinned ? 1 : 0;
          const bp = b.is_pinned ? 1 : 0;
          if (ap !== bp) return bp - ap;
          if (ap && bp) {
            return String(b.pinned_at || "").localeCompare(String(a.pinned_at || ""));
          }
          return String(b.created_at || "").localeCompare(String(a.created_at || ""));
        };
        recentGifts.sort(sortWithCustomOrder);
        const isSelfViewer = Boolean(me && me.id === targetPlayer.id);
        const bagCounts = {};
        const bagItems = [];
        if (isSelfViewer) {
          for (const r of bagRows) {
            const gid = resolveGiftIdFromRow(r);
            if (!gid || deletedGiftSet.has(gid)) continue;
            bagCounts[gid] = (bagCounts[gid] || 0) + 1;
            const pinnedAt = pinMap.get(r.id) || null;
            bagItems.push({
              id: r.id,
              gift_id: gid,
              from_player_id: targetPlayer.id,
              to_player_id: targetPlayer.id,
              from_player: selfCompact,
              note: null,
              message: r.message || "",
              created_at: r.created_at,
              is_pinned: Boolean(pinnedAt),
              pinned_at: pinnedAt,
              item_kind: "bag",
              is_self_attributed: true
            });
          }
          bagItems.sort(sortWithCustomOrder);
        }
        return res.json({
          receivedCount,
          summaryByGift,
          recentGifts: recentGifts.slice(0, 120),
          giftOrder,
          ...isSelfViewer ? { bagCounts, bagItems } : {}
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat riwayat gift" });
      }
    });
    app.post("/api/gifts/reorder", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const rawIds = Array.isArray(req.body?.ordered_ids) ? req.body.ordered_ids : [];
        const orderedIds = Array.from(
          new Set(
            rawIds.filter((id) => typeof id === "string" && id.trim().length > 0).map((id) => id.trim())
          )
        ).slice(0, 250);
        await sb.from("notifications").delete().eq("type", "gift_order").eq("from_player_id", me.id);
        const serialized = JSON.stringify(orderedIds);
        const payloads = [
          {
            user_id: me.id,
            to_player_id: me.id,
            from_player_id: me.id,
            type: "gift_order",
            title: "gift_order",
            message: serialized,
            is_read: true
          },
          {
            to_player_id: me.id,
            from_player_id: me.id,
            type: "gift_order",
            title: "gift_order",
            message: serialized,
            is_read: true
          },
          {
            from_player_id: me.id,
            type: "gift_order",
            title: "gift_order",
            message: serialized,
            is_read: true
          }
        ];
        let saved = false;
        for (const payload of payloads) {
          const { error } = await sb.from("notifications").insert(payload);
          if (!error) {
            saved = true;
            break;
          }
          const msg = String(error.message || "");
          if (!/column|schema cache|PGRST204|null value/i.test(msg)) {
            throw error;
          }
        }
        if (!saved) {
          return res.status(500).json({ error: "Gagal menyimpan urutan gift" });
        }
        return res.json({ ok: true, giftOrder: orderedIds });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal mengatur posisi gift" });
      }
    });
    app.post("/api/gifts/pin", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const giftRecordId = typeof req.body?.gift_record_id === "string" ? req.body.gift_record_id.trim() : "";
        if (!isUuid(giftRecordId)) {
          return res.status(400).json({ error: "ID gift tidak valid" });
        }
        const { data: row } = await sb.from("notifications").select("id, type, user_id, to_player_id, from_player_id").eq("id", giftRecordId).maybeSingle();
        if (!row) return res.status(404).json({ error: "Gift tidak ditemukan" });
        const ownsReceived = row.type === "gift_received" && (row.to_player_id === me.id || row.user_id === me.id);
        const ownsBag = row.type === "gift_bag" && (row.from_player_id === me.id || row.to_player_id === me.id || row.user_id === me.id);
        if (!ownsReceived && !ownsBag) {
          return res.status(403).json({ error: "Kamu hanya bisa menyematkan gift milikmu sendiri" });
        }
        const { data: existingPins } = await sb.from("notifications").select("id").eq("type", "gift_pin").eq("from_player_id", me.id).eq("message", giftRecordId);
        const forceUnpin = req.body?.unpin === true;
        if (existingPins && existingPins.length > 0 || forceUnpin) {
          await sb.from("notifications").delete().eq("type", "gift_pin").eq("from_player_id", me.id).eq("message", giftRecordId);
          return res.json({ ok: true, is_pinned: false, pinned_at: null });
        }
        const { data: inserted, error: insErr } = await sb.from("notifications").insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: "gift_pin",
          title: row.type,
          message: giftRecordId,
          post_id: null,
          is_read: true
        }).select("created_at").single();
        if (insErr) throw insErr;
        return res.json({
          ok: true,
          is_pinned: true,
          pinned_at: inserted?.created_at || (/* @__PURE__ */ new Date()).toISOString()
        });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal menyematkan gift" });
      }
    });
    app.delete("/api/gifts/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const giftRecordId = String(req.params.id || "").trim();
        if (!isUuid(giftRecordId)) {
          return res.status(400).json({ error: "ID gift tidak valid" });
        }
        const { data: row } = await sb.from("notifications").select("id, type, user_id, to_player_id, from_player_id").eq("id", giftRecordId).maybeSingle();
        if (!row) return res.status(404).json({ error: "Gift tidak ditemukan" });
        const ownsReceived = row.type === "gift_received" && (row.to_player_id === me.id || row.user_id === me.id);
        const ownsBag = row.type === "gift_bag" && (row.from_player_id === me.id || row.to_player_id === me.id || row.user_id === me.id);
        if (!ownsReceived && !ownsBag) {
          return res.status(403).json({ error: "Kamu hanya bisa menghapus gift milikmu sendiri" });
        }
        await Promise.all([
          sb.from("notifications").delete().eq("type", "gift_pin").eq("message", giftRecordId),
          sb.from("notifications").delete().eq("id", giftRecordId)
        ]);
        return res.json({ ok: true, deletedId: giftRecordId });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal menghapus gift" });
      }
    });
    app.post("/api/gifts/buy", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const giftId = String(req.body?.gift_id || "").trim();
        const gift = SERVER_GIFT_BY_ID.get(giftId);
        const catalogStates = await fetchCatalogStateMap(sb);
        const gState = catalogStates.get(`gift:${giftId}`);
        if (!gift || gState === "archived" || gState === "deleted") {
          return res.status(400).json({ error: "Gift tidak tersedia atau telah diarsipkan" });
        }
        const rawQty = Number(req.body?.quantity ?? 1);
        const quantity = Number.isFinite(rawQty) ? Math.max(1, Math.min(20, Math.trunc(rawQty))) : 1;
        const totalCost = gift.price_coins * quantity;
        const { data: freshPlayer, error: fetchErr } = await sb.from("players").select("*").eq("id", me.id).eq("is_banned", false).maybeSingle();
        if (fetchErr) throw fetchErr;
        if (!freshPlayer) return res.status(404).json({ error: "Akun tidak ditemukan" });
        const callerIsOwner = isUnlimitedOwner(freshPlayer);
        let nextCoins = OWNER_COINS2;
        if (!callerIsOwner) {
          const currentCoins = resolveRowBalance(freshPlayer);
          if (currentCoins < totalCost) {
            return res.status(400).json({ error: "Coin kamu tidak cukup untuk membeli gift ini" });
          }
          nextCoins = currentCoins - totalCost;
          const updatedRow = await updatePlayerCoinsAndBalance(sb, me.id, nextCoins);
          if (updatedRow) {
            await syncProfilesTable(sb, updatedRow).catch(() => null);
          }
        }
        for (let i = 0; i < quantity; i++) {
          await insertGiftBagRow(sb, me.id, gift);
        }
        const bagCounts = await fetchPlayerGiftBagCounts(sb, me.id);
        return res.json({
          ok: true,
          gift,
          quantity,
          coins: nextCoins,
          bagCounts
        });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal membeli gift", code: err?.code });
      }
    });
    app.post("/api/gifts/send", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const giftId = String(req.body?.gift_id || "").trim();
        const gift = SERVER_GIFT_BY_ID.get(giftId);
        const catalogStates = await fetchCatalogStateMap(sb);
        const gState = catalogStates.get(`gift:${giftId}`);
        if (!gift || gState === "archived" || gState === "deleted") {
          return res.status(400).json({ error: "Gift tidak tersedia atau telah diarsipkan" });
        }
        const rawToId = typeof req.body?.to_player_id === "string" ? req.body.to_player_id.trim() : "";
        const rawToUsername = typeof req.body?.to_username === "string" ? req.body.to_username.trim().replace(/^@/, "") : "";
        if (!rawToId && !rawToUsername) {
          return res.status(400).json({ error: "Pilih penerima gift terlebih dahulu" });
        }
        const recipientQuery = rawToId && isUuid(rawToId) ? sb.from("players").select("*").eq("id", rawToId).eq("is_banned", false).maybeSingle() : sb.from("players").select("*").ilike("username", rawToUsername).eq("is_banned", false).maybeSingle();
        const senderQuery = sb.from("players").select("*").eq("id", me.id).eq("is_banned", false).maybeSingle();
        const [gate, recipientRes, senderRes] = await Promise.all([
          requireOwnerAndChannelGate(sb, me),
          recipientQuery,
          senderQuery
        ]);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const recipientRow = recipientRes.data;
        if (!recipientRow) {
          return res.status(404).json({ error: "Pengguna tujuan tidak ditemukan" });
        }
        if (recipientRow.id === me.id) {
          return res.status(400).json({ error: "Tidak bisa mengirim gift ke diri sendiri" });
        }
        if (senderRes.error) throw senderRes.error;
        const freshSender = senderRes.data;
        if (!freshSender) return res.status(404).json({ error: "Akun pengirim tidak ditemukan" });
        let senderCoinsAfter = isUnlimitedOwner(freshSender) ? OWNER_COINS2 : resolveRowBalance(freshSender);
        let updatedSenderRow = freshSender;
        if (!isUnlimitedOwner(freshSender)) {
          const currentBalance = resolveRowBalance(freshSender);
          if (currentBalance < gift.price_coins) {
            return res.status(400).json({ error: "Coin kamu tidak cukup untuk mengirim gift ini" });
          }
          const nextCoins = currentBalance - gift.price_coins;
          const deductedSender = await updatePlayerCoinsAndBalance(sb, me.id, nextCoins);
          if (!deductedSender) {
            return res.status(400).json({ error: "Coin tidak cukup" });
          }
          updatedSenderRow = deductedSender;
          senderCoinsAfter = resolveRowBalance(deductedSender);
          void syncProfilesTable(sb, deductedSender).catch(() => null);
        }
        const normSender = normalizePlayer(updatedSenderRow);
        const compactSender = compactPlayerForClient(normSender);
        const normRecipient = normalizePlayer(recipientRow);
        const compactRecipient = compactPlayerForClient(normRecipient);
        const cleanNote = typeof req.body?.note === "string" ? req.body.note.replace(/[\r\n]+/g, " ").trim().slice(0, 120) : "";
        const baseNotifMsg = `${normSender.name || normSender.username} mengirim gift ${gift.name}`;
        const encodedNotifMsg = encodeGiftNotificationMessage(baseNotifMsg, cleanNote);
        const humanNotifMsg = cleanNote ? `${baseNotifMsg} \u2014 Catatan: "${cleanNote}"` : baseNotifMsg;
        const notif = await insertNotificationSafe(sb, {
          toPlayerId: recipientRow.id,
          fromPlayerId: me.id,
          type: "gift_received",
          title: gift.id,
          message: encodedNotifMsg
        });
        void recordTransferTransaction(sb, {
          senderId: me.id,
          recipientId: recipientRow.id,
          amount: gift.price_coins,
          senderUsername: normSender.username,
          recipientUsername: normRecipient.username,
          txType: "gift",
          note: cleanNote ? `Gift ${gift.name} ke @${normRecipient.username}: ${cleanNote}` : `Gift ${gift.name} ke @${normRecipient.username}`
        }).catch(() => false);
        if (notif) {
          broadcastToPlayer(recipientRow.id, "notification:new", {
            ...notif,
            title: notif.title || gift.id,
            message: humanNotifMsg,
            from_player: compactSender
          });
        }
        broadcastToPlayer(recipientRow.id, "gift:received", {
          gift,
          from_player: compactSender,
          to_player_id: recipientRow.id,
          recipient_username: normRecipient.username,
          note: cleanNote || null,
          notification_id: notif?.id || null
        });
        const record = {
          id: notif?.id || `gift-${Date.now()}`,
          gift_id: gift.id,
          from_player_id: me.id,
          to_player_id: recipientRow.id,
          from_player: compactSender,
          note: cleanNote || null,
          message: baseNotifMsg,
          created_at: notif?.created_at || (/* @__PURE__ */ new Date()).toISOString()
        };
        const nobarRoomId = typeof req.body?.nobar_room_id === "string" ? req.body.nobar_room_id.trim() : "";
        if (nobarRoomId) {
          try {
            await triggerNobarSupportAnnouncement(sb, {
              roomId: nobarRoomId,
              kind: "gift",
              senderRow: updatedSenderRow,
              recipientRow,
              gift,
              note: cleanNote || null
            });
          } catch {
          }
        }
        return res.json({
          ok: true,
          gift,
          usedFromBag: false,
          senderCoins: senderCoinsAfter,
          bagCounts: {},
          recipient: compactRecipient,
          record
        });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal mengirim gift", code: err?.code });
      }
    });
    app.get("/api/nobar/rooms", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await syncNobarFromDb(sb, 1500);
        const viewer = await resolveViewerOrGuest(sb, req);
        const publicRooms = Array.from(nobarRooms.values()).filter((r) => !r.is_closed && r.visibility === "public").sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        const serialized = await serializeNobarRooms(sb, publicRooms, viewer, false);
        return res.json({ rooms: serialized, server_now_ms: Date.now() });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal memuat daftar room nobar" });
      }
    });
    app.post("/api/nobar/rooms", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await ensureNobarLoaded(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const parsedYt = parseYouTubeVideoUrl(String(req.body?.youtube_url || ""));
        if (!parsedYt) {
          return res.status(400).json({
            error: "Hanya link video YouTube yang diperbolehkan untuk Nobar (contoh: youtube.com/watch?v=... atau youtu.be/...)"
          });
        }
        const rawTitle = String(req.body?.title || "").replace(/[\r\n]+/g, " ").trim().slice(0, 80);
        const title = rawTitle || `Bioskop ${me.name || me.username}`;
        const visibility = req.body?.visibility === "private" ? "private" : "public";
        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const room = {
          id: crypto2.randomUUID(),
          code: generateNobarRoomCode(),
          title,
          host_player_id: me.id,
          visibility,
          video_id: parsedYt.videoId,
          youtube_url: parsedYt.canonicalUrl,
          playback_state: "paused",
          anchor_position_sec: 0,
          anchor_server_ms: nowMs,
          playback_rate: 1,
          created_at: nowIso,
          updated_at: nowIso,
          authorized_player_ids: [me.id],
          active_viewers: { [me.id]: nowMs }
        };
        nobarRooms.set(room.id, room);
        nobarCodeToRoomId.set(room.code, room.id);
        nobarMessagesByRoom.set(room.id, []);
        if (!nobarRoomViewers.has(room.id)) nobarRoomViewers.set(room.id, /* @__PURE__ */ new Set());
        nobarRoomViewers.get(room.id).add(me.id);
        if (!nobarAuthorizedPrivateAccess.has(room.id)) {
          nobarAuthorizedPrivateAccess.set(room.id, /* @__PURE__ */ new Set());
        }
        nobarAuthorizedPrivateAccess.get(room.id).add(me.id);
        await persistNobarRoom(sb, room);
        const [serialized] = await serializeNobarRooms(sb, [room], me, true);
        if (room.visibility === "public") {
          broadcastToAll("nobar:lobby_updated", { room_id: room.id });
        }
        return res.json({ room: serialized, messages: [], server_now_ms: Date.now() });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal membuat room nobar" });
      }
    });
    app.post("/api/nobar/rooms/join-code", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await syncNobarFromDb(sb, 300);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const code = String(req.body?.code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (!code || code.length < 4) {
          return res.status(400).json({ error: "Masukkan kode room yang valid" });
        }
        const roomId = nobarCodeToRoomId.get(code);
        const room = roomId ? nobarRooms.get(roomId) : void 0;
        if (!room || room.is_closed) {
          return res.status(404).json({ error: "Kode room tidak ditemukan atau bioskop sudah ditutup" });
        }
        if (!nobarAuthorizedPrivateAccess.has(room.id)) {
          nobarAuthorizedPrivateAccess.set(room.id, /* @__PURE__ */ new Set());
        }
        nobarAuthorizedPrivateAccess.get(room.id).add(me.id);
        const authSet = new Set(room.authorized_player_ids || []);
        authSet.add(me.id);
        room.authorized_player_ids = Array.from(authSet).slice(-250);
        markNobarViewerActive(room, me.id);
        await persistNobarRoom(sb, room);
        const [[serialized], messages] = await Promise.all([
          serializeNobarRooms(sb, [room], me, true),
          serializeNobarMessages(sb, room.id, me)
        ]);
        broadcastToNobarRoom(room.id, "nobar:viewer_update", {
          room_id: room.id,
          viewer_count: serialized.viewer_count,
          viewers: serialized.viewers || []
        });
        if (room.visibility === "public") {
          broadcastToAll("nobar:lobby_updated", { room_id: room.id });
        }
        return res.json({ room: serialized, messages, server_now_ms: Date.now() });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal bergabung ke room" });
      }
    });
    app.get("/api/nobar/rooms/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await syncNobarFromDb(sb, 1e3);
        const viewer = await resolveViewerOrGuest(sb, req);
        const roomId = String(req.params.id || "").trim();
        const room = nobarRooms.get(roomId);
        if (!room || room.is_closed) {
          return res.status(404).json({ error: "Room nobar tidak ditemukan atau sudah berakhir" });
        }
        if (room.visibility === "private") {
          const canEnterPrivate = Boolean(
            viewer && (viewer.id === room.host_player_id || isUnlimitedOwner(viewer) || nobarAuthorizedPrivateAccess.get(room.id)?.has(viewer.id) || room.authorized_player_ids?.includes(viewer.id))
          );
          if (!canEnterPrivate) {
            return res.status(403).json({
              error: "Room private hanya bisa dimasuki lewat kode room"
            });
          }
        }
        if (req.query.hb === "1" && viewer?.id) {
          const viewerChanged = markNobarViewerActive(room, viewer.id);
          const lastVPersist = nobarHeartbeatLastPersist.get(`v:${room.id}`) || 0;
          if (viewerChanged || Date.now() - lastVPersist > 6e3) {
            nobarHeartbeatLastPersist.set(`v:${room.id}`, Date.now());
            await persistNobarRoom(sb, room);
          }
          if (viewerChanged) {
            const [tempSer] = await serializeNobarRooms(sb, [room], viewer, true);
            if (tempSer) {
              broadcastToNobarRoom(room.id, "nobar:viewer_update", {
                room_id: room.id,
                viewer_count: tempSer.viewer_count,
                viewers: tempSer.viewers || []
              });
            }
          }
        }
        const [[serialized], messages] = await Promise.all([
          serializeNobarRooms(sb, [room], viewer, true),
          serializeNobarMessages(sb, room.id, viewer)
        ]);
        return res.json({ room: serialized, messages, server_now_ms: Date.now() });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal memuat room nobar" });
      }
    });
    app.post("/api/nobar/rooms/:id/join", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await syncNobarFromDb(sb, 250);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const roomId = String(req.params.id || "").trim();
        const room = nobarRooms.get(roomId);
        if (!room || room.is_closed) {
          return res.status(404).json({ error: "Room nobar tidak ditemukan atau sudah ditutup" });
        }
        if (room.visibility === "private") {
          const providedCode = String(req.body?.code || "").trim().toUpperCase();
          const allowed = me.id === room.host_player_id || isUnlimitedOwner(me) || nobarAuthorizedPrivateAccess.get(room.id)?.has(me.id) || room.authorized_player_ids?.includes(me.id) || providedCode && providedCode === room.code;
          if (!allowed) {
            return res.status(403).json({ error: "Masukkan kode room untuk masuk ke room private" });
          }
          if (!nobarAuthorizedPrivateAccess.has(room.id)) {
            nobarAuthorizedPrivateAccess.set(room.id, /* @__PURE__ */ new Set());
          }
          nobarAuthorizedPrivateAccess.get(room.id).add(me.id);
          const authSet = new Set(room.authorized_player_ids || []);
          authSet.add(me.id);
          room.authorized_player_ids = Array.from(authSet).slice(-250);
        }
        markNobarViewerActive(room, me.id);
        await persistNobarRoom(sb, room);
        const [[serialized], messages] = await Promise.all([
          serializeNobarRooms(sb, [room], me, true),
          serializeNobarMessages(sb, room.id, me)
        ]);
        broadcastToNobarRoom(room.id, "nobar:viewer_update", {
          room_id: room.id,
          viewer_count: serialized.viewer_count,
          viewers: serialized.viewers || []
        });
        if (room.visibility === "public") {
          broadcastToAll("nobar:lobby_updated", { room_id: room.id });
        }
        return res.json({ room: serialized, messages, server_now_ms: Date.now() });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal bergabung ke room nobar" });
      }
    });
    app.post("/api/nobar/rooms/:id/leave", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await syncNobarFromDb(sb, 500);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const roomId = String(req.params.id || "").trim();
        const room = nobarRooms.get(roomId);
        if (!room) return res.json({ ok: true });
        removeNobarViewerActive(room, me.id);
        await persistNobarRoom(sb, room);
        const [serialized] = await serializeNobarRooms(sb, [room], me, true);
        broadcastToNobarRoom(room.id, "nobar:viewer_update", {
          room_id: room.id,
          viewer_count: serialized.viewer_count,
          viewers: serialized.viewers || []
        });
        if (room.visibility === "public") {
          broadcastToAll("nobar:lobby_updated", { room_id: room.id });
        }
        return res.json({ ok: true });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal keluar room nobar" });
      }
    });
    app.post("/api/nobar/rooms/:id/control", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await syncNobarFromDb(sb, 250);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const roomId = String(req.params.id || "").trim();
        const room = nobarRooms.get(roomId);
        if (!room || room.is_closed) {
          return res.status(404).json({ error: "Room nobar tidak ditemukan" });
        }
        const result = await applyNobarControlAction(sb, room, me.id, req.body || {});
        if (!result.ok) {
          return res.status(result.status).json({ error: result.error });
        }
        return res.json({ ok: true, room: result.room, server_now_ms: result.server_now_ms });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal mengontrol pemutaran" });
      }
    });
    app.delete("/api/nobar/rooms/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await syncNobarFromDb(sb, 250);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const roomId = String(req.params.id || "").trim();
        const room = nobarRooms.get(roomId);
        if (!room || room.is_closed) {
          return res.status(404).json({ error: "Room nobar tidak ditemukan" });
        }
        if (room.host_player_id !== me.id && !isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya host atau owner yang dapat menutup room" });
        }
        room.is_closed = true;
        room.updated_at = (/* @__PURE__ */ new Date()).toISOString();
        nobarRooms.delete(room.id);
        nobarCodeToRoomId.delete(room.code.toUpperCase());
        await persistNobarRoom(sb, room);
        broadcastToNobarRoom(room.id, "nobar:closed", {
          room_id: room.id,
          closed_by: me.username
        });
        nobarRoomViewers.delete(room.id);
        nobarRoomSockets.delete(room.id);
        nobarAuthorizedPrivateAccess.delete(room.id);
        if (room.visibility === "public") {
          broadcastToAll("nobar:lobby_updated", { room_id: room.id });
        }
        return res.json({ ok: true });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal menutup room nobar" });
      }
    });
    app.post("/api/nobar/rooms/:id/messages", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await syncNobarFromDb(sb, 250);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const roomId = String(req.params.id || "").trim();
        const room = nobarRooms.get(roomId);
        if (!room || room.is_closed) {
          return res.status(404).json({ error: "Room nobar tidak ditemukan" });
        }
        if (room.visibility === "private" && me.id !== room.host_player_id && !isUnlimitedOwner(me) && !nobarAuthorizedPrivateAccess.get(room.id)?.has(me.id) && !room.authorized_player_ids?.includes(me.id)) {
          return res.status(403).json({ error: "Akses room private ditolak" });
        }
        const cleanText = String(req.body?.text || "").trim().slice(0, 600);
        const stickerUrl = sanitizeUrl(req.body?.sticker_url);
        if (!cleanText && !stickerUrl) {
          return res.status(400).json({ error: "Pesan tidak boleh kosong" });
        }
        const stickerId = stickerUrl && typeof req.body?.sticker_id === "string" && req.body.sticker_id.trim() ? req.body.sticker_id.trim().slice(0, 80) : null;
        const stickerName = stickerUrl && typeof req.body?.sticker_name === "string" && req.body.sticker_name.trim() ? req.body.sticker_name.trim().slice(0, 48) : null;
        const stickerCategory = stickerUrl && typeof req.body?.sticker_category === "string" && req.body.sticker_category.trim() ? req.body.sticker_category.trim().slice(0, 36) : null;
        const stickerCreator = stickerUrl && typeof req.body?.sticker_creator === "string" && req.body.sticker_creator.trim() ? req.body.sticker_creator.trim().slice(0, 48) : null;
        const replyToId = typeof req.body?.reply_to_id === "string" && req.body.reply_to_id.trim() ? req.body.reply_to_id.trim() : null;
        const roomMsgs = nobarMessagesByRoom.get(room.id) || [];
        const replyOrig = replyToId ? roomMsgs.find((m) => m.id === replyToId) || null : null;
        const msg = {
          id: crypto2.randomUUID(),
          room_id: room.id,
          player_id: me.id,
          text: cleanText,
          kind: stickerUrl ? "sticker" : "chat",
          ...stickerUrl ? {
            sticker_url: stickerUrl,
            sticker_id: stickerId,
            sticker_name: stickerName,
            sticker_category: stickerCategory,
            sticker_creator: stickerCreator
          } : {},
          reply_to_id: replyOrig ? replyOrig.id : null,
          created_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        roomMsgs.push(msg);
        if (roomMsgs.length > 250) roomMsgs.shift();
        nobarMessagesByRoom.set(room.id, roomMsgs);
        await persistNobarMessage(sb, msg);
        const pMap = await fetchNobarPlayerMap(
          sb,
          replyOrig ? [me.id, replyOrig.player_id] : [me.id],
          me
        );
        const sender = pMap.get(me.id) || attachPresenceToPlayer(compactPlayerForClient(me), me);
        const replySender = replyOrig ? pMap.get(replyOrig.player_id) : null;
        const serializedMsg = {
          ...msg,
          sender,
          reply_to: replyOrig ? {
            id: replyOrig.id,
            player_id: replyOrig.player_id,
            sender_name: replySender?.name || "Pengguna",
            sender_username: replySender?.username || "user",
            text: replyOrig.text || (replyOrig.kind === "sticker" ? "Stiker" : ""),
            sticker_url: replyOrig.sticker_url ? sanitizeUrl(replyOrig.sticker_url) : null
          } : null,
          reactions: []
        };
        broadcastToNobarRoom(room.id, "nobar:message:new", {
          room_id: room.id,
          message: serializedMsg
        });
        return res.json({ message: serializedMsg });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal mengirim pesan nobar" });
      }
    });
    app.delete("/api/nobar/rooms/:id/messages/:msgId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await syncNobarFromDb(sb, 250);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const roomId = String(req.params.id || "").trim();
        const msgId = String(req.params.msgId || "").trim();
        const room = nobarRooms.get(roomId);
        if (!room || room.is_closed) {
          return res.status(404).json({ error: "Room nobar tidak ditemukan" });
        }
        const roomMsgs = nobarMessagesByRoom.get(room.id) || [];
        const target = roomMsgs.find((m) => m.id === msgId);
        if (!target) {
          return res.status(404).json({ error: "Pesan tidak ditemukan" });
        }
        const canDelete = target.player_id === me.id || room.host_player_id === me.id || isUnlimitedOwner(me);
        if (!canDelete) {
          return res.status(403).json({ error: "Tidak memiliki izin menghapus pesan ini" });
        }
        nobarRecentlyDeletedMsgIds.set(msgId, Date.now());
        nobarMessagesByRoom.set(
          room.id,
          roomMsgs.filter((m) => m.id !== msgId)
        );
        nobarReactionsByMsg.delete(msgId);
        await deletePersistedNobarMessage(sb, msgId);
        broadcastToNobarRoom(room.id, "nobar:message:deleted", {
          room_id: room.id,
          message_id: msgId
        });
        return res.json({ ok: true, message_id: msgId });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal menghapus pesan nobar" });
      }
    });
    app.post("/api/nobar/rooms/:id/messages/:msgId/react", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await syncNobarFromDb(sb, 250);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const roomId = String(req.params.id || "").trim();
        const msgId = String(req.params.msgId || "").trim();
        const room = nobarRooms.get(roomId);
        if (!room || room.is_closed) {
          return res.status(404).json({ error: "Room nobar tidak ditemukan" });
        }
        const roomMsgs = nobarMessagesByRoom.get(room.id) || [];
        const target = roomMsgs.find((m) => m.id === msgId);
        if (!target) {
          return res.status(404).json({ error: "Pesan tidak ditemukan" });
        }
        const rawEmoji = typeof req.body?.emoji === "string" ? req.body.emoji.trim().slice(0, 16) : "";
        if (!rawEmoji) {
          return res.status(400).json({ error: "Emoji reaction wajib diisi" });
        }
        let msgReactMap = nobarReactionsByMsg.get(msgId);
        if (!msgReactMap) {
          msgReactMap = /* @__PURE__ */ new Map();
          nobarReactionsByMsg.set(msgId, msgReactMap);
        }
        const existingSet = msgReactMap.get(rawEmoji);
        const alreadySame = Boolean(existingSet?.has(me.id));
        for (const [em, pidSet] of msgReactMap.entries()) {
          pidSet.delete(me.id);
          if (pidSet.size === 0) msgReactMap.delete(em);
        }
        if (!alreadySame) {
          if (!msgReactMap.has(rawEmoji)) msgReactMap.set(rawEmoji, /* @__PURE__ */ new Set());
          msgReactMap.get(rawEmoji).add(me.id);
        }
        nobarRecentLocalReactMs.set(msgId, Date.now());
        await persistNobarMsgReactionState(sb, msgId, room.id);
        const allSerialized = await serializeNobarMessages(sb, room.id, me);
        const updatedMsg = allSerialized.find((m) => m.id === msgId);
        if (updatedMsg) {
          broadcastToNobarRoom(room.id, "nobar:message:updated", {
            room_id: room.id,
            message: updatedMsg
          });
        }
        return res.json({ message: updatedMsg });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal memberi reaction pesan" });
      }
    });
    app.use((err, _req, res, _next) => {
      console.error("[express error]", err);
      if (res.headersSent) return;
      const status = typeof err?.status === "number" ? err.status : 500;
      return res.status(status).json({ error: err?.message || "Internal server error" });
    });
    return app;
  })();
  return cachedAppPromise;
}
async function startServer() {
  const app = await createApp();
  const isRunningUnderTsx = process.execArgv.some((arg) => arg.includes("tsx")) || process.argv.some((arg) => arg.includes("tsx")) || process.env.npm_lifecycle_event === "dev";
  const serverDir = path2.dirname(fileURLToPath(import.meta.url));
  const cwdDistDir = path2.resolve(process.cwd(), "dist");
  const localDistDir = path2.resolve(serverDir, "dist");
  const distDir = fs2.existsSync(path2.join(cwdDistDir, "index.html")) ? cwdDistDir : localDistDir;
  const distIndexPath = path2.join(distDir, "index.html");
  const isProdMode = process.env.NODE_ENV === "production" || !isRunningUnderTsx && (Boolean(process.env.K_SERVICE || process.env.K_REVISION) || fs2.existsSync(distIndexPath));
  if (isProdMode) {
    if (fs2.existsSync(distDir)) {
      app.use(express.static(distDir));
    }
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) {
        return next();
      }
      if (!fs2.existsSync(distIndexPath)) {
        return res.status(200).send("OK");
      }
      return res.sendFile(distIndexPath);
    });
  } else {
    const vitePkg = "vite";
    const { createServer: createViteServer } = await import(vitePkg);
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws" });
  wss.on("error", (err) => {
    console.warn("[wss] WebSocketServer warning:", err?.message || err);
  });
  const sbRealtime = getSupabase();
  const wsPlayerNameCache = /* @__PURE__ */ new Map();
  wss.on("connection", (ws, req) => {
    ws.on("error", () => {
    });
    const url = new URL(req.url || "/ws", `http://${req.headers.host || "localhost"}`);
    const playerId = url.searchParams.get("playerId");
    if (playerId && isUuid(playerId)) {
      const wasOnline = isPlayerOnline(playerId);
      if (!wsClients.has(playerId)) wsClients.set(playerId, /* @__PURE__ */ new Set());
      wsClients.get(playerId).add(ws);
      if (!wasOnline && sbRealtime) {
        void broadcastPresenceUpdate(sbRealtime, playerId);
      }
      ws.on("message", async (raw) => {
        try {
          const parsed = JSON.parse(String(raw || ""));
          if (!parsed || typeof parsed !== "object") return;
          if (parsed.event === "ping") {
            playerLastSeenMap.set(playerId, (/* @__PURE__ */ new Date()).toISOString());
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  event: "pong",
                  payload: {
                    server_now_ms: Date.now(),
                    client_ts: parsed.payload && typeof parsed.payload === "object" ? parsed.payload.client_ts ?? null : null
                  }
                })
              );
            }
            return;
          }
          if (parsed.event === "nobar:subscribe" && parsed.payload && typeof parsed.payload === "object") {
            const roomId = String(parsed.payload.room_id || "").trim();
            if (!roomId || !sbRealtime) return;
            await syncNobarFromDb(sbRealtime, 300);
            const room = nobarRooms.get(roomId);
            if (!room || room.is_closed) {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ event: "nobar:closed", payload: { room_id: roomId } }));
              }
              return;
            }
            if (room.visibility === "private" && room.host_player_id !== playerId && !nobarAuthorizedPrivateAccess.get(roomId)?.has(playerId) && !room.authorized_player_ids?.includes(playerId)) {
              return;
            }
            if (!nobarRoomSockets.has(roomId)) nobarRoomSockets.set(roomId, /* @__PURE__ */ new Set());
            nobarRoomSockets.get(roomId).add(ws);
            const viewerChanged = markNobarViewerActive(room, playerId);
            if (viewerChanged) {
              void persistNobarRoom(sbRealtime, room);
            }
            const [serialized] = await serializeNobarRooms(sbRealtime, [room], { id: playerId }, true);
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  event: "nobar:sync",
                  payload: {
                    room: serialized,
                    server_now_ms: Date.now(),
                    actor_id: room.host_player_id,
                    action: "subscribe"
                  }
                })
              );
            }
            if (viewerChanged) {
              broadcastToNobarRoom(roomId, "nobar:viewer_update", {
                room_id: roomId,
                viewer_count: serialized.viewer_count,
                viewers: serialized.viewers || []
              });
              if (room.visibility === "public") {
                broadcastToAll("nobar:lobby_updated", { room_id: roomId });
              }
            }
            return;
          }
          if (parsed.event === "nobar:unsubscribe" && parsed.payload && typeof parsed.payload === "object") {
            const roomId = String(parsed.payload.room_id || "").trim();
            if (!roomId) return;
            nobarRoomSockets.get(roomId)?.delete(ws);
            const stillHasSocket = Array.from(nobarRoomSockets.get(roomId) || []).some(
              (sock) => wsClients.get(playerId)?.has(sock)
            );
            if (!stillHasSocket) {
              const room = nobarRooms.get(roomId);
              if (room && sbRealtime) {
                removeNobarViewerActive(room, playerId);
                void persistNobarRoom(sbRealtime, room);
                const [serialized] = await serializeNobarRooms(sbRealtime, [room], { id: playerId }, true);
                broadcastToNobarRoom(roomId, "nobar:viewer_update", {
                  room_id: roomId,
                  viewer_count: serialized.viewer_count,
                  viewers: serialized.viewers || []
                });
                if (room.visibility === "public") {
                  broadcastToAll("nobar:lobby_updated", { room_id: roomId });
                }
              } else {
                nobarRoomViewers.get(roomId)?.delete(playerId);
              }
            }
            return;
          }
          if (parsed.event === "nobar:control" && parsed.payload && typeof parsed.payload === "object") {
            const p = parsed.payload;
            const roomId = String(p.room_id || "").trim();
            if (!roomId || !sbRealtime) return;
            await ensureNobarLoaded(sbRealtime);
            const room = nobarRooms.get(roomId);
            if (!room || room.is_closed) return;
            await applyNobarControlAction(sbRealtime, room, playerId, p);
            return;
          }
          if (parsed.event === "nobar:heartbeat" && parsed.payload && typeof parsed.payload === "object") {
            const p = parsed.payload;
            const roomId = String(p.room_id || "").trim();
            if (!roomId || !sbRealtime) return;
            await ensureNobarLoaded(sbRealtime);
            const room = nobarRooms.get(roomId);
            if (!room || room.is_closed || room.host_player_id !== playerId) return;
            const reportedPos = Number(p.position_sec);
            if (!Number.isFinite(reportedPos) || reportedPos < 0) return;
            const reportedState = p.playback_state === "playing" || p.playback_state === "paused" ? p.playback_state : room.playback_state;
            const nowMs = Date.now();
            const expectedPos = computeNobarPositionSec(room, nowMs);
            if (Math.abs(reportedPos - expectedPos) > 0.65 || reportedState !== room.playback_state) {
              room.anchor_position_sec = Math.min(86400, Math.round(reportedPos * 1e3) / 1e3);
              room.anchor_server_ms = nowMs;
              room.playback_state = reportedState;
              room.updated_at = new Date(nowMs).toISOString();
              const lastPersist = nobarHeartbeatLastPersist.get(room.id) || 0;
              if (nowMs - lastPersist > 5e3) {
                nobarHeartbeatLastPersist.set(room.id, nowMs);
                void persistNobarRoom(sbRealtime, room);
              }
              const [serialized] = await serializeNobarRooms(sbRealtime, [room], { id: playerId }, true);
              broadcastToNobarRoom(room.id, "nobar:sync", {
                room: serialized,
                server_now_ms: nowMs,
                actor_id: playerId,
                action: "heartbeat"
              });
            }
            return;
          }
          if (parsed.event === "nobar:typing" && parsed.payload && typeof parsed.payload === "object") {
            const p = parsed.payload;
            const roomId = String(p.room_id || "").trim();
            if (!roomId) return;
            const isTyping = Boolean(p.is_typing);
            let senderName = wsPlayerNameCache.get(playerId) || "";
            if (!senderName && sbRealtime) {
              const { data: pr } = await sbRealtime.from("players").select("name, username").eq("id", playerId).maybeSingle();
              senderName = pr?.name || pr?.username || "Penonton";
              wsPlayerNameCache.set(playerId, senderName);
            }
            broadcastToNobarRoom(roomId, "nobar:typing", {
              room_id: roomId,
              sender_id: playerId,
              sender_name: senderName || "Penonton",
              is_typing: isTyping
            });
            return;
          }
          if (parsed.event === "chat:typing" && parsed.payload && typeof parsed.payload === "object") {
            const p = parsed.payload;
            const isTyping = Boolean(p.is_typing);
            let senderName = wsPlayerNameCache.get(playerId) || "";
            if (!senderName && sbRealtime) {
              const { data: pr } = await sbRealtime.from("players").select("name, username").eq("id", playerId).maybeSingle();
              senderName = pr?.name || pr?.username || "Seseorang";
              wsPlayerNameCache.set(playerId, senderName);
            }
            if (isUuid(p.receiver_id)) {
              broadcastToPlayer(String(p.receiver_id), "chat:typing", {
                sender_id: playerId,
                sender_name: senderName || "Seseorang",
                receiver_id: String(p.receiver_id),
                is_typing: isTyping
              });
            } else if (isUuid(p.group_id) && sbRealtime) {
              const { data: members } = await sbRealtime.from("group_members").select("player_id").eq("group_id", String(p.group_id));
              const isMember = (members || []).some((m) => m.player_id === playerId);
              if (isMember) {
                for (const m of members || []) {
                  if (m.player_id !== playerId) {
                    broadcastToPlayer(m.player_id, "chat:typing", {
                      sender_id: playerId,
                      sender_name: senderName || "Anggota",
                      group_id: String(p.group_id),
                      is_typing: isTyping
                    });
                  }
                }
              }
            }
          }
        } catch {
        }
      });
      ws.on("close", () => {
        for (const [rId, sockSet] of nobarRoomSockets.entries()) {
          if (!sockSet.has(ws)) continue;
          sockSet.delete(ws);
          if (sockSet.size === 0) nobarRoomSockets.delete(rId);
          const remainingForPlayer = Array.from(sockSet).some(
            (s) => wsClients.get(playerId)?.has(s) && s !== ws
          );
          if (!remainingForPlayer) {
            nobarRoomViewers.get(rId)?.delete(playerId);
            const room = nobarRooms.get(rId);
            if (room && sbRealtime) {
              void serializeNobarRooms(sbRealtime, [room], { id: playerId }, true).then(([serialized]) => {
                if (!serialized) return;
                broadcastToNobarRoom(rId, "nobar:viewer_update", {
                  room_id: rId,
                  viewer_count: serialized.viewer_count,
                  viewers: serialized.viewers || []
                });
                if (room.visibility === "public") {
                  broadcastToAll("nobar:lobby_updated", { room_id: rId });
                }
              }).catch(() => {
              });
            }
          }
        }
        wsClients.get(playerId)?.delete(ws);
        if (wsClients.get(playerId)?.size === 0) {
          wsClients.delete(playerId);
          const offlineAt = (/* @__PURE__ */ new Date()).toISOString();
          if (sbRealtime) {
            void persistLastSeen(sbRealtime, playerId, offlineAt).then(() => broadcastPresenceUpdate(sbRealtime, playerId)).catch(() => {
            });
          } else {
            playerLastSeenMap.set(playerId, offlineAt);
          }
        }
      });
    }
  });
  let activeListenPort = PORT;
  let retriedFallbackPort = false;
  server.on("error", (err) => {
    if (err?.code === "EADDRINUSE" && !retriedFallbackPort && CLI_PORT_ARG === null && activeListenPort === 8080) {
      retriedFallbackPort = true;
      activeListenPort = 3e3;
      console.warn("[server] Port 8080 already in use (reverse proxy); falling back to port 3000");
      setTimeout(() => {
        server.listen(activeListenPort, "0.0.0.0", () => {
          console.log(`Nongkrong Zone server listening on http://0.0.0.0:${activeListenPort}`);
        });
      }, 50);
      return;
    }
    console.error("[server] Listen error:", err);
    process.exit(1);
  });
  server.listen(activeListenPort, "0.0.0.0", () => {
    console.log(`Nongkrong Zone server listening on http://0.0.0.0:${activeListenPort}`);
  });
  const gracefulShutdown = () => {
    try {
      wss.close();
    } catch {
    }
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 2500).unref();
  };
  process.once("SIGTERM", gracefulShutdown);
  process.once("SIGINT", gracefulShutdown);
}
if (!IS_SERVERLESS2) {
  process.on("unhandledRejection", (reason) => {
    console.error("[server unhandledRejection]", reason);
  });
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}
export {
  createApp
};
