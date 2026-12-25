// A dedicated, disposable Worker keeps computations off the UI thread. It is
// NOT a security sandbox for hostile code: never include secrets or trust Python
// copied from strangers. Each run starts a new Pyodide instance.
let started = false;
const send = self.postMessage.bind(self);
self.onmessage = async ({ data }) => {
  if (started) return;
  started = true;
  try {
    const { code, inputs, trace } = data ?? {};
    if (
      typeof code !== "string" ||
      code.length > 1_000_000 ||
      !Array.isArray(inputs) ||
      !inputs.length ||
      inputs.length > 128 ||
      inputs.some(
        (input) => typeof input !== "string" || input.length > 256_000,
      )
    ) {
      throw new Error(
        "Некорректный запуск. Допустим код до 1 000 000 символов, до 128 наборов ввода длиной до 256 000 символов.",
      );
    }
    const indexURL = new URL("py/", self.location).href;
    importScripts(indexURL + "pyodide.js");
    const py = await loadPyodide({ indexURL });
    if (code.includes("sqlite3")) await py.loadPackage("sqlite3");
    send({ ready: true });
    const results = [];
    for (const input of inputs) {
      py.globals.set("source_text", code);
      py.globals.set("input_text", input);
      py.globals.set("tracing", Boolean(trace));
      results.push(
        JSON.parse(
          py.runPython(`
import sys,io,contextlib,json,traceback,tempfile,os,reprlib,itertools,dis
def run():
    steps=[]
    frame_ids={}
    frame_args={}
    faults={}
    object_ids={}
    object_refs=[]
    class Console(io.StringIO):
        def write(self,s):
            if self.tell()+len(s)>64000: raise ValueError("Слишком большой вывод (лимит 64 000 символов)")
            return super().write(s)
    output=Console()
    preview=reprlib.Repr()
    preview.maxlevel=2
    preview.maxlist=preview.maxtuple=preview.maxdict=preview.maxset=4
    preview.maxstring=preview.maxother=64
    def shown(value,depth=0):
        if type(value) in (str,int,float,bool,bytes,type(None)):
            try: return preview.repr(value)[:90]
            except Exception: return '<значение не удалось показать>'
        if depth<1 and type(value) in (list,tuple):
            left,right=('[',']') if type(value) is list else ('(',')')
            return (left+', '.join(shown(item,depth+1) for item in value[:4])+(', …' if len(value)>4 else '')+right)[:90]
        if depth<1 and type(value) is dict:
            return ('{'+', '.join(shown(k,depth+1)+': '+shown(v,depth+1) for k,v in itertools.islice(value.items(),4))+(', …' if len(value)>4 else '')+'}')[:90]
        return '<'+type(value).__name__[:40]+'>'
    def identity(frame):
        if frame not in frame_ids: frame_ids[frame]=len(frame_ids)+1
        return frame_ids[frame]
    def arguments(frame):
        if frame not in frame_args:
            count=frame.f_code.co_argcount+frame.f_code.co_kwonlyargcount
            if frame.f_code.co_flags & 4: count+=1
            if frame.f_code.co_flags & 8: count+=1
            frame_args[frame]={name:shown(frame.f_locals[name]) for name in frame.f_code.co_varnames[:min(count,25)] if name in frame.f_locals}
        return frame_args[frame]
    def tick(frame,event,arg):
        if frame.f_code.co_filename!='main.py': return tick
        if event=='exception':
            faults[frame]=True
            return tick
        if event=='line': faults[frame]=False
        if event=='call' and frame.f_code.co_name=='<module>': return tick
        if event in ('call','line','return') and len(steps)<300:
            vals={}
            lists={}
            for k,v in itertools.islice(frame.f_locals.items(),25):
                if not k.startswith('_') and type(v) in (str,int,float,bool,list,dict,tuple,set,bytes,type(None)):
                    try: vals[k]=preview.repr(v)[:90]
                    except Exception: vals[k]='<значение не удалось показать>'
                    if type(v) is list:
                        if id(v) not in object_ids and len(object_refs)<256:
                            object_refs.append(v)
                            object_ids[id(v)]='L'+str(len(object_refs))
                        lists[k]=dict(objectId=object_ids.get(id(v)),length=len(v),items=[shown(item) for item in v[:16]])
            stack=[]
            cursor=frame
            while cursor and len(stack)<20:
                if cursor.f_code.co_filename=='main.py':
                    stack.append(dict(frameId=identity(cursor),name=cursor.f_code.co_name[:64],line=cursor.f_lineno,args=arguments(cursor)))
                cursor=cursor.f_back
            stack.reverse()
            meta=dict(frameId=identity(frame),scope=frame.f_code.co_name[:64],outputLength=output.tell(),lists=lists,stack=stack,args=arguments(frame))
            if event=='return':
                meta['returnValue']=shown(arg)
                meta['exception']=bool(faults.get(frame))
                try: meta['returnKind']='yield' if dis.opname[frame.f_code.co_code[frame.f_lasti]]=='YIELD_VALUE' else 'return'
                except Exception: meta['returnKind']='return'
            steps.append([frame.f_lineno,vals,output.getvalue()[-400:],event,meta])
        return tick
    old=sys.stdin
    old_trace=sys.gettrace()
    here=os.getcwd()
    error=''
    with tempfile.TemporaryDirectory() as d:
        try:
            os.chdir(d)
            sys.stdin=io.StringIO(input_text+'\\n')
            with contextlib.redirect_stdout(output),contextlib.redirect_stderr(output):
                if tracing: sys.settrace(tick)
                exec(compile(source_text,'main.py','exec'),{'__name__':'__main__'})
        except SystemExit as exc:
            if exc.code is not None and exc.code!=0: error='SystemExit: '+repr(exc.code)
        except BaseException:
            error=traceback.format_exc()[-3000:]
        finally:
            sys.settrace(old_trace)
            sys.stdin=old
            os.chdir(here)
    return json.dumps(dict(out=output.getvalue().rstrip(),rawOut=output.getvalue(),error=error,steps=steps))
run()
`),
        ),
      );
    }
    send({ results });
  } catch (e) {
    send({ failure: String(e) });
  }
};
