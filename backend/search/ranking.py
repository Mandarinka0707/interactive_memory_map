from collections import Counter


def normalize(text):
    return text.casefold().replace("ё", "е")


def highlights(moments):
    """Rank the whole chronological trip before applying search filters."""
    if not moments:
        return {}
    frequencies = Counter(tag for m in moments for tag in set(map(normalize, m["tags"])))
    candidates = []
    for i, m in enumerate(moments):
        reasons = []
        score = 0
        if i == 0 or i == len(moments) - 1:
            reasons.append("Первая точка маршрута." if i == 0 else "Последняя точка маршрута.")
            score += 1
        words = len(m["note"].split())
        if words:
            reasons.append(
                f"Подробная заметка ({words} слов)." if words >= 20 else "К фото добавлена заметка."
            )
            score += 2 if words >= 20 else 1
        unique = next((t for t in m["tags"] if frequencies[normalize(t)] == 1), None)
        if unique:
            reasons.append(f"Тег «{unique}» встречается только здесь в этом путешествии.")
            score += 2
        if score:
            candidates.append((score, m["id"], reasons))
    # Stable sorting keeps chronological order for equal scores.
    candidates.sort(key=lambda item: -item[0])
    limit = min(3, (len(moments) + 2) // 3)
    return {mid: reasons for _, mid, reasons in candidates[:limit]}


def search(moments, filters):
    groups = {}
    for moment in moments:
        groups.setdefault(moment["trip_id"], []).append(moment)
    reasons = {}
    for group in groups.values():
        reasons.update(highlights(group))
    words = normalize(filters.query).split()
    matches = []
    for m in moments:
        if filters.highlights and m["id"] not in reasons:
            continue
        if filters.day and m["taken"] != filters.day.isoformat():
            continue
        if filters.tag and normalize(filters.tag) not in map(normalize, m["tags"]):
            continue
        text = normalize(" ".join([m["title"], m["note"], *m["tags"]]))
        if all(word in text for word in words):
            matches.append(m)
    return {
        "moments": matches,
        "reasons": reasons,
        "tags": sorted({tag for m in moments for tag in m["tags"]}),
    }
