package es.nido.hogar;

final class Version {
    static int code(String tag) {
        if(tag == null || !tag.matches("v[1-9][0-9]{0,2}[.](0|[1-9][0-9]{0,2})[.](0|[1-9][0-9]{0,2})")) return -1;
        String[] parts=tag.substring(1).split("[.]");
        return Integer.parseInt(parts[0])*1000000+Integer.parseInt(parts[1])*1000+Integer.parseInt(parts[2]);
    }
    static boolean trustedHost(String host){
        return "api.github.com".equals(host) || "github.com".equals(host)
            || "release-assets.githubusercontent.com".equals(host)
            || "objects.githubusercontent.com".equals(host);
    }
}
