package es.nido.hogar;

public class LocalTest {
    public static void main(String[] args) {
        for(String ip:new String[]{"192.168.10.2","172.16.0.5","172.31.5.2","10.0.0.2"})assert Local.privateIP(ip);
        for(String ip:new String[]{"127.0.0.1","172.32.0.1","192.168.1.257","192.168.1.1.example.org","8.8.8.8","10.01.01.01","10.2.0.2:80","::1"})assert !Local.privateIP(ip);
        assert Local.key("MUTE") && !Local.key("FACTORY");
        assert Local.valid("colorwc",16777215) && !Local.valid("colorwc",-1);
        assert Local.valid("brightness",1) && !Local.valid("brightness",101);
        assert Local.valid("turn",0) && !Local.valid("turn",2);
        System.out.println("Direcciones, teclas y ajustes válidos");
    }
}
