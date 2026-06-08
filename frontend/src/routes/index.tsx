import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState, useEffect } from "react";
import {
  Search, Play, Pause, Volume2, Bell, Settings, Sparkles,
  Clock, ArrowUpRight, BookOpen, LayoutGrid,
  Newspaper, Radio, X,
} from "lucide-react";
import heroNews from "@/assets/hero-news.jpg";
import newsBusiness from "@/assets/news-business.jpg";
import newsTech from "@/assets/news-tech.jpg";
import newsSports from "@/assets/news-sports.jpg";
import newsWorld from "@/assets/news-world.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Aurora — Your Smart AI Newspaper" },
      { name: "description", content: "AI-curated headlines, summaries, and voice briefings. The newsroom that reads itself to you." },
      { property: "og:title", content: "Aurora — Your Smart AI Newspaper" },
      { property: "og:description", content: "AI-curated headlines, summaries, and voice briefings." },
    ],
  }),
  component: Index,
});

const BACKEND_URL = "http://127.0.0.1:8000";

type Category = "All" | "World" | "Business" | "Tech" | "Sports" | "Culture";
const CATEGORIES: Category[] = ["All", "World", "Business", "Tech", "Sports", "Culture"];
type VoiceName = "Calm" | "Crisp" | "Warm";
type BriefingLength = "Brief" | "Standard" | "Deep";

type Article = {
  id: string;
  title: string;
  summary: string;
  category: Exclude<Category, "All">;
  image: string;
  readMin: number;
  listenMin: number;
  author: string;
  time: string;
  saved?: boolean;
};

type NotificationItem = {
  id: number;
  title: string;
  message: string;
  kind: string;
  is_read: boolean;
  created_at?: string;
};

type Preferences = {
  depth: string;
  tone: string;
  geography: string;
  cadence: string;
  voice: VoiceName;
  briefing_length: BriefingLength;
};

const UNSPLASH_BASE = "https://source.unsplash.com/featured/900x600";

function getArticleImage(article: { category: string; title: string; summary: string; id?: string }) {
  const cat = (article.category || "").toLowerCase();
  if (cat.includes("business") || cat.includes("market")) {
    return newsBusiness;
  }
  if (cat.includes("tech")) {
    return newsTech;
  }
  if (cat.includes("sport")) {
    return newsSports;
  }
  if (cat.includes("culture") || cat.includes("art")) {
    return newsWorld;
  }
  if (cat.includes("world") || cat.includes("general")) {
    return newsWorld;
  }
  return heroNews;
}

const ARTICLES: Article[] = [
  { id: "1", title: "Markets shrug off tariff jitters as the AI capex cycle reaccelerates",
    summary: "Hyperscaler orders for next-gen accelerators push semis to a fresh high, even as macro hedges quietly rotate into gold.",
    category: "Business", image: getArticleImage({ category: "Business", title: "Markets shrug off tariff jitters as the AI capex cycle reaccelerates", summary: "Hyperscaler orders for next-gen accelerators push semis to a fresh high, even as macro hedges quietly rotate into gold." }), readMin: 6, listenMin: 4, author: "M. Lindqvist", time: "2h", saved: false },
  { id: "2", title: "A single chip, a thousand minds: the new substrate of cognition",
    summary: "Inside the foundry race redefining what 'general intelligence' means when silicon thinks in parallel at the scale of cities.",
    category: "Tech", image: getArticleImage({ category: "Tech", title: "A single chip, a thousand minds: the new substrate of cognition", summary: "Inside the foundry race redefining what 'general intelligence' means when silicon thinks in parallel at the scale of cities." }), readMin: 9, listenMin: 7, author: "R. Okafor", time: "4h", saved: false },
  { id: "3", title: "Floodlights, ghosts, and the quiet decline of the home derby",
    summary: "Empty north stands, record TV deals — football's home advantage is being rewritten by data, travel, and crowd science.",
    category: "Sports", image: getArticleImage({ category: "Sports", title: "Floodlights, ghosts, and the quiet decline of the home derby", summary: "Empty north stands, record TV deals — football's home advantage is being rewritten by data, travel, and crowd science." }), readMin: 5, listenMin: 4, author: "T. Vogel", time: "6h", saved: false },
  { id: "4", title: "The thaw at the edge of the world",
    summary: "Greenland's largest glacier system is losing mass faster than the models said it could. Field crews report from the calving line.",
    category: "World", image: getArticleImage({ category: "World", title: "The thaw at the edge of the world", summary: "Greenland's largest glacier system is losing mass faster than the models said it could. Field crews report from the calving line." }), readMin: 11, listenMin: 8, author: "A. Sørensen", time: "8h", saved: false },
];

function mapBackendArticle(dbArticle: any): Article {
  const categoryStr = dbArticle.category || "World";
  let category: Exclude<Category, "All"> = "World";
  const catLower = categoryStr.toLowerCase();
  if (catLower.includes("tech")) category = "Tech";
  else if (catLower.includes("business") || catLower.includes("market")) category = "Business";
  else if (catLower.includes("sport")) category = "Sports";
  else if (catLower.includes("cultur") || catLower.includes("art")) category = "Culture";
  else if (catLower.includes("world") || catLower.includes("general")) category = "World";

  const article = {
    id: String(dbArticle.id),
    title: dbArticle.title || "No Title",
    summary: dbArticle.summary || dbArticle.content || "No Content",
    category,
    author: dbArticle.author || dbArticle.source || "BBC",
    time: dbArticle.time || "2h",
  };

  const image = dbArticle.image || getArticleImage(article);
  const wordCount = dbArticle.content ? dbArticle.content.split(/\s+/).length : 50;
  const readMin = dbArticle.readMin ?? Math.max(1, Math.round(wordCount / 180));
  const listenMin = dbArticle.listenMin ?? Math.max(1, Math.round(wordCount / 130));

  return {
    ...article,
    image,
    readMin,
    listenMin,
    saved: !!dbArticle.saved,
  };
}

const TICKER = [
  "S&P 500  +0.42%", "BTC  $98,210  +1.8%", "EUR/USD  1.087", "Brent  $74.21  -0.6%",
  "Gold  $2,651  +0.9%", "Nikkei  +1.1%", "10Y UST  4.18%", "ETH  $3,420  +2.4%",
];

const VOICE_PREVIEWS: Record<VoiceName, { text: string; rate: number; pitch: number }> = {
  Calm: {
    text: "Calm voice selected. Your Aurora briefing will read at a steady, relaxed pace.",
    rate: 0.88,
    pitch: 0.9,
  },
  Crisp: {
    text: "Crisp voice selected. Your Aurora briefing will sound clear, quick, and focused.",
    rate: 1.08,
    pitch: 1.05,
  },
  Warm: {
    text: "Warm voice selected. Your Aurora briefing will sound friendly and conversational.",
    rate: 0.96,
    pitch: 1.15,
  },
};

const BRIEFING_LENGTHS: Record<BriefingLength, { query: string; label: string; estimateSeconds: number }> = {
  Brief: { query: "brief", label: "2-minute", estimateSeconds: 120 },
  Standard: { query: "standard", label: "7-minute", estimateSeconds: 420 },
  Deep: { query: "deep", label: "12-minute", estimateSeconds: 720 },
};

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return "00:00";
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function Index() {
  const topRef = useRef<HTMLDivElement | null>(null);
  const categoriesRef = useRef<HTMLDivElement | null>(null);
  const editionRef = useRef<HTMLElement | null>(null);
  const listenRef = useRef<HTMLElement | null>(null);
  const preferencesRef = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<Category>("All");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [voice, setVoice] = useState<VoiceName>("Calm");
  const [length, setLength] = useState<BriefingLength>("Standard");
  const [viewLabel, setViewLabel] = useState("Today's edition");

  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [showPreferencesPanel, setShowPreferencesPanel] = useState(false);
  const [savedStories, setSavedStories] = useState<Article[]>([]);
  const [recommendations, setRecommendations] = useState<Article[]>([]);
  const [stats, setStats] = useState<{
    stories_available: number;
    saved_stories: number;
    unread_notifications: number;
    agents: number;
    stories_scanned: number;
  } | null>(null);
  const [agentsStatus, setAgentsStatus] = useState<{ name: string; status: string; description: string }[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);
  const briefingLength = BRIEFING_LENGTHS[length];
  const briefingTotalSeconds = audioDuration || briefingLength.estimateSeconds;
  const briefingProgress = playingId === "briefing" && briefingTotalSeconds
    ? Math.min(100, (audioCurrentTime / briefingTotalSeconds) * 100)
    : 0;

  const scrollTo = (ref: { current: HTMLElement | HTMLDivElement | null }) => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const fetchNews = async (endpoint = "/news", label = "Today's edition") => {
    setLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}${endpoint}`);
      if (!res.ok) throw new Error("Failed to fetch news");
      const data = await res.json();
      const articleData = Array.isArray(data) ? data : data.articles;
      if (Array.isArray(articleData) && articleData.length > 0) {
        setArticles(articleData.map(mapBackendArticle));
      } else {
        setArticles(ARTICLES);
      }
      setViewLabel(label);
    } catch (err) {
      console.error("Error fetching news, using fallbacks:", err);
      setArticles(ARTICLES);
      setViewLabel(label);
    } finally {
      setLoading(false);
    }
  };

  const loadPreferences = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/preferences`);
      if (!res.ok) throw new Error("Failed to load preferences");
      const data = await res.json();
      setPreferences(data);
      if (["Calm", "Crisp", "Warm"].includes(data.voice)) setVoice(data.voice as VoiceName);
      if (["Brief", "Standard", "Deep"].includes(data.briefing_length)) setLength(data.briefing_length as BriefingLength);
    } catch (err) {
      console.error("Error loading preferences:", err);
    }
  };

  const loadSavedStories = async () => {
    setLoadingSaved(true);
    try {
      const res = await fetch(`${BACKEND_URL}/saved`);
      if (!res.ok) throw new Error("Failed to load saved stories");
      const data = await res.json();
      setSavedStories((data || []).map(mapBackendArticle));
    } catch (err) {
      console.error("Error loading saved stories:", err);
      setSavedStories([]);
    } finally {
      setLoadingSaved(false);
    }
  };

  const loadRecommendations = async () => {
    setLoadingRecommendations(true);
    try {
      const res = await fetch(`${BACKEND_URL}/recommendations`);
      if (!res.ok) throw new Error("Failed to load recommendations");
      const data = await res.json();
      setPreferences(data.preferences || preferences);
      setRecommendations((data.articles || []).map(mapBackendArticle));
    } catch (err) {
      console.error("Error loading recommendations:", err);
      setRecommendations([]);
    } finally {
      setLoadingRecommendations(false);
    }
  };

  const loadStats = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/stats`);
      if (!res.ok) throw new Error("Failed to load stats");
      setStats(await res.json());
    } catch (err) {
      console.error("Error loading stats:", err);
    }
  };

  const loadAgentsStatus = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/agents/status`);
      if (!res.ok) throw new Error("Failed to load agent status");
      const data = await res.json();
      setAgentsStatus(data.agents || []);
    } catch (err) {
      console.error("Error loading agents status:", err);
    }
  };

  useEffect(() => {
    fetchNews();
    loadPreferences();
    loadSavedStories();
    loadRecommendations();
    loadStats();
    loadAgentsStatus();
  }, []);

  useEffect(() => {
    return () => {
      audio?.pause();
    };
  }, [audio]);

  const handleRefreshFeed = async () => {
    setRefreshing(true);
    try {
      const res = await fetch(`${BACKEND_URL}/collect-news`);
      if (res.ok) {
        await fetchNews();
        await loadSavedStories();
        await loadRecommendations();
        await loadStats();
      }
    } catch (err) {
      console.error("Error collecting news:", err);
    } finally {
      setRefreshing(false);
    }
  };

  const handleToggleSaved = async (article: Article) => {
    try {
      const method = article.saved ? "DELETE" : "POST";
      const res = await fetch(`${BACKEND_URL}/saved/${article.id}`, { method });
      if (!res.ok) throw new Error("Failed to update saved state");
      const data = await res.json();

      const updatedSaved = article.saved ? false : true;
      setArticles(prev => prev.map(a => a.id === article.id ? { ...a, saved: updatedSaved } : a));
      setSavedStories(prev => {
        if (updatedSaved) {
          return [...prev, { ...article, saved: true }];
        }
        return prev.filter(a => a.id !== article.id);
      });
      await Promise.all([loadStats(), loadRecommendations()]);
      return data;
    } catch (err) {
      console.error("Error toggling saved story:", err);
    }
  };

  const handlePlayAudio = (articleId: string) => {
    if (playingId === articleId) {
      audio?.pause();
      setPlayingId(null);
      return;
    }

    audio?.pause();
    const audioUrl = `${BACKEND_URL}/news/${articleId}/audio?voice=${voice.toLowerCase()}`;
    const newAudio = new Audio(audioUrl);
    attachAudioEvents(newAudio, articleId);
    newAudio.play().catch(e => console.error("Error playing audio:", e));
    setAudio(newAudio);
    setPlayingId(articleId);
  };

  const handleNavClick = async (item: string) => {
    if (item === "Today") {
      setQuery("");
      setCat("All");
      await fetchNews("/news", "Today's edition");
      scrollTo(topRef);
      return;
    }

    if (item === "Categories") {
      scrollTo(categoriesRef);
      return;
    }

    if (item === "Listen") {
      scrollTo(listenRef);
      return;
    }
  };

  const handleOpenNotifications = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/notifications`);
      if (!res.ok) throw new Error("Failed to load notifications");
      setNotifications(await res.json());
    } catch (err) {
      console.error("Error loading notifications:", err);
      setNotifications([]);
    } finally {
      setShowNotifications(true);
    }
  };

  const handleOpenPreferences = async () => {
    await loadPreferences();
    setShowPreferencesPanel(true);
    scrollTo(preferencesRef);
  };

  const updatePreference = async (field: keyof Preferences, value: string) => {
    try {
      const res = await fetch(`${BACKEND_URL}/preferences`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      });
      if (!res.ok) throw new Error("Failed to update preferences");
      const data = await res.json();
      setPreferences(data);
    } catch (err) {
      console.error("Error updating preferences:", err);
    }
  };

  const handleVoiceChange = (nextVoice: VoiceName) => {
    setVoice(nextVoice);
    updatePreference("voice", nextVoice);
    audio?.pause();
    setPlayingId(null);
    setAudioCurrentTime(0);
    setAudioDuration(0);

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    const preview = VOICE_PREVIEWS[nextVoice];
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(preview.text);
    utterance.rate = preview.rate;
    utterance.pitch = preview.pitch;
    utterance.volume = 1;

    const availableVoices = window.speechSynthesis.getVoices();
    const englishVoice = availableVoices.find(v => v.lang.toLowerCase().startsWith("en"));
    if (englishVoice) {
      utterance.voice = englishVoice;
    }

    window.speechSynthesis.speak(utterance);
  };

  const handleLengthChange = (nextLength: BriefingLength) => {
    setLength(nextLength);
    updatePreference("briefing_length", nextLength);
    if (playingId === "briefing") {
      audio?.pause();
      setPlayingId(null);
      setAudioCurrentTime(0);
      setAudioDuration(0);
    }
  };

  const attachAudioEvents = (newAudio: HTMLAudioElement, id: string) => {
    setAudioCurrentTime(0);
    setAudioDuration(0);

    if (id === "briefing") {
      newAudio.ontimeupdate = () => setAudioCurrentTime(newAudio.currentTime);
      newAudio.onloadedmetadata = () => setAudioDuration(newAudio.duration);
      newAudio.ondurationchange = () => setAudioDuration(newAudio.duration);
    }

    newAudio.onended = () => {
      setPlayingId(null);
      setAudioCurrentTime(0);
    };
  };

  const handlePlayBriefing = () => {
    const briefingId = "briefing";
    if (playingId === briefingId) {
      audio?.pause();
      setPlayingId(null);
      setAudioCurrentTime(0);
      return;
    }

    audio?.pause();

    const audioUrl = `${BACKEND_URL}/briefing/audio?length=${briefingLength.query}&voice=${voice.toLowerCase()}`;
    const newAudio = new Audio(audioUrl);
    attachAudioEvents(newAudio, briefingId);
    newAudio.play().catch(e => console.error("Error playing briefing audio:", e));
    setAudio(newAudio);
    setPlayingId(briefingId);
  };

  const handleReadStory = async (article: Article) => {
    setSelectedArticle(article);
    setAiSummary(null);
    setLoadingSummary(true);

    try {
      const res = await fetch(`${BACKEND_URL}/summarize/${article.id}`);
      if (!res.ok) throw new Error("Failed to load summary");
      const data = await res.json();
      if (data.summary) {
        setAiSummary(data.summary);
      } else {
        setAiSummary(article.summary);
      }
    } catch (err) {
      console.error("Error summarizing article:", err);
      setAiSummary(article.summary);
    } finally {
      setLoadingSummary(false);
    }
  };

  const filtered = useMemo(() => {
    const listToFilter = articles.length > 0 ? articles : ARTICLES;
    return listToFilter.filter(a =>
      (cat === "All" || a.category === cat) &&
      (query === "" || (a.title + a.summary).toLowerCase().includes(query.toLowerCase()))
    );
  }, [articles, cat, query]);

  const hero = filtered[0] ?? ARTICLES[0];
  const rest = filtered.slice(1);
  const gridArticles = rest;
  const preferenceCards = [
    { field: "depth" as const, t: "Depth", v: preferences?.depth ?? "Long reads", d: "Favor 8+ min essays over wire briefs.", next: preferences?.depth === "Quick briefs" ? "Long reads" : "Quick briefs" },
    { field: "tone" as const, t: "Tone", v: preferences?.tone ?? "Neutral", d: "Avoid op-eds and editorialized framing.", next: preferences?.tone === "Analytical" ? "Neutral" : "Analytical" },
    { field: "geography" as const, t: "Geography", v: preferences?.geography ?? "Global focus", d: "Weighted toward your selected region.", next: preferences?.geography === "Local focus" ? "Global focus" : "Local focus" },
    { field: "cadence" as const, t: "Cadence", v: preferences?.cadence ?? "2x daily", d: "Controls how often Aurora prepares briefings.", next: preferences?.cadence === "Hourly" ? "2x daily" : "Hourly" },
  ];

  return (
    <div ref={topRef} className="min-h-screen bg-background text-foreground">
      {/* TOP BAR */}
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground">
              <Newspaper className="size-5" />
            </div>
            <div className="leading-none">
              <div className="font-display text-2xl font-black tracking-tight">AURORA</div>
              <div className="mt-0.5 text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                The smart AI newspaper
              </div>
            </div>
          </div>
          <nav className="hidden items-center gap-8 text-sm md:flex">
            {["Today", "Categories", "Listen"].map(n => (
              <button
                key={n}
                onClick={() => handleNavClick(n)}
                className="text-muted-foreground transition hover:text-foreground"
              >
                {n}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenNotifications}
              className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Notifications"
            >
              <Bell className="size-4" />
            </button>
            <button
              onClick={handleOpenPreferences}
              className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Preferences"
            >
              <Settings className="size-4" />
            </button>
            <div className="ml-2 grid size-9 place-items-center rounded-full bg-ember font-display text-sm font-bold text-ember-foreground">A</div>
          </div>
        </div>

        {/* Ticker */}
        <div className="overflow-hidden border-y border-border bg-card">
          <div className="flex w-max animate-ticker gap-10 py-2 font-mono text-xs text-muted-foreground">
            {[...TICKER, ...TICKER].map((t, i) => (
              <span key={i} className="whitespace-nowrap">
                <span className="mr-3 inline-block size-1.5 rounded-full bg-ember align-middle" />
                {t}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* MASTHEAD / HERO */}
      <section className="mx-auto max-w-7xl px-6 pt-10">
        <div className="flex items-baseline justify-between border-b border-border pb-6">
          <div>
            <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.3em] text-ember">
              <span className="flex items-center gap-2">
                <Sparkles className="size-3.5" /> AI-curated brief · {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
              </span>
              <button
                onClick={handleRefreshFeed}
                disabled={refreshing}
                className="flex items-center gap-1.5 rounded-full bg-ember/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-ember hover:bg-ember/25 disabled:opacity-50 transition cursor-pointer"
              >
                <Sparkles className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
                {refreshing ? "Collecting News..." : "Collect Latest News"}
              </button>
            </div>
            <h1 className="mt-3 max-w-4xl text-balance font-display text-5xl font-black leading-[0.95] md:text-7xl">
              The news, distilled.<br />
              <span className="italic text-muted-foreground">Read it. Or hear it.</span>
            </h1>
          </div>
          <div className="hidden text-right text-sm text-muted-foreground md:block">
            <div className="font-mono">Vol. XII · Edition 184</div>
            <div className="mt-1">5 agents · 1,204 stories scanned</div>
          </div>
        </div>

        {/* Search + categories */}
        <div ref={categoriesRef} className="mt-6 flex flex-col gap-4 scroll-mt-24 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search headlines, topics, people…"
              className="w-full rounded-full border border-border bg-card py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-ember focus:ring-2 focus:ring-ember/20"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map(c => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={`rounded-full border px-4 py-1.5 text-xs font-medium uppercase tracking-wider transition ${
                  cat === c
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-foreground hover:text-foreground"
                }`}
              >{c}</button>
            ))}
          </div>
        </div>

        {/* Hero article */}
        <article className="mt-10 grid gap-10 border-b border-border pb-12 lg:grid-cols-[1.2fr_1fr]">
          <div className="overflow-hidden rounded-lg">
            <img src={hero.image} alt="Featured story" width={1600} height={1024}
              className="aspect-[4/3] w-full object-cover transition duration-700 hover:scale-[1.02]" />
          </div>
          <div className="flex flex-col justify-center">
            <div className="flex items-center gap-3 text-xs uppercase tracking-[0.25em] text-ember">
              <span className="rounded-sm bg-ember px-2 py-0.5 text-ember-foreground">Lead</span>
              <span className="text-muted-foreground">{hero.category}</span>
              <span className="text-muted-foreground">· {hero.time} ago</span>
            </div>
            <h2 className="mt-4 font-display text-4xl font-black leading-tight md:text-5xl">{hero.title}</h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">{hero.summary}</p>
            <div className="mt-6 flex items-center gap-3 text-xs text-muted-foreground">
              <span>By {hero.author}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1"><Clock className="size-3" /> {hero.readMin} min read</span>
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                onClick={() => handleReadStory(hero)}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90 cursor-pointer"
              >
                <BookOpen className="size-4" /> Read story
              </button>
              <button
                onClick={() => handlePlayAudio(hero.id)}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 text-sm font-medium transition hover:border-ember hover:text-ember cursor-pointer"
              >
                {playingId === hero.id ? <Pause className="size-4" /> : <Play className="size-4" />}
                Listen · {hero.listenMin}m
              </button>
              <button
                onClick={() => handleToggleSaved(hero)}
                className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition ${hero.saved ? "bg-ember text-ember-foreground" : "border border-border bg-card text-muted-foreground hover:border-ember hover:text-ember"}`}
              >
                {hero.saved ? "Saved" : "Save"}
              </button>
            </div>
          </div>
        </article>
      </section>

      {/* GRID */}
      <section ref={editionRef} className="mx-auto max-w-7xl scroll-mt-24 px-6 py-14">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h3 className="font-display text-3xl font-black">{viewLabel}</h3>
            <p className="mt-1 text-sm text-muted-foreground">Filtered by <span className="text-foreground">{cat}</span> · {filtered.length} stories</p>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <span className="size-10 animate-spin rounded-full border-4 border-ember border-t-transparent" />
            <p className="text-sm text-muted-foreground font-mono">Loading dynamic newsroom...</p>
          </div>
        ) : gridArticles.length === 0 ? (
          <div className="rounded-lg border border-border bg-card px-6 py-12 text-center">
            <Newspaper className="mx-auto size-8 text-muted-foreground" />
            <h4 className="mt-3 font-display text-2xl font-bold">No stories found</h4>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              We couldn't find any articles matching your search query or selected category.
            </p>
          </div>
        ) : (
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {gridArticles.map(a => (
              <ArticleCard
                key={a.id}
                a={a}
                playing={playingId === a.id}
                onToggleSave={() => handleToggleSaved(a)}
                onPlay={() => handlePlayAudio(a.id)}
                onRead={() => handleReadStory(a)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto max-w-7xl px-6 py-10">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-6">
            <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Saved stories</p>
                  <h3 className="mt-2 text-3xl font-display font-black">Your reading list</h3>
                </div>
                <button
                  onClick={loadSavedStories}
                  className="rounded-full border border-border bg-background px-4 py-2 text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground transition hover:border-foreground hover:text-foreground"
                >
                  Refresh
                </button>
              </div>
              <div className="mt-6 space-y-4">
                {loadingSaved ? (
                  <div className="rounded-xl border border-dashed border-border bg-background px-4 py-8 text-center text-sm text-muted-foreground">
                    Loading saved stories...
                  </div>
                ) : savedStories.length === 0 ? (
                  <div className="rounded-xl border border-border bg-background px-4 py-8 text-center text-sm text-muted-foreground">
                    No saved stories yet. Tap the Save button on an article to keep it here.
                  </div>
                ) : (
                  savedStories.map(article => (
                    <div key={article.id} className="rounded-3xl border border-border bg-background p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-sm font-semibold text-foreground">{article.title}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{article.category} · {article.time} ago · {article.readMin} min read</p>
                        </div>
                        <button
                          onClick={() => handleToggleSaved(article)}
                          className="rounded-full border border-border bg-card px-4 py-2 text-xs font-medium transition hover:border-ember hover:text-ember"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
              <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Recommended</div>
              <h3 className="mt-2 text-3xl font-display font-black">For you right now</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Articles selected by Aurora based on your preferences and saved stories.
              </p>
              <div className="mt-6 grid gap-4">
                {loadingRecommendations ? (
                  <div className="rounded-xl border border-dashed border-border bg-background px-4 py-8 text-center text-sm text-muted-foreground">
                    Loading recommendations...
                  </div>
                ) : recommendations.length === 0 ? (
                  <div className="rounded-xl border border-border bg-background px-4 py-8 text-center text-sm text-muted-foreground">
                    No recommendations available yet. Save stories or refresh the feed to populate suggestions.
                  </div>
                ) : (
                  recommendations.map(article => (
                    <div key={article.id} className="rounded-3xl border border-border bg-background p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-foreground">{article.title}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{article.category} · {article.time} ago</p>
                        </div>
                        <button
                          onClick={() => handleReadStory(article)}
                          className="rounded-full border border-border bg-card px-4 py-2 text-xs font-medium transition hover:border-ember hover:text-ember"
                        >
                          Read
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
              <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Dashboard</div>
              <h3 className="mt-2 text-3xl font-display font-black">Aurora analytics</h3>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {[
                  { label: "Stories", value: stats?.stories_available ?? "—" },
                  { label: "Saved", value: stats?.saved_stories ?? "—" },
                  { label: "Unread alerts", value: stats?.unread_notifications ?? "—" },
                  { label: "Agents", value: stats?.agents ?? "—" },
                ].map(card => (
                  <div key={card.label} className="rounded-2xl border border-border bg-background px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">{card.label}</p>
                    <p className="mt-2 text-3xl font-bold text-foreground">{card.value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6 rounded-2xl border border-border bg-background p-4 text-sm text-muted-foreground">
                {agentsStatus.length ? (
                  agentsStatus.map(agent => (
                    <div key={agent.name} className="mb-4 last:mb-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <span>{agent.name}</span>
                        <span className="rounded-full bg-emer/10 px-2 py-0.5 text-[11px] uppercase tracking-[0.2em] text-ember">{agent.status}</span>
                      </div>
                      <p className="mt-1 text-xs leading-snug text-muted-foreground">{agent.description}</p>
                    </div>
                  ))
                ) : (
                  <p>No agent status available yet.</p>
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
              <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Preferences</div>
              <h3 className="mt-2 text-3xl font-display font-black">Your current settings</h3>
              <div className="mt-6 grid gap-3">
                {[
                  { label: "Voice", value: voice },
                  { label: "Length", value: length },
                  { label: "Depth", value: preferences?.depth ?? "Long reads" },
                  { label: "Tone", value: preferences?.tone ?? "Neutral" },
                ].map(item => (
                  <div key={item.label} className="rounded-2xl border border-border bg-background px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">{item.label}</p>
                    <p className="mt-2 text-base font-semibold text-foreground">{item.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* LISTEN PANEL */}
      <section ref={listenRef} className="scroll-mt-24 border-y border-border bg-card">
        <div className="mx-auto grid max-w-7xl gap-12 px-6 py-16 lg:grid-cols-2">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs uppercase tracking-widest text-ember">
              <Radio className="size-3.5" /> Voice briefing
            </div>
            <h3 className="mt-4 font-display text-4xl font-black leading-tight">
              A {briefingLength.label} briefing,<br />in the voice you prefer.
            </h3>
            <p className="mt-4 max-w-md text-muted-foreground">
              Five agents collect, clean, summarize, rank, and narrate your news. Pick a voice and a length — Aurora does the rest.
            </p>

            <div className="mt-8 space-y-5">
              <ChoiceRow label="Voice" options={["Calm", "Crisp", "Warm"] as const} value={voice} onChange={handleVoiceChange} />
              <ChoiceRow label="Length" options={["Brief", "Standard", "Deep"] as const} value={length} onChange={handleLengthChange} />
            </div>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-border bg-background p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs uppercase tracking-widest text-muted-foreground">Now playing</div>
                <div className="mt-1 font-display text-xl font-bold">Morning Edition · {length}</div>
              </div>
              <div className="rounded-full bg-ember/15 px-2 py-0.5 font-mono text-xs text-ember">{voice}</div>
            </div>

            {/* Wave */}
            <div className="mt-8 flex h-24 items-center justify-center gap-1.5">
              {Array.from({ length: 36 }).map((_, i) => (
                <span
                  key={i}
                  className={`wave-bar w-1 rounded-full bg-ember/80 ${playingId === "briefing" ? "" : "paused"}`}
                  style={{
                    height: `${20 + ((i * 37) % 80)}%`,
                    animationDelay: `${(i % 12) * 0.08}s`,
                    animationPlayState: playingId === "briefing" ? "running" : "paused"
                  }}
                />
              ))}
            </div>

            {/* Controls */}
            <div className="mt-6 flex items-center gap-4">
              <button
                onClick={handlePlayBriefing}
                className="grid size-14 place-items-center rounded-full bg-primary text-primary-foreground transition hover:opacity-90 cursor-pointer"
              >
                {playingId === "briefing" ? <Pause className="size-6" /> : <Play className="ml-0.5 size-6" />}
              </button>
              <div className="flex-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-ember transition-all duration-300"
                    style={{ width: `${briefingProgress}%` }}
                  />
                </div>
                <div className="mt-2 flex justify-between font-mono text-[11px] text-muted-foreground">
                  <span>{formatTime(playingId === "briefing" ? audioCurrentTime : 0)}</span>
                  <span>{formatTime(briefingTotalSeconds)}</span>
                </div>
              </div>
              <Volume2 className="size-5 text-muted-foreground" />
            </div>

            <div className="absolute -bottom-16 -right-16 size-56 rounded-full bg-ember/10 blur-3xl" />
          </div>
        </div>
      </section>

      {/* PREFERENCES */}
      <section ref={preferencesRef} className="mx-auto max-w-7xl scroll-mt-24 px-6 py-16">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-muted-foreground">
              <LayoutGrid className="size-3.5" /> Personalization
            </div>
            <h3 className="mt-3 font-display text-4xl font-black leading-tight">Tune your paper.</h3>
            <p className="mt-3 max-w-md text-muted-foreground">
              Aurora's recommendation agent learns from what you read, skip, and replay. Adjust the dials — the front page reshapes itself.
            </p>
            {showPreferencesPanel && (
              <div className="mt-4 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
                Settings loaded from backend. Current voice is <span className="text-foreground">{voice}</span> and briefing length is <span className="text-foreground">{length}</span>.
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {preferenceCards.map(p => (
              <button
                key={p.t}
                onClick={() => updatePreference(p.field, p.next)}
                className="group rounded-xl border border-border bg-card p-5 text-left transition hover:border-foreground"
              >
                <div className="flex items-center justify-between">
                  <div className="text-xs uppercase tracking-widest text-muted-foreground">{p.t}</div>
                  <ArrowUpRight className="size-3.5 text-muted-foreground transition group-hover:text-ember" />
                </div>
                <div className="mt-2 font-display text-xl font-bold">{p.v}</div>
                <p className="mt-1 text-sm text-muted-foreground">{p.d}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 py-10 md:flex-row md:items-center">
          <div className="font-display text-2xl font-black tracking-tight">AURORA</div>
          <div className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Aurora Press · Curated by 5 AI agents · Brewed with care.
          </div>
          <div className="flex gap-6 text-xs uppercase tracking-widest text-muted-foreground">
            <a href="#" className="hover:text-foreground">About</a>
            <a href="#" className="hover:text-foreground">Sources</a>
            <a href="#" className="hover:text-foreground">Privacy</a>
          </div>
        </div>
      </footer>
      {/* AI SUMMARY MODAL */}
      {selectedArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <div className="relative w-full max-w-3xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl transition-all duration-300 animate-in zoom-in-95">
            {/* Top Banner Category & Close */}
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <span className="rounded-sm bg-ember px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-ember-foreground">
                {selectedArticle.category}
              </span>
              <button
                onClick={() => setSelectedArticle(null)}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
                aria-label="Close modal"
              >
                <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Content Area */}
            <div className="max-h-[70vh] overflow-y-auto p-6 md:p-8 space-y-6">
              <div>
                <h2 className="font-display text-3xl font-black leading-tight">{selectedArticle.title}</h2>
                <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
                  <span>By {selectedArticle.author}</span>
                  <span>·</span>
                  <span>{selectedArticle.time}</span>
                </div>
              </div>

              {/* AI Summary Highlight Card */}
              <div className="rounded-xl border border-ember/20 bg-ember/5 p-5 relative overflow-hidden">
                <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-ember font-bold">
                  <Sparkles className="size-4 animate-pulse" /> AI-Generated Summary
                </div>
                {loadingSummary ? (
                  <div className="mt-3 flex items-center gap-2.5 text-sm text-muted-foreground">
                    <span className="size-4 animate-spin rounded-full border-2 border-ember border-t-transparent" />
                    Distilling article content...
                  </div>
                ) : (
                  <p className="mt-3 text-sm leading-relaxed text-foreground font-medium">
                    {aiSummary}
                  </p>
                )}
                <div className="absolute -right-8 -bottom-8 size-24 rounded-full bg-ember/5 blur-xl" />
              </div>

              {/* Main Article Content */}
              <div className="space-y-4">
                <h4 className="text-xs uppercase tracking-widest text-muted-foreground">Full Story</h4>
                <p className="text-base leading-relaxed text-muted-foreground whitespace-pre-line">
                  {selectedArticle.summary}
                </p>
              </div>
            </div>

            {/* Footer Controls */}
            <div className="flex items-center justify-end border-t border-border px-6 py-4 bg-muted/30">
              <button
                onClick={() => setSelectedArticle(null)}
                className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {showNotifications && (
        <div className="fixed inset-0 z-50 flex items-start justify-end bg-background/40 p-4 pt-20 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-border bg-card shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <div className="text-xs uppercase tracking-widest text-muted-foreground">Notifications</div>
                <h3 className="font-display text-2xl font-bold">Aurora updates</h3>
              </div>
              <button
                onClick={() => setShowNotifications(false)}
                className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Close notifications"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-3">
              {notifications.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No notifications yet.
                </div>
              ) : notifications.map(notification => (
                <div key={notification.id} className="rounded-lg border border-border bg-background p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="font-medium">{notification.title}</h4>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{notification.message}</p>
                    </div>
                    {!notification.is_read && <span className="mt-1 size-2 rounded-full bg-ember" />}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ArticleCard({ a, playing, onToggleSave, onPlay, onRead }: {
  a: Article;
  playing?: boolean;
  onToggleSave: () => void;
  onPlay: () => void;
  onRead: () => void;
}) {
  return (
    <article className="group flex flex-col">
      <div className="overflow-hidden rounded-lg cursor-pointer" onClick={onRead}>
        <img src={a.image} alt={a.title} loading="lazy" width={800} height={600}
          className="aspect-[4/3] w-full object-cover transition duration-700 group-hover:scale-[1.04]" />
      </div>
      <div className="mt-4 flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-ember">
        <span>{a.category}</span><span className="text-muted-foreground">· {a.time} ago</span>
      </div>
      <h4 className="mt-2 font-display text-2xl font-bold leading-snug transition group-hover:text-ember cursor-pointer" onClick={onRead}>
        {a.title}
      </h4>
      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{a.summary}</p>
      <div className="mt-4 flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span className="inline-flex items-center gap-1"><Clock className="size-3" /> {a.readMin}m read</span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onPlay}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs transition ${playing ? "border border-ember bg-ember/10 text-ember" : "border border-border bg-card hover:border-ember hover:text-ember"}`}
          >
            {playing ? <Pause className="size-3" /> : <Play className="size-3" />}
            Listen
          </button>
          <button
            onClick={onToggleSave}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs transition ${a.saved ? "bg-ember text-ember-foreground" : "border border-border bg-card hover:border-ember hover:text-ember"}`}
          >
            {a.saved ? "Saved" : "Save"}
          </button>
          <button
            onClick={onRead}
            className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs transition hover:border-ember hover:text-ember"
          >
            <BookOpen className="size-3" /> Read
          </button>
        </div>
      </div>
    </article>
  );
}

function ChoiceRow<T extends string>({ label, options, value, onChange }: {
  label: string; options: readonly T[]; value: T; onChange: (v: T) => void;
}) {
  return (
    <div>
      <div className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="inline-flex rounded-full border border-border bg-background p-1">
        {options.map(o => (
          <button
            key={o}
            onClick={() => onChange(o)}
            className={`rounded-full px-4 py-1.5 text-sm transition ${
              value === o ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >{o}</button>
        ))}
      </div>
    </div>
  );
}
