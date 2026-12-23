"""Compile the catalogue and run trusted reference programs in temporary directories."""
import json,shutil,subprocess,sys,tempfile,hashlib,urllib.request,os,ast
from pathlib import Path
py=Path('public/py')
py.mkdir(parents=True,exist_ok=True)
for f in ['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','pyodide-lock.json','python_stdlib.zip']:
    shutil.copy('node_modules/pyodide/'+f,py)
pkg=json.loads((py/'pyodide-lock.json').read_text())['packages']['sqlite3']
wheel=py/pkg['file_name']
if not wheel.exists():
    urllib.request.urlretrieve('https://cdn.jsdelivr.net/pyodide/v0.27.7/full/'+wheel.name,wheel)
assert hashlib.sha256(wheel.read_bytes()).hexdigest()==pkg['sha256']
data=Path('public/data')
data.mkdir(exist_ok=True)
def write(path,obj):
    Path(path).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')),encoding='utf8')
def run(code,stdin):
    with tempfile.TemporaryDirectory() as d:
        r=subprocess.run([sys.executable,'-I','-X','utf8','-c',code],input=stdin+'\n',text=True,capture_output=True,timeout=5,cwd=d)
        if r.returncode: raise ValueError((code,stdin,r.stderr))
        return r.stdout.rstrip()
def predict(code):
    # Self-contained examples without imports, stdin or sets only.
    try:
        tree=ast.parse(code)
        if any(isinstance(n,(ast.Import,ast.ImportFrom,ast.Set,ast.SetComp)) or
               (isinstance(n,ast.Name) and n.id in {'input','open','id','hash','set','frozenset','object','eval','exec','globals','locals','__import__'})
               for n in ast.walk(tree)):
            return None
        a,b=run(code,''),run(code,'')
        if a and a==b and len(a)<=1500: return a
    except (ValueError, SyntaxError, subprocess.TimeoutExpired):
        pass
    return None

def build():
    index=[]
    for group in 'abns':
        file=Path('content/'+group+'.json')
        if not file.exists(): continue
        for i,(name,lessons) in enumerate(json.loads(file.read_text(encoding='utf8'))):
            m=group+str(i)
            items=[]
            for j,l in enumerate(lessons):
                id=m+'-'+str(j)
                title,plain,theory,example,steps,mistake,q,a,quiz,tasks=l[:10]
                extra=dict(l[10]) if len(l)>10 else {}
                assert len(l) in (10,11),title
                if "lines" in extra: assert len(extra["lines"])==len(example.split("\n")),title
                assert len(quiz)>=3 and len(tasks)>=2,title
                for question in quiz: assert len(question)==5,question
                for task in tasks:
                    desc,solution,inputs,hints=task
                    assert len(hints)>=4,task
                    task.append([run(solution,s) for s in inputs] if group in 'ab' else [])
                items.append(dict(id=id,title=title,m=m,c='p' if group in 'ab' else group,count=len(tasks)))
                if group in 'ab':
                    extra["prediction"]=predict(example)
                    if extra.get("example2"):
                        compile(extra["example2"],id,"exec")
                        extra["example2Prediction"]=predict(extra["example2"])
                l=l[:10]+[extra]
                write(data/(id+'.json'),l)
            index.append(dict(id=m,title=name,items=items,c=items[0]['c']))
    write('src/catalog.json',index)
    print(len(index),'modules',sum(len(m['items']) for m in index),'lessons')
if __name__=='__main__': build()
