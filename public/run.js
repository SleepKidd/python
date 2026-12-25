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
import sys,io,contextlib,json,traceback,tempfile,os,reprlib,itertools
def run():
    steps=[]
    frame_ids={}
    class Console(io.StringIO):
        def write(self,s):
            if self.tell()+len(s)>64000: raise ValueError("Слишком большой вывод (лимит 64 000 символов)")
            return super().write(s)
    output=Console()
    preview=reprlib.Repr()
    preview.maxlevel=2
    preview.maxlist=preview.maxtuple=preview.maxdict=preview.maxset=4
    preview.maxstring=preview.maxother=64
    def tick(frame,event,arg):
        if frame.f_code.co_filename=='main.py' and event in ('line','return') and len(steps)<300:
            vals={}
            # Bound work as well as result size. Tracing must not fail the
            # learner's program merely because a value cannot be displayed.
            for k,v in itertools.islice(frame.f_locals.items(),25):
                if not k.startswith('_') and type(v) in (str,int,float,bool,list,dict,tuple,set,bytes,type(None)):
                    try:
                        vals[k]=preview.repr(v)[:90]
                    except Exception:
                        vals[k]='<значение не удалось показать>'
            if frame not in frame_ids: frame_ids[frame]=len(frame_ids)+1
            steps.append([frame.f_lineno,vals,output.getvalue()[-400:],event,dict(frameId=frame_ids[frame],scope=frame.f_code.co_name[:128])])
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
