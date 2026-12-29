#!/usr/bin/env python3
"""Package cached upstream builds without touching host applications."""
import pathlib,json,zipfile,hashlib,sys,tarfile,struct,io,os
ROOT=pathlib.Path(__file__).resolve().parents[1]
def digest(p):
 h=hashlib.sha256()
 with open(p,'rb') as f:
  for chunk in iter(lambda:f.read(8*1024*1024),b''):h.update(chunk)
 return h.hexdigest()
def windows():
 report=json.loads((ROOT/'out/fixed/windows-patches.json').read_text());old=report['oldHeaderHash'].encode();new=report['newHeaderHash'].encode()
 source=ROOT/'cache/upstream-win-x64-26.1218.6710.0.msix';dest=ROOT/'out/fixed/Codex-fixed-26.1218.51550-windows-x64.zip'
 web=json.loads((ROOT/'out/fixed/windows-webview-patches.json').read_text())
 replaced=[]
 with zipfile.ZipFile(source) as z,zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED,compresslevel=4) as out:
  for info in z.infolist():
   if not info.filename.startswith('app/') or info.is_dir():continue
   name=info.filename[4:];data=z.read(info)
   if name=='resources/app.asar':data=(ROOT/'out/fixed/windows-app.asar').read_bytes()
   if name=='resources/webview.asar':data=(ROOT/'out/fixed/windows-webview.asar').read_bytes()
   if '/' not in name and name.endswith(('.exe','.dll')) and old in data:
    replaced.append({'file':name,'count':data.count(old)});data=data.replace(old,new)
   if name=='ChatGPT.exe':
    previous=web['oldHeaderHash'].encode()
    if data.count(previous)!=1:raise RuntimeError('Unexpected webview hash count')
    data=data.replace(previous,web['newHeaderHash'].encode())
    replaced.append({'file':name,'archive':'webview.asar','count':1})
   out.writestr(name,data)
  out.writestr('启动说明.txt','解压完整目录后运行 Codex.exe。默认简体中文；设置中可切换语言。Fast 仍取决于模型和服务端支持。本包关闭客户端更新，不通过微软商店安装。\n'.encode())
 if not any('archive' not in item for item in replaced):raise RuntimeError('ASAR hash not found in runtime')
 print(json.dumps({'artifact':str(dest),'sha256':digest(dest),'integrity':replaced},ensure_ascii=False))
def ar_members(path):
 with open(path,'rb') as f:
  assert f.read(8)==b'!<arch>\n'
  while header:=f.read(60):
   name=header[:16].decode().strip().rstrip('/');size=int(header[48:58]);data=f.read(size)
   if size%2:f.read(1)
   yield name,data
def linux():
 import shutil,gzip,time
 report=json.loads((ROOT/'out/fixed/linux-patches.json').read_text());root=ROOT/'cache/linux-extract';data=root/'data';control=root/'fixed-control';control.mkdir(exist_ok=True)
 shutil.copyfile(ROOT/'out/fixed/linux-app.asar',data/'usr/lib/chatgpt/resources/app.asar')
 shutil.copyfile(ROOT/'out/fixed/linux-webview.asar',data/'usr/lib/chatgpt/resources/webview.asar')
 exe=data/'usr/lib/chatgpt/ChatGPT';b=exe.read_bytes();old=report['oldHeaderHash'].encode();new=report['newHeaderHash'].encode();count=b.count(old)
 if count:exe.write_bytes(b.replace(old,new))
 content=(root/'control/control').read_text().replace('Package: chatgpt\n','Package: chatgpt-fixed\n').replace('Version: 26.1218.51550\n','Version: 26.1218.51550-fixed1\n').replace('Maintainer: OpenAI <support@openai.com>','Maintainer: Local fixed build <local@localhost>')
 content+='Conflicts: chatgpt\nReplaces: chatgpt\n'
 (control/'control').write_text(content)
 shutil.copyfile(root/'control/conffiles',control/'conffiles')
 script=(root/'control/postinst').read_text();script='#!/bin/sh\nset -e\n'+script[script.index('update-desktop-database'):]
 (control/'postinst').write_text(script);os.chmod(control/'postinst',0o755)
 shutil.copy2(root/'control/prerm',control/'prerm')
 (control/'postrm').write_text('#!/bin/sh\nupdate-desktop-database >/dev/null 2>&1 || true\n');os.chmod(control/'postrm',0o755)
 def tar_tree(source,dest):
  with tarfile.open(dest,'w:gz',compresslevel=4,format=tarfile.GNU_FORMAT) as t:
   def normalize(info):
    info.uid=info.gid=0;info.uname=info.gname='root';info.pax_headers={};return info
   t.add(source,arcname='.',filter=normalize)
 control_tar=ROOT/'out/fixed/control.tar.gz';data_tar=ROOT/'out/fixed/data.tar.gz'
 tar_tree(control,control_tar);tar_tree(data,data_tar)
 dest=ROOT/'out/fixed/Codex-fixed-26.1218.51550-linux-x64.deb'
 with open(dest,'wb') as f:
  f.write(b'!<arch>\n')
  for name,path in [('debian-binary',None),('control.tar.gz',control_tar),('data.tar.gz',data_tar)]:
   size=path.stat().st_size if path else 4
   header=f'{name+"/":<16}{0:<12}{0:<6}{0:<6}{"100644":<8}{size:<10}`\n'.encode();assert len(header)==60;f.write(header)
   if path:
    with open(path,'rb') as source:shutil.copyfileobj(source,f)
   else:f.write(b'2.0\n')
   if size%2:f.write(b'\n')
 print(json.dumps({'artifact':str(dest),'sha256':digest(dest),'integrity':[{'file':'ChatGPT','count':count}]}))
if __name__=='__main__':
 if sys.argv[1]=='windows':windows()
 elif sys.argv[1]=='linux':linux()
 elif sys.argv[1]=='extract-windows':
  with zipfile.ZipFile(ROOT/'cache/upstream-win-x64-26.1218.6710.0.msix') as z:
   z.extract('app/resources/app.asar',ROOT/'cache/win-extract')
   z.extract('app/resources/webview.asar',ROOT/'cache/win-extract')
 elif sys.argv[1]=='extract-linux':
  root=ROOT/'cache/linux-extract';root.mkdir(exist_ok=True)
  for name,data in ar_members(ROOT/'cache/upstream-linux-26.1218.51550-x64.deb'):
   if name.startswith('control.tar') or name.startswith('data.tar'):
    target=root/('control' if name.startswith('control') else 'data');target.mkdir(exist_ok=True)
    with tarfile.open(fileobj=io.BytesIO(data)) as t:
     for member in t.getmembers():
      dest=(target/member.name).resolve()
      if target.resolve() not in [dest,*dest.parents]:raise ValueError('Unsafe tar path')
      if member.issym() or member.islnk():
       link=(dest.parent/member.linkname).resolve() if member.issym() else (target/member.linkname).resolve()
       if target.resolve() not in [link,*link.parents]:raise ValueError('Unsafe tar link')
     t.extractall(target)
  print((root/'control/control').read_text());print(*root.rglob('app.asar'),sep='\n')
