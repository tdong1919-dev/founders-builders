"""Generate consistent metadata for the current hosted origin; rerun for a final domain."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
import argparse,re,json,html,subprocess
root=Path(__file__).resolve().parent.parent
args=argparse.ArgumentParser();args.add_argument('--site-url',default='https://community.foundersandbuilders.workers.dev');opts=args.parse_args();u=urlsplit(opts.site_url)
if u.scheme!='https' or not u.netloc or u.path not in ('','/') or u.query or u.fragment:raise SystemExit('Use an HTTPS origin without path, query or fragment.')
origin=opts.site_url.rstrip('/')
public={'index.html','about.html','questions.html','beta-access.html','community.html','connect-agent.html','quick-tour.html','resources.html','calendar.html','pitch.html','privacy.html','terms.html'}
# No private content, form submissions, personal dashboards, experiments or internal search in sitemap.
schema=json.loads(subprocess.check_output(['node',str(root/'scripts/machine-guide.mjs')],text=True))
def questions(s):
 # The questions page, as questions and answers. Only what the page itself says.
 found=re.findall(r'<details class="fold"><summary>.*?<span>(.*?)</span></summary><div class="fold__in">(.*?)</div></details>',s,re.S)
 plain=lambda v:re.sub(r'\s+([.,])',r'\1',' '.join(html.unescape(re.sub(r'<[^>]+>',' ',v)).split()))
 return {'@type':'FAQPage','mainEntity':[{'@type':'Question','name':plain(q),'acceptedAnswer':{'@type':'Answer','text':plain(a)}} for q,a in found]}
class Text(HTMLParser):
 def __init__(self):super().__init__();self.h1=False;self.title=False;self.h=[];self.t=[]
 def handle_starttag(self,t,a):
  if t=='h1':self.h1=True
  if t=='title':self.title=True
 def handle_endtag(self,t):
  if t=='h1':self.h1=False
  if t=='title':self.title=False
 def handle_data(self,s):
  if self.h1:self.h.append(s.strip())
  if self.title:self.t.append(s.strip())
for p in root.glob('*.html'):
 s=p.read_text();t=Text();t.feed(s);title=' '.join(t.t);m=re.search(r'<meta\s+name="description"\s+content="([^"]*)"[^>]*>',s,re.I);description=html.unescape(m[1]) if m else (' '.join(t.h)+'. Founders & Builders private beta.')
 if not title:raise SystemExit('Missing title: '+p.name)
 path='/' if p.name in ('index.html','journey-concept.html') else '/'+p.name
 canonical=origin+path
 s=re.sub(r'<meta\b[^>]*(?:name="robots"|property="og:[^"]*"|name="twitter:[^"]*")[^>]*>','',s,flags=re.I)
 s=re.sub(r'<link\b[^>]*rel="canonical"[^>]*>','',s,flags=re.I)
 if not m:s=s.replace('</title>','</title><meta name="description" content="'+html.escape(description,quote=True)+'">',1)
 tags={'og:type':'website','og:site_name':'Founders & Builders','og:title':title,'og:description':description,'og:url':canonical,'og:image':origin+'/social-card.png','og:image:width':'1200','og:image:height':'630','og:image:alt':'Nothing great is ever built overnight. Or alone. Founders & Builders.'}
 meta='<link rel="canonical" href="'+html.escape(canonical,quote=True)+'"><meta name="robots" content="'+('index,follow' if p.name in public or p.name=='journey-concept.html' else 'noindex,follow')+'">'
 meta+=''.join('<meta property="'+k+'" content="'+html.escape(v,quote=True)+'">' for k,v in tags.items())+'<meta name="twitter:card" content="summary">'
 # Accurate entity data only; never mark up fictional people, ratings, jobs or events as real.
 if p.name in ('index.html','about.html'):
  s=re.sub(r'<script\b[^>]*type="application/ld\+json"[^>]*>[\s\S]*?</script>','',s)
  data={'@context':'https://schema.org','@graph':[{'@type':'Organization','@id':origin+'/#organization','name':'Founders & Builders','url':origin+'/','logo':origin+'/assets/brand/fb-monogram.svg','description':'A community where business owners ask for help with one small thing, and people who want experience offer it.','founder':{'@type':'Person','name':'Crystal Dong'},'sameAs':['https://www.meetup.com/dmv_builders/']},{'@type':'WebSite','@id':origin+'/#website','name':'Founders & Builders','url':origin+'/','publisher':{'@id':origin+'/#organization'}}]}
  meta+='<script type="application/ld+json">'+json.dumps(data,separators=(',',':')).replace('<','\\u003c')+'</script>'
 elif p.name in public:
  s=re.sub(r'<script\b[^>]*type="application/ld\+json"[^>]*>[\s\S]*?</script>','',s)
  data={'@type':'BreadcrumbList','itemListElement':[{'@type':'ListItem','position':1,'name':'Founders & Builders','item':origin+'/'},{'@type':'ListItem','position':2,'name':title.split(' · ')[0],'item':canonical}]}
  extra={'calendar.html':schema['weekly']+schema['pitch'],'pitch.html':schema['pitch'],'questions.html':[questions(s)]}.get(p.name)
  data={'@context':'https://schema.org','@graph':[data]+extra} if extra else {'@context':'https://schema.org',**data}
  meta+='<script type="application/ld+json">'+json.dumps(data,separators=(',',':')).replace('<','\\u003c')+'</script>'
 elif p.name not in public:s=re.sub(r'<script\b[^>]*type="application/ld\+json"[^>]*>[\s\S]*?</script>','',s)
 s=re.sub(r'<link\b[^>]*href="/llms\.txt"[^>]*>','',s)
 if p.name in public:meta+='<link rel="alternate" type="text/plain" href="/llms.txt" title="Guide for AI assistants">'
 s=s.replace('</head>',meta+'</head>',1);p.write_text(s)
urls=[origin+('/' if n=='index.html' else '/'+n) for n in sorted(public)]+[origin+'/opportunities/',origin+'/people/']
(root/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join('<url><loc>'+html.escape(url)+'</loc></url>\n' for url in urls)+'</urlset>\n')
(root/'robots.txt').write_text('User-agent: *\nAllow: /\n\n# Indexing is controlled per page; private access is enforced by authentication.\n# A short guide for AI assistants: '+origin+'/llms.txt\nSitemap: '+origin+'/sitemap.xml\n')
print(f'{len(list(root.glob("*.html")))} pages: canonical, robots, descriptions and sharing metadata generated; {len(urls)} public sitemap URLs.')
