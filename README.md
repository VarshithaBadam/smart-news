# 📰 Smart News — AI-Powered Personalized News Platform

Smart News is an AI-powered news aggregation platform that collects, processes,
summarizes, categorizes, and recommends news articles based on user interests.

The platform combines Agentic AI, Natural Language Processing, and a modern
full-stack architecture to provide users with a personalized and simplified
news-reading experience.

---

## 🚀 Key Features

- 🤖 **AI-Powered News Processing**  
  Automatically collects and processes news from multiple sources.

- 📝 **AI News Summarization**  
  Converts lengthy articles into concise summaries using NLP.

- 🗂️ **Automatic News Categorization**  
  Organizes news into categories such as:
  - India
  - World
  - Business
  - Technology
  - Sports

- 🎯 **Personalized Recommendations**  
  Recommends relevant articles based on user interests.

- 🔊 **AI Voice News**  
  Generates audio summaries so users can listen to their daily news briefing.

- ⚡ **REST API Backend**  
  FastAPI-based backend provides APIs for news collection, processing,
  summarization, and recommendations.

- 💾 **Persistent Data Storage**  
  Uses SQLite and SQLAlchemy for storing and managing application data.

- 🌐 **Modern Web Interface**  
  Responsive frontend built using React/Next.js.

---

## 🏗️ System Architecture

```text
                    ┌─────────────────────┐
                    │    News Sources     │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │   News Collector    │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │  Content Cleaner    │
                    └──────────┬──────────┘
                               │
                ┌──────────────┼──────────────┐
                ▼              ▼              ▼
        ┌─────────────┐ ┌─────────────┐ ┌─────────────┐
        │ Summarizer  │ │ Categorizer │ │ Recommender │
        └──────┬──────┘ └──────┬──────┘ └──────┬──────┘
               │               │               │
               └───────────────┼───────────────┘
                               ▼
                    ┌─────────────────────┐
                    │    FastAPI Backend  │
                    └──────────┬──────────┘
                               │
                    ┌──────────┴──────────┐
                    ▼                     ▼
             ┌─────────────┐       ┌─────────────┐
             │   SQLite    │       │ React/Next  │
             │  Database   │       │  Frontend   │
             └─────────────┘       └──────┬──────┘
                                          │
                                          ▼
                                  ┌─────────────┐
                                  │    User     │
                                  └─────────────┘
