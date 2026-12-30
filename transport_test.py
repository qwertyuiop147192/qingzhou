import os,tempfile,subprocess,hashlib,sys,json,threading,time
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
jar=Path(sys.argv[1]).resolve()
assert hashlib.sha256(jar.read_bytes()).hexdigest()=='3ea61b2a06e31edf1c91134fe9106b0ebb16628be169f3db75bc7a2b06b45796'
calls=[]
class Mock(BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  calls.append(self.path)
  result={'data':[{'id':'deepseek-flash'}]}
  code=200
  if self.command=='POST':
   body=json.loads(self.rfile.read(int(self.headers['content-length'])))
   assert set(body)=={'model','messages','stream'} and body['stream']==False
   assert [m['role'] for m in body['messages']]==['system','user']
   if 'fail' in self.path:
    result={'error':{'message':'model not found PRIVATE_TEST'}};code=400
   elif 'slow' in self.path:time.sleep(1);return
   else:result={'choices':[{'message':{'content':'hello'}}]}
  self.send_response(code);self.end_headers();self.wfile.write(json.dumps(result).encode())
 do_POST=do_GET
server=ThreadingHTTPServer(('127.0.0.1',0),Mock)
threading.Thread(target=server.serve_forever,daemon=True).start()
with tempfile.TemporaryDirectory() as tmp:
 src=Path('android/src/cn/qingzhou/studyplanner')
 code=(src/'ModelClient.java').read_text('utf8')
 java="""package cn.qingzhou.studyplanner;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import org.json.*;
class Probe {
 public static void main(String[] args)throws Exception{
 String base=args[0];
 assert ModelEndpoint.normalize("https://api.deepseek.com/chat/completions/").equals("https://api.deepseek.com");
 assert exchange(base+"/models","",null).contains("deepseek-flash");
 assert run(base).equals("hello");
 try{run(base+"/fail");throw new AssertionError();}catch(Rejected e){assert e.getMessage().contains("ID")&&!e.getMessage().contains("PRIVATE_TEST");}
 try{run(base+"/slow");throw new AssertionError();}catch(SocketTimeoutException ok){}
 for(int code:new int[]{401,402,429})assert !ModelEndpoint.reason(code,"PRIVATE_TEST").contains("PRIVATE_TEST");
 }
 """+code[code.index('static final class Rejected'):code.index('static String request')]+"""
 static String run(String url)throws Exception{
 String name="deepseek-flash",authorization="";
 JSONObject msg=new JSONObject().put("input","hi").put("system","test");
 """+code[code.index('String system=msg.getString'):]
 probe=Path(tmp)/'Probe.java'
 probe.write_text(java.replace('setReadTimeout(45000)','setReadTimeout(400)'),'utf8')
 for cmd in [['javac','-encoding','UTF-8','-cp',str(jar),'-d',tmp,str(src/'ModelEndpoint.java'),str(probe)],['java','-ea','-cp',tmp+os.pathsep+str(jar),'cn.qingzhou.studyplanner.Probe','http://127.0.0.1:'+str(server.server_port)]]:
  cmd[0]=str(Path(os.environ['JAVA_HOME'])/'bin'/cmd[0])
  subprocess.run(cmd,check=True)
 assert calls==['/models','/chat/completions','/fail/chat/completions','/slow/chat/completions']
 print('PASS Java transport')
server.shutdown()
