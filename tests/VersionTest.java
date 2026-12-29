package es.nido.hogar;

public final class VersionTest {
    public static void main(String[] args) {
        assert Version.code("v1.0.0")==1000000;
        assert Version.code("v1.2.3")==1002003;
        assert Version.code("v1.0.10")>Version.code("v1.0.9");
        assert Version.code("v2.0.0")>Version.code("v1.999.999");
        for (String invalid:new String[]{null,"","v0.0.1","v1.0.1-rc.2","v1.00.3","v1.1234.1","v2147483648.0.0","1.0.0"}) {
            assert Version.code(invalid)==-1;
        }
        assert Version.available("v1.1.1","v1.1.0");
        assert !Version.available("v1.1.0","v1.1.0");
        assert !Version.available("v1.0.0","v1.1.0");
        assert !Version.available("v1.1.2-rc","v1.1.0");
        assert !Version.authorized("v1.1.1","v1.1.0",null);
        assert !Version.authorized("v1.1.2","v1.1.0","v1.1.1");
        assert !Version.authorized("v1.0.0","v1.1.0","v1.0.0");
        assert Version.authorized("v1.1.1","v1.1.0","v1.1.1");
        assert Version.trustedHost("api.github.com");
        assert Version.trustedHost("release-assets.githubusercontent.com");
        assert !Version.trustedHost("unknown.example");
        assert !Version.trustedHost("github.com.unknown.example");
        System.out.println("Versiones estables, orden de actualización y destinos HTTPS correctos");
    }
}
