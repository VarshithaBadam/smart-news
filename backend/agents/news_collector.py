import feedparser
from agents.content_cleaner import clean_text

def fetch_news():
    feeds = [
        {"category": "World", "url": "https://rss.nytimes.com/services/xml/rss/nyt/World.xml", "source": "The New York Times"},
        {"category": "Business", "url": "https://finance.yahoo.com/news/rssindex", "source": "Yahoo Finance"},
        {"category": "Tech", "url": "https://techcrunch.com/feed/", "source": "TechCrunch"},
        {"category": "Sports", "url": "https://www.espn.com/espn/rss/news", "source": "ESPN"},
        {"category": "Culture", "url": "https://www.rollingstone.com/feed/", "source": "Rolling Stone"}
    ]

    articles = []

    for feed_info in feeds:
        category = feed_info["category"]
        url = feed_info["url"]
        source = feed_info["source"]
        try:
            feed = feedparser.parse(url)
            for item in feed.entries[:4]:
                articles.append({
                    "title": clean_text(item.title),
                    "content": clean_text(item.summary),
                    "category": category,
                    "source": source
                })
        except Exception as e:
            print(f"Error fetching {category} news from {source}: {e}")

    return articles