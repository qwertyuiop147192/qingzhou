package cn.qingzhou.studyplanner;

import java.io.*;
import java.net.*;
import java.time.*;
import java.util.*;
import java.util.regex.Pattern;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Element;

/** Public catalogues only. Treat remote HTML as data, never evaluate it or forward it to a model. */
final class Admissions {
    static final String CPU="https://yjszs.cpu.edu.cn/10893/list.htm";
    static final String CPUNEWS="https://yjszs.cpu.edu.cn/10872/list.htm";
    static final String NJ="https://gra.njucm.edu.cn/2902/list.htm";
    static final String SH="https://yjsy.shutcm.edu.cn/1142/list.htm";
    static final String YZ="https://yz.chsi.com.cn/kyzx/kydt/";
    static List<String> forTrack(String track){
        switch(track){
            case "cpu":return Arrays.asList(CPU,CPUNEWS,YZ);
            case "nj":return Arrays.asList(NJ,YZ);
            case "sh":return Arrays.asList(SH,YZ);
            default:throw new IllegalArgumentException();
        }
    }
    static String label(String url){
        switch(url){
            case CPU:return "中国药大 · 招生简章";
            case CPUNEWS:return "中国药大 · 硕士通知";
            case NJ:return "南京中医药大学";
            case SH:return "上海中医药大学";
            case YZ:return "中国研招网";
            default:throw new IllegalArgumentException();
        }
    }
    static final class Article{
        final String title,date,url,source;
        Article(String title,String date,String url,String source){this.title=title;this.date=date;this.url=url;this.source=source;}
    }
    private static final Pattern TOPIC=Pattern.compile("硕士|考研|研考|初试|统考|考试大纲|招生简章|自命题|报名|复试|研究生招生|报考点|准考证");
    private static final Pattern EXCLUDE=Pattern.compile("博士|推免|夏令营|拟录取名单|公示名单|港澳台|留学生|优秀大学生|招标|招聘|非全日制专项");
    private static final Pattern NATIONAL=Pattern.compile("教育部|研招网|教育考试院发布|招生工作管理规定|国家线|考试大纲|网上报名|准考证下载|成绩查询|报名时间|调剂系统|中药");
    static List<Article> parse(String html,String source,String track,LocalDate now)throws IOException{
        if(!forTrack(track).contains(source)||html.length()>1000000)throw new IOException();
        URI origin=URI.create(source);
        boolean national=YZ.equals(source);
        List<Article> found=new ArrayList<>();Set<String> urls=new HashSet<>();
        int rows=0;
        for(Element row:Jsoup.parse(html,source).select("li.news, .news-list li, .list_list li, .wp_article_list li")){
            if(++rows>140)break;
            Element a=row.selectFirst("a[href]");
            Element time=row.selectFirst(".news_meta, .time, .date, .Article_PublishDate, time");
            if(a==null||time==null)continue;
            String title=(a.hasAttr("title")?a.attr("title"):a.text()).trim().replaceAll("\\s+"," ");
            String date=time.text().trim();
            if(!date.matches("20\\d\\d-\\d\\d-\\d\\d")||title.length()<7||title.length()>170||!TOPIC.matcher(title).find()||EXCLUDE.matcher(title).find())continue;
            if(national&&!NATIONAL.matcher(title).find()&&!title.contains("sh".equals(track)?"上海":"江苏"))continue;
            try{
                LocalDate when=LocalDate.parse(date);
                if(when.isAfter(now)||when.isBefore(now.minusMonths(15)))continue;
                URI u=origin.resolve(a.attr("href").trim()).normalize();
                if(!"https".equals(u.getScheme())||!origin.getHost().equals(u.getHost())||u.getPort()!=-1||u.getUserInfo()!=null||
                    u.getQuery()!=null||u.getFragment()!=null||!u.getRawPath().matches("/[A-Za-z0-9_/-]+\\.html?"))continue;
                String url=u.toASCIIString();if(url.length()>420||!urls.add(url))continue;
                found.add(new Article(title,date,url,source));
            }catch(RuntimeException ignored){/* Malformed row */ }
        }
        if(rows==0)throw new IOException("unknown layout");
        return found;
    }
    static List<Article> fetch(String source,String track)throws IOException{
        if(!forTrack(track).contains(source))throw new IOException();
        HttpURLConnection c=(HttpURLConnection)new URL(source).openConnection();
        try{
            c.setUseCaches(false);c.setConnectTimeout(7500);c.setReadTimeout(9500);c.setInstanceFollowRedirects(false);
            c.setRequestProperty("Accept","text/html");c.setRequestProperty("User-Agent","Qingzhou/1.2 (admissions list reader)");
            if(c.getResponseCode()!=200)throw new IOException();
            try(InputStream is=c.getInputStream();ByteArrayOutputStream os=new ByteArrayOutputStream()){
                byte[] chunk=new byte[8192];int n;long until=System.nanoTime()+15000000000L;
                while((n=is.read(chunk))!=-1){
                    if(os.size()+n>1000000||System.nanoTime()>until)throw new IOException();
                    os.write(chunk,0,n);
                }
                return parse(os.toString("UTF-8"),source,track,LocalDate.now(ZoneId.of("Asia/Shanghai")));
            }
        }finally{c.disconnect();}
    }
}
