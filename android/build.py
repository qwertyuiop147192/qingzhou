"""Build the offline-first sync APK with official Android command-line build tools. Python >= 3.10."""
from pathlib import Path
from xml.etree import ElementTree as ET
from tempfile import TemporaryDirectory
import argparse, hashlib, os, re, secrets, shutil, subprocess, sys, zipfile, json

HERE=Path(__file__).resolve().parent
PROJECT=HERE.parent
ANDROID='{http://schemas.android.com/apk/res/android}'
WINDOWS=os.name=='nt'
EXE='.exe' if WINDOWS else ''
APP='cn.qingzhou.studyplanner'
def die(reason):
    raise SystemExit(reason)
def run(*args,env=None,quiet=False):
    result=subprocess.run([str(a) for a in args],cwd=PROJECT,check=True,env=env,
                          stdout=subprocess.PIPE if quiet else None)
    if quiet:return result.stdout.decode('utf8','replace')
def sha(data):return hashlib.sha256(data).hexdigest()

def bundle(html):
    # Only include the local build and the embedded icon. No cloud identity, cookies or saved progress.
    text=html.read_text(encoding='utf8')
    if '<meta name="qz" content="file">' not in text or 'qingzhou.android/1' not in text:
        die('Expected a current offline page. Run npm run build:ui in the project root.')
    csp="default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'"
    native='<meta name="qingzhou-app" content="android"><meta http-equiv="Content-Security-Policy" content="'+csp+'">'
    return text.replace('<meta charset="utf-8">','<meta charset="utf-8">'+native,1).encode('utf8')

def main():
    p=argparse.ArgumentParser(description='Build a signed offline-first APK. Signer passwords are read only from the environment.')
    p.add_argument('--demo',action='store_true',help='Temporary signer and a separate application ID for isolated testing.')
    p.add_argument('--out',type=Path,required=True,help='New APK file outside the project.')
    cfg=p.parse_args()
    sdkhome=os.getenv('ANDROID_HOME') or os.getenv('ANDROID_SDK_ROOT')
    if not sdkhome or not os.getenv('JAVA_HOME'):die('Set ANDROID_HOME and JAVA_HOME.')
    sdk=Path(sdkhome).resolve()
    java=Path(os.environ['JAVA_HOME']).resolve()/'bin'
    platform=sdk/'platforms/android-36/android.jar'
    tools=sdk/'build-tools/36.0.0'
    for path in (platform,java/('java'+EXE),java/('javac'+EXE),tools/('aapt2'+EXE),
                 tools/('zipalign'+EXE), tools/'lib/d8.jar',tools/'lib/apksigner.jar'):
        if not path.is_file():die('Missing dependency: '+str(path))
    out=cfg.out.resolve()
    if out.exists() or out.is_relative_to(PROJECT) or out.suffix.lower()!='.apk':
        die('Choose a new .apk file outside the source project.')
    out.parent.mkdir(exist_ok=True,parents=True)
    env=os.environ.copy()
    alias=env.get('QZ_KEY_ALIAS','qingzhou')
    origin=env.get('QZ_SYNC_ORIGIN','').rstrip('/')
    localtest=cfg.demo and bool(re.fullmatch(r'http://127\.0\.0\.1:[0-9]{4,5}',origin))
    if not localtest and not re.fullmatch(r'https://[a-z0-9-]+(?:\.[a-z0-9-]+)+',origin):
        die('Set QZ_SYNC_ORIGIN to your own HTTPS sync origin. --demo also allows http://127.0.0.1:PORT.')
    signed_id=APP
    if not cfg.demo:
        key=Path(env.get('QZ_KEYSTORE','')).resolve()
        if key.is_relative_to(PROJECT) or not key.is_file() or not env.get('QZ_STORE_PASSWORD'):
            die('Keep the signing key outside the source tree. Supply QZ_KEYSTORE and QZ_STORE_PASSWORD.')
    with TemporaryDirectory(prefix='qz-android-') as temp:
        temp=Path(temp)
        def mkdir(s):
            d=temp/s;d.mkdir();return d
        assets=mkdir('assets')
        page=bundle(PROJECT/'public/qingzhou.html')
        vendor=HERE/'vendor'
        jar=vendor/'jsoup-1.24.1.jar'
        if sha(jar.read_bytes())!='fabbb4aaf7fb5340aed0613826ecd110427999d765d8e0367cedde2950d7097c':
            die('Unverified jsoup dependency.')
        library=temp/'jsoup8.jar'
        with zipfile.ZipFile(jar) as src, zipfile.ZipFile(library,'w') as z:
            for n in src.namelist():
                if n.startswith('org/jsoup/') and n.endswith('.class'):z.writestr(n,src.read(n))
        for license_file in sorted(vendor.glob('*-LICENSE.txt')):shutil.copyfile(license_file,assets/license_file.name)
        (assets/'plan.html').write_bytes(page)
        shutil.copyfile(PROJECT/'LICENSES.txt',assets/'THIRD_PARTY_NOTICES.txt')
        shutil.copyfile(PROJECT/'LICENSE',assets/'PROJECT-LICENSE.txt')
        if cfg.demo:
            key=temp/'temporary.p12'
            env['QZ_STORE_PASSWORD']=secrets.token_hex(28)
            signed_id=APP+'.demo'
            run(java/('keytool'+EXE),'-genkeypair','-alias',alias,'-dname','CN=Local Demo',
                '-keyalg','RSA','-keysize','2048','-validity','30','-storetype','PKCS12',
                '-keystore',key,'-storepass:env','QZ_STORE_PASSWORD','-noprompt',env=env)
        config=temp/'CloudOrigin.java'
        config.write_text('package cn.qingzhou.studyplanner; final class CloudOrigin { static final String BASE='+json.dumps(origin)+'; static final boolean LOCAL_TEST='+str(localtest).lower()+'; }',encoding='utf8')
        manifest=HERE/'AndroidManifest.xml'
        if cfg.demo:
            # Keep test R resources in the same namespace the renamed test app looks up.
            # All component class names in the manifest are fully qualified.
            data=manifest.read_text(encoding='utf8').replace('package="'+APP+'"','package="'+signed_id+'"')
            manifest=temp/'AndroidManifest.xml'
            manifest.write_text(data,encoding='utf8')
        root=ET.parse(manifest).getroot()
        version=root.get(ANDROID+'versionName')
        number=root.get(ANDROID+'versionCode')
        aapt=tools/('aapt2'+EXE)
        run(aapt,'compile','--dir',HERE/'res','-o',temp/'res.zip')
        raw=temp/'raw.apk'
        run(aapt,'link','-I',platform,'--manifest',manifest,'--rename-manifest-package',signed_id,
            '-A',assets,'-o',raw,temp/'res.zip')
        classes=mkdir('classes')
        run(java/('javac'+EXE),'--release','8','-encoding','UTF-8','-g:none',
            '-classpath',os.pathsep.join([str(platform),str(library)]),'-d',classes,config,*sorted((HERE/'src').rglob('*.java')))
        archive=temp/'app.jar'
        with zipfile.ZipFile(archive,'w') as z:
            for c in sorted(classes.rglob('*.class')):z.write(c,c.relative_to(classes).as_posix())
        dex=mkdir('dex')
        run(java/('java'+EXE),'-Xmx384m','-cp',tools/'lib/d8.jar','com.android.tools.r8.D8',
            '--release','--min-api','26','--lib',platform,'--output',dex,archive,library)
        with zipfile.ZipFile(raw,'a') as z:
            z.write(dex/'classes.dex','classes.dex',compress_type=zipfile.ZIP_DEFLATED)
        aligned=temp/'aligned.apk'
        result=temp/'signed.apk'
        align=tools/('zipalign'+EXE)
        run(align,'-P','16','4',raw,aligned)
        signer=[java/('java'+EXE),'-jar',tools/'lib/apksigner.jar']
        run(*signer,'sign','--ks',key,'--ks-key-alias',alias,'--ks-pass','env:QZ_STORE_PASSWORD',
            '--v1-signing-enabled','true','--v2-signing-enabled','true',
            '--v3-signing-enabled','true','--v4-signing-enabled','false',
            '--out',result,aligned,env=env)
        run(align,'-c','-P','16','4',result)
        verified=run(*signer,'verify','--verbose','--print-certs',result,quiet=True)
        for ver in ('v2','v3'):
            if not re.search('using '+ver+r' scheme .*: true',verified):die('Signature verification failed: '+ver)
        cert=re.search(r'certificate SHA-256 digest: ([0-9a-fA-F]+)',verified)
        if not cert:die('Certificate digest missing.')
        expected=env.get('QZ_EXPECT_CERT','').lower()
        if not cfg.demo and expected and cert.group(1).lower()!=expected:die('Unexpected signing identity.')
        badging=run(aapt,'dump','badging',result,quiet=True)
        for field in ("package: name='"+signed_id+"'","versionName='"+version+"'", "versionCode='"+number+"'",
                      "minSdkVersion:'26'","targetSdkVersion:'36'","launchable-activity: name='"+APP+".MainActivity'"):
            if field not in badging:die('Missing: '+field)
        perms=set(re.findall("uses-permission: name='([^']+)'",badging))
        if perms!={'android.permission.INTERNET','android.permission.ACCESS_NETWORK_STATE','android.permission.RECEIVE_BOOT_COMPLETED','android.permission.POST_NOTIFICATIONS'} or 'application-debuggable' in badging:die('Unexpected permission list or debug access.')
        with zipfile.ZipFile(result) as z:
            if z.testzip() or z.read('assets/plan.html')!=page or 'classes.dex' not in z.namelist():
                die('APK payload failed validation.')
            if any(n.startswith('lib/') or n.endswith(('.p12','.jks','.keystore','.db','.sqlite')) for n in z.namelist()):
                die('Invalid release file.')
        with out.open('xb') as f:f.write(result.read_bytes())
        print('Signed:',signed_id,version,number,'min 26 / target 36, universal, network + reboot + optional notifications, non-debuggable')
        print('Certificate SHA256:',cert.group(1))
        print('APK SHA256:',sha(out.read_bytes()),out.stat().st_size,'bytes')

if __name__=='__main__':main()
