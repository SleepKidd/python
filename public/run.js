self.onmessage = async ({ data: { code, inputs, trace } }) => {
  try {
    const indexURL = new URL("py/", self.location).href;
    importScripts(indexURL + "pyodide.js");
    const py = await loadPyodide({ indexURL });
    if (code.includes("sqlite3")) await py.loadPackage("sqlite3");
    postMessage({ ready: true });
    const results = [];
    for (const input of inputs) {
      py.globals.set("source_text", code);
      py.globals.set("input_text", input);
      py.globals.set("tracing", trace);
      results.push(
        JSON.parse(
          py.runPython(`
import sys,io,contextlib,json,traceback,tempfile,os
def run():
    steps=[]
    class Console(io.StringIO):
        def write(self,s):
            if self.tell()+len(s)>64000: raise ValueError("Слишком большой вывод")
            return super().write(s)
    output=Console()
    def tick(frame,event,arg):
        if frame.f_code.co_filename=='main.py' and event in ('line','return') and len(steps)<300:
            vals={k:repr(v)[:90] for k,v in list(frame.f_locals.items())[:25] if not k.startswith('_') and type(v) in (str,int,float,bool,list,dict,tuple,set,bytes,type(None))}
            steps.append([frame.f_lineno,vals,output.getvalue()[-400:],event])
        return tick
    old=sys.stdin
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
            if exc.code: error=str(exc)
        except BaseException:
            error=traceback.format_exc()[-3000:]
        finally:
            sys.settrace(None)
            sys.stdin=old
            os.chdir(here)
    return json.dumps(dict(out=output.getvalue().rstrip(),error=error,steps=steps))
run()
`),
        ),
      );
    }
    postMessage({ results });
  } catch (e) {
    postMessage({ failure: String(e) });
  }
};
