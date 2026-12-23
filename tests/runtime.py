"""Check every reference in the browser interpreter, independently of the builder."""
import os,json,http.server,threading,functools
from pathlib import Path
from playwright.sync_api import sync_playwright
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory='dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
cases=[]
for m in json.loads(Path('src/catalog.json').read_text()):
 if m['c']!='p':continue
 for l in m['items']:
    data=json.loads(Path('dist/data/'+l['id']+'.json').read_text())
    extra=data[10] if len(data)>10 else {}
    cases.append((l['id'],data[3],extra.get('exampleInput',''),extra.get('prediction')))
    if extra.get('example2'):
        cases.append((l['id']+' example2',extra['example2'],extra.get('example2Input',''),extra.get('example2Prediction')))
    for desc,code,inputs,hints,outputs in data[9]:
        cases.extend((l['id'],code,x,y) for x,y in zip(inputs,outputs))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--disable-gpu'])
 page=b.new_page()
 page.goto(f'http://127.0.0.1:{server.server_port}/data/a0-0.json')
 driver="""
import sys,contextlib,io,tempfile,os,traceback
cases=CASES
errors=[]
for idx,src,stdin,expected in cases:
    out=io.StringIO()
    cwd=os.getcwd()
    old=sys.stdin
    try:
        with tempfile.TemporaryDirectory() as d, contextlib.chdir(d):
            os.chdir(d)
            sys.stdin=io.StringIO(stdin+'\\n')
            with contextlib.redirect_stdout(out):
                exec(compile(src,'main.py','exec'),{'__name__':'__main__'})
            if expected is not None and out.getvalue().rstrip()!=expected:
                errors.append((idx,src,expected,out.getvalue()))
    except BaseException as e:
        errors.append((idx,src,str(e)))
    finally:
        sys.stdin=old
        os.chdir(cwd)
print(errors[:5])
""".replace("CASES",repr(cases))
 result=page.evaluate("""code=>new Promise((resolve,reject)=>{
 const worker=new Worker('/run.js')
 worker.onmessage=e=>{if(!e.data.ready)resolve(e.data)}
 worker.onerror=e=>reject(e.message)
 worker.postMessage({code,inputs:[''],trace:false})
 setTimeout(()=>reject('timeout'),60000)
 })""",driver)
 print(len(cases),result)
 assert result['results'][0]['out']=='[]' and not result['results'][0]['error']
