"""Verify the Eleventy build (_site/) against _baseline/manifest.json.

Run from repo root after `npm run build`:  python tools/verify_build.py
Exit 0 = all checks pass. Prints one line per failure.

Checks
 1. every post in the manifest exists at _site/<permalink> (32 files)
 2. the rendered page contains the post body verbatim between <!--BODY-START--> and <!--BODY-END-->
 3. feed.json (JSON Feed) has one item per post with content_html identical to the source body
 4. sitemap.xml lists every post URL and the home page
 5. a tag page exists for every label used by any post: _site/search/label/<label>/index.html
 6. a month archive exists for every YYYY/MM that has a post
 7. no reference to blogger.googleusercontent.com or blogspot.com remains anywhere in _site
 8. every same-site link in a post body (https://www.linguist-coder.com/... or /...) resolves to a file in _site
 9. robots.txt, feed.xml, 404.html exist (CNAME only checked if present)
10. every post page has one build-time "Related posts" block outside the BODY markers, with 1-3
    same-site links that resolve, none of which repeats a link already in the body; the block
    never leaks into feed.json / feed.xml; every post is linked from at least one other post
    (body link or Related block)
"""
import json, pathlib, re, sys, urllib.parse

ROOT = pathlib.Path(__file__).resolve().parents[1]
SITE = ROOT / "_site"
man = json.loads((ROOT / "_baseline" / "manifest.json").read_text(encoding="utf-8"))
fails = []
def fail(msg): fails.append(msg); print("FAIL", msg)

def source_body(p):
    txt = (ROOT / p["file"]).read_text(encoding="utf-8")
    assert txt.startswith("---\n")
    end = txt.index("\n---\n", 4)
    return txt[end + 5:]

def resolve(path):
    path = urllib.parse.unquote(path.split("#")[0].split("?")[0])
    if path.endswith("/"): path += "index.html"
    f = SITE / path.lstrip("/")
    return f.is_file() or (SITE / path.lstrip("/") / "index.html").is_file()

bodies = {}
for p in man:
    body = source_body(p)
    bodies[p["path"]] = body
    f = SITE / p["path"].lstrip("/")
    if not f.is_file():
        fail(f"missing page {p['path']}"); continue
    html = f.read_text(encoding="utf-8")
    m = re.search(r"<!--BODY-START-->(.*?)<!--BODY-END-->", html, re.S)
    if not m: fail(f"no BODY markers in {p['path']}"); continue
    if m.group(1) != body:
        fail(f"body differs in {p['path']} (rendered {len(m.group(1))} chars vs source {len(body)})")
    for href in re.findall(r'<a\b[^>]*\bhref="([^"]+)"', body):
        if href.startswith("https://www.linguist-coder.com/"):
            href = href[len("https://www.linguist-coder.com"):]
        if href.startswith("/") and not resolve(href):
            fail(f"broken same-site link in {p['path']}: {href}")

fj = SITE / "feed.json"
if not fj.is_file(): fail("feed.json missing")
else:
    items = {urllib.parse.urlparse(i["url"]).path: i for i in json.loads(fj.read_text(encoding="utf-8"))["items"]}
    if len(items) != len(man): fail(f"feed.json has {len(items)} items, expected {len(man)}")
    for path, body in bodies.items():
        if path not in items: fail(f"feed.json lacks {path}")
        elif items[path].get("content_html") != body: fail(f"feed.json content differs for {path}")

sm = SITE / "sitemap.xml"
if not sm.is_file(): fail("sitemap.xml missing")
else:
    s = sm.read_text(encoding="utf-8")
    for p in man:
        if f"https://www.linguist-coder.com{p['path']}" not in s: fail(f"sitemap lacks {p['path']}")
    if "https://www.linguist-coder.com/</loc>" not in s: fail("sitemap lacks home page")

labels = sorted({t for p in man for t in p["tags"]})
for l in labels:
    if not (SITE / "search" / "label" / l / "index.html").is_file(): fail(f"tag page missing for label '{l}'")
months = sorted({p["path"][1:8] for p in man})
for ym in months:
    if not (SITE / ym / "index.html").is_file(): fail(f"month archive missing for {ym}")

for f in SITE.rglob("*"):
    if f.is_file() and f.suffix in (".html", ".xml", ".json", ".txt", ".css"):
        t = f.read_text(encoding="utf-8", errors="replace")
        if "blogger.googleusercontent.com" in t or "blogspot.com" in t:
            fail(f"blogger reference remains in {f.relative_to(SITE)}")

inbound = {p["path"]: 0 for p in man}
for p in man:
    f = SITE / p["path"].lstrip("/")
    if not f.is_file(): continue
    html = f.read_text(encoding="utf-8")
    blocks = re.findall(r'<section class="post-related".*?</section>', html, re.S)
    if len(blocks) != 1: fail(f"expected 1 related block in {p['path']}, found {len(blocks)}"); continue
    if blocks[0] in (bodies.get(p["path"]) or ""): fail(f"related block leaked into body of {p['path']}")
    links = re.findall(r'href="([^"]+)"', blocks[0])
    if not 1 <= len(links) <= 3: fail(f"related block in {p['path']} has {len(links)} links")
    body_links = set()
    for href in re.findall(r'<a[^>]*href="([^"]+)"', bodies[p["path"]]):
        if href.startswith("https://www.linguist-coder.com/"): href = href[len("https://www.linguist-coder.com"):]
        body_links.add(href.split("#")[0].split("?")[0])
        if href.startswith("/") and href in inbound: inbound[href] += 1
    for href in links:
        if href == p["path"]: fail(f"related block in {p['path']} links to itself")
        if not resolve(href): fail(f"broken related link in {p['path']}: {href}")
        if href in body_links: fail(f"related block in {p['path']} repeats a body link: {href}")
        if href in inbound: inbound[href] += 1
for path, n in inbound.items():
    if n == 0: fail(f"no other post links to {path}")
# negative control for check 10: a page without the block must fail
assert not re.findall(r"<section class=\"post-related\".*?</section>", (SITE / "index.html").read_text(encoding="utf-8"), re.S), "control: index.html should not carry a related block"
for name in ("feed.json", "feed.xml"):
    f = SITE / name
    if f.is_file() and "related-posts-heading" in f.read_text(encoding="utf-8"): fail(f"related block leaked into {name}")

for name in ("robots.txt", "feed.xml", "404.html", "index.html"):
    if not (SITE / name).is_file(): fail(f"{name} missing")
cn = SITE / "CNAME"
# CNAME is not needed on Cloudflare Pages; the check only guards against a wrong value if one is ever added
if cn.is_file() and cn.read_text().strip() != "www.linguist-coder.com": fail("CNAME content wrong")


print(f"posts checked: {len(man)}  labels: {len(labels)}  months: {len(months)}  failures: {len(fails)}")
sys.exit(1 if fails else 0)
