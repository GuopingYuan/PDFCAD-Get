# ========================
# 构建阶段
# ========================
FROM maven:3.9.6-eclipse-temurin-21 AS builder
WORKDIR /build

# 先复制 pom.xml 并下载依赖（利用 Docker 缓存层）
COPY pom.xml .
RUN mvn dependency:go-offline -q

# 复制源码并构建
COPY src ./src
RUN mvn package -DskipTests -q

# ========================
# 运行阶段
# ========================
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# 创建上传目录
RUN mkdir -p /app/uploads

# 复制构建产物
COPY --from=builder /build/target/*.jar app.jar

# 健康检查
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD wget -q --spider http://localhost:8080/api/health || exit 1

EXPOSE 8080

ENV JAVA_OPTS="-Xms256m -Xmx1g -XX:+UseG1GC"
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]
