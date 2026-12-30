package cn.qingzhou.studyplanner;

import java.time.*;
import java.util.*;

/** Device local wall time. The planner keeps its original Beijing calendar. */
final class ReminderTimes {
    static LocalTime parse(String value) {
        if (!value.matches("(?:[01]\\d|2[0-3]):[0-5]\\d")) throw new IllegalArgumentException();
        return LocalTime.parse(value);
    }
    static boolean quiet(LocalTime t,LocalTime start,LocalTime end) {
        if(start.equals(end))return false;
        return start.isBefore(end) ? !t.isBefore(start)&&t.isBefore(end) : !t.isBefore(start)||t.isBefore(end);
    }
    static long next(long now,ZoneId zone,boolean weekdays,List<String> times,String from,String to) {
        LocalTime low=parse(from),high=parse(to);
        if(times.size()<1||times.size()>3||new HashSet<>(times).size()!=times.size())throw new IllegalArgumentException();
        long best=Long.MAX_VALUE;
        LocalDate first=Instant.ofEpochMilli(now).atZone(zone).toLocalDate();
        for(String s:times){
            LocalTime target=parse(s);
            if(quiet(target,low,high))continue;
            for(int i=0;i<9;i++){
                LocalDate date=first.plusDays(i);
                if(weekdays&&date.getDayOfWeek().getValue()>5)continue;
                ZonedDateTime candidate=date.atTime(target).atZone(zone);
                if(quiet(candidate.toLocalTime(),low,high))continue;
                long next=candidate.toInstant().toEpochMilli();
                if(next>now){best=Math.min(best,next);break;}
            }
        }
        if(best==Long.MAX_VALUE)throw new IllegalArgumentException();
        return best;
    }
}
