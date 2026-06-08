from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(150), unique=True, index=True, nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

class News(Base):
    __tablename__ = "news"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(500))
    content = Column(Text)
    category = Column(String(100))
    source = Column(String(100))


class SavedStory(Base):
    __tablename__ = "saved_stories"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, index=True, default=1)
    news_id = Column(Integer, ForeignKey("news.id"), index=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class UserPreference(Base):
    __tablename__ = "user_preferences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, unique=True, index=True, default=1)
    depth = Column(String(100), default="Long reads")
    tone = Column(String(100), default="Neutral")
    geography = Column(String(100), default="Global · EU focus")
    cadence = Column(String(100), default="2x daily")
    voice = Column(String(50), default="Calm")
    briefing_length = Column(String(50), default="Standard")
    updated_at = Column(DateTime, default=datetime.utcnow)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, index=True, default=1)
    title = Column(String(250))
    message = Column(Text)
    kind = Column(String(50), default="info")
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class ReadingEvent(Base):
    __tablename__ = "reading_events"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, index=True, default=1)
    news_id = Column(Integer, ForeignKey("news.id"), index=True)
    action = Column(String(50), index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
