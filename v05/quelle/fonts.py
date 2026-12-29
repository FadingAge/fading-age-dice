import base64,subprocess,sys,os
F=[("Grenze Gotisch","grenze-gotisch-latin-600-normal.ttf",600,"normal"),("Vollkorn","vollkorn-lf-400-normal.ttf",400,"normal"),("Vollkorn","vollkorn-latin-400-italic.ttf",400,"italic"),("Vollkorn","vollkorn-lf-700-normal.ttf",700,"normal"),("Grenze","grenze-lf-700-normal.ttf",700,"normal")]
out=[]
for fam,f,w,s in F:
    o="/tmp/x.woff2"; subprocess.run(["pyftsubset","/root/.fonts/"+f,"--unicodes=U+0020-007E,U+00A0-00FF,U+0152,0153,2018,2019,201C-201E,2026","--flavor=woff2","--layout-features=kern,liga","--output-file="+o],check=True)
    out.append("@font-face{font-family:'%s';font-weight:%d;font-style:%s;font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2')}"%(fam,w,s,base64.b64encode(open(o,'rb').read()).decode()))
open('/home/claude/v05/src/fonts.css','w').write('\n'.join(out)); print(os.path.getsize('/home/claude/v05/src/fonts.css'))
import re
t=open('/home/claude/v05/src/_tray.txt').read()
open('/home/claude/v05/src/tray.css','w').write(re.sub(r'#tw\.bg-(\w+)',r'.fa .brett[data-tray="\1"]',t))
