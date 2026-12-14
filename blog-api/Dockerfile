# 后端运行镜像（精简版：本地打包，只传成品）
# 前提：本地先执行 `mvn -pl blog-api -am clean package -DskipTests`，
#       把生成的 blog-api/target/blog-api-*.jar 上传到本目录（与 Dockerfile 同级）。
# 服务器上不再需要 Maven 环境。

FROM eclipse-temurin:22-jre-alpine
WORKDIR /app

# 拷贝本地已打包好的 jar（用通配符匹配带版本号的文件名）
COPY blog-api-*.jar app.jar

# 上传图片的持久化目录
RUN mkdir -p /app/uploads
VOLUME ["/app/uploads"]

# 后端监听端口
EXPOSE 8172

# 生产环境
ENV SPRING_PROFILES_ACTIVE=prod
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
