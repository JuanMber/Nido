package es.nido.hogar;

import android.content.Context;
import android.net.wifi.WifiManager;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;

final class Lights {
    private static void send(DatagramSocket socket,String ip,int port,String text) throws Exception {
        byte[] bytes=text.getBytes(StandardCharsets.UTF_8);
        socket.send(new DatagramPacket(bytes,bytes.length,InetAddress.getByName(ip),port));
    }
    static JSONArray find(Context c) throws Exception {
        JSONArray list=new JSONArray();
        Set<String> seen=new HashSet<>();
        WifiManager wm=(WifiManager)c.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        WifiManager.MulticastLock lock=wm.createMulticastLock("Nido.discovery");
        lock.acquire();
        try(DatagramSocket tv=new DatagramSocket();DatagramSocket light=new DatagramSocket(null)){
            light.setReuseAddress(true);
            try{light.bind(new InetSocketAddress(4002));}catch(BindException e){ light.bind(null); }
            tv.setSoTimeout(180);
            light.setSoTimeout(180);
            String group="239.255.255.250";
            String search="M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 2\r\nST: ssdp:all\r\n\r\n";
            String scan="{\"msg\":{\"cmd\":\"scan\",\"data\":{\"account_topic\":\"reserve\"}}}";
            long start=android.os.SystemClock.elapsedRealtime();
            int attempt=0;
            while(android.os.SystemClock.elapsedRealtime()-start<4200 && list.length()<50){
                if(attempt<2 && android.os.SystemClock.elapsedRealtime()-start>=attempt*1600){
                    send(tv,group,1900,search);
                    send(light,group,4001,scan);
                    attempt++;
                }
                for(DatagramSocket s:new DatagramSocket[]{tv,light}){
                    DatagramPacket packet=new DatagramPacket(new byte[8192],8192);
                    try{s.receive(packet);}catch(SocketTimeoutException e){continue;}
                    String ip=packet.getAddress().getHostAddress();
                    if(!Local.privateIP(ip)||seen.contains(ip))continue;
                    String data=new String(packet.getData(),0,packet.getLength(),StandardCharsets.UTF_8);
                    String name,kind;
                    if(s==tv){
                        String lower=data.toLowerCase(Locale.ROOT);
                        if(!lower.contains("samsung") || !(lower.contains("tv")||lower.contains("mediarenderer")||lower.contains("multiscreen")))continue;
                        name="Posible TV Samsung"; kind="tv";
                    }else{
                        try{
                            JSONObject msg=new JSONObject(data).getJSONObject("msg");
                            if(!"scan".equals(msg.optString("cmd")))continue;
                            name="Govee "+msg.getJSONObject("data").getString("sku");
                            kind="lan";
                        }catch(JSONException e){continue;}
                    }
                    seen.add(ip);
                    list.put(new JSONObject().put("kind",kind).put("ip",ip).put("name",name));
                }
            }
        }finally{lock.release();}
        return list;
    }
    static void lan(String ip,String cmd,int n) throws Exception {
        if(!Local.privateIP(ip)||!Local.valid(cmd,n))throw new SecurityException();
        JSONObject data=new JSONObject();
        if("colorwc".equals(cmd))data.put("color",new JSONObject().put("r",n>>16).put("g",(n>>8)&255).put("b",n&255)).put("colorTemInKelvin",0);
        else data.put("value",n);
        try(DatagramSocket socket=new DatagramSocket()){
            send(socket,ip,4003,new JSONObject().put("msg",new JSONObject().put("cmd",cmd).put("data",data)).toString());
        }
    }

    private static JSONObject api(String key,JSONObject payload) throws Exception {
        if(key.isEmpty()||key.contains("\n")||key.contains("\r"))throw new SecurityException();
        String path=payload==null?"user/devices":"device/control";
        HttpURLConnection conn=(HttpURLConnection)new URL("https://openapi.api.govee.com/router/api/v1/"+path).openConnection();
        try{
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(10000);
            conn.setRequestProperty("Govee-API-Key",key);
            conn.setRequestProperty("Content-Type","application/json");
            if(payload!=null){
                conn.setDoOutput(true);
                try(OutputStream out=conn.getOutputStream()){
                    out.write(new JSONObject().put("requestId",UUID.randomUUID().toString()).put("payload",payload)
                        .toString().getBytes(StandardCharsets.UTF_8));
                }
            }
            if(conn.getResponseCode()!=200)throw new IOException();
            try(InputStream in=conn.getInputStream(); ByteArrayOutputStream body=new ByteArrayOutputStream()){
                byte[] buf=new byte[8192];int count;
                while((count=in.read(buf))!=-1){
                    if(body.size()+count>4000000)throw new IOException();
                    body.write(buf,0,count);
                }
                JSONObject result=new JSONObject(body.toString("UTF-8"));
                if(result.optInt("code")!=200)throw new IOException();
                return result;
            }
        }finally{conn.disconnect();}
    }
    static JSONArray list(String key) throws Exception {
        JSONArray all=api(key,null).getJSONArray("data"), result=new JSONArray();
        for(int i=0;i<all.length();i++){
            JSONObject d=all.getJSONObject(i);
            JSONArray caps=d.optJSONArray("capabilities");
            if(caps==null)continue;
            JSONObject support=new JSONObject();
            for(int j=0;j<caps.length();j++){
                JSONObject cap=caps.getJSONObject(j);
                String instance=cap.optString("instance");
                if(Arrays.asList("powerSwitch","brightness","colorRgb").contains(instance))
                    support.put(instance,cap.getString("type"));
            }
            if(!d.optString("type").equals("devices.types.light")&&!support.has("colorRgb"))continue;
            result.put(new JSONObject().put("kind","cloud").put("sku",d.getString("sku")).put("device",d.getString("device"))
                .put("name",d.optString("deviceName","Govee "+d.getString("sku"))).put("support",support));
        }
        return result;
    }
    static void control(String key,JSONObject d,String cmd,int n) throws Exception {
        if(!Local.valid(cmd,n))throw new SecurityException();
        String instance=cmd.equals("turn")?"powerSwitch":cmd.equals("colorwc")?"colorRgb":"brightness";
        String type=d.getJSONObject("support").getString(instance);
        JSONObject cap=new JSONObject().put("instance",instance).put("type",type).put("value",n);
        api(key,new JSONObject().put("sku",d.getString("sku")).put("device",d.getString("device")).put("capability",cap));
    }
}
