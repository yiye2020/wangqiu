import os
import sys
import re
import requests
import xml.etree.ElementTree as ET
from flask import Flask, render_template, jsonify, request
from dotenv import load_dotenv
from datetime import datetime, timezone

# Allow vendor installs
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'vendor'))

load_dotenv()

app = Flask(__name__)


# ─────────────────────────── Routes ───────────────────────────

@app.route('/')
def index():
    return render_template('index.html')


# ─────────────────────────── Reddit ────────────────────────────

@app.route('/api/reddit')
def reddit_content():
    """Fetch hot posts from r/tennis via Reddit's free JSON API (no key needed)"""
    subreddit = request.args.get('sub', 'tennis')
    sort = request.args.get('sort', 'hot')  # hot, top, new, rising
    limit = int(request.args.get('limit', 20))

    url = f'https://www.reddit.com/r/{subreddit}/{sort}.json'
    headers = {'User-Agent': 'TennisRadar/1.0 (content research tool)'}

    try:
        resp = requests.get(url, params={'limit': limit}, headers=headers, timeout=10)
        resp.raise_for_status()
        data = resp.json()

        posts = []
        for child in data.get('data', {}).get('children', []):
            p = child['data']
            # skip stickied mod posts
            if p.get('stickied'):
                continue
            posts.append({
                'title': p['title'],
                'author': p['author'],
                'score': _fmt_num(p.get('score', 0)),
                'score_raw': p.get('score', 0),
                'comments': _fmt_num(p.get('num_comments', 0)),
                'url': f"https://www.reddit.com{p['permalink']}",
                'external_url': p.get('url', ''),
                'thumbnail': p.get('thumbnail', '') if p.get('thumbnail', '').startswith('http') else '',
                'flair': p.get('link_flair_text', ''),
                'created': p.get('created_utc', 0),
                'is_video': p.get('is_video', False),
                'domain': p.get('domain', ''),
            })

        return jsonify({'posts': posts, 'subreddit': subreddit, 'sort': sort})

    except Exception as e:
        return jsonify({'posts': _reddit_mock(), 'source': 'mock',
                        'message': f'Reddit 加载失败: {str(e)}'})


# ─────────────────────────── Twitter / X ───────────────────────

@app.route('/api/twitter')
def twitter_content():
    query = request.args.get('q', 'tennis')

    nitter_instances = [
        'https://nitter.privacydev.net',
        'https://nitter.poast.org',
        'https://nitter.net',
        'https://nitter.1d4.us',
    ]

    for instance in nitter_instances:
        try:
            encoded = requests.utils.quote(query)
            rss_url = f'{instance}/search/rss?q={encoded}&f=tweets'
            resp = requests.get(rss_url, timeout=8,
                                headers={'User-Agent': 'Mozilla/5.0'})
            resp.raise_for_status()
            root = ET.fromstring(resp.text)

            items = root.findall('.//item')
            if not items:
                continue

            tweets = []
            for item in items[:15]:
                title_el   = item.find('title')
                link_el    = item.find('link')
                desc_el    = item.find('description')
                pub_el     = item.find('pubDate')
                creator_el = item.find('{http://purl.org/dc/elements/1.1/}creator')

                raw_content = ''
                if desc_el is not None and desc_el.text:
                    raw_content = re.sub(r'<[^>]+>', '', desc_el.text).strip()
                elif title_el is not None and title_el.text:
                    raw_content = title_el.text.strip()

                link = link_el.text.strip() if link_el is not None and link_el.text else ''
                for inst in nitter_instances:
                    link = link.replace(inst, 'https://x.com')

                author = ''
                if creator_el is not None and creator_el.text:
                    author = creator_el.text.strip()
                elif title_el is not None and title_el.text:
                    author = title_el.text[:40]

                tweets.append({
                    'title': author,
                    'content': raw_content[:280],
                    'published': pub_el.text if pub_el is not None else '',
                    'url': link if link.startswith('http') else
                           f'https://x.com/search?q={encoded}',
                })
            return jsonify({'tweets': tweets, 'source': 'rss', 'instance': instance})
        except Exception:
            continue

    return jsonify({'tweets': _twitter_mock(), 'source': 'mock',
                    'message': 'Nitter 节点暂时不可用，显示示例内容'})


# ─────────────────────────── Instagram ─────────────────────────

@app.route('/api/instagram')
def instagram_content():
    tags = [
        {'tag': 'tennis',          'label': '#tennis',          'url': 'https://www.instagram.com/explore/tags/tennis/'},
        {'tag': 'tennislife',      'label': '#tennislife',      'url': 'https://www.instagram.com/explore/tags/tennislife/'},
        {'tag': 'tenniscoach',     'label': '#tenniscoach',     'url': 'https://www.instagram.com/explore/tags/tenniscoach/'},
        {'tag': 'tennistechnique', 'label': '#tennistechnique', 'url': 'https://www.instagram.com/explore/tags/tennistechnique/'},
        {'tag': 'wimbledon',       'label': '#wimbledon',       'url': 'https://www.instagram.com/explore/tags/wimbledon/'},
        {'tag': 'usopen',          'label': '#usopen',          'url': 'https://www.instagram.com/explore/tags/usopen/'},
        {'tag': 'rolandgarros',    'label': '#rolandgarros',    'url': 'https://www.instagram.com/explore/tags/rolandgarros/'},
        {'tag': 'australianopen',  'label': '#australianopen',  'url': 'https://www.instagram.com/explore/tags/australianopen/'},
        {'tag': 'tennisserve',     'label': '#tennisserve',     'url': 'https://www.instagram.com/explore/tags/tennisserve/'},
        {'tag': 'tennisforehand',  'label': '#tennisforehand',  'url': 'https://www.instagram.com/explore/tags/tennisforehand/'},
    ]
    accounts = [
        {'name': 'ATP Tour',       'handle': 'atptour',       'url': 'https://www.instagram.com/atptour/',       'followers': '4.2M'},
        {'name': 'WTA',            'handle': 'wta',           'url': 'https://www.instagram.com/wta/',           'followers': '2.1M'},
        {'name': 'Wimbledon',      'handle': 'wimbledon',     'url': 'https://www.instagram.com/wimbledon/',     'followers': '5.8M'},
        {'name': 'US Open Tennis', 'handle': 'usopen',        'url': 'https://www.instagram.com/usopen/',        'followers': '3.4M'},
        {'name': 'Roland-Garros',  'handle': 'rolandgarros',  'url': 'https://www.instagram.com/rolandgarros/',  'followers': '2.7M'},
        {'name': 'Tennis Channel', 'handle': 'tennischannel', 'url': 'https://www.instagram.com/tennischannel/', 'followers': '1.2M'},
    ]
    return jsonify({'tags': tags, 'accounts': accounts})


# ─────────────────────────── Keywords ──────────────────────────

@app.route('/api/keywords')
def keyword_suggestions():
    seed = request.args.get('seed', 'tennis').strip()

    query_groups = {
        'trending': [seed, f'{seed} 2024', f'{seed} 2025'],
        'how_to': [
            f'how to {seed}', f'how to improve {seed}',
            f'how to learn {seed}', f'how to practice {seed}',
        ],
        'questions': [
            f'what is {seed}', f'why {seed}',
            f'when to {seed}', f'which {seed}',
            f'best {seed} for beginners', f'is {seed} hard',
        ],
        'techniques': [
            f'{seed} serve', f'{seed} forehand', f'{seed} backhand',
            f'{seed} volley', f'{seed} footwork', f'{seed} technique',
        ],
        'gear': [
            f'best {seed} racket', f'{seed} shoes', f'{seed} strings',
            f'{seed} ball', f'{seed} bag', f'{seed} equipment',
        ],
        'training': [
            f'{seed} training', f'{seed} drills', f'{seed} workout',
            f'{seed} fitness', f'{seed} practice',
        ],
    }

    results = {}
    for category, queries in query_groups.items():
        kws = []
        for q in queries:
            try:
                kws.extend(_google_suggest(q))
            except Exception:
                kws.append(q)
        seen, unique = set(), []
        for k in kws:
            if k.lower() not in seen:
                seen.add(k.lower())
                unique.append(k)
        results[category] = unique[:12]

    return jsonify({'keywords': results, 'seed': seed})


def _google_suggest(query: str):
    resp = requests.get(
        'https://suggestqueries.google.com/complete/search',
        params={'q': query, 'client': 'firefox', 'hl': 'en', 'gl': 'us'},
        headers={'User-Agent': 'Mozilla/5.0'}, timeout=6)
    data = resp.json()
    return data[1] if len(data) > 1 else []


# ─────────────────────────── Helpers ───────────────────────────

def _fmt_num(n):
    n = int(n)
    if n >= 1_000_000:
        return f'{n/1_000_000:.1f}M'
    if n >= 1_000:
        return f'{n/1_000:.1f}K'
    return str(n)


def _reddit_mock():
    return [
        {
            'title': 'Reddit 数据加载失败，请检查网络连接',
            'author': 'system', 'score': '0', 'score_raw': 0,
            'comments': '0', 'url': 'https://www.reddit.com/r/tennis/',
            'external_url': '', 'thumbnail': '', 'flair': '',
            'created': 0, 'is_video': False, 'domain': 'reddit.com',
        }
    ]


def _twitter_mock():
    return [
        {
            'title': '@TennisWorld',
            'content': '示例推文：无法连接 Nitter RSS 节点。点击下方链接直接在 X 上搜索 #tennis。',
            'published': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
            'url': 'https://x.com/search?q=%23tennis&src=trend_click&f=live',
        },
    ]


if __name__ == '__main__':
    port = int(os.getenv('PORT', 5000))
    app.run(debug=True, host='0.0.0.0', port=port)
