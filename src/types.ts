export interface Player {
  id: string;
  telegram_id: number | null;
  auth_source?: 'telegram' | 'web' | string;
  auth_mode?: 'telegram' | 'web';
  name: string;
  full_name?: string;
  username: string;
  avatar_url: string | null;
  telegram_avatar_url?: string | null;
  bio: string | null;
  coins: number;
  balance?: number;
  role?: 'user' | 'owner' | string;
  is_owner: boolean;
  is_banned: boolean;
  border_id: string | null;
  created_at: string;
  followers_count?: number;
  following_count?: number;
  posts_count?: number;
  is_following?: boolean;
  follows_me?: boolean;
  is_blocked_by_me?: boolean;
  has_blocked_me?: boolean;
  has_telegram_username?: boolean;
  follows_owner?: boolean;
  joined_channel?: boolean;
  channel_check_reason?: string;
  channel_check_error?: string | null;
  is_guest?: boolean;
  is_online?: boolean;
  last_seen_at?: string | null;
  show_online_status?: boolean;
  online_status_hidden?: boolean;
  profile_song?: ProfileSong | null;
  collectible_usernames?: string[];
}

export interface ProfileSong {
  song_title: string;
  song_artist: string;
  song_url: string;
  song_cover_url?: string | null;
}

export interface MusicTrack extends ProfileSong {
  id: string;
  duration_ms?: number;
  is_full?: boolean;
}

export interface BorderItem {
  id: string;
  name: string;
  category: string;
  price_coins: number;
  is_owner_only: boolean;
  css_ring: string | null;
  icon_emoji: string | null;
  owned?: boolean;
}

export type OwnerCatalogBorderItem = BorderItem;
export type OwnerCatalogGiftItem = GiftItem;

export interface Post {
  id: string;
  player_id: string;
  caption: string | null;
  media_urls: string[] | null;
  media_type: 'text' | 'image' | 'video' | 'carousel' | string;
  text_position?: 'top' | 'bottom';
  tagged_usernames: string[] | null;
  song_title?: string | null;
  song_artist?: string | null;
  song_url?: string | null;
  song_cover_url?: string | null;
  original_post_id: string | null;
  repost_caption: string | null;
  is_deleted: boolean;
  likes_count: number;
  comments_count: number;
  views_count?: number;
  viewed_by_me?: boolean;
  is_pinned?: boolean;
  pinned_at?: string | null;
  pinned_scope?: 'feed' | 'profile' | null;
  created_at: string;
  player?: Player;
  original_post?: Post | null;
  liked_by_me?: boolean;
}

export interface PostView {
  id: string;
  post_id: string;
  player_id: string;
  created_at: string;
  player?: Player | null;
}

export interface PostComment {
  id: string;
  post_id: string;
  player_id: string;
  parent_comment_id: string | null;
  text: string;
  sticker_url?: string | null;
  sticker_id?: string | null;
  sticker_name?: string | null;
  sticker_creator?: string | null;
  is_deleted: boolean;
  likes_count: number;
  created_at: string;
  player?: Player;
  liked_by_me?: boolean;
  replies?: PostComment[];
}

export interface Story {
  id: string;
  player_id: string;
  telegram_id?: number | null;
  media_url: string | null;
  media_type: 'text' | 'image' | 'video' | string;
  text?: string | null;
  caption: string | null;
  bg_color?: string | null;
  duration_hours?: number | null;
  song_title: string | null;
  song_url: string | null;
  song_artist: string | null;
  song_cover_url?: string | null;
  is_deleted: boolean;
  expires_at: string;
  created_at: string;
  player?: Player;
  viewed_by_me?: boolean;
  views_count?: number;
  reacts?: StoryReact[];
}

export interface StoryView {
  id: string;
  story_id: string;
  player_id: string;
  player?: Player;
}

export interface StoryReact {
  id: string;
  story_id: string;
  player_id: string;
  emoji: string;
  created_at: string;
  player?: Player;
}

export interface StoryGroup {
  player: Player;
  stories: Story[];
  has_unseen: boolean;
}

export interface MessageReaction {
  emoji: string;
  player_id: string;
  player?: Player | null;
}

export interface Message {
  id: string;
  sender_id: string;
  receiver_id: string | null;
  group_id: string | null;
  reply_to_id: string | null;
  text: string | null;
  media_url: string | null;
  media_type: 'image' | 'video' | 'audio' | 'sticker' | 'text' | string | null;
  react_emoji: string | null;
  react_by: string | null;
  reactions?: MessageReaction[];
  is_deleted_for_all: boolean;
  deleted_for_user_ids: string[] | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  sender?: Player;
  reply_to?: Message | null;
  delivered?: boolean;
}

export interface ChatStreakInfo {
  room_key: string;
  target_type: 'dm' | 'group';
  target_id: string;
  streak_count: number;
  display_streak: number;
  is_active: boolean;
  days_until_unlock: number;
  best_streak: number;
  last_completed_day: string | null;
  today_day: string;
  today_completed: boolean;
  today_senders: string[];
  required_today_senders?: number;
  i_sent_today: boolean;
  peer_sent_today?: boolean;
  can_restore: boolean;
  broken_streak: number;
  broken_at_day: string | null;
  monthly_restore_limit: number;
  monthly_restore_used: number;
  monthly_restore_remaining: number;
  reward_200_claimed: boolean;
  reward_200_just_unlocked?: boolean;
  milestone_unlocked?: number | null;
  pet_stage: 'egg' | 'hatch' | 'spark' | 'scarf' | 'aura' | 'royal' | 'broken';
  pet_name: string;
  pet_mood: 'happy' | 'waiting' | 'broken' | 'sleeping';
  pet_pats?: number;
  updated_at: string;
}

export interface ChatGroup {
  id: string;
  name: string;
  avatar_url: string | null;
  created_by: string;
  created_at: string;
  members?: Player[];
  last_message?: Message | null;
  unread_count?: number;
  streak?: ChatStreakInfo | null;
}

export interface ConversationItem {
  type: 'dm' | 'group';
  id: string;
  peer?: Player;
  group?: ChatGroup;
  last_message: Message | null;
  unread_count: number;
  is_pinned?: boolean;
  pinned_at?: string | null;
  streak?: ChatStreakInfo | null;
}

export interface NotificationItem {
  id: string;
  user_id?: string;
  to_player_id?: string;
  from_player_id?: string | null;
  type?:
    | 'like'
    | 'comment'
    | 'follow'
    | 'tag'
    | 'story_react'
    | 'story_reply'
    | 'mention'
    | 'transfer'
    | 'coin_drop'
    | 'gift_received'
    | 'giveaway_claim'
    | string;
  title: string;
  message?: string | null;
  post_id?: string | null;
  is_read: boolean;
  created_at: string;
  from_player?: Player | null;
}

export interface GiftItem {
  id: string;
  name: string;
  price_coins: number;
  category:
    | 'Romantis'
    | 'Lucu'
    | 'Manis'
    | 'Sport'
    | 'Spesial'
    | 'Couple'
    | 'Sultan'
    | 'Perayaan'
    | 'Superhero'
    | string;
  tag?: string;
  accent_color: string;
  secondary_color: string;
  glow_color: string;
  description: string;
}

export interface GiftRecord {
  id: string;
  gift_id: string;
  gift?: GiftItem | null;
  from_player_id?: string | null;
  from_player?: Player | null;
  to_player_id?: string | null;
  note?: string | null;
  message?: string | null;
  is_pinned?: boolean;
  pinned_at?: string | null;
  item_kind?: 'received' | 'bag';
  is_self_attributed?: boolean;
  created_at: string;
}

export interface CoinPackage {
  id: string;
  coins: number;
  price_idr: number;
  popular?: boolean;
  bonus_label?: string;
}

export interface TransactionItem {
  id: string;
  sender_id: string;
  receiver_id: string;
  amount: number;
  tx_type: 'transfer' | 'giveaway' | 'gift' | string;
  note?: string | null;
  created_at: string;
}

export interface OwnerBroadcast {
  id: string;
  title: string;
  message: string;
  scheduled_at: string;
  is_active: boolean;
  created_by?: string | null;
  created_at: string;
}

export interface GiveawayClaim {
  id: string;
  giveaway_id: string;
  user_id: string;
  amount: number;
  claimed_at: string;
  player?: Player;
}

export interface Giveaway {
  id: string;
  reward_type?: 'coin' | 'border' | 'gift';
  amount_per_user: number;
  border_id?: string | null;
  border?: BorderItem | null;
  gift_id?: string | null;
  gift?: GiftItem | null;
  max_winners: number;
  claimed_count: number;
  scheduled_at: string;
  status: 'scheduled' | 'live' | 'ended' | 'cancelled' | string;
  created_by?: string | null;
  created_at: string;
  claimed_by_me?: boolean;
  already_owned?: boolean;
  claims?: GiveawayClaim[];
}

export interface OwnerPanelStats {
  totalUsers: number;
  totalCoinsCirculating: number;
  todayTransfersCount: number;
  todayTransfersVolume: number;
}

export type NobarVisibility = 'public' | 'private';
export type NobarPlaybackState = 'playing' | 'paused';

export interface NobarRoom {
  id: string;
  code: string;
  title: string;
  host_player_id: string;
  host?: Player | null;
  visibility: NobarVisibility;
  video_id: string;
  youtube_url: string;
  playback_state: NobarPlaybackState;
  anchor_position_sec: number;
  anchor_server_ms: number;
  current_position_sec?: number;
  playback_rate: number;
  viewer_count: number;
  viewers?: Player[];
  created_at: string;
  updated_at: string;
}

export interface NobarChatReaction {
  emoji: string;
  player_id: string;
  player?: Player | null;
}

export interface NobarChatMessage {
  id: string;
  room_id: string;
  player_id: string;
  sender?: Player | null;
  text: string;
  kind?: 'chat' | 'sticker' | 'gift' | 'coin' | 'system';
  sticker_url?: string | null;
  sticker_id?: string | null;
  sticker_name?: string | null;
  sticker_category?: string | null;
  sticker_creator?: string | null;
  gift_id?: string | null;
  gift_name?: string | null;
  coin_amount?: number | null;
  recipient_username?: string | null;
  reply_to_id?: string | null;
  reply_to?: {
    id: string;
    player_id: string;
    sender_name: string;
    sender_username: string;
    text: string;
    sticker_url?: string | null;
  } | null;
  reactions?: NobarChatReaction[];
  created_at: string;
}

export interface NobarSupportAlert {
  id: string;
  room_id: string;
  kind: 'gift' | 'coin';
  sender: Player;
  recipient: Player;
  gift?: GiftItem | null;
  coin_amount?: number;
  note?: string | null;
  created_at: string;
}

export interface StickerItem {
  id: string;
  name: string;
  image_url: string;
  emoji: string;
  category?: string | null;
  scope: 'global' | 'personal';
  created_by: string | null;
  created_by_username?: string | null;
  created_at: string;
}

export interface UsernameAssetListing {
  id: string;
  username: string;
  owner_id: string;
  is_listed: boolean;
  price_idr: number;
  price_coins?: number;
  is_primary_active: boolean;
  listed_at?: string | null;
  last_sold_at?: string | null;
  last_sold_price?: number | null;
  sort_order?: number;
  created_at: string;
  seller?: Player | null;
}

