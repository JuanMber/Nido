package es.nido.hogar;

import android.net.Uri;
import java.net.URI;
import java.security.*;
import java.security.cert.*;
import java.util.concurrent.*;
import javax.net.ssl.*;
import org.java_websocket.client.WebSocketClient;
import org.java_websocket.handshake.ServerHandshake;
import org.json.JSONObject;

final class Samsung {
    private final Vault vault;
    private WebSocketClient socket;
    private String address="";
    Samsung(Vault v){vault=v;}
    void close(){if(socket!=null) socket.close(); socket=null; address="";}
    void use(String ip,String key) throws Exception {
        if(!Local.privateIP(ip)||(!key.isEmpty()&&!Local.key(key)))throw new SecurityException();
        if(!ip.equals(address)||socket==null||!socket.isOpen()) pair(ip);
        if(!key.isEmpty())socket.send(new JSONObject().put("method","ms.remote.control")
            .put("params",new JSONObject().put("Cmd","Click").put("DataOfCmd","KEY_"+key)
                .put("Option","false").put("TypeOfRemote","SendRemoteKey")).toString());
    }
    private void pair(String ip) throws Exception {
        close();
        String saved=vault.read("tv:"+ip);
        JSONObject old=saved.isEmpty()?new JSONObject():new JSONObject(saved);
        String expected=old.optString("cert","");
        String token=old.optString("token","");
        if(expected.isEmpty()&&!token.isEmpty()) throw new SecurityException();
        String[] seen={""};
        // First pairing uses the on-screen TV approval. Subsequent sessions pin the
        // exact self-signed TV certificate before sending any pairing token.
        X509TrustManager trust=new X509TrustManager(){
            public X509Certificate[] getAcceptedIssuers(){return new X509Certificate[0];}
            public void checkClientTrusted(X509Certificate[] chain,String auth) throws CertificateException {
                throw new CertificateException();
            }
            public void checkServerTrusted(X509Certificate[] chain,String auth) throws CertificateException {
                try{
                    String pin=android.util.Base64.encodeToString(MessageDigest.getInstance("SHA-256").digest(chain[0].getEncoded()),2);
                    if(!expected.isEmpty()&&!expected.equals(pin))throw new CertificateException();
                    seen[0]=pin;
                }catch(Exception e){throw new CertificateException(e);}
            }
        };
        SSLContext ssl=SSLContext.getInstance("TLS");
        ssl.init(null,new TrustManager[]{trust},null);
        URI uri=URI.create("wss://"+ip+":8002/api/v2/channels/samsung.remote.control?name=Tmlkbw%3D%3D"+
            (token.isEmpty()?"":"&token="+Uri.encode(token)));
        CountDownLatch ready=new CountDownLatch(1);
        String[] paired={null};
        WebSocketClient client=new WebSocketClient(uri,new org.java_websocket.drafts.Draft_6455(),null,6000){
            @Override protected void onSetSSLParameters(SSLParameters p){ /* Certificate pin in trust manager. */ }
            public void onOpen(ServerHandshake handshake){}
            public void onMessage(String text){
                try{
                    JSONObject m=new JSONObject(text);
                    String event=m.optString("event");
                    if("ms.channel.connect".equals(event)){
                        JSONObject data=m.optJSONObject("data");
                        paired[0]=data==null||data.isNull("token")?token:data.optString("token",token);
                        ready.countDown();
                    } else if("ms.channel.unauthorized".equals(event)||"ms.channel.timeOut".equals(event)) ready.countDown();
                }catch(Exception ignored){}
            }
            public void onClose(int code,String reason,boolean remote){ready.countDown();}
            public void onError(Exception ex){ready.countDown();}
        };
        client.setSocketFactory(ssl.getSocketFactory());
        try {
            client.connect();
            if(!ready.await(32,TimeUnit.SECONDS)||paired[0]==null||seen[0].isEmpty()||!client.isOpen())
                throw new java.io.IOException();
            vault.save("tv:"+ip,new JSONObject().put("cert",seen[0]).put("token",paired[0]).toString());
            socket=client;
            address=ip;
        } finally {if(socket!=client)client.close();}
    }
}
