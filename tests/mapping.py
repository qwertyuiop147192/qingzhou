import sys,os,hashlib,tempfile,subprocess
from pathlib import Path
jar=Path(sys.argv[1]).resolve()
assert hashlib.sha256(jar.read_bytes()).hexdigest()=='3ea61b2a06e31edf1c91134fe9106b0ebb16628be169f3db75bc7a2b06b45796'
src=Path('android/src/cn/qingzhou/studyplanner')
jdk=Path(os.environ['JAVA_HOME'])/'bin'
with tempfile.TemporaryDirectory() as tmp:
 p=Path(tmp)/'Stubs.java'
 p.write_text('package cn.qingzhou.studyplanner; class CloudOrigin{static final String BASE="https://sync.example.invalid";} class Notebook{void snapshot(boolean local,String text){}}')
 subprocess.run([jdk/'javac','-encoding','UTF-8','-cp',jar,'-d',tmp,p,src/'Ledger.java','tests/MappingCheck.java'],check=True)
 subprocess.run([jdk/'java','-ea','-cp',tmp+os.pathsep+str(jar),'cn.qingzhou.studyplanner.MappingCheck'],check=True)
