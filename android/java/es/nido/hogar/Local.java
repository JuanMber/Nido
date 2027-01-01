package es.nido.hogar;

import java.util.Arrays;

final class Local {
    static boolean privateIP(String ip) {
        String[] a=ip.split("[.]",-1);
        if(a.length!=4)return false;
        for(String s:a) if(!s.matches("0|[1-9][0-9]{0,2}")||Integer.parseInt(s)>255)return false;
        int n=Integer.parseInt(a[1]);
        return a[0].equals("10") || (a[0].equals("172") && n>=16 && n<=31)
            || (a[0].equals("192") && n==168);
    }
    static boolean key(String k){
        return Arrays.asList("VOLUP","VOLDOWN","MUTE","CHUP","CHDOWN","UP","DOWN","LEFT","RIGHT",
            "ENTER","RETURN","HOME","SOURCE","PLAY","PAUSE","POWER","EXIT","MENU").contains(k);
    }
    static boolean valid(String cmd,int n){
        return ("turn".equals(cmd)&&(n==0||n==1)) || ("brightness".equals(cmd)&&n>=1&&n<=100)
            || ("colorwc".equals(cmd)&&n>=0&&n<=16777215);
    }
}
