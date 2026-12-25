"""Full mobile audit. Reads real worker results and compares them with rendered state.
Run with BROWSER_ENGINE=chromium/webkit, CHROME and optional AUDIT_REPORT/BASE_URL.
This never substitutes results or writes progress into accounts.
"""
import ast,functools,http.server,json,os,re,subprocess,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path): return super().translate_path(path.removeprefix('/python'))
    def log_message(self,*_): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=os.getenv('DIST_DIR','dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=os.getenv('BASE_URL',f'http://127.0.0.1:{server.server_port}/python/')
engine=os.getenv('BROWSER_ENGINE','chromium')
report=Path(os.getenv('AUDIT_REPORT',f'../../work/mobile-audit-{engine}.json'))
report.parent.mkdir(parents=True,exist_ok=True)
lessons=[l for m in json.loads(Path('src/catalog.json').read_text(encoding='utf8')) for l in m['items']]
if os.getenv('AUDIT_IDS'): lessons=[l for l in lessons if l['id'] in os.environ['AUDIT_IDS'].split(',')]
manifest_script="""
import {networkDemos,defaultParameters} from './src/networkDemos.js';
const out={};for(const [id,m] of Object.entries(networkDemos)){
 const defaults=defaultParameters(m),result=m.build(defaults);let changed=null;
 for(let i=0;i<m.params.length && !changed;i++)for(const opt of m.params[i].options){
  if(String(opt.value)===String(defaults[m.params[i].id]))continue;
  const next=m.build({...defaults,[m.params[i].id]:opt.value});
  if(JSON.stringify(next)!==JSON.stringify(result)){changed={index:i,value:String(opt.value),result:next};break;}
 }out[id]={result,changed,nodes:m.nodes};}console.log(JSON.stringify(out));
"""
models=json.loads(subprocess.run(['node','--input-type=module'],input=manifest_script,text=True,encoding='utf8',capture_output=True,check=True).stdout)
state={'engine':engine,'viewport':[390,844],'tested':[],'failures':[],'runtime_runs':0,'rendered_frames':0,'started_at':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())}
def write(): report.write_text(json.dumps(state,ensure_ascii=False,indent=2),encoding='utf8')

def variant(value):
    try:
        obj=ast.literal_eval(value)
        if isinstance(obj,bool): return repr(not obj)
        if isinstance(obj,(int,float)): return repr(obj+1 if abs(obj)<10 else obj-1)
        if isinstance(obj,str): return repr(obj+'X')
        if isinstance(obj,list): return repr(obj+[1])
        if isinstance(obj,tuple):
            vals=list(obj)
            pos=1 if len(vals)>1 and all(isinstance(v,int) for v in vals) else 0
            vals[pos]=vals[pos]+1 if isinstance(vals[pos],(int,float)) else str(vals[pos])+'X'
            return ', '.join(repr(v) for v in vals)
        if obj is None:return '0'
    except (ValueError,SyntaxError):
        if re.fullmatch(r'[\d\s.+*/()%\-]+',value):return '('+value+')+1'
    return None

with sync_playwright() as pw:
    browser=getattr(pw,engine).launch(**({'executable_path':os.getenv('CHROME')} if engine=='chromium' else {}))
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='reduce')
    page.set_default_timeout(12000)
    page.add_init_script("""(()=>{const Native=window.Worker;window.__auditResults=[];window.__auditStarts=[];let id=0;
      window.Worker=class extends Native {constructor(...args){super(...args);this.auditId=++id;
      this.addEventListener('message',e=>{if(e.data?.results)window.__auditResults.push({id:this.auditId,...e.data});});}
      postMessage(data,...rest){if(typeof data?.code==='string')window.__auditStarts.push({id:this.auditId,code:data.code,input:data.inputs});return super.postMessage(data,...rest);}};})();""")
    page_errors=[]
    page.on('pageerror',lambda error:page_errors.append(str(error)))
    def overflow(): assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),'horizontal overflow'
    def reachable(control):
        control.scroll_into_view_if_needed()
        # A tap checks hit testing against the fixed site header and mobile dock.
        control.tap()
    def wait_result(before):
        page.wait_for_function('n=>window.__auditResults.length>n',arg=before,timeout=65000)
        state['runtime_runs']+=1
        return page.evaluate('window.__auditResults.at(-1).results[0]')
    def check_frame(scene,frame,index,total):
        expect(scene.locator('.runtime-caption')).to_contain_text(f'Событие {index+1} / {total}')
        expect(scene.locator('.runtime-output pre')).to_have_text(frame[2] or 'Пока нет вывода')
        actual={e.get_attribute('data-variable'):e.get_attribute('data-value') for e in scene.locator('[data-variable]').all()}
        assert actual==frame[1],('stale variables',actual,frame[1])
        if len(frame)>4 and frame[4].get('stack') and len(frame[4]['stack'])>1:
            assert scene.locator('.stack-frame').count()==len(frame[4]['stack']),'stale stack'
            for entry,rendered in zip(frame[4]['stack'],scene.locator('.stack-frame').all()):
                assert rendered.get_attribute('data-frame-id')==str(entry['frameId'])
                assert rendered.get_attribute('data-function')==entry['name']
                expect(rendered.locator('.stack-arguments code')).to_have_text([k+' = '+v for k,v in entry['args'].items()])
        lists=frame[4].get('lists',{}) if len(frame)>4 else {}
        objects={item['objectId']:item for item in lists.values()}
        assert scene.locator('.list-object').count()==len(objects),'stale list objects'
        for object_id,item in objects.items():
            rendered=scene.locator('[data-list-id="'+object_id+'"]')
            assert rendered.locator('[data-item]').evaluate_all('(cells)=>cells.map(c=>c.dataset.item)')==item['items'],'stale list elements'
        state['rendered_frames']+=1
    def inspect_run(lab,result,strict=True):
        if strict: assert not result['error'],result['error']
        if not result['steps']:
            expect(lab.locator('.inline-status')).not_to_contain_text('Загрузка Python')
            return
        scene=lab.locator('.runtime-scene');expect(scene).to_be_visible()
        reachable(lab.get_by_role('button',name='Сначала живой пример',exact=True))
        frames=result['steps'];index=0
        check_frame(scene,frames[0],0,len(frames))
        while index<len(frames)-1:
            # Walk the actual on-screen tape (up to five events per gesture).
            target=min(index+5,len(frames)-1)
            reachable(scene.locator('.runtime-tape button').last)
            check_frame(scene,frames[target],target,len(frames))
            index=target
        if len(frames)>1:
            reachable(lab.get_by_role('button',name='Предыдущий шаг живого примера',exact=True))
            check_frame(scene,frames[-2],len(frames)-2,len(frames))
            reachable(lab.get_by_role('button',name='Следующий шаг живого примера',exact=True))
            check_frame(scene,frames[-1],len(frames)-1,len(frames))
        overflow()
    def network_frame(demo,step,nodes):
        expect(demo.locator('.net-step h4')).to_have_text(step['title'])
        expect(demo.locator('.net-step > p')).to_have_text(step['explain'])
        active={step.get('from'),step.get('to'),*step.get('active',[])}
        expected=[node['label'] for node in nodes if node['id'] in active]
        expect(demo.locator('.net-node-active b')).to_have_text(expected)
        exchange=bool(step.get('from') and step.get('to') and step['from']!=step['to'])
        expect(demo.locator('.net-packet')).to_have_count(1 if exchange else 0)
        if exchange:expect(demo.locator('.packet-label')).to_have_text(step.get('packet') or 'Данные')
        rows=[row for key in ['details','state'] for row in step.get(key,[]) or []]
        expect(demo.locator('.net-data dt')).to_have_text([row[0] for row in rows])
        expect(demo.locator('.net-data dd')).to_have_text([str(row[1]) for row in rows])
    def check_network(demo,result,nodes):
        expect(demo.locator('.net-step h4')).to_have_text(result['steps'][0]['title'])
        network_frame(demo,result['steps'][0],nodes)
        for step in result['steps'][1:]:
            reachable(demo.get_by_role('button',name='Следующий шаг',exact=True))
            network_frame(demo,step,nodes)
        if len(result['steps'])>1:
            reachable(demo.get_by_role('button',name='Назад',exact=True))
            expect(demo.locator('.net-step h4')).to_have_text(result['steps'][-2]['title'])
        reachable(demo.get_by_role('button',name='Сначала',exact=True))
        expect(demo.locator('.net-step h4')).to_have_text(result['steps'][0]['title'])
    for number,lesson in enumerate(lessons):
        try:
            page_errors.clear()
            page.goto(base+'#/lesson/'+lesson['id'])
            data=json.loads(Path('public/data/'+lesson['id']+'.json').read_text(encoding='utf8'))
            # Hash navigation is asynchronous. Do not tap the outgoing lesson
            # while its replacement is still fetching its content.
            expect(page.locator('h1')).to_have_text(data[0])
            diagram=page.get_by_role('region',name='Наглядная схема темы');expect(diagram).to_be_visible()
            nodes=diagram.locator('.authored-node')
            reachable(nodes.last)
            expect(diagram.locator('.concept-detail')).to_contain_text(data[10]['lines'][-1])
            reachable(nodes.first)
            expect(diagram.locator('.concept-detail')).to_contain_text(data[10]['lines'][0])
            reachable(diagram.get_by_role('button',name='Другой пример',exact=True))
            reachable(nodes.last)
            expect(diagram.locator('.selected-example-line')).to_have_text(data[10]['example2'].split('\n')[-1] or 'Пустая строка')
            reachable(diagram.get_by_role('button',name='Основной пример',exact=True))
            overflow()
            changed=False
            if lesson['c']=='p':
                lab=page.get_by_role('region',name='Живой Python в уроке')
                before=page.evaluate('window.__auditResults.length')
                reachable(lab.get_by_role('button',name='Запустить анимацию',exact=True))
                inspect_run(lab,wait_result(before))
                # Exercise a supported initial value or stdin, including automatic recalculation.
                inputs=lab.locator('.inline-parameters input')
                if inputs.count():
                    replacement=variant(inputs.first.input_value())
                    if replacement is not None:
                        before=page.evaluate('window.__auditResults.length');inputs.first.fill(replacement)
                        inspect_run(lab,wait_result(before),strict=False);changed=True
                elif lab.get_by_label('Данные ввода живого примера').count():
                    field=lab.get_by_label('Данные ввода живого примера');parts=field.input_value().split('\n')
                    parts[0]=variant(parts[0]) or parts[0]+'X'
                    before=page.evaluate('window.__auditResults.length');field.fill('\n'.join(parts))
                    inspect_run(lab,wait_result(before),strict=False);changed=True
                before=page.evaluate('window.__auditResults.length')
                reachable(lab.get_by_role('button',name='Второй пример',exact=True))
                # Identical authored examples do not require a needless automatic run.
                if data[3]==data[10]['example2'] and not changed and data[10].get('exampleInput','')==data[10].get('example2Input',''):
                    reachable(lab.get_by_role('button',name='Запустить заново',exact=True))
                inspect_run(lab,wait_result(before))
            elif lesson['c']=='n':
                demo=page.locator('.network-demo');expect(demo).to_be_visible()
                model=models[lesson['id']];check_network(demo,model['result'],model['nodes'])
                if model['changed']:
                    change=model['changed'];demo.locator('.net-param-grid select').nth(change['index']).select_option(change['value'])
                    check_network(demo,change['result'],model['nodes']);changed=True
            assert not page_errors,page_errors
            state['tested'].append({'id':lesson['id'],'course':lesson['c'],'changed_input':changed})
        except Exception as error:
            state['failures'].append({'id':lesson['id'],'message':str(error)[:2500]})
            try: page.screenshot(path=str(report.with_name(engine+'-'+lesson['id']+'-failure.png')))
            except Exception: pass
            print('FAIL',engine,lesson['id'],str(error)[:160],flush=True)
        write()
        if (number+1)%10==0:print(engine,number+1,'/',len(lessons),'lessons;',len(state['failures']),'failures;',state['runtime_runs'],'real launches',flush=True)
    browser.close()
server.shutdown()
state['finished_at']=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime());write()
print(engine,'FINISHED',len(state['tested']),'passed;',len(state['failures']),'failed',flush=True)
assert not state['failures'],state['failures']
