from datetime import datetime

from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.orm import Session

from database import engine, Base
from dependencies import get_db, get_current_user, get_current_user_optional
import schemas
import auth

from models import News, Notification, ReadingEvent, SavedStory, UserPreference
from agents.news_collector import fetch_news
# from agents.summarizer import summarize_text

from fastapi.middleware.cors import CORSMiddleware
import os
from fastapi.responses import FileResponse
from fastapi import APIRouter, Query
from gtts import gTTS

app = FastAPI()
router = APIRouter()
DEFAULT_USER_ID = 1
FRONTEND_CATEGORIES = ["World", "Business", "Tech", "Sports", "Culture"]

MARKET_TICKER = [
    "S&P 500  +0.42%",
    "BTC  $98,210  +1.8%",
    "EUR/USD  1.087",
    "Brent  $74.21  -0.6%",
    "Gold  $2,651  +0.9%",
    "Nikkei  +1.1%",
    "10Y UST  4.18%",
    "ETH  $3,420  +2.4%",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)

# Seed default user with ID=1 if not exists
from database import SessionLocal
import models
from auth import get_password_hash

db_seed = SessionLocal()
try:
    default_user = db_seed.query(models.User).filter(models.User.id == 1).first()
    if not default_user:
        new_user = models.User(
            id=1,
            username="aurora_user",
            email="user@aurorapress.com",
            hashed_password=get_password_hash("password123")
        )
        db_seed.add(new_user)
        db_seed.commit()
except Exception as e:
    print(f"Error seeding default user: {e}")
finally:
    db_seed.close()


def normalize_category(category: str):
    category_text = (category or "World").lower()
    if "tech" in category_text:
        return "Tech"
    if "business" in category_text or "market" in category_text:
        return "Business"
    if "sport" in category_text:
        return "Sports"
    if "culture" in category_text or "art" in category_text:
        return "Culture"
    return "World"


def estimate_minutes(text: str, words_per_minute: int):
    word_count = len((text or "").split()) or 50
    return max(1, round(word_count / words_per_minute))


def relative_time_from_id(news_id: int):
    hours = max(1, min(24, int(news_id or 1) * 2))
    return f"{hours}h"


def saved_news_ids(db: Session, user_id: int = DEFAULT_USER_ID):
    rows = db.query(SavedStory.news_id).filter(SavedStory.user_id == user_id).all()
    return {row[0] for row in rows}


def serialize_news(news: News, saved_ids=None):
    saved_ids = saved_ids or set()
    return {
        "id": news.id,
        "title": news.title,
        "content": news.content,
        "summary": news.content,
        "category": normalize_category(news.category),
        "raw_category": news.category,
        "source": news.source,
        "author": news.source or "Aurora",
        "time": relative_time_from_id(news.id),
        "readMin": estimate_minutes(news.content, 180),
        "listenMin": estimate_minutes(news.content, 130),
        "saved": news.id in saved_ids,
    }


def get_or_create_preferences(db: Session, user_id: int = DEFAULT_USER_ID):
    preferences = db.query(UserPreference).filter(UserPreference.user_id == user_id).first()
    if preferences:
        return preferences

    preferences = UserPreference(user_id=user_id)
    db.add(preferences)
    db.commit()
    db.refresh(preferences)
    return preferences


def serialize_preferences(preferences: UserPreference):
    return {
        "depth": preferences.depth,
        "tone": preferences.tone,
        "geography": preferences.geography,
        "cadence": preferences.cadence,
        "voice": preferences.voice,
        "briefing_length": preferences.briefing_length,
        "updated_at": preferences.updated_at.isoformat() if preferences.updated_at else None,
    }


def seed_notification(db: Session, title: str, message: str, kind: str = "info", user_id: int = DEFAULT_USER_ID):
    notification = Notification(
        user_id=user_id,
        title=title,
        message=message,
        kind=kind,
    )
    db.add(notification)
    return notification


def track_interaction(db: Session, news_id: int, action: str, user_id: int = DEFAULT_USER_ID):
    event = ReadingEvent(user_id=user_id, news_id=news_id, action=action)
    db.add(event)
    db.commit()
    return event


@app.post("/auth/register", response_model=schemas.TokenResponse)
def register(user_in: schemas.UserCreate, db: Session = Depends(get_db)):
    # Check if username or email already exists
    existing_user = db.query(models.User).filter(
        (models.User.username == user_in.username) |
        (models.User.email == user_in.email)
    ).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Username or email already registered")

    new_user = models.User(
        username=user_in.username,
        email=user_in.email,
        hashed_password=auth.get_password_hash(user_in.password)
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Seed initial user preferences and a welcome notification
    user_pref = models.UserPreference(user_id=new_user.id)
    db.add(user_pref)
    
    welcome_notification = models.Notification(
        user_id=new_user.id,
        title="Welcome to Aurora!",
        message=f"Hello {new_user.username}! Your personalized newsroom is now ready. Start reading or customize your preferences.",
        kind="success"
    )
    db.add(welcome_notification)
    db.commit()

    token = auth.create_access_token({"sub": str(new_user.id)})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": new_user
    }

@app.post("/auth/login", response_model=schemas.TokenResponse)
def login(login_in: schemas.UserLogin, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(
        (models.User.username == login_in.username_or_email) |
        (models.User.email == login_in.username_or_email)
    ).first()
    
    if not user or not auth.verify_password(login_in.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect username, email, or password")

    token = auth.create_access_token({"sub": str(user.id)})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user
    }

@app.get("/auth/me", response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(get_current_user)):
    return current_user


@app.get("/")
def home():
    return {
        "message": "Smart AI Newspaper",
        "features": [
            "news",
            "search",
            "categories",
            "summaries",
            "voice_briefings",
            "saved_stories",
            "preferences",
            "notifications",
            "recommendations",
            "archive",
        ],
    }


@app.get("/collect-news")
def collect_news(db: Session = Depends(get_db)):

    articles = fetch_news()
    inserted = 0

    for article in articles:

        existing = db.query(News).filter(
            News.title == article["title"]
        ).first()

        if not existing:

            news = News(
                title=article["title"],
                content=article["content"],
                category=article["category"],
                source=article["source"]
            )

            db.add(news)
            inserted += 1

    db.commit()
    if inserted:
        seed_notification(
            db,
            "Fresh stories collected",
            f"Aurora added {inserted} new stories to today's edition.",
            "success",
        )
        db.commit()

    return {
        "message": "News stored successfully",
        "scanned": len(articles),
        "inserted": inserted,
        "total": db.query(News).count(),
    }



@app.get("/news")
def get_news(
    search: str = Query(None),
    category: str = Query(None),
    saved: bool = Query(False),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user_optional)
):
    user_id = current_user.id if current_user else DEFAULT_USER_ID
    news = db.query(News).order_by(News.id.desc()).all()
    saved_ids = saved_news_ids(db, user_id=user_id)

    if saved:
        news = [n for n in news if n.id in saved_ids]

    if search:
        news = [
            n for n in news
            if search.lower() in (n.title or "").lower()
            or search.lower() in (n.content or "").lower()
        ]

    if category:
        news = [
            n for n in news
            if normalize_category(n.category).lower() == category.lower()
        ]

    return [serialize_news(n, saved_ids) for n in news[offset:offset + limit]]


@app.get("/news/{news_id}")
def get_news_by_id(news_id: int,
                   db: Session = Depends(get_db),
                   current_user = Depends(get_current_user_optional)):

    news = db.query(News).filter(
        News.id == news_id
    ).first()

    if not news:
        raise HTTPException(status_code=404, detail="News not found")

    user_id = current_user.id if current_user else DEFAULT_USER_ID
    track_interaction(db, news_id, "view", user_id=user_id)
    return serialize_news(news, saved_news_ids(db, user_id=user_id))


# @app.post("/summarize")
# def summarize(data: dict):
#     text = data.get("text")
#     if not text:
#         raise HTTPException(status_code=400, detail="text is required")

#     summary = summarize_text(
#         text
#     )

#     return {
#         "summary": summary
#     }


# @app.get("/summarize/{news_id}")
# def summarize_news(
#         news_id: int,
#         db: Session = Depends(get_db)
# ):

#     news = db.query(News).filter(
#         News.id == news_id
#     ).first()

#     if not news:
#         raise HTTPException(status_code=404, detail="News not found")

#     track_interaction(db, news_id, "summarize")
#     summary = summarize_text(news.content)

#     return {
#         "title": news.title,
#         "summary": summary
#     }


@app.get("/categories")
def get_categories(db: Session = Depends(get_db)):
    news = db.query(News).all()
    counts = {category: 0 for category in FRONTEND_CATEGORIES}

    for item in news:
        counts[normalize_category(item.category)] += 1

    total = len(news)
    return [{"name": "All", "count": total}] + [
        {"name": category, "count": counts[category]}
        for category in FRONTEND_CATEGORIES
    ]


@app.get("/archive")
def get_archive(
    limit: int = Query(30, ge=1, le=100),
    db: Session = Depends(get_db)
):
    saved_ids = saved_news_ids(db)
    articles = db.query(News).order_by(News.id.desc()).limit(limit).all()

    return {
        "edition": "Today",
        "count": len(articles),
        "articles": [serialize_news(article, saved_ids) for article in articles],
    }


@app.get("/saved")
def get_saved_stories(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    saved_rows = db.query(SavedStory).filter(
        SavedStory.user_id == current_user.id
    ).order_by(SavedStory.created_at.desc()).all()
    saved_ids = {row.news_id for row in saved_rows}
    articles = db.query(News).filter(News.id.in_(saved_ids)).all() if saved_ids else []
    article_by_id = {article.id: article for article in articles}

    return [
        serialize_news(article_by_id[row.news_id], saved_ids)
        for row in saved_rows
        if row.news_id in article_by_id
    ]


@app.post("/saved/{news_id}")
def save_story(news_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    news = db.query(News).filter(News.id == news_id).first()
    if not news:
        raise HTTPException(status_code=404, detail="News not found")

    existing = db.query(SavedStory).filter(
        SavedStory.user_id == current_user.id,
        SavedStory.news_id == news_id,
    ).first()
    if not existing:
        db.add(SavedStory(user_id=current_user.id, news_id=news_id))
        db.add(ReadingEvent(user_id=current_user.id, news_id=news_id, action="save"))
        db.commit()

    return {"saved": True, "article": serialize_news(news, {news_id})}


@app.delete("/saved/{news_id}")
def unsave_story(news_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    saved = db.query(SavedStory).filter(
        SavedStory.user_id == current_user.id,
        SavedStory.news_id == news_id,
    ).first()

    if saved:
        db.delete(saved)
        db.add(ReadingEvent(user_id=current_user.id, news_id=news_id, action="unsave"))
        db.commit()

    return {"saved": False, "news_id": news_id}


@app.get("/preferences")
def get_preferences(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    preferences = get_or_create_preferences(db, user_id=current_user.id)
    return serialize_preferences(preferences)


@app.patch("/preferences")
def update_preferences(data: dict, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    preferences = get_or_create_preferences(db, user_id=current_user.id)
    allowed_fields = {"depth", "tone", "geography", "cadence", "voice", "briefing_length"}

    for field, value in data.items():
        if field in allowed_fields and value is not None:
            setattr(preferences, field, str(value))

    preferences.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(preferences)

    return serialize_preferences(preferences)


@app.get("/notifications")
def get_notifications(
    unread_only: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if db.query(Notification).filter(Notification.user_id == current_user.id).count() == 0:
        seed_notification(
            db,
            "Aurora is ready",
            "Your newsroom backend is connected. Saved stories, preferences, briefings, and recommendations are now available.",
            "info",
            user_id=current_user.id
        )
        db.commit()

    query = db.query(Notification).filter(Notification.user_id == current_user.id)
    if unread_only:
        query = query.filter(Notification.is_read == False)

    notifications = query.order_by(Notification.created_at.desc()).limit(25).all()
    return [
        {
            "id": notification.id,
            "title": notification.title,
            "message": notification.message,
            "kind": notification.kind,
            "is_read": notification.is_read,
            "created_at": notification.created_at.isoformat() if notification.created_at else None,
        }
        for notification in notifications
    ]


@app.patch("/notifications/{notification_id}/read")
def mark_notification_read(notification_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    notification = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.user_id == current_user.id,
    ).first()

    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")

    notification.is_read = True
    db.commit()
    return {"id": notification_id, "is_read": True}


@app.get("/recommendations")
def get_recommendations(
    limit: int = Query(6, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    preferences = get_or_create_preferences(db, user_id=current_user.id)
    saved_ids = saved_news_ids(db, user_id=current_user.id)
    saved_articles = db.query(News).filter(News.id.in_(saved_ids)).all() if saved_ids else []
    preferred_categories = {normalize_category(article.category) for article in saved_articles}

    query = db.query(News).order_by(News.id.desc())
    candidates = query.all()
    if preferred_categories:
        candidates = [
            article for article in candidates
            if normalize_category(article.category) in preferred_categories
            and article.id not in saved_ids
        ] or [article for article in query.all() if article.id not in saved_ids]

    return {
        "preferences": serialize_preferences(preferences),
        "articles": [serialize_news(article, saved_ids) for article in candidates[:limit]],
    }


@app.get("/ticker")
def get_ticker():
    return {"items": MARKET_TICKER}


@app.get("/stats")
def get_stats(db: Session = Depends(get_db), current_user = Depends(get_current_user_optional)):
    user_id = current_user.id if current_user else DEFAULT_USER_ID
    total_stories = db.query(News).count()
    return {
        "volume": "XII",
        "edition": 184,
        "agents": 5,
        "stories_scanned": max(1204, total_stories),
        "stories_available": total_stories,
        "saved_stories": db.query(SavedStory).filter(SavedStory.user_id == user_id).count(),
        "unread_notifications": db.query(Notification).filter(
            Notification.user_id == user_id,
            Notification.is_read == False,
        ).count(),
    }


@app.get("/agents/status")
def get_agent_status():
    return {
        "agents": [
            {"name": "collector", "status": "ready", "description": "Collects latest RSS stories"},
            {"name": "cleaner", "status": "ready", "description": "Cleans article content"},
            {"name": "summarizer", "status": "ready", "description": "Creates AI summaries"},
            {"name": "recommender", "status": "ready", "description": "Ranks stories from preferences"},
            {"name": "voice", "status": "ready", "description": "Narrates articles and briefings"},
        ]
    }


AUDIO_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "audio_files")
os.makedirs(AUDIO_DIR, exist_ok=True)


BRIEFING_LENGTHS = {
    "brief": {"limit": 3, "content_words": 35, "intro": "Here is your quick Aurora briefing."},
    "standard": {"limit": 5, "content_words": 90, "intro": "Here is your Aurora news briefing for today."},
    "deep": {"limit": 8, "content_words": 180, "intro": "Here is your deeper Aurora news briefing for today."},
}

VOICE_SETTINGS = {
    "calm": {"slow": True, "tld": "com"},
    "crisp": {"slow": False, "tld": "us"},
    "warm": {"slow": False, "tld": "co.uk"},
}


def normalize_briefing_length(length: str):
    return (length or "standard").lower()


def normalize_voice(voice: str):
    voice_key = (voice or "calm").lower()
    return voice_key if voice_key in VOICE_SETTINGS else "calm"


def clip_words(text: str, max_words: int):
    words = (text or "").split()
    if len(words) <= max_words:
        return text or ""
    return " ".join(words[:max_words]) + "..."


def build_briefing_text(db: Session, length: str):
    length_key = normalize_briefing_length(length)
    config = BRIEFING_LENGTHS.get(length_key, BRIEFING_LENGTHS["standard"])
    news_list = db.query(News).order_by(News.id.desc()).limit(config["limit"]).all()

    if not news_list:
        return "No news available at the moment. Please refresh the news feed.", length_key, news_list

    text_parts = [config["intro"]]
    for idx, news in enumerate(news_list, 1):
        content = clip_words(news.content, config["content_words"])
        text_parts.append(f"Story {idx}: {news.title}. {content}")

    text_parts.append("That concludes this briefing. Have a wonderful day!")
    return " ".join(text_parts), length_key, news_list


@app.get("/news/{news_id}/audio")
def get_news_audio(
    news_id: int,
    voice: str = Query("calm"),
    db: Session = Depends(get_db)
):
    news = db.query(News).filter(News.id == news_id).first()
    if not news:
        raise HTTPException(status_code=404, detail="News not found")

    voice_key = normalize_voice(voice)
    voice_settings = VOICE_SETTINGS[voice_key]
    audio_path = os.path.join(AUDIO_DIR, f"news_{news_id}_{voice_key}.mp3")

    if not os.path.exists(audio_path):
        # Generate speech from title and content
        text_to_speak = f"{news.title}. {news.content}"
        tts = gTTS(
            text=text_to_speak,
            lang="en",
            slow=voice_settings["slow"],
            tld=voice_settings["tld"],
        )
        tts.save(audio_path)

    track_interaction(db, news_id, "listen")
    return FileResponse(audio_path, media_type="audio/mpeg")


@app.get("/briefing/text")
def get_briefing_text(
    length: str = Query("standard"),
    db: Session = Depends(get_db)
):
    briefing_text, length_key, news_list = build_briefing_text(db, length)

    return {
        "briefing": briefing_text,
        "length": length_key,
        "stories": len(news_list),
    }


@app.get("/briefing/audio")
def get_briefing_audio(
    length: str = Query("standard"),
    voice: str = Query("calm"),
    db: Session = Depends(get_db)
):
    briefing_text, length_key, news_list = build_briefing_text(db, length)
    ids_str = "_".join(str(n.id) for n in news_list) if news_list else "empty"
    voice_key = normalize_voice(voice)
    voice_settings = VOICE_SETTINGS[voice_key]
    
    audio_path = os.path.join(AUDIO_DIR, f"briefing_{length_key}_{voice_key}_{ids_str}.mp3")

    if not os.path.exists(audio_path):
        tts = gTTS(
            text=briefing_text,
            lang="en",
            slow=voice_settings["slow"],
            tld=voice_settings["tld"],
        )
        tts.save(audio_path)

    return FileResponse(audio_path, media_type="audio/mpeg")





