package com.blog.api.auth;

import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.OctetSequenceKey;
import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.SecurityContext;
import com.blog.api.config.JwtProperties;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.stereotype.Component;

import javax.crypto.spec.SecretKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/** 签发和校验后台令牌。令牌有效期 24 小时，使用 HS256 签名。 */
@Component
public class TokenService {

    static final Duration TOKEN_LIFETIME = Duration.ofHours(24);

    /** 令牌中区分后台账号和读者的声明名与取值。 */
    public static final String CLAIM_TYPE = "type";
    public static final String TYPE_ADMIN = "admin";
    public static final String TYPE_READER = "reader";

    /** HS256 要求密钥至少 32 字节。 */
    private static final int MIN_SECRET_BYTES = 32;

    private final JwtEncoder encoder;
    private final JwtDecoder decoder;

    public TokenService(JwtProperties jwtProperties) {
        String secret = jwtProperties.secret();
        if (secret == null || secret.getBytes().length < MIN_SECRET_BYTES) {
            throw new IllegalStateException("配置项 blog.jwt.secret 没有填写，或不足 32 字节");
        }
        byte[] secretBytes = secret.getBytes();
        SecretKeySpec key = new SecretKeySpec(secretBytes, "HmacSHA256");
        // HS256 签名使用一个固定的对称密钥。编码器通过密钥选择器取密钥，这里只有一个密钥，直接交给它
        JWKSet jwkSet = new JWKSet(new OctetSequenceKey.Builder(secretBytes).build());
        JWKSource<SecurityContext> jwkSource = (jwkSelector, context) -> jwkSelector.select(jwkSet);
        encoder = new NimbusJwtEncoder(jwkSource);
        decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
    }

    /** 签发令牌，并附加自定义声明（例如区分读者和后台账号的类型）。类型必须显式传入，避免误签成后台令牌。 */
    public String issue(String subject, Map<String, Object> extraClaims) {
        Instant now = Instant.now();
        // 签名算法需要显式写进令牌头，编码器据此选择密钥
        JwtClaimsSet.Builder builder = JwtClaimsSet.builder()
                .subject(subject)
                .id(UUID.randomUUID().toString())
                .issuedAt(now)
                .expiresAt(now.plus(TOKEN_LIFETIME));
        extraClaims.forEach(builder::claim);
        Jwt jwt = encoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), builder.build()));
        return jwt.getTokenValue();
    }

    public JwtDecoder decoder() {
        return decoder;
    }
}
