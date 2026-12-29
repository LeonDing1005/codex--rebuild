#!/usr/bin/env python3
import pathlib,json,zipfile,tarfile,io,hashlib,importlib.machinery
ROOT=pathlib.Path(__file__).resolve().parents[1]
pkg=importlib.machinery.SourceFileLoader('pkg',str(ROOT/'scripts/fixed-package.py')).load_module()
def sha(data):return hashlib.sha256(data).hexdigest()
expected=ROOT/'out/fixed'
with zipfile.ZipFile(ROOT/'cache/upstream-win-x64-26.1218.6710.0.msix') as source,zipfile.ZipFile(expected/'Codex-fixed-26.1218.51550-windows-x64.zip') as fixed:
 count=0;report=json.loads((expected/'windows-patches.json').read_text())
 web=json.loads((expected/'windows-webview-patches.json').read_text())
 for name in source.namelist():
  if not name.startswith('app/') or name.endswith('/'):continue
  target=name[4:];before=source.read(name);after=fixed.read(target)
  if target=='resources/app.asar':assert sha(after)==pkg.digest(expected/'windows-app.asar')
  elif target=='resources/webview.asar':assert sha(after)==pkg.digest(expected/'windows-webview.asar')
  elif target=='ChatGPT.exe':assert after==before.replace(report['oldHeaderHash'].encode(),report['newHeaderHash'].encode()).replace(web['oldHeaderHash'].encode(),web['newHeaderHash'].encode())
  else:assert before==after,target
  count+=1
 print('Windows archive: verified',count,'upstream files; only ASAR and runtime hash changed')
for name,data in pkg.ar_members(expected/'Codex-fixed-26.1218.51550-linux-x64.deb'):
 if name=='control.tar.gz':
  with tarfile.open(fileobj=io.BytesIO(data)) as t:
   control=t.extractfile('./control').read();script=t.extractfile('./postinst').read()
   assert b'Package: chatgpt-fixed\n' in control
   assert b'Conflicts: chatgpt\n' in control
   assert b'install_sources' not in script and b'write_sources' not in script and b'aa-enabled' in script
 if name=='data.tar.gz':
  with tarfile.open(fileobj=io.BytesIO(data)) as t:
   assert sha(t.extractfile('./usr/lib/chatgpt/resources/app.asar').read())==pkg.digest(expected/'linux-app.asar')
   assert sha(t.extractfile('./usr/lib/chatgpt/resources/webview.asar').read())==pkg.digest(expected/'linux-webview.asar')
   assert t.getmember('./usr/lib/chatgpt/ChatGPT').mode&0o111
   assert t.getmember('./usr/bin/chatgpt').linkname=='../lib/chatgpt/codex-launcher'
   assert sha(t.extractfile('./usr/lib/chatgpt/ChatGPT').read())==pkg.digest(ROOT/'cache/linux-extract/data/usr/lib/chatgpt/ChatGPT')
print('Linux package: verified control, updater repository removal, ASAR, original executable and launcher link')
