package cn.qingzhou.studyplanner;
import java.time.*;
import java.util.Arrays;
public class AlarmCheck{
 static ZoneId zone=ZoneId.of("Asia/Shanghai");
 static long time(String s){return LocalDateTime.parse(s).atZone(zone).toInstant().toEpochMilli();}
 public static void main(String[] args){
  long friday=time("2027-01-15T21:00");
  assert ReminderTimes.next(friday,zone,true,Arrays.asList("22:00","08:00"),"22:00","07:00")==time("2027-01-18T08:00");
  assert ReminderTimes.next(friday,zone,false,Arrays.asList("06:00","07:00"),"22:00","07:00")==time("2027-01-16T07:00");
  try{ReminderTimes.next(friday,zone,false,Arrays.asList("23:00"),"22:00","07:00");throw new AssertionError();}catch(IllegalArgumentException ok){}
  System.out.println("PASS local alarm boundaries");
 }
}
