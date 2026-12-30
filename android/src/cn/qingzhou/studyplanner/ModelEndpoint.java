package cn.qingzhou.studyplanner;

import java.net.URI;

final class ModelEndpoint {
    static String normalize(String base) {
        base=base.trim().replaceFirst("/+$","");
        if(base.endsWith("/chat/completions"))base=base.substring(0,base.length()-17);
        URI u=URI.create(base);
        boolean loop="127.0.0.1".equals(u.getHost())||"localhost".equals(u.getHost());
        if(base.length()>350||u.getHost()==null||u.getRawUserInfo()!=null||u.getRawFragment()!=null||
            u.getRawQuery()!=null||u.getPort()>65535||u.getPort()==0||!u.getRawPath().matches("(?:/[a-zA-Z0-9._~-]+)*")
            ||!u.equals(u.normalize())||base.contains("..")||(!"https".equals(u.getScheme())&&!(loop&&"http".equals(u.getScheme()))))
            throw new IllegalArgumentException("base URL");
        return base;
    }
    static String reason(int code,String msg){
        String prefix="HTTP "+code+" · ";
        if(code==0)return "模型配置或输出不兼容，计划未改动。";
        if(code==401)return prefix+"密钥无效或已过期，请重新保存。";
        if(code==402)return prefix+"余额不足，请检查服务商账户。";
        if(code==403)return prefix+"该密钥无权访问，请核对权限。";
        if(code==429)return prefix+"请求过多或超出配额，请稍后再试。";
        String lower=msg.toLowerCase(java.util.Locale.ROOT);
        if(lower.contains("context")||lower.contains("too long"))return prefix+"输入过长，请精简文字或关闭进度附件。";
        if(lower.contains("model")||lower.contains("模型"))return prefix+"模型不可用，请检测模型列表并重新保存准确 ID。";
        if(code==404)return prefix+"未找到接口，请检查 API 根地址和版本路径。";
        if(code==400||code==422)return prefix+"参数不兼容，请检测模型 ID 和 Chat Completions 支持。";
        return prefix+"服务暂不可用，请检查服务商状态。";
    }
    static String model(String value){
        String name=value.trim();
        if(!name.matches("[A-Za-z0-9_][a-zA-Z0-9._:+@/-]{0,127}"))throw new IllegalArgumentException("model");
        return name;
    }
}
