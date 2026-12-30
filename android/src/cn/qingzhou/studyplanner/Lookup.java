package cn.qingzhou.studyplanner;
import java.io.*;
import java.net.*;
import org.json.*;
import org.jsoup.Jsoup;

/** Only requests explicit public search terms. No cookies or model credentials. */
final class Lookup {
    static JSONArray search(String provider,String term)throws Exception{
        term=term.trim();
        if(term.isEmpty()||term.length()>100)throw new IllegalArgumentException();
        String q=URLEncoder.encode(term,"UTF-8");
        String endpoint;
        switch(provider){
            case "Crossref":endpoint="https://api.crossref.org/works?rows=5&select=DOI,title,publisher&query.bibliographic="+q;break;
            case "Wikipedia":endpoint="https://zh.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=5&srsearch="+q;break;
            default:throw new IllegalArgumentException();
        }
        HttpURLConnection c=(HttpURLConnection)new URL(endpoint).openConnection();
        try{
            c.setInstanceFollowRedirects(false);c.setUseCaches(false);
            c.setConnectTimeout(7000);c.setReadTimeout(12000);
            c.setRequestProperty("User-Agent","QingzhouStudy/1.3 (Android educational search)");
            c.setRequestProperty("Accept","application/json");
            if(c.getResponseCode()!=200)throw new IOException();
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] b=new byte[4096];int n;
                while((n=in.read(b))!=-1){if(out.size()+n>300000)throw new IOException();out.write(b,0,n);}
                return parse(provider,new JSONObject(out.toString("UTF-8")));
            }
        }finally{c.disconnect();}
    }
    static JSONArray parse(String provider,JSONObject resp)throws Exception{
        boolean works="Crossref".equals(provider);
        JSONArray rows=works?resp.getJSONObject("message").getJSONArray("items"):resp.getJSONObject("query").getJSONArray("search");
        JSONArray result=new JSONArray();
        for(int i=0;i<Math.min(5,rows.length());i++){
            JSONObject row=rows.optJSONObject(i);if(row==null)continue;
            String title,url,summary;
            if(works){
                String doi=row.optString("DOI");
                if(!doi.matches("10[.][0-9]{4,9}/[a-zA-Z0-9._;()/:-]{1,200}")||row.optJSONArray("title")==null)continue;
                title=row.getJSONArray("title").optString(0);
                summary=row.optString("publisher")+" · DOI "+doi;
                url="https://doi.org/"+doi;
            }else{
                int id=row.optInt("pageid");if(id<1)continue;
                title=row.optString("title");summary=row.optString("snippet");
                url="https://zh.wikipedia.org/?curid="+id;
            }
            title=Jsoup.parse(title).text();summary=Jsoup.parse(summary).text();
            if(title.isEmpty())continue;
            result.put(new JSONObject().put("title",title.substring(0,Math.min(180,title.length())))
                    .put("url",url).put("summary",summary.substring(0,Math.min(220,summary.length()))));
        }
        return result;
    }
}
