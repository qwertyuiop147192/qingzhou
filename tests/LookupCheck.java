package cn.qingzhou.studyplanner;
import org.json.*;
public class LookupCheck{
 public static void main(String[] args)throws Exception{
  JSONObject fixture=new JSONObject("{query:{search:[{title:'Moon',snippet:'<b>Tide</b>',pageid:123},{pageid:-1}]}}");
  JSONArray test=Lookup.parse("Wikipedia",fixture);
  assert test.length()==1&&test.getJSONObject(0).getString("summary").equals("Tide");
  try{Lookup.search("https://example.invalid","x");throw new AssertionError();}catch(IllegalArgumentException ok){}
  System.out.println("PASS parser");
  try{JSONArray live=Lookup.search("Crossref","tidal dynamics");System.out.println("Crossref "+live.length()+" "+live.getJSONObject(0).getString("url"));}catch(Exception e){System.out.println(e.getClass().getName());}
  for(String u:Admissions.forTrack("cpu"))try{System.out.println(Admissions.label(u)+" "+Admissions.fetch(u,"cpu").size());}catch(Exception e){System.out.println(Admissions.label(u)+" "+e.getClass().getName());}
 }
}
