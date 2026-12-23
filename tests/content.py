"""Validate authored curriculum and built catalogue references."""
import json
from pathlib import Path
from collections import Counter
groups = {}
titles, questions, tasks = [], [], []
for group in "abns":
    ms = json.loads(Path(f"content/{group}.json").read_text())
    groups[group] = ms
    for i, (module, items) in enumerate(ms):
        assert module.strip() and items, (group,i)
        for j, lesson in enumerate(items):
            loc = f"{group}{i}-{j}"
            assert len(lesson) == 11, (loc, "Missing beginner metadata")
            title, plain, theory, example, steps, mistake, q, a, quiz, practice = lesson[:10]
            if len(lesson) == 11:
                meta=lesson[10]
                assert isinstance(meta,dict),loc
                for field in ("goal","why","analogy","example2","example2Explanation","summary","retry"):
                    assert isinstance(meta.get(field),str) and meta[field].strip(),(loc,field)
                assert meta.get("faq"), (loc,"No FAQ")
                assert meta.get("lines"),(loc,"No line breakdown")
                if "lines" in meta:
                    assert len(meta["lines"])==len(example.split("\n")) and all(isinstance(line,str) and line.strip() for line in meta["lines"]),loc
                if "faq" in meta:
                    assert all(isinstance(pair,list) and len(pair)==2 and all(isinstance(v,str) and v.strip() for v in pair) for pair in meta["faq"]),loc
                if group in "ab" and meta.get("example2"):
                    compile(meta["example2"],loc,"exec")
            assert all(isinstance(s,str) and s.strip() for s in lesson[:8]),loc
            assert len(quiz) >= 3 and len(practice) >= 2,loc
            titles.append(title)
            for question in quiz:
                assert len(question)==5 and all(isinstance(s,str) and s.strip() for s in question),loc
                assert len(set(question[1:4]))==3, (loc,question)
                questions.append(question[0])
            for task in practice:
                desc,solution,inputs,hints = task
                assert isinstance(desc,str) and desc.strip() and isinstance(solution,str) and solution.strip(),loc
                assert isinstance(inputs,list) and all(isinstance(v,str) for v in inputs),loc
                assert len(hints)>=4 and all(isinstance(h,str) and h.strip() for h in hints),loc
                if group in "ab":
                    assert inputs,loc
                    compile(solution,loc,"exec")
                tasks.append(desc)
            if group in "ab": compile(example,loc,"exec")
assert len(titles)>=200 and len(tasks)>=400 and len(questions)>=500
print(f"{len(titles)} lessons, {len(tasks)} tasks, {len(questions)} questions; {sum(len(x) for x in groups.values())} modules.")
print("Repeated titles/prompts (informational):", *(sum(n-1 for n in Counter(group).values() if n>1) for group in (titles,tasks,questions)))
index=json.loads(Path("src/catalog.json").read_text())
assert sum(len(m['items']) for m in index)==len(titles)
for m in index:
    g=m['id'][0]; i=int(m['id'][1:])
    for j,item in enumerate(m['items']):
        assert item["id"]==f"{m['id']}-{j}"
        authored=groups[g][i][1][j]
        payload=json.loads(Path(f"dist/data/{item['id']}.json").read_text())
        assert item["title"]==authored[0] and item["count"]==len(authored[9])
        assert payload[:9]==authored[:9]
        if len(authored)>10: assert all(payload[10][key]==value for key,value in authored[10].items()),item["id"]
        assert [x[:4] for x in payload[9]]==authored[9]
        if g in "ab":
            assert all(len(t[2])==len(t[4]) for t in payload[9])
print("Authored content, catalogue and every built lesson agree.")
